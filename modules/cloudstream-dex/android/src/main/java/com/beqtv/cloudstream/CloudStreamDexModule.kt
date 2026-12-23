package com.beqtv.cloudstream

import android.content.Context
import com.google.gson.Gson
import com.lagradost.cloudstream3.ExtractorLink
import com.lagradost.cloudstream3.MainAPI
import com.lagradost.cloudstream3.MainPageRequest
import com.lagradost.cloudstream3.MovieLoadResponse
import com.lagradost.cloudstream3.SearchResponse
import com.lagradost.cloudstream3.TvSeriesLoadResponse
import com.lagradost.cloudstream3.plugins.Plugin
import dalvik.system.DexClassLoader
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import java.util.zip.ZipInputStream

class CloudStreamDexModule : Module() {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  private val gson = Gson()
  private val loadedApis = ConcurrentHashMap<String, MainAPI>()
  private val httpClient = OkHttpClient.Builder()
    .connectTimeout(20, TimeUnit.SECONDS)
    .readTimeout(30, TimeUnit.SECONDS)
    .followRedirects(true)
    .build()

  private val reactContext: Context
    get() = appContext.reactContext ?: throw IllegalStateException("React context unavailable")

  private fun pluginDir(pluginId: String): File {
    val safeId = pluginId.replace(Regex("[^a-zA-Z0-9_-]"), "_")
    return File(reactContext.filesDir, "cs3_plugins/$safeId")
  }

  override fun definition() = ModuleDefinition {
    Name("CloudStreamDex")

    Function("isAvailable") {
      true
    }

    AsyncFunction("installCs3") { pluginId: String, cs3Url: String, promise: Promise ->
      scope.launch {
        try {
          val dir = pluginDir(pluginId)
          if (dir.exists()) dir.deleteRecursively()
          dir.mkdirs()

          val request = Request.Builder()
            .url(cs3Url)
            .header("User-Agent", "BeqTV-CloudStream/1.0")
            .build()

          httpClient.newCall(request).execute().use { resp ->
            if (!resp.isSuccessful) {
              throw IllegalStateException("HTTP ${resp.code}")
            }
            val bytes = resp.body?.bytes() ?: throw IllegalStateException("Boş .cs3 dosyası")
            ZipInputStream(bytes.inputStream()).use { zis ->
              var entry = zis.nextEntry
              while (entry != null) {
                if (!entry.isDirectory && (entry.name == "classes.dex" || entry.name == "manifest.json")) {
                  val outFile = File(dir, entry.name)
                  FileOutputStream(outFile).use { fos ->
                    zis.copyTo(fos)
                  }
                }
                zis.closeEntry()
                entry = zis.nextEntry
              }
            }
          }

          val dexFile = File(dir, "classes.dex")
          if (!dexFile.exists()) {
            throw IllegalStateException(".cs3 arşivinde classes.dex bulunamadı")
          }
          // Android 14+ (API 34+) requires dynamically loaded DEX files to be read-only
          dexFile.setReadOnly()

          loadedApis.remove(pluginId)
          val api = loadMainApi(pluginId)
          promise.resolve(
            gson.toJson(
              mapOf(
                "name" to api.name,
                "mainUrl" to api.mainUrl,
                "lang" to api.lang
              )
            )
          )
        } catch (err: Throwable) {
          val detail = "${err.javaClass.simpleName}: ${err.message ?: "Eklenti kurulamadı"}"
          promise.reject("CS3_INSTALL_ERROR", detail, err)
        }
      }
    }

    AsyncFunction("getMainPage") { pluginId: String, promise: Promise ->
      scope.launch {
        try {
          val api = loadMainApi(pluginId)
          val pages = mutableListOf<Map<String, Any?>>()

          val requests = if (api.mainPage.isNotEmpty()) {
            api.mainPage.take(4).map { MainPageRequest(it.name, it.data, it.horizontalImages) }
          } else {
            listOf(MainPageRequest("Ana Sayfa", api.mainUrl, false))
          }

          for (req in requests) {
            val response = try {
              api.getMainPage(1, req)
            } catch (_: Throwable) {
              null
            }
            if (response != null) {
              for (list in response.items) {
                pages.add(
                  mapOf(
                    "name" to list.name,
                    "list" to list.list.map { serializeSearchItem(it) }
                  )
                )
              }
            }
          }
          promise.resolve(gson.toJson(pages))
        } catch (err: Throwable) {
          promise.reject("CS3_HOME_ERROR", err.message ?: "Ana sayfa alınamadı", err)
        }
      }
    }

    AsyncFunction("search") { pluginId: String, query: String, promise: Promise ->
      scope.launch {
        try {
          val api = loadMainApi(pluginId)
          val results = api.search(query).orEmpty()
          promise.resolve(gson.toJson(results.map { serializeSearchItem(it) }))
        } catch (err: Throwable) {
          promise.reject("CS3_SEARCH_ERROR", err.message ?: "Arama başarısız", err)
        }
      }
    }

    AsyncFunction("load") { pluginId: String, url: String, promise: Promise ->
      scope.launch {
        try {
          val api = loadMainApi(pluginId)
          val loaded = api.load(url) ?: throw IllegalStateException("İçerik yüklenemedi")

          val result = mutableMapOf<String, Any?>(
            "name" to loaded.name,
            "url" to loaded.url,
            "type" to loaded.type.name,
            "posterUrl" to loaded.posterUrl,
            "backgroundPosterUrl" to loaded.backgroundPosterUrl,
            "plot" to loaded.plot,
            "year" to loaded.year,
            "rating" to loaded.rating?.toString(),
            "tags" to loaded.tags
          )

          when (loaded) {
            is MovieLoadResponse -> {
              result["dataUrl"] = loaded.dataUrl
            }
            is TvSeriesLoadResponse -> {
              result["episodes"] = loaded.episodes.map { ep ->
                mapOf(
                  "name" to (ep.name ?: "Bölüm ${ep.episode ?: ""}".trim()),
                  "data" to ep.data,
                  "season" to ep.season,
                  "episode" to ep.episode,
                  "posterUrl" to ep.posterUrl,
                  "description" to ep.description
                )
              }
            }
          }

          promise.resolve(gson.toJson(result))
        } catch (err: Throwable) {
          promise.reject("CS3_LOAD_ERROR", err.message ?: "Detaylar alınamadı", err)
        }
      }
    }

    AsyncFunction("loadLinks") { pluginId: String, data: String, promise: Promise ->
      scope.launch {
        try {
          val api = loadMainApi(pluginId)
          val links = mutableListOf<Map<String, Any?>>()
          api.loadLinks(
            data = data,
            isCasting = false,
            subtitleCallback = {},
            callback = { link: ExtractorLink ->
              links.add(
                mapOf(
                  "name" to link.name,
                  "source" to link.source,
                  "url" to link.url,
                  "quality" to if (link.quality > 0) "${link.quality}p" else null,
                  "isM3u8" to link.isM3u8,
                  "headers" to link.headers
                )
              )
            }
          )
          promise.resolve(gson.toJson(links))
        } catch (err: Throwable) {
          promise.reject("CS3_LINKS_ERROR", err.message ?: "Yayın linkleri alınamadı", err)
        }
      }
    }

    AsyncFunction("removeCs3") { pluginId: String, promise: Promise ->
      scope.launch {
        loadedApis.remove(pluginId)
        val dir = pluginDir(pluginId)
        if (dir.exists()) dir.deleteRecursively()
        promise.resolve(true)
      }
    }
  }

