@file:Suppress("UNUSED", "MemberVisibilityCanBePrivate")

package com.lagradost.cloudstream3.utils

import android.content.Context
import android.content.SharedPreferences
import android.os.Handler
import android.os.Looper
import com.fasterxml.jackson.module.kotlin.readValue
import com.lagradost.cloudstream3.app
import com.lagradost.cloudstream3.json
import com.lagradost.cloudstream3.mapper
import com.lagradost.cloudstream3.mvvm.launchSafe
import com.lagradost.cloudstream3.mvvm.logError
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.joinAll
import kotlinx.coroutines.withContext
import kotlinx.serialization.InternalSerializationApi
import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerializationException
import kotlinx.serialization.serializer
import kotlinx.serialization.serializerOrNull
import java.net.URLDecoder
import java.net.URLEncoder
import java.util.Collections
import java.util.concurrent.CopyOnWriteArrayList
import kotlin.math.pow
import kotlin.reflect.KClass

open class AtomicList<T>(
  protected val internalList: MutableList<T> = mutableListOf()
) : List<T> {
  protected val lock = Any()

  fun <R> withLock(block: MutableList<T>.() -> R): R = synchronized(lock) {
    internalList.block()
  }

  override val size: Int get() = synchronized(lock) { internalList.size }
  override fun contains(element: T): Boolean = synchronized(lock) { internalList.contains(element) }
  override fun containsAll(elements: Collection<T>): Boolean = synchronized(lock) { internalList.containsAll(elements) }
  override fun get(index: Int): T = synchronized(lock) { internalList[index] }
  override fun indexOf(element: T): Int = synchronized(lock) { internalList.indexOf(element) }
  override fun isEmpty(): Boolean = synchronized(lock) { internalList.isEmpty() }
  override fun iterator(): Iterator<T> = synchronized(lock) { internalList.toList().iterator() }
  override fun lastIndexOf(element: T): Int = synchronized(lock) { internalList.lastIndexOf(element) }
  override fun listIterator(): ListIterator<T> = synchronized(lock) { internalList.toList().listIterator() }
  override fun listIterator(index: Int): ListIterator<T> = synchronized(lock) { internalList.toList().listIterator(index) }
  override fun subList(fromIndex: Int, toIndex: Int): List<T> = synchronized(lock) { internalList.subList(fromIndex, toIndex).toList() }

  operator fun plus(element: T): AtomicMutableList<T> = synchronized(lock) {
    AtomicMutableList((internalList + element).toMutableList())
  }

  fun filter(predicate: (T) -> Boolean): AtomicMutableList<T> = synchronized(lock) {
    AtomicMutableList(internalList.filter(predicate).toMutableList())
  }
}

class AtomicMutableList<T>(
  list: MutableList<T> = mutableListOf()
) : AtomicList<T>(list), MutableList<T> {
  override fun add(element: T): Boolean = synchronized(lock) { internalList.add(element) }
  override fun add(index: Int, element: T) = synchronized(lock) { internalList.add(index, element) }
  override fun addAll(index: Int, elements: Collection<T>): Boolean = synchronized(lock) { internalList.addAll(index, elements) }
  override fun addAll(elements: Collection<T>): Boolean = synchronized(lock) { internalList.addAll(elements) }
  override fun clear() = synchronized(lock) { internalList.clear() }
  override fun iterator(): MutableIterator<T> = synchronized(lock) { internalList.toMutableList().iterator() }
  override fun listIterator(): MutableListIterator<T> = synchronized(lock) { internalList.toMutableList().listIterator() }
  override fun listIterator(index: Int): MutableListIterator<T> = synchronized(lock) { internalList.toMutableList().listIterator(index) }
  override fun remove(element: T): Boolean = synchronized(lock) { internalList.remove(element) }
  override fun removeAll(elements: Collection<T>): Boolean = synchronized(lock) { internalList.removeAll(elements) }
  override fun removeAt(index: Int): T = synchronized(lock) { internalList.removeAt(index) }
  override fun retainAll(elements: Collection<T>): Boolean = synchronized(lock) { internalList.retainAll(elements) }
  override fun set(index: Int, element: T): T = synchronized(lock) { internalList.set(index, element) }
  override fun subList(fromIndex: Int, toIndex: Int): MutableList<T> = synchronized(lock) { internalList.subList(fromIndex, toIndex) }
}

class Event<T> {
  private val observers = CopyOnWriteArrayList<(T) -> Unit>()

