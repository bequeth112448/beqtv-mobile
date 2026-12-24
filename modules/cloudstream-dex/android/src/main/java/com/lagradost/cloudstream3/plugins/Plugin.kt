@file:Suppress("UNUSED", "MemberVisibilityCanBePrivate")

package com.lagradost.cloudstream3.plugins

import android.content.Context
import android.content.res.AssetManager
import android.content.res.Resources
import com.fasterxml.jackson.annotation.JsonProperty
import com.lagradost.api.Log
import com.lagradost.cloudstream3.APIHolder
import com.lagradost.cloudstream3.CloudStreamApp
import com.lagradost.cloudstream3.MainAPI
import com.lagradost.cloudstream3.actions.VideoClickAction
import com.lagradost.cloudstream3.actions.VideoClickActionHolder
import com.lagradost.cloudstream3.amap
import com.lagradost.cloudstream3.app
import com.lagradost.cloudstream3.mvvm.logError
import com.lagradost.cloudstream3.mvvm.safeAsync
import com.lagradost.cloudstream3.ui.settings.extensions.REPOSITORIES_KEY
import com.lagradost.cloudstream3.ui.settings.extensions.RepositoryData
import com.lagradost.cloudstream3.utils.AppUtils
import com.lagradost.cloudstream3.utils.ExtractorApi
import com.lagradost.cloudstream3.utils.extractorApis
import dalvik.system.PathClassLoader
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.io.File
import java.io.InputStreamReader
import java.security.MessageDigest
import java.util.Collections
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

const val PLUGIN_TAG = "PluginInstance"
const val PLUGINS_KEY = "PLUGINS_KEY"
const val PLUGINS_KEY_LOCAL = "PLUGINS_KEY_LOCAL"

@Target(AnnotationTarget.CLASS)
@Retention(AnnotationRetention.RUNTIME)
annotation class CloudstreamPlugin

abstract class BasePlugin {
  companion object {
    @Volatile
    var currentLoadingPluginPath: String? = null
  }

  fun registerMainAPI(element: MainAPI) {
    Log.i(PLUGIN_TAG, "Adding ${element.name} (${element.mainUrl}) MainAPI")
    element.sourcePlugin = this.filename ?: currentLoadingPluginPath
    APIHolder.allProviders.add(element)
    APIHolder.addPluginMapping(element)
  }

  fun registerExtractorAPI(element: ExtractorApi) {
    Log.i(PLUGIN_TAG, "Adding ${element.name} (${element.mainUrl}) ExtractorApi")
    element.sourcePlugin = this.filename ?: currentLoadingPluginPath
    extractorApis.add(element)
  }

  @Throws(Throwable::class)
  open fun beforeUnload() {}

  @Throws(Throwable::class)
  open fun load() {}

  var filename: String? = null

  class Manifest {
    @JsonProperty("name")
    var name: String? = null

    @JsonProperty("pluginClassName")
    var pluginClassName: String? = null

    @JsonProperty("requiresResources")
    var requiresResources: Boolean = false

    @JsonProperty("version")
    var version: Int? = null
  }
}

abstract class Plugin : BasePlugin() {
  @Throws(Throwable::class)
  open fun load(context: Context) {
    load()
  }

  fun registerVideoClickAction(element: VideoClickAction) {
    element.sourcePlugin = this.filename ?: currentLoadingPluginPath
    VideoClickActionHolder.allVideoClickActions.add(element)
  }

  var resources: Resources? = null
  var openSettings: ((context: Context) -> Unit)? = null
}

data class Repository(
  @JsonProperty("iconUrl") val iconUrl: String? = null,
  @JsonProperty("name") val name: String = "",
  @JsonProperty("description") val description: String? = null,
  @JsonProperty("manifestVersion") val manifestVersion: Int = 1,
  @JsonProperty("pluginLists") val pluginLists: List<String> = emptyList()
)

data class SitePlugin(
  @JsonProperty("url") val url: String = "",
  @JsonProperty("status") val status: Int = 1,
  @JsonProperty("version") val version: Int = 1,
  @JsonProperty("apiVersion") val apiVersion: Int = 1,
  @JsonProperty("name") val name: String = "",
  @JsonProperty("internalName") val internalName: String = "",
  @JsonProperty("authors") val authors: List<String> = emptyList(),
  @JsonProperty("description") val description: String? = null,
  @JsonProperty("repositoryUrl") val repositoryUrl: String? = null,
  @JsonProperty("tvTypes") val tvTypes: List<String>? = null,
  @JsonProperty("language") val language: String? = null,
  @JsonProperty("iconUrl") val iconUrl: String? = null,
  @JsonProperty("fileSize") val fileSize: Long? = null,
  @JsonProperty("fileHash") val fileHash: String? = null
)

data class PluginWrapper(
  @JsonProperty("repository") val repository: Repository,
  @JsonProperty("repositoryData") val repositoryData: RepositoryData,
  @JsonProperty("plugin") val plugin: SitePlugin
)