  private fun loadMainApi(pluginId: String): MainAPI {
    loadedApis[pluginId]?.let { return it }

    val dir = pluginDir(pluginId)
    val dexFile = File(dir, "classes.dex")
    if (!dexFile.exists()) {
      throw IllegalStateException("Eklenti dosyası bulunamadı. Lütfen yeniden yükleyin.")
    }
    dexFile.setReadOnly()

    val optDir = File(dir, "opt").apply { mkdirs() }
    val loader = DexClassLoader(
      dexFile.absolutePath,
      optDir.absolutePath,
      null,
      CloudStreamDexModule::class.java.classLoader
    )

    val manifestFile = File(dir, "manifest.json")
    val pluginClassName = if (manifestFile.exists()) {
      JSONObject(manifestFile.readText()).optString("pluginClassName", "")
    } else {
      ""
    }

    if (pluginClassName.isBlank()) {
      throw IllegalStateException("manifest.json içinde pluginClassName bulunamadı")
    }

    val clazz = loader.loadClass(pluginClassName)
    val instance = clazz.getDeclaredConstructor().newInstance()
    if (instance is Plugin) {
      instance.load(reactContext)
      val api = instance.registeredApis.firstOrNull()
        ?: throw IllegalStateException("Eklenti MainAPI kaydetmedi")
      loadedApis[pluginId] = api
      return api
    }

    if (instance is MainAPI) {
      loadedApis[pluginId] = instance
      return instance
    }

    throw IllegalStateException("Desteklenmeyen eklenti sınıfı: $pluginClassName")
  }

  private fun serializeSearchItem(item: SearchResponse): Map<String, Any?> {
    return mapOf(
      "name" to item.name,
      "url" to item.url,
      "type" to (item.type?.name ?: "Movie"),
      "posterUrl" to item.posterUrl,
      "quality" to item.quality?.name
    )
  }
}
