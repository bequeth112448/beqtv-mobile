@file:Suppress("UNUSED", "MemberVisibilityCanBePrivate")

package com.lagradost.cloudstream3.plugins

import android.content.Context
import android.content.res.Resources
import com.fasterxml.jackson.annotation.JsonProperty
import com.lagradost.api.Log
import com.lagradost.cloudstream3.APIHolder
import com.lagradost.cloudstream3.CloudStreamApp
import com.lagradost.cloudstream3.MainAPI
import com.lagradost.cloudstream3.actions.VideoClickAction
import com.lagradost.cloudstream3.actions.VideoClickActionHolder
import com.lagradost.cloudstream3.app
import com.lagradost.cloudstream3.mvvm.safeAsync
import com.lagradost.cloudstream3.ui.settings.extensions.REPOSITORIES_KEY
import com.lagradost.cloudstream3.ui.settings.extensions.RepositoryData
import com.lagradost.cloudstream3.utils.ExtractorApi
import com.lagradost.cloudstream3.utils.extractorApis
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import java.io.File
import java.security.MessageDigest
import java.util.Collections
import java.util.concurrent.TimeUnit

const val PLUGIN_TAG = "PluginInstance"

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
