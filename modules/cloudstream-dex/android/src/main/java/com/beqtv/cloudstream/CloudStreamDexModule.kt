package com.beqtv.cloudstream

import android.app.ActivityManager
import android.content.Context
import android.content.res.AssetManager
import android.content.res.Resources
import com.google.gson.Gson
import com.lagradost.cloudstream3.APIHolder
import com.lagradost.cloudstream3.AnimeLoadResponse
import com.lagradost.cloudstream3.CloudStreamApp
import com.lagradost.cloudstream3.CommonActivity
import com.lagradost.cloudstream3.DubStatus
import com.lagradost.cloudstream3.Episode
import com.lagradost.cloudstream3.LiveStreamLoadResponse
import com.lagradost.cloudstream3.MainAPI
import com.lagradost.cloudstream3.MainPageRequest
import com.lagradost.cloudstream3.MovieLoadResponse
import com.lagradost.cloudstream3.SearchResponse
import com.lagradost.cloudstream3.TorrentLoadResponse
import com.lagradost.cloudstream3.TvSeriesLoadResponse
import com.lagradost.cloudstream3.TvType
import com.lagradost.cloudstream3.USER_AGENT
import com.lagradost.cloudstream3.plugins.BasePlugin
import com.lagradost.cloudstream3.plugins.Plugin
import com.lagradost.cloudstream3.plugins.PluginData
import com.lagradost.cloudstream3.plugins.PluginManager
import com.lagradost.cloudstream3.plugins.RepositoryManager
import com.lagradost.cloudstream3.ui.settings.extensions.RepositoryData
import com.lagradost.cloudstream3.utils.Coroutines
import com.lagradost.cloudstream3.utils.ExtractorLink
import com.lagradost.cloudstream3.utils.Qualities
import com.lagradost.cloudstream3.utils.extractorApis
import dalvik.system.DexClassLoader
import dalvik.system.PathClassLoader
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineExceptionHandler
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withTimeoutOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import java.util.zip.ZipInputStream

class CloudStreamDexModule : Module() {
  private data class LoadedPluginBundle(
    val apis: List<MainAPI>,
    val addedRepos: List<RepositoryData>,
    val manifestName: String
  )