data class PluginData(
  @JsonProperty("internalName") val internalName: String,
  @JsonProperty("url") val url: String?,
  @JsonProperty("isOnline") val isOnline: Boolean,
  @JsonProperty("filePath") val filePath: String,
  @JsonProperty("version") val version: Int
) {
  fun toSitePlugin(): SitePlugin {
    return SitePlugin(
      url = this.filePath,
      status = 1,
      version = maxOf(1, version),
      apiVersion = 1,
      name = internalName,
      internalName = internalName
    )
  }
}

object PluginManager {
  val plugins: MutableMap<String, BasePlugin> = ConcurrentHashMap()
  private val onlinePluginMap: MutableMap<String, PluginData> = ConcurrentHashMap()

  fun registerOnlinePluginData(data: PluginData) {
    onlinePluginMap[data.filePath] = data
  }

  fun unregisterOnlinePluginData(filePath: String) {
    onlinePluginMap.remove(filePath)
  }

  fun getPluginSanitizedFileName(name: String): String {
    return name.replace(Regex("[^a-zA-Z0-9._-]"), "_")
  }

  fun getPluginPath(context: Context, internalName: String, repositoryUrl: String): File {
    val folder = File(
      File(context.filesDir, RepositoryManager.ONLINE_PLUGINS_FOLDER),
      getPluginSanitizedFileName(repositoryUrl)
    )
    return File(folder, "${getPluginSanitizedFileName(internalName)}.cs3")
  }

  fun getPluginsOnline(): Array<PluginData> {
    val stored = CloudStreamApp.getKey<Array<PluginData>>(PLUGINS_KEY) ?: emptyArray()
    val merged = linkedMapOf<String, PluginData>()
    for (p in stored) merged[p.filePath] = p
    for ((k, v) in onlinePluginMap) merged[k] = v
    return merged.values.toTypedArray()
  }

  fun getPluginsLocal(): Array<PluginData> {
    return CloudStreamApp.getKey<Array<PluginData>>(PLUGINS_KEY_LOCAL) ?: emptyArray()
  }

  suspend fun loadSinglePlugin(context: Context, apiName: String): Boolean {
    val target = getPluginsOnline().firstOrNull {
      it.internalName.equals(apiName, ignoreCase = true) ||
        it.internalName.replace("provider", "", ignoreCase = true).equals(apiName, ignoreCase = true) ||
        it.filePath == apiName
    } ?: File(apiName).takeIf { it.exists() }?.let { f ->
      PluginData(f.nameWithoutExtension, null, true, f.absolutePath, 1)
    } ?: return false

    val file = File(target.filePath)
    if (!file.exists()) return false
    return try {
      file.setReadOnly()
      val loader = PathClassLoader(file.absolutePath, PluginManager::class.java.classLoader)
      val manifest = loader.getResourceAsStream("manifest.json")?.use { stream ->
        InputStreamReader(stream).use { reader ->
          AppUtils.parseJson<BasePlugin.Manifest>(reader.readText())
        }
      } ?: return false

      val className = manifest.pluginClassName ?: return false
      val clazz = loader.loadClass(className)
      val instance = clazz.getDeclaredConstructor().newInstance() as? BasePlugin ?: return false
      instance.filename = file.absolutePath
      if (manifest.requiresResources && instance is Plugin) {
        try {
          val assetManager = AssetManager::class.java.getDeclaredConstructor().newInstance()
          val addAssetPath = AssetManager::class.java.getMethod("addAssetPath", String::class.java)
          addAssetPath.invoke(assetManager, file.absolutePath)
          @Suppress("DEPRECATION")
          instance.resources = Resources(
            assetManager,
            context.resources.displayMetrics,
            context.resources.configuration
          )
        } catch (_: Throwable) {
        }
      }
      plugins[file.absolutePath] = instance
      onlinePluginMap[file.absolutePath] = target.copy(version = manifest.version ?: target.version)
      if (instance is Plugin) {
        instance.load(context)
      } else {
        instance.load()
      }
      true
    } catch (t: Throwable) {
      logError(t)
      false
    }
  }

  fun unloadPlugin(absolutePath: String) {
    val plugin = plugins.remove(absolutePath)
    onlinePluginMap.remove(absolutePath)
    try {
      plugin?.beforeUnload()
    } catch (t: Throwable) {
      logError(t)
    }
    APIHolder.allProviders.withLock {
      val toRemove = filter { it.sourcePlugin == absolutePath }
      removeAll(toRemove)
      toRemove.forEach { APIHolder.removePluginMapping(it) }
    }
    extractorApis.withLock {
      removeAll { it.sourcePlugin == absolutePath }
    }
  }

  suspend fun deleteRepositoryData(repositoryPath: String) {
    val file = File(repositoryPath)
    if (file.exists()) {
      file.listFiles()?.forEach { unloadPlugin(it.absolutePath) }
      file.deleteRecursively()
    }
  }
}

object RepositoryManager {
  const val ONLINE_PLUGINS_FOLDER = "Extensions"
  val PREBUILT_REPOSITORIES: Array<RepositoryData> = emptyArray()