  val size: Int get() = observers.size

  operator fun plusAssign(observer: (T) -> Unit) {
    observers.add(observer)
  }

  operator fun minusAssign(observer: (T) -> Unit) {
    observers.remove(observer)
  }

  operator fun invoke(value: T) {
    for (obs in observers) {
      try {
        obs(value)
      } catch (t: Throwable) {
        logError(t)
      }
    }
  }
}

sealed class UiText {
  data class DynamicString(val value: String) : UiText()
  class StringResource(val resId: Int, vararg val args: Any) : UiText()

  fun asString(context: Context? = null): String {
    return when (this) {
      is DynamicString -> value
      is StringResource -> try {
        context?.getString(resId, *args) ?: resId.toString()
      } catch (_: Throwable) {
        resId.toString()
      }
    }
  }

  override fun toString(): String = asString(null)
}

fun txt(value: String): UiText = UiText.DynamicString(value)
fun txt(resId: Int, vararg args: Any): UiText = UiText.StringResource(resId, *args)

@OptIn(InternalSerializationApi::class)
object AppUtils {
  fun Any.toJson(): String {
    if (this is String) return this
    return toJsonLiteral()
  }

  fun Any.toJsonLiteral(): String {
    val serializer = runCatching { this::class.serializerOrNull() }.getOrNull()
      ?: runCatching { json.serializersModule.getContextual(this::class) }.getOrNull()
    if (serializer != null) {
      try {
        @Suppress("UNCHECKED_CAST")
        return json.encodeToString(serializer as KSerializer<Any>, this)
      } catch (_: Throwable) {
      }
    }
    return mapper.writeValueAsString(this)
  }

  fun <T : Any> parseJson(value: String, kClass: KClass<T>): T {
    val serializer = runCatching { kClass.serializerOrNull() }.getOrNull()
      ?: runCatching { json.serializersModule.getContextual(kClass) }.getOrNull()
    if (serializer != null) {
      try {
        return json.decodeFromString(serializer, value)
      } catch (_: SerializationException) {
      } catch (_: Throwable) {
      }
    }
    return mapper.readValue(value, kClass.java)
  }

  inline fun <reified T : Any> parseJson(value: String): T {
    val serializer = runCatching { serializer<T>() }
      .recoverCatching { json.serializersModule.getContextual(T::class) }
      .getOrNull()
    if (serializer != null) {
      try {
        return json.decodeFromString(serializer, value)
      } catch (_: Throwable) {
      }
    }
    return mapper.readValue(value)
  }

  inline fun <reified T : Any> tryParseJson(value: String?): T? {
    if (value.isNullOrBlank()) return null
    return try {
      parseJson<T>(value)
    } catch (_: Throwable) {
      null
    }
  }
}

object Coroutines {
  @Volatile
  private var trackingEnabled = false
  private val trackedJobs: MutableList<Job> = Collections.synchronizedList(mutableListOf())

  fun beginJobTracking() {
    trackedJobs.clear()
    trackingEnabled = true
  }

  suspend fun awaitTrackedJobs() {
    trackingEnabled = false
    val snapshot = synchronized(trackedJobs) { trackedJobs.toList() }
    trackedJobs.clear()
    if (snapshot.isNotEmpty()) {
      snapshot.joinAll()
    }
  }

  private fun track(job: Job): Job {
    if (trackingEnabled) {
      trackedJobs.add(job)
    }
    return job
  }

  fun <T> T.main(work: suspend ((T) -> Unit)): Job {
    val value = this
    return track(CoroutineScope(Dispatchers.Main).launchSafe { work(value) })
  }

  fun <T> T.ioSafe(work: suspend (CoroutineScope.(T) -> Unit)): Job {
    val value = this
    return track(CoroutineScope(Dispatchers.IO).launchSafe { work(value) })
  }

  suspend fun <T, V> V.ioWorkSafe(work: suspend (CoroutineScope.(V) -> T)): T? {
    val value = this
    return withContext(Dispatchers.IO) {
      try {
        work(value)
      } catch (e: Exception) {
        logError(e)
        null
      }
    }
  }

  suspend fun <T, V> V.ioWork(work: suspend (CoroutineScope.(V) -> T)): T {
    val value = this
    return withContext(Dispatchers.IO) { work(value) }
  }

  suspend fun <T, V> V.mainWork(work: suspend (CoroutineScope.(V) -> T)): T {
    val value = this
    return withContext(Dispatchers.Main) { work(value) }
  }