  private val exceptionHandler = CoroutineExceptionHandler { _, err ->
    try {
      val file = File(reactContext.filesDir, "last_native_crash.txt")
      val text = buildString {
        appendLine("time=${System.currentTimeMillis()}")
        appendLine(formatThrowableChain(err, "Uncaught native coroutine error"))
        appendLine(err.stackTraceToString().take(4000))
      }
      file.writeText(text)
    } catch (_: Throwable) {
      // ignore logging error
    }
  }
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO + exceptionHandler)
  private val loadMutex = Mutex()
  private val pluginLocks = ConcurrentHashMap<String, Mutex>()
  private val gson = Gson()
  private val loadedBundles = ConcurrentHashMap<String, LoadedPluginBundle>()
  private val activeJobs = ConcurrentHashMap<String, Job>()
  private val httpClient = OkHttpClient.Builder()
    .connectTimeout(6, TimeUnit.SECONDS)
    .readTimeout(10, TimeUnit.SECONDS)
    .followRedirects(true)
    .followSslRedirects(true)
    .build()

  private val reactContext: Context
    get() = appContext.reactContext ?: throw IllegalStateException("React context unavailable")

  private fun basePluginId(pluginKey: String): String = pluginKey.substringBefore("::")

  private fun providerSelector(pluginKey: String): String? =
    if (pluginKey.contains("::")) pluginKey.substringAfter("::").takeIf { it.isNotBlank() } else null

  private fun pluginDir(pluginId: String): File {
    val safeId = basePluginId(pluginId).replace(Regex("[^a-zA-Z0-9_-]"), "_")
    return File(reactContext.filesDir, "cs3_plugins/$safeId")
  }

  override fun definition() = ModuleDefinition {
    Name("CloudStreamDex")
    Events("onLinkFound", "onSearchBatchResult", "onResolveResult")

    Function("isAvailable") {
      true
    }

    Function("getLastNativeCrash") {
      try {
        val file = File(reactContext.filesDir, "last_native_crash.txt")
        if (file.exists()) file.readText().take(4000) else ""
      } catch (_: Throwable) {
        ""
      }
    }

    Function("getDeviceHardwareInfo") {
      try {
        val am = reactContext.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
        val memoryClassMb = am?.memoryClass ?: 0
        val largeMemoryClassMb = am?.largeMemoryClass ?: memoryClassMb
        val isLowRamDevice = am?.isLowRamDevice ?: false
        val cpuCores = Runtime.getRuntime().availableProcessors().coerceAtLeast(1)
        gson.toJson(
          mapOf(
            "memoryClassMb" to memoryClassMb,
            "largeMemoryClassMb" to largeMemoryClassMb,
            "isLowRamDevice" to isLowRamDevice,
            "cpuCores" to cpuCores
          )
        )
      } catch (_: Throwable) {
        gson.toJson(
          mapOf(
            "memoryClassMb" to 0,
            "largeMemoryClassMb" to 0,
            "isLowRamDevice" to false,
            "cpuCores" to Runtime.getRuntime().availableProcessors().coerceAtLeast(1)
          )
        )
      }
    }

    AsyncFunction("installCs3") { pluginId: String, cs3Url: String, promise: Promise ->
      scope.launch {
        try {
          val cleanId = basePluginId(pluginId)
          val dir = pluginDir(cleanId)
          unloadBundle(cleanId)
          if (dir.exists()) dir.deleteRecursively()
          dir.mkdirs()

          val request = Request.Builder()
            .url(cs3Url)
            .header("User-Agent", USER_AGENT)
            .build()

          val cs3File = File(dir, "plugin.cs3")
          var hasResources = false

          httpClient.newCall(request).execute().use { resp ->
            if (!resp.isSuccessful) {
              throw IllegalStateException("HTTP ${resp.code}")
            }
            val bodyStream = resp.body?.byteStream() ?: throw IllegalStateException("Boş .cs3 dosyası")
            FileOutputStream(cs3File).use { fos ->
              bodyStream.copyTo(fos)
            }
          }

          if (!cs3File.exists() || cs3File.length() == 0L) {
            throw IllegalStateException("Boş .cs3 dosyası")
          }

          ZipInputStream(cs3File.inputStream().buffered()).use { zis ->
            var entry = zis.nextEntry
            while (entry != null) {
              val entryName = entry.name
              if (!entry.isDirectory) {
                if (entryName == "resources.arsc") {
                  hasResources = true
                }
                if (
                  entryName == "manifest.json" ||
                  (entryName.startsWith("classes") && entryName.endsWith(".dex") && !entryName.contains("/"))
                ) {
                  val outFile = File(dir, entryName)
                  FileOutputStream(outFile).use { fos ->
                    zis.copyTo(fos)
                  }
                  if (entryName.endsWith(".dex")) {
                    outFile.setReadOnly()
                  }
                }
              }
              zis.closeEntry()
              entry = zis.nextEntry
            }
          }

          if (hasResources) {
            File(dir, ".has_resources").writeText("1")
          }
          File(dir, ".source_url").writeText(cs3Url)
          // Android 14+ requires dynamically loaded DEX/APK archives to be read-only
          cs3File.setReadOnly()

          val dexFiles = dir.listFiles { f -> f.name.startsWith("classes") && f.name.endsWith(".dex") }
          if (dexFiles.isNullOrEmpty()) {
            throw IllegalStateException(".cs3 arşivinde classes.dex bulunamadı")
          }

          val bundle = ensureBundleLoaded(cleanId, awaitAsyncJobs = true)
          val kind = when {
            bundle.apis.isNotEmpty() -> "provider"
            bundle.addedRepos.isNotEmpty() -> "repo-installer"
            else -> "utility"
          }

          val primary = bundle.apis.firstOrNull()
          val payload = mapOf(
            "kind" to kind,
            "name" to (primary?.name ?: bundle.manifestName.ifBlank { cleanId }),
            "mainUrl" to (primary?.mainUrl ?: ""),
            "lang" to (primary?.lang ?: "tr"),
            "hasMainApi" to bundle.apis.isNotEmpty(),
            "providers" to bundle.apis.map { api ->
              mapOf(
                "name" to api.name,
                "mainUrl" to api.mainUrl,
                "lang" to api.lang,
                "hasMainPage" to api.hasMainPage,
                "tvTypes" to api.supportedTypes.map { it.name }
              )
            },
            "addedRepos" to bundle.addedRepos.map { repo ->
              mapOf(
                "name" to repo.name,
                "url" to repo.url,
                "iconUrl" to repo.iconUrl
              )
            }
          )
          promise.resolve(gson.toJson(payload))
        } catch (err: Throwable) {
          val detail = formatThrowableChain(err, "Eklenti kurulamadı")
          promise.reject("CS3_INSTALL_ERROR", detail, err)
        }
      }
    }

    AsyncFunction("getMainPage") { pluginKey: String, promise: Promise ->
      scope.launch {
        try {
          val api = resolveMainApi(pluginKey)
          val validPages = api.mainPage.filter { it.name.isNotBlank() || it.data.isNotBlank() }
          val requests = if (validPages.isNotEmpty()) {
            validPages.take(8).map { MainPageRequest(it.name, it.data, it.horizontalImages) }
          } else {
            listOf(MainPageRequest(api.name.ifBlank { "Ana Sayfa" }, api.mainUrl, false))
          }

          val pages = mutableListOf<Map<String, Any?>>()
          if (api.sequentialMainPage) {
            for (req in requests) {
              val response = try {
                api.getMainPage(1, req)
              } catch (_: Throwable) {
                null
              }
              if (response != null) {
                for (list in response.items) {
                  if (list.list.isNotEmpty()) {
                    pages.add(
                      mapOf(
                        "name" to list.name,
                        "list" to list.list.map { serializeSearchItem(it) }
                      )
                    )
                  }
                }
              }
              if (api.sequentialMainPageDelay > 0) {
                delay(api.sequentialMainPageDelay.coerceAtMost(1500L))
              }
            }
          } else {
            val responses = coroutineScope {
              requests.map { req ->
                async {
                  try {
                    api.getMainPage(1, req)
                  } catch (_: Throwable) {
                    null
                  }
                }
              }.awaitAll()
            }
            for (response in responses) {
              if (response != null) {
                for (list in response.items) {
                  if (list.list.isNotEmpty()) {
                    pages.add(
                      mapOf(
                        "name" to list.name,
                        "list" to list.list.map { serializeSearchItem(it) }
                      )
                    )
                  }
                }
              }
            }
          }

          promise.resolve(gson.toJson(pages))
        } catch (err: Throwable) {
          promise.reject("CS3_HOME_ERROR", formatThrowableChain(err, "Ana sayfa alınamadı"), err)
        }
      }
    }

    AsyncFunction("search") { pluginKey: String, query: String, promise: Promise ->
      scope.launch {
        try {
          val api = resolveMainApi(pluginKey)
          val results = try {
            api.search(query, 1)?.items
          } catch (_: NotImplementedError) {
            api.search(query)
          } catch (_: Throwable) {
            api.search(query)
          }.orEmpty()
          promise.resolve(gson.toJson(results.map { serializeSearchItem(it) }))
        } catch (err: Throwable) {
          promise.reject("CS3_SEARCH_ERROR", formatThrowableChain(err, "Arama başarısız"), err)
        }
      }
    }

    AsyncFunction("searchCancellable") { pluginKey: String, query: String, requestId: String, promise: Promise ->
      val job = scope.launch {
        try {
          val api = resolveMainApi(pluginKey)
          val results = try {
            api.search(query, 1)?.items
          } catch (cancel: CancellationException) {
            throw cancel
          } catch (_: NotImplementedError) {
            api.search(query)
          } catch (_: Throwable) {
            api.search(query)
          }.orEmpty()
          promise.resolve(gson.toJson(results.map { serializeSearchItem(it) }))
        } catch (cancel: CancellationException) {
          promise.reject("CS3_SEARCH_CANCELLED", "Arama iptal edildi", cancel)
        } catch (err: Throwable) {
          promise.reject("CS3_SEARCH_ERROR", formatThrowableChain(err, "Arama başarısız"), err)
        } finally {
          activeJobs.remove(requestId)
        }
      }
      activeJobs[requestId] = job
    }

    AsyncFunction("searchBatch") {
      pluginKeysJson: String,
      query: String,
      requestId: String,
      maxConcurrency: Int,
      perPluginTimeoutMs: Int,
      promise: Promise ->
      val job = scope.launch {
        try {
          val parsed = JSONArray(pluginKeysJson)
          val keys = mutableListOf<String>()
          for (i in 0 until parsed.length()) {
            val k = parsed.optString(i, "").trim()
            if (k.isNotEmpty()) keys.add(k)
          }
          if (keys.isEmpty()) {
            promise.resolve("[]")
            return@launch
          }
          val safeConcurrency = maxConcurrency.coerceIn(1, 20)
          val safeTimeoutMs = perPluginTimeoutMs.coerceIn(800, 12_000).toLong()
          val semaphore = Semaphore(safeConcurrency)
          val summaries = java.util.Collections.synchronizedList(mutableListOf<Map<String, Any?>>())

          coroutineScope {
            keys.map { pluginKey ->
              async {
                semaphore.withPermit {
                  val started = System.currentTimeMillis()
                  try {
                    val api = withTimeoutOrNull(10_000L) {
                      resolveMainApi(pluginKey)
                    } ?: throw IllegalStateException("Eklenti zaman aşımına uğradı")
                    val searchStarted = System.currentTimeMillis()
                    val items = withTimeoutOrNull(safeTimeoutMs) {
                      try {
                        api.search(query, 1)?.items
                      } catch (cancel: CancellationException) {
                        throw cancel
                      } catch (_: NotImplementedError) {
                        api.search(query)
                      } catch (_: Throwable) {
                        api.search(query)
                      }.orEmpty()
                    }
                    val elapsedMs = (System.currentTimeMillis() - searchStarted).coerceAtLeast(0L)
                    if (items == null) {
                      val errMsg = "timeout"
                      summaries.add(
                        mapOf(
                          "pluginId" to pluginKey,
                          "ok" to false,
                          "elapsedMs" to elapsedMs,
                          "count" to 0,
                          "error" to errMsg
                        )
                      )
                      try {
                        sendEvent(
                          "onSearchBatchResult",
                          mapOf(
                            "requestId" to requestId,
                            "pluginId" to pluginKey,
                            "ok" to false,
                            "elapsedMs" to elapsedMs,
                            "itemsJson" to "[]",
                            "error" to errMsg
                          )
                        )
                      } catch (_: Throwable) {
                        // Event bridge may detach if screen closes
                      }
                    } else {
                      val serialized = items.take(60).map { serializeSearchItem(it) }
                      val itemsJson = gson.toJson(serialized)
                      summaries.add(
                        mapOf(
                          "pluginId" to pluginKey,
                          "ok" to true,
                          "elapsedMs" to elapsedMs,
                          "count" to serialized.size
                        )
                      )
                      try {
                        sendEvent(
                          "onSearchBatchResult",
                          mapOf(
                            "requestId" to requestId,
                            "pluginId" to pluginKey,
                            "ok" to true,
                            "elapsedMs" to elapsedMs,
                            "itemsJson" to itemsJson
                          )
                        )
                      } catch (_: Throwable) {
                        // Event bridge may detach if screen closes
                      }
                    }
                  } catch (cancel: CancellationException) {
                    throw cancel
                  } catch (err: Throwable) {
                    val elapsedMs = (System.currentTimeMillis() - started).coerceAtLeast(0L)
                    val errMsg = formatThrowableChain(err, "Arama başarısız")
                    summaries.add(
                      mapOf(
                        "pluginId" to pluginKey,
                        "ok" to false,
                        "elapsedMs" to elapsedMs,
                        "count" to 0,
                        "error" to errMsg
                      )
                    )
                    try {
                      sendEvent(
                        "onSearchBatchResult",
                        mapOf(
                          "requestId" to requestId,
                          "pluginId" to pluginKey,
                          "ok" to false,
                          "elapsedMs" to elapsedMs,
                          "itemsJson" to "[]",
                          "error" to errMsg
                        )
                      )
                    } catch (_: Throwable) {
                      // Event bridge may detach if screen closes
                    }
                  }
                }
              }
            }.awaitAll()
          }
          promise.resolve(gson.toJson(summaries.toList()))
        } catch (cancel: CancellationException) {
          promise.reject("CS3_SEARCH_CANCELLED", "Arama iptal edildi", cancel)
        } catch (err: Throwable) {
          promise.reject("CS3_SEARCH_ERROR", formatThrowableChain(err, "Toplu arama başarısız"), err)
        } finally {
          activeJobs.remove(requestId)
        }
      }
      activeJobs[requestId] = job
    }

    AsyncFunction("resolveTitleStream") {
      pluginKeysJson: String,
      query: String,
      requestId: String,
      maxConcurrency: Int,
      perPluginTimeoutMs: Int,
      targetType: String,
      promise: Promise ->
      val job = scope.launch {
        try {
          val parsed = JSONArray(pluginKeysJson)
          val keys = mutableListOf<String>()
          for (i in 0 until parsed.length()) {
            val k = parsed.optString(i, "").trim()
            if (k.isNotEmpty()) keys.add(k)
          }
          if (keys.isEmpty()) {
            promise.resolve("[]")
            return@launch
          }
          val safeConcurrency = maxConcurrency.coerceIn(1, 20)
          val safeTimeoutMs = perPluginTimeoutMs.coerceIn(800, 12_000).toLong()
          val semaphore = Semaphore(safeConcurrency)
          val isMovieTarget = targetType.equals("Movie", ignoreCase = true)
          val summaries = java.util.Collections.synchronizedList(mutableListOf<Map<String, Any?>>())

          coroutineScope {
            keys.map { pluginKey ->
              async {
                semaphore.withPermit {
                  try {
                    val api = withTimeoutOrNull(10_000L) {
                      resolveMainApi(pluginKey)
                    } ?: return@withPermit

                    val searchStarted = System.currentTimeMillis()
                    val items = withTimeoutOrNull(safeTimeoutMs) {
                      try {
                        api.search(query, 1)?.items
                      } catch (cancel: CancellationException) {
                        throw cancel
                      } catch (_: NotImplementedError) {
                        api.search(query)
                      } catch (_: Throwable) {
                        api.search(query)
                      }.orEmpty()
                    } ?: return@withPermit

                    val elapsedMs = (System.currentTimeMillis() - searchStarted).coerceAtLeast(0L)
                    val topItems = items.take(60)
                    val serializedItems = topItems.map { serializeSearchItem(it) }
                    summaries.add(
                      mapOf(
                        "pluginId" to pluginKey,
                        "ok" to true,
                        "elapsedMs" to elapsedMs,
                        "count" to serializedItems.size
                      )
                    )
                    try {
                      sendEvent(
                        "onSearchBatchResult",
                        mapOf(
                          "requestId" to requestId,
                          "pluginId" to pluginKey,
                          "ok" to true,
                          "elapsedMs" to elapsedMs,
                          "itemsJson" to gson.toJson(serializedItems)
                        )
                      )
                    } catch (_: Throwable) {
                      // Event bridge may detach if screen closes
                    }

                    // Filter candidate matching target type and title similarity directly inside Kotlin
                    val normQuery = query.lowercase().replace(Regex("[^a-z0-9\\p{L}]+"), " ").trim()
                    val firstHit = topItems.firstOrNull { cand ->
                      val ct = mapContentType(cand.type)
                      val typeOk = if (isMovieTarget) {
                        ct == "Movie" || ct == "Other"
                      } else {
                        ct == "TvSeries" || ct == "Anime" || ct == "Other"
                      }
                      if (!typeOk) return@firstOrNull false
                      val normName = cand.name.lowercase().replace(Regex("[^a-z0-9\\p{L}]+"), " ").trim()
                      normQuery.isNotEmpty() && (normName == normQuery || normName.contains(normQuery) || normQuery.contains(normName))
                    } ?: return@withPermit

                    val loaded = withTimeoutOrNull(8_000L) {
                      api.load(firstHit.url)
                    } ?: return@withPermit

                    val loadMap = serializeLoadResponse(loaded)
                    val loadJson = gson.toJson(loadMap)
                    val linksList = java.util.Collections.synchronizedList(mutableListOf<Map<String, Any?>>())
                    val dataUrl = (loadMap["dataUrl"] as? String).orEmpty()

                    if (isMovieTarget && dataUrl.isNotEmpty()) {
                      val seenUrls = ConcurrentHashMap.newKeySet<String>()
                      withTimeoutOrNull(8_000L) {
                        api.loadLinks(
                          data = dataUrl,
                          isCasting = false,
                          subtitleCallback = {},
                          callback = { link: ExtractorLink ->
                            val cleanUrl = link.url.trim()
                            if (cleanUrl.isNotEmpty() && seenUrls.add(cleanUrl)) {
                              val qualityLabel = Qualities.getStringByInt(link.quality).ifBlank { null }
                              linksList.add(
                                mapOf(
                                  "name" to link.name.ifBlank { link.source.ifBlank { "Kaynak" } },
                                  "source" to link.source.ifBlank { link.name.ifBlank { api.name } },
                                  "url" to cleanUrl,
                                  "quality" to qualityLabel,
                                  "isM3u8" to link.isM3u8,
                                  "headers" to link.getAllHeaders()
                                )
                              )
                            }
                          }
                        )
                      }
                    }

                    try {
                      sendEvent(
                        "onResolveResult",
                        mapOf(
                          "requestId" to requestId,
                          "pluginId" to pluginKey,
                          "searchItemJson" to gson.toJson(serializeSearchItem(firstHit)),
                          "loadResponseJson" to loadJson,
                          "linksJson" to gson.toJson(linksList.toList())
                        )
                      )
                    } catch (_: Throwable) {
                      // Event bridge may detach if screen closes
                    }
                  } catch (cancel: CancellationException) {
                    throw cancel
                  } catch (_: Throwable) {
                    // Best-effort per plugin
                  }
                }
              }
            }.awaitAll()
          }
          promise.resolve(gson.toJson(summaries.toList()))
        } catch (cancel: CancellationException) {
          promise.reject("CS3_RESOLVE_CANCELLED", "Çözümleme iptal edildi", cancel)
        } catch (err: Throwable) {
          promise.reject("CS3_RESOLVE_ERROR", formatThrowableChain(err, "Toplu çözümleme başarısız"), err)
        } finally {
          activeJobs.remove(requestId)
        }
      }
      activeJobs[requestId] = job
    }

    Function("cancelRequest") { requestId: String ->
      activeJobs.remove(requestId)?.cancel()
    }

    Function("cancelRequestsByPrefix") { prefix: String ->
      if (prefix.isNotEmpty()) {
        val keys = activeJobs.keys.filter { it.startsWith(prefix) }
        for (k in keys) {
          activeJobs.remove(k)?.cancel()
        }
      }
    }

    AsyncFunction("load") { pluginKey: String, url: String, promise: Promise ->
      scope.launch {
        try {
          val api = resolveMainApi(pluginKey)
          val loaded = withTimeoutOrNull(10_000L) {
            api.load(url)
          } ?: throw IllegalStateException("İçerik zaman aşımına uğradı veya yüklenemedi")
          promise.resolve(gson.toJson(serializeLoadResponse(loaded)))
        } catch (err: Throwable) {
          promise.reject("CS3_LOAD_ERROR", formatThrowableChain(err, "Detaylar alınamadı"), err)
        }
      }
    }

    AsyncFunction("loadLinks") { pluginKey: String, data: String, promise: Promise ->
      scope.launch {
        try {
          val api = resolveMainApi(pluginKey)
          val seenUrls = ConcurrentHashMap.newKeySet<String>()
          val links = java.util.Collections.synchronizedList(mutableListOf<Map<String, Any?>>())

          withTimeoutOrNull(9_000L) {
            api.loadLinks(
              data = data,
              isCasting = false,
              subtitleCallback = {},
              callback = { link: ExtractorLink ->
                val cleanUrl = link.url.trim()
                if (cleanUrl.isNotEmpty() && seenUrls.add(cleanUrl)) {
                  val qualityLabel = Qualities.getStringByInt(link.quality).ifBlank { null }
                  links.add(
                    mapOf(
                      "name" to link.name.ifBlank { link.source.ifBlank { "Kaynak" } },
                      "source" to link.source.ifBlank { link.name.ifBlank { api.name } },
                      "url" to cleanUrl,
                      "quality" to qualityLabel,
                      "isM3u8" to link.isM3u8,
                      "headers" to link.getAllHeaders()
                    )
                  )
                }
              }
            )
          }
          promise.resolve(gson.toJson(links.toList()))
        } catch (err: Throwable) {
          promise.reject("CS3_LINKS_ERROR", formatThrowableChain(err, "Yayın linkleri alınamadı"), err)
        }
      }
    }

    AsyncFunction("loadLinksStream") { pluginKey: String, data: String, requestId: String, promise: Promise ->
      val job = scope.launch {
        try {
          val api = resolveMainApi(pluginKey)
          val seenUrls = ConcurrentHashMap.newKeySet<String>()
          val links = java.util.Collections.synchronizedList(mutableListOf<Map<String, Any?>>())

          withTimeoutOrNull(9_000L) {
            api.loadLinks(
              data = data,
              isCasting = false,
              subtitleCallback = {},
              callback = { link: ExtractorLink ->
                val cleanUrl = link.url.trim()
                if (cleanUrl.isNotEmpty() && seenUrls.add(cleanUrl)) {
                  val qualityLabel = Qualities.getStringByInt(link.quality).ifBlank { null }
                  val entry = mapOf(
                    "name" to link.name.ifBlank { link.source.ifBlank { "Kaynak" } },
                    "source" to link.source.ifBlank { link.name.ifBlank { api.name } },
                    "url" to cleanUrl,
                    "quality" to qualityLabel,
                    "isM3u8" to link.isM3u8,
                    "headers" to link.getAllHeaders()
                  )
                  links.add(entry)
                  try {
                    sendEvent(
                      "onLinkFound",
                      mapOf(
                        "requestId" to requestId,
                        "linkJson" to gson.toJson(entry)
                      )
                    )
                  } catch (_: Throwable) {
                    // Event bridge may detach if screen closes
                  }
                }
              }
            )
          }
          promise.resolve(gson.toJson(links.toList()))
        } catch (cancel: CancellationException) {
          promise.reject("CS3_LINKS_CANCELLED", "Link araması iptal edildi", cancel)
        } catch (err: Throwable) {
          promise.reject("CS3_LINKS_ERROR", formatThrowableChain(err, "Yayın linkleri alınamadı"), err)
        } finally {
          activeJobs.remove(requestId)
        }
      }
      activeJobs[requestId] = job
    }

    AsyncFunction("removeCs3") { pluginKey: String, promise: Promise ->
      scope.launch {
        val cleanId = basePluginId(pluginKey)
        unloadBundle(cleanId)
        val dir = pluginDir(cleanId)
        if (dir.exists()) dir.deleteRecursively()
        promise.resolve(true)
      }
    }
  }

  private fun unloadBundle(cleanId: String) {
    loadedBundles.remove(cleanId)
    val dir = pluginDir(cleanId)
    val cs3Path = File(dir, "plugin.cs3").absolutePath
    PluginManager.unloadPlugin(cs3Path)
    APIHolder.allProviders.withLock {
      val toRemove = filter { it.sourcePlugin == cs3Path }
      removeAll(toRemove)
      toRemove.forEach { APIHolder.removePluginMapping(it) }
    }
    extractorApis.withLock {
      removeAll { it.sourcePlugin == cs3Path }
    }
  }

  private suspend fun resolveMainApi(pluginKey: String): MainAPI {
    val cleanId = basePluginId(pluginKey)
    val selector = providerSelector(pluginKey)
    val bundle = ensureBundleLoaded(cleanId, awaitAsyncJobs = false)
    if (bundle.apis.isEmpty()) {
      throw IllegalStateException("Bu eklenti doğrudan içerik sağlayıcısı (MainAPI) içermiyor.")
    }
    if (selector != null) {
      bundle.apis.firstOrNull { it.name.equals(selector, ignoreCase = true) }?.let { return it }
    }
    return bundle.apis.first()
  }

  private suspend fun ensureBundleLoaded(
    cleanId: String,
    awaitAsyncJobs: Boolean
  ): LoadedPluginBundle {
    loadedBundles[cleanId]?.let { return it }

      val pluginLock = pluginLocks.getOrPut(cleanId) { Mutex() }
    return pluginLock.withLock {
      loadedBundles[cleanId]?.let { return@withLock it }

      // Ensure global context references are set before any plugin init{} executes in parallel
      CloudStreamApp.context = reactContext
      CommonActivity.setActivityInstance(appContext.currentActivity)
      com.lagradost.cloudstream3.app.configureHttpCache(
        File(reactContext.cacheDir, "cs3_http_cache")
      )

      val dir = pluginDir(cleanId)
      val cs3File = File(dir, "plugin.cs3")
      val dexFiles = dir
        .listFiles { f -> f.name.startsWith("classes") && f.name.endsWith(".dex") }
        ?.sortedBy { f ->
          f.name.removePrefix("classes").removeSuffix(".dex").toIntOrNull() ?: 1
        }
        .orEmpty()

      if (dexFiles.isEmpty() && !cs3File.exists()) {
        throw IllegalStateException("Eklenti dosyası bulunamadı. Lütfen eklentiyi yeniden yükleyin.")
      }

      dexFiles.forEach { it.setReadOnly() }
      if (cs3File.exists()) cs3File.setReadOnly()

      val parentClassLoader = CloudStreamDexModule::class.java.classLoader
      val loader: ClassLoader = if (cs3File.exists()) {
        PathClassLoader(cs3File.absolutePath, parentClassLoader)
      } else {
        val dexPath = dexFiles.joinToString(File.pathSeparator) { it.absolutePath }
        val optDir = File(dir, "opt").apply { mkdirs() }
        DexClassLoader(dexPath, optDir.absolutePath, null, parentClassLoader)
      }

      val manifestFile = File(dir, "manifest.json")
      val manifestJson = if (manifestFile.exists()) JSONObject(manifestFile.readText()) else JSONObject()
      val pluginClassName = manifestJson.optString("pluginClassName", "").trim()
      val manifestName = manifestJson.optString("name", "").trim()
      val manifestVersion = manifestJson.optInt("version", 1)
      val requiresResources =
        manifestJson.optBoolean("requiresResources", false) || File(dir, ".has_resources").exists()

      if (pluginClassName.isBlank()) {
        throw IllegalStateException("manifest.json içinde pluginClassName bulunamadı")
      }

      val sourceTag = cs3File.absolutePath
      val sourceUrl = File(dir, ".source_url").takeIf { it.exists() }?.readText()?.trim()

      val clazz = try {
        loader.loadClass(pluginClassName)
      } catch (_: ClassNotFoundException) {
        if (dexFiles.isNotEmpty()) {
          val optDir = File(dir, "opt").apply { mkdirs() }
          val fallbackDex = DexClassLoader(
            dexFiles.joinToString(File.pathSeparator) { it.absolutePath },
            optDir.absolutePath,
            null,
            parentClassLoader
          )
          fallbackDex.loadClass(pluginClassName)
        } else {
          throw ClassNotFoundException(pluginClassName)
        }
      }
      val instance = clazz.getDeclaredConstructor().newInstance()
      val pluginResources = if (instance is Plugin && requiresResources && cs3File.exists()) {
        buildPluginResources(cs3File)
      } else {
        null
      }

      loadMutex.withLock {
        loadedBundles[cleanId]?.let { return@withLock it }

        CloudStreamApp.context = reactContext
        CommonActivity.setActivityInstance(appContext.currentActivity)

        APIHolder.allProviders.withLock {
          val stale = filter { it.sourcePlugin == sourceTag }
          removeAll(stale)
          stale.forEach { APIHolder.removePluginMapping(it) }
        }

        PluginManager.registerOnlinePluginData(
          PluginData(
            internalName = manifestName.ifBlank { cleanId },
            url = sourceUrl,
            isOnline = true,
            filePath = sourceTag,
            version = manifestVersion
          )
        )

        BasePlugin.currentLoadingPluginPath = sourceTag
        RepositoryManager.beginRepoCapture()
        if (awaitAsyncJobs) {
          Coroutines.beginJobTracking()
        }

        val addedRepos: List<RepositoryData>
        try {
          when (instance) {
            is Plugin -> {
              instance.filename = sourceTag
              PluginManager.plugins[sourceTag] = instance
              if (pluginResources != null) {
                instance.resources = pluginResources
              }
              instance.load(reactContext)
            }
            is BasePlugin -> {
              instance.filename = sourceTag
              PluginManager.plugins[sourceTag] = instance
              instance.load()
            }
            is MainAPI -> {
              instance.sourcePlugin = sourceTag
              APIHolder.allProviders.add(instance)
              APIHolder.addPluginMapping(instance)
            }
            else -> {
              throw IllegalStateException("Desteklenmeyen eklenti sınıfı: $pluginClassName")
            }
          }

          if (awaitAsyncJobs) {
            withTimeoutOrNull(12_000L) {
              Coroutines.awaitTrackedJobs()
            }
          }
          addedRepos = RepositoryManager.drainCapturedRepos()
        } finally {
          BasePlugin.currentLoadingPluginPath = null
        }

        val registeredApis = APIHolder.allProviders.withLock {
          filter { it.sourcePlugin == sourceTag }
        }

        val sortedApis = registeredApis.sortedWith(
          compareByDescending<MainAPI> { it.hasMainPage }
            .thenByDescending {
              manifestName.isNotBlank() && it.name.contains(manifestName, ignoreCase = true)
            }
        )

        val bundle = LoadedPluginBundle(
          apis = sortedApis,
          addedRepos = addedRepos,
          manifestName = manifestName
        )
        loadedBundles[cleanId] = bundle
        bundle
      }
    }
  }

  private fun buildPluginResources(cs3File: File): Resources? {
    return try {
      val assetManager = AssetManager::class.java.getDeclaredConstructor().newInstance()
      val addAssetPath = AssetManager::class.java.getMethod("addAssetPath", String::class.java)
      addAssetPath.invoke(assetManager, cs3File.absolutePath)
      @Suppress("DEPRECATION")
      Resources(
        assetManager,
        reactContext.resources.displayMetrics,
        reactContext.resources.configuration
      )
    } catch (_: Throwable) {
      null
    }
  }

  private fun mapContentType(type: TvType?): String {
    return when (type) {
      TvType.Movie, TvType.AnimeMovie, TvType.Documentary -> "Movie"
      TvType.TvSeries, TvType.AsianDrama, TvType.Cartoon -> "TvSeries"
      TvType.Anime, TvType.OVA -> "Anime"
      TvType.Live -> "Live"
      else -> "Other"
    }
  }

  private fun serializeSearchItem(item: SearchResponse): Map<String, Any?> {
    val year = when (item) {
      is com.lagradost.cloudstream3.MovieSearchResponse -> item.year
      is com.lagradost.cloudstream3.TvSeriesSearchResponse -> item.year
      is com.lagradost.cloudstream3.AnimeSearchResponse -> item.year
      else -> null
    }
    return mapOf(
      "name" to item.name,
      "url" to item.url,
      "type" to mapContentType(item.type),
      "posterUrl" to item.posterUrl,
      "posterHeaders" to item.posterHeaders,
      "quality" to item.quality?.name,
      "year" to year,
      "rating" to item.score?.toStringNull(0.1, 10, 1)
    )
  }

  private fun formatThrowableChain(err: Throwable, fallback: String): String {
    val parts = mutableListOf<String>()
    var cur: Throwable? = err
    var depth = 0
    while (cur != null && depth < 5) {
      val name = cur.javaClass.simpleName
      val msg = cur.message?.trim()
      if (!msg.isNullOrEmpty()) {
        parts.add("$name: $msg")
      } else {
        parts.add(name)
      }
      val suppressed = cur.suppressed.firstOrNull()
      if (suppressed != null && suppressed !== cur.cause) {
        val sName = suppressed.javaClass.simpleName
        val sMsg = suppressed.message?.trim()
        parts.add(if (!sMsg.isNullOrEmpty()) "[suppressed $sName: $sMsg]" else "[suppressed $sName]")
      }
      cur = cur.cause
      depth++
    }
    return if (parts.isNotEmpty()) parts.joinToString(" <- ") else fallback
  }

  private fun serializeEpisode(ep: Episode, fallbackIndex: Int, prefix: String?): Map<String, Any?> {
    val baseName = ep.name?.takeIf { it.isNotBlank() } ?: "Bölüm ${ep.episode ?: fallbackIndex}"
    val displayName = if (!prefix.isNullOrBlank()) "[$prefix] $baseName" else baseName
    return mapOf(
      "name" to displayName,
      "data" to ep.data,
      "season" to ep.season,
      "episode" to ep.episode,
      "posterUrl" to ep.posterUrl,
      "description" to ep.description
    )
  }

  private fun serializeLoadResponse(loaded: com.lagradost.cloudstream3.LoadResponse): Map<String, Any?> {
    val normalizedType = mapContentType(loaded.type)
    val ratingStr = loaded.score?.toStringNull(0.1, 10, 1)
    val result = mutableMapOf<String, Any?>(
      "name" to loaded.name,
      "url" to loaded.url,
      "type" to normalizedType,
      "posterUrl" to loaded.posterUrl,
      "posterHeaders" to loaded.posterHeaders,
      "backgroundPosterUrl" to loaded.backgroundPosterUrl,
      "plot" to loaded.plot,
      "year" to loaded.year,
      "rating" to ratingStr,
      "tags" to loaded.tags
    )
    when (loaded) {
      is MovieLoadResponse -> {
        result["dataUrl"] = loaded.dataUrl.ifBlank { loaded.url }
      }
      is LiveStreamLoadResponse -> {
        result["type"] = "Live"
        result["dataUrl"] = loaded.dataUrl.ifBlank { loaded.url }
      }
      is TorrentLoadResponse -> {
        result["dataUrl"] = loaded.torrent ?: loaded.magnet ?: loaded.url
      }
      is TvSeriesLoadResponse -> {
        result["episodes"] = loaded.episodes.mapIndexed { idx, ep ->
          serializeEpisode(ep, idx + 1, null)
        }
      }
      is AnimeLoadResponse -> {
        val nonEmptyEntries = loaded.episodes.entries.filter { it.value.isNotEmpty() }
        val showPrefix = nonEmptyEntries.size > 1
        val flatEpisodes = mutableListOf<Map<String, Any?>>()
        for ((status, epList) in nonEmptyEntries) {
          val prefix = if (!showPrefix) {
            null
          } else {
            when (status) {
              DubStatus.Dubbed -> "Dublaj"
              DubStatus.Subbed -> "Altyazı"
              DubStatus.None -> null
            }
          }
          epList.forEachIndexed { idx, ep ->
            flatEpisodes.add(serializeEpisode(ep, idx + 1, prefix))
          }
        }
        if (flatEpisodes.isNotEmpty()) {
          result["episodes"] = flatEpisodes
        } else {
          result["dataUrl"] = loaded.url
        }
      }
    }
    return result
  }
}