  private val repoLock = Mutex()
  private val sessionAddedRepos: MutableList<RepositoryData> =
    Collections.synchronizedList(mutableListOf())

  fun beginRepoCapture() {
    sessionAddedRepos.clear()
  }

  fun drainCapturedRepos(): List<RepositoryData> {
    val copy = synchronized(sessionAddedRepos) { sessionAddedRepos.toList() }
    sessionAddedRepos.clear()
    return copy
  }

  fun sha256(file: File): String {
    val digest = MessageDigest.getInstance("SHA-256")
    file.inputStream().use { fis ->
      val buffer = ByteArray(8192)
      var read = fis.read(buffer)
      while (read != -1) {
        digest.update(buffer, 0, read)
        read = fis.read(buffer)
      }
    }
    return "sha256-" + digest.digest().joinToString("") { "%02x".format(it) }
  }

  fun convertRawGitUrl(url: String): String = url

  suspend fun parseRepoUrl(url: String): String? {
    val fixedUrl = url.trim()
    return when {
      fixedUrl.startsWith("http://") || fixedUrl.startsWith("https://") -> fixedUrl
      fixedUrl.startsWith("cloudstreamrepo://") -> {
        val stripped = fixedUrl.removePrefix("cloudstreamrepo://")
        if (stripped.startsWith("http://") || stripped.startsWith("https://")) stripped else "https://$stripped"
      }
      fixedUrl.matches(Regex("^[a-zA-Z0-9!_-]+$")) -> safeAsync {
        if (fixedUrl.startsWith("!")) {
          val resp = app.get("https://py.md/${fixedUrl.removePrefix("!")}", allowRedirects = false)
          resp.headers["Location"]?.takeIf { !it.startsWith("https://py.md/404") }
        } else {
          val resp = app.get("https://cutt.ly/$fixedUrl", allowRedirects = false)
          resp.headers["Location"]?.takeIf { !it.startsWith("https://cutt.ly/404") }
        }
      }
      else -> null
    }
  }

  suspend fun parseRepository(url: String): Repository? {
    return safeAsync {
      app.get(convertRawGitUrl(url), cacheTime = 15, cacheUnit = TimeUnit.MINUTES)
        .parsedSafe<Repository>()
    }
  }

  private suspend fun parsePlugins(pluginUrl: String): List<SitePlugin> {
    return try {
      app.get(convertRawGitUrl(pluginUrl), cacheTime = 15, cacheUnit = TimeUnit.MINUTES)
        .parsed<Array<SitePlugin>>().toList()
    } catch (t: Throwable) {
      logError(t)
      emptyList()
    }
  }

  suspend fun getRepoPlugins(repositoryData: RepositoryData): List<PluginWrapper>? {
    val repo = parseRepository(repositoryData.url) ?: return null
    return repo.pluginLists.amap { listUrl ->
      parsePlugins(listUrl).map { sitePlugin ->
        PluginWrapper(repo, repositoryData, sitePlugin)
      }
    }.flatten()
  }

  suspend fun downloadPluginToFile(
    context: Context,
    pluginUrl: String,
    file: File,
    expectedFileHash: String?
  ): File? {
    return safeAsync {
      file.parentFile?.mkdirs()
      val tempFile = File.createTempFile(file.name, ".tmp", context.cacheDir)
      val bytes = app.get(convertRawGitUrl(pluginUrl)).body.bytes()
      tempFile.writeBytes(bytes)
      if (!expectedFileHash.isNullOrBlank()) {
        val actualHash = sha256(tempFile)
        if (actualHash != expectedFileHash) {
          tempFile.delete()
          throw IllegalStateException("Hash mismatch for ${file.name}")
        }
      }
      tempFile.copyTo(file, overwrite = true)
      tempFile.delete()
      file.setReadOnly()
      PluginManager.registerOnlinePluginData(
        PluginData(
          internalName = file.nameWithoutExtension,
          url = pluginUrl,
          isOnline = true,
          filePath = file.absolutePath,
          version = 1
        )
      )
      file
    }
  }

  fun getRepositories(): Array<RepositoryData> {
    return CloudStreamApp.getKey<Array<RepositoryData>>(REPOSITORIES_KEY) ?: emptyArray()
  }

  suspend fun addRepository(repository: RepositoryData) {
    repoLock.withLock {
      var currentRepos = getRepositories()
      val index = currentRepos.indexOfFirst { it.url == repository.url }
      if (index == -1) {
        currentRepos += repository
      } else {
        currentRepos[index] = repository
      }
      CloudStreamApp.setKey(REPOSITORIES_KEY, currentRepos)
      sessionAddedRepos.add(repository)
    }
  }

  suspend fun removeRepository(context: Context, repository: RepositoryData) {
    repoLock.withLock {
      val currentRepos = getRepositories()
      val newRepos = currentRepos.filter { it.url != repository.url }.toTypedArray()
      CloudStreamApp.setKey(REPOSITORIES_KEY, newRepos)
    }
  }
}
