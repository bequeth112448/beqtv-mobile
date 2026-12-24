@file:Suppress("UNUSED", "MemberVisibilityCanBePrivate")

package com.lagradost.cloudstream3

import android.app.Activity
import android.app.Application
import android.content.Context
import com.lagradost.cloudstream3.utils.AppUtils
import com.lagradost.cloudstream3.utils.DataStore
import com.lagradost.cloudstream3.utils.Event
import com.lagradost.nicehttp.Requests
import com.lagradost.nicehttp.ResponseParser
import java.lang.ref.WeakReference
import kotlin.reflect.KClass

private val jsonResponseParser = object : ResponseParser {
  override fun <T : Any> parse(text: String, kClass: KClass<T>): T {
    return AppUtils.parseJson(text, kClass)
  }

  override fun <T : Any> parseSafe(text: String, kClass: KClass<T>): T? {
    return try {
      parse(text, kClass)
    } catch (_: Throwable) {
      null
    }
  }

  override fun writeValueAsString(obj: Any): String {
    return with(AppUtils) { obj.toJson() }
  }
}

var app: Requests = Requests(responseParser = jsonResponseParser).apply {
  defaultHeaders = mapOf("user-agent" to USER_AGENT)
}

var insecureApp: Requests = Requests(responseParser = jsonResponseParser).apply {
  defaultHeaders = mapOf("user-agent" to USER_AGENT)
}

class MainActivity {
  companion object {
    val reloadHomeEvent = Event<Boolean>()
    val afterPluginsLoadedEvent = Event<Boolean>()
    val bookmarksUpdatedEvent = Event<Boolean>()
    val reloadLibraryEvent = Event<Boolean>()
  }
}

class CloudStreamApp : Application() {
  companion object {
    private var contextRef: WeakReference<Context>? = null

    var context: Context?
      get() = contextRef?.get()
      set(value) {
        contextRef = if (value != null) WeakReference(value.applicationContext ?: value) else null
      }

    private val memoryStore = java.util.concurrent.ConcurrentHashMap<String, Any?>()

    fun <T> setKey(path: String, value: T) {
      memoryStore[path] = value
      val ctx = context ?: return
      DataStore.setKeyRaw(ctx, path, value)
    }

    fun <T> setKey(folder: String, path: String, value: T) {
      setKey("$folder/$path", value)
    }

    fun <T : Any> getKeyClass(path: String, valueType: Class<T>): T? {
      val mem = memoryStore[path]
      if (mem != null && valueType.isInstance(mem)) {
        @Suppress("UNCHECKED_CAST")
        return mem as T
      }
      val ctx = context ?: return null
      return DataStore.getKeyRaw(ctx, path, valueType)
    }

    inline fun <reified T : Any> getKey(path: String): T? {
      return getKeyClass(path, T::class.java)
    }

    inline fun <reified T : Any> getKey(path: String, defVal: T?): T? {
      return getKey<T>(path) ?: defVal
    }

    inline fun <reified T : Any> getKey(folder: String, path: String): T? {
      return getKey<T>("$folder/$path")
    }

    inline fun <reified T : Any> getKey(folder: String, path: String, defVal: T?): T? {
      return getKey<T>("$folder/$path") ?: defVal
    }

    fun removeKey(path: String) {
      memoryStore.remove(path)
      val ctx = context ?: return
      DataStore.removeKey(ctx, path)
    }

    fun removeKey(folder: String, path: String) {
      removeKey("$folder/$path")
    }
  }
}

object CommonActivity {
  private var activityRef: WeakReference<Activity>? = null

  var activity: Activity?
    get() = activityRef?.get()
    private set(value) {
      activityRef = if (value != null) WeakReference(value) else null
    }

  fun setActivityInstance(newActivity: Activity?) {
    activity = newActivity
  }

  fun showToast(message: String?, duration: Int? = null) {
    // No-op in headless/React Native bridge mode
  }
}