  fun runOnMainThread(work: (() -> Unit)) {
    val mainLooper = Looper.getMainLooper()
    if (Looper.myLooper() == mainLooper) {
      work()
    } else {
      Handler(mainLooper).post(work)
    }
  }

  fun <T> atomicListOf(vararg items: T): AtomicMutableList<T> {
    return AtomicMutableList(items.toMutableList())
  }

  fun <T> threadSafeListOf(vararg items: T): MutableList<T> = atomicListOf(*items)
}

object DataStore {
  private const val PREFS_NAME = "cloudstream_dex_prefs"

  fun Context.getSharedPrefs(): SharedPreferences {
    return getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
  }

  fun Context.getDefaultSharedPrefs(): SharedPreferences {
    return try {
      androidx.preference.PreferenceManager.getDefaultSharedPreferences(this)
    } catch (_: Throwable) {
      getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    }
  }

  fun setKeyRaw(context: Context, path: String, value: Any?) {
    try {
      val editor = context.getSharedPrefs().edit()
      when (value) {
        null -> editor.remove(path)
        is String -> editor.putString(path, value)
        is Boolean -> editor.putBoolean(path, value)
        is Int -> editor.putInt(path, value)
        is Long -> editor.putLong(path, value)
        is Float -> editor.putFloat(path, value)
        else -> editor.putString(path, with(AppUtils) { value.toJsonLiteral() })
      }
      editor.apply()
    } catch (t: Throwable) {
      logError(t)
    }
  }

  fun <T : Any> getKeyRaw(context: Context, path: String, valueType: Class<T>): T? {
    return try {
      val prefs = context.getSharedPrefs()
      if (!prefs.contains(path)) return null
      @Suppress("UNCHECKED_CAST")
      when (valueType) {
        String::class.java -> prefs.getString(path, null) as T?
        java.lang.Boolean::class.java, Boolean::class.java -> prefs.getBoolean(path, false) as T
        java.lang.Integer::class.java, Int::class.java -> prefs.getInt(path, 0) as T
        java.lang.Long::class.java, Long::class.java -> prefs.getLong(path, 0L) as T
        java.lang.Float::class.java, Float::class.java -> prefs.getFloat(path, 0f) as T
        else -> {
          val raw = prefs.getString(path, null) ?: return null
          AppUtils.parseJson(raw, valueType.kotlin)
        }
      }
    } catch (_: Throwable) {
      null
    }
  }

  fun removeKey(context: Context, path: String) {
    try {
      context.getSharedPrefs().edit().remove(path).apply()
    } catch (_: Throwable) {
    }
  }
}

object StringUtils {
  fun String.decodeUrl(): String {
    return try {
      URLDecoder.decode(this, "UTF-8")
    } catch (_: Throwable) {
      this
    }
  }

  fun String.encodeUrl(): String {
    return try {
      URLEncoder.encode(this, "UTF-8")
    } catch (_: Throwable) {
      this
    }
  }

  fun String.encodeUri(): String = encodeUrl()
  fun String.decodeUri(): String = decodeUrl()
}

object SubtitleHelper {
  fun fromCodeToLangTagIETF(code: String?): String? = code?.lowercase()
  fun fromLanguageToTagIETF(lang: String?, looseCheck: Boolean = true): String? = lang?.lowercase()
}

class JsUnpacker(private val packedJS: String?) {
  fun detect(): Boolean {
    val js = packedJS?.replace(" ", "") ?: return false
    return Regex("eval\\(function\\(p,a,c,k,e,[rd]").containsMatchIn(js)
  }

  fun unpack(): String? {
    val js = packedJS ?: return null
    try {
      val match = Regex(
        """(?s)\}\s*\('(.*)',\s*(.*?),\s*(\d+),\s*'(.*?)'\.split\('\|'\)"""
      ).find(js)
      if (match != null && match.groupValues.size == 5) {
        val payload = match.groupValues[1].replace("\\'", "'")
        val radix = match.groupValues[2].toIntOrNull() ?: 36
        val count = match.groupValues[3].toIntOrNull() ?: 0
        val symtab = match.groupValues[4].split("|").toTypedArray()
        if (symtab.size < count) return null

        val unbase = Unbase(radix)
        val wordRegex = Regex("""\b[a-zA-Z0-9_]+\b""")
        val decoded = StringBuilder(payload)
        var replaceOffset = 0
        wordRegex.findAll(payload).forEach { wordMatch ->
          val word = wordMatch.value
          val x = unbase.unbase(word)
          val value = if (x in symtab.indices) symtab[x] else null
          if (!value.isNullOrEmpty()) {
            decoded.setRange(
              wordMatch.range.first + replaceOffset,
              wordMatch.range.last + 1 + replaceOffset,
              value
            )
            replaceOffset += value.length - word.length
          }
        }
        return decoded.toString()
      }
    } catch (e: Exception) {
      logError(e)
    }
    return null
  }

  private inner class Unbase(private val radix: Int) {
    private val alphabet62 = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
    private val alphabet95 =
      " !\"#$%&\\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\\\]^_`abcdefghijklmnopqrstuvwxyz{|}~"
    private var alphabet: String? = null
    private var dictionary: HashMap<String, Int>? = null

    init {
      if (radix > 36) {
        alphabet = when {
          radix < 62 -> alphabet62.substring(0, radix)
          radix in 63..94 -> alphabet95.substring(0, radix)
          radix == 62 -> alphabet62
          radix == 95 -> alphabet95
          else -> alphabet62
        }
        dictionary = HashMap(95)
        val alpha = alphabet!!
        for (i in alpha.indices) {
          dictionary!![alpha.substring(i, i + 1)] = i
        }
      }
    }

    fun unbase(str: String): Int {
      return try {
        if (alphabet == null) {
          str.toInt(radix)
        } else {
          var ret = 0
          val tmp = str.reversed()
          for (i in tmp.indices) {
            val digit = dictionary?.get(tmp.substring(i, i + 1)) ?: 0
            ret += (radix.toDouble().pow(i.toDouble()) * digit).toInt()
          }
          ret
        }
      } catch (_: Throwable) {
        -1
      }
    }
  }
}

class M3u8Helper {
  companion object {
    private val qualityRegex =
      Regex("""#EXT-X-STREAM-INF:[^\n]*?RESOLUTION=\d+x(\d+)[^\n]*\n([^\s#]+)""")

    suspend fun generateM3u8(
      source: String,
      streamUrl: String,
      referer: String,
      quality: Int? = null,
      headers: Map<String, String> = mapOf(),
      name: String = source
    ): List<ExtractorLink> {
      val results = mutableListOf<ExtractorLink>()
      try {
        val allHeaders = if (referer.isNotBlank() && headers.keys.none { it.equals("referer", true) }) {
          headers + mapOf("Referer" to referer)
        } else {
          headers
        }
        val body = app.get(streamUrl, headers = allHeaders, referer = referer).text
        if (body.contains("#EXT-X-STREAM-INF")) {
          val parent = streamUrl.substringBeforeLast('/')
          for (m in qualityRegex.findAll(body)) {
            val h = m.groupValues[1].toIntOrNull() ?: quality ?: Qualities.Unknown.value
            val rawTarget = m.groupValues[2].trim()
            val resolved = when {
              rawTarget.startsWith("http://") || rawTarget.startsWith("https://") -> rawTarget
              rawTarget.startsWith("//") -> "https:$rawTarget"
              rawTarget.startsWith("/") -> {
                val uri = java.net.URI(streamUrl)
                "${uri.scheme}://${uri.authority}$rawTarget"
              }
              else -> "$parent/$rawTarget"
            }
            results.add(
              newExtractorLink(source, name, resolved, ExtractorLinkType.M3U8) {
                this.referer = referer
                this.quality = h
                this.headers = headers
              }
            )
          }
        }
      } catch (t: Throwable) {
        logError(t)
      }

      if (results.isEmpty()) {
        results.add(
          newExtractorLink(source, name, streamUrl, ExtractorLinkType.M3U8) {
            this.referer = referer
            this.quality = quality ?: Qualities.Unknown.value
            this.headers = headers
          }
        )
      }
      return results
    }
  }

  data class M3u8Stream(
    val streamUrl: String,
    val quality: Int? = null,
    val headers: Map<String, String> = mapOf()
  )

  suspend fun m3u8Generation(m3u8: M3u8Stream, returnThis: Boolean? = true): List<M3u8Stream> {
    val links = generateM3u8(
      source = "HLS",
      streamUrl = m3u8.streamUrl,
      referer = m3u8.headers["Referer"] ?: m3u8.headers["referer"].orEmpty(),
      quality = m3u8.quality,
      headers = m3u8.headers
    )
    return links.map { M3u8Stream(it.url, it.quality, it.headers) }
  }
}
