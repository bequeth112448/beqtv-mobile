@file:Suppress("UNUSED", "MemberVisibilityCanBePrivate")

package com.lagradost.cloudstream3.utils

import com.fasterxml.jackson.annotation.JsonIgnore
import com.lagradost.cloudstream3.AudioFile
import com.lagradost.cloudstream3.IDownloadableMinimum
import com.lagradost.cloudstream3.SubtitleFile
import com.lagradost.cloudstream3.USER_AGENT
import com.lagradost.cloudstream3.app
import com.lagradost.cloudstream3.extractors.BuiltInExtractors
import com.lagradost.cloudstream3.mvvm.logError
import com.lagradost.cloudstream3.newSubtitleFile
import com.lagradost.cloudstream3.utils.Coroutines.atomicListOf
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.ensureActive
import java.net.URI
import java.util.UUID
import kotlin.coroutines.cancellation.CancellationException

data class PlayListItem(
  val url: String,
  val durationUs: Long
)

fun Long.toUs(): Long = this * 1_000_000L

enum class ExtractorLinkType {
  VIDEO,
  M3U8,
  DASH,
  TORRENT,
  MAGNET;

  @JsonIgnore
  fun getMimeType(): String = when (this) {
    VIDEO -> "video/mp4"
    M3U8 -> "application/x-mpegURL"
    DASH -> "application/dash+xml"
    TORRENT -> "application/x-bittorrent"
    MAGNET -> "application/x-bittorrent"
  }
}

internal fun inferTypeFromUrl(url: String): ExtractorLinkType {
  val lower = url.substringBefore('?').substringBefore('#').lowercase()
  return when {
    lower.endsWith(".m3u8") || url.lowercase().contains(".m3u8") -> ExtractorLinkType.M3U8
    lower.endsWith(".mpd") -> ExtractorLinkType.DASH
    lower.endsWith(".torrent") -> ExtractorLinkType.TORRENT
    url.startsWith("magnet:") -> ExtractorLinkType.MAGNET
    else -> ExtractorLinkType.VIDEO
  }
}

val INFER_TYPE: ExtractorLinkType? = null

open class ExtractorLink(
  open val source: String,
  open val name: String,
  override val url: String,
  override var referer: String = "",
  open var quality: Int = Qualities.Unknown.value,
  override var headers: Map<String, String> = mapOf(),
  open var extractorData: String? = null,
  open var type: ExtractorLinkType = inferTypeFromUrl(url),
  open var audioTracks: List<AudioFile> = emptyList()
) : IDownloadableMinimum {

  @get:JsonIgnore
  val isM3u8: Boolean
    get() = type == ExtractorLinkType.M3U8

  @get:JsonIgnore
  val isDash: Boolean
    get() = type == ExtractorLinkType.DASH

  @JsonIgnore
  fun getAllHeaders(): Map<String, String> {
    if (referer.isBlank()) return headers
    if (headers.keys.none { it.equals("referer", ignoreCase = true) }) {
      return headers + mapOf("Referer" to referer)
    }
    return headers
  }

  constructor(
    source: String,
    name: String,
    url: String,
    referer: String? = null,
    quality: Int? = null,
    type: ExtractorLinkType? = INFER_TYPE,
    headers: Map<String, String> = mapOf(),
    extractorData: String? = null
  ) : this(
    source = source,
    name = name,
    url = url,
    referer = referer ?: "",
    quality = quality ?: Qualities.Unknown.value,
    headers = headers,
    extractorData = extractorData,
    type = type ?: inferTypeFromUrl(url)
  )

  constructor(
    source: String,
    name: String,
    url: String,
    referer: String,
    quality: Int,
    type: ExtractorLinkType?,
    headers: Map<String, String> = mapOf(),
    extractorData: String? = null
  ) : this(
    source = source,
    name = name,
    url = url,
    referer = referer,
    quality = quality,
    headers = headers,
    extractorData = extractorData,
    type = type ?: inferTypeFromUrl(url)
  )

  constructor(
    source: String,
    name: String,
    url: String,
    referer: String,
    quality: Int,
    isM3u8: Boolean = false,
    headers: Map<String, String> = mapOf(),
    extractorData: String? = null
  ) : this(source, name, url, referer, quality, isM3u8, headers, extractorData, false)

  constructor(
    source: String,
    name: String,
    url: String,
    referer: String,
    quality: Int,
    isM3u8: Boolean = false,
    headers: Map<String, String> = mapOf(),
    extractorData: String? = null,
    isDash: Boolean
  ) : this(
    source = source,
    name = name,
    url = url,
    referer = referer,
    quality = quality,
    headers = headers,
    extractorData = extractorData,
    type = when {
      isDash -> ExtractorLinkType.DASH
      isM3u8 -> ExtractorLinkType.M3U8
      else -> ExtractorLinkType.VIDEO
    }
  )
}

data class ExtractorLinkPlayList(
  override val source: String,
  override val name: String,
  val playlist: List<PlayListItem>,
  override var referer: String,
  override var quality: Int,
  override var headers: Map<String, String> = mapOf(),
  override var extractorData: String? = null,
  override var type: ExtractorLinkType,
  override var audioTracks: List<AudioFile> = emptyList()
) : ExtractorLink(source, name, "", referer, quality, headers, extractorData, type, audioTracks)

open class DrmExtractorLink(
  override val source: String,
  override val name: String,
  override val url: String,
  override var referer: String = "",
  override var quality: Int = Qualities.Unknown.value,
  override var headers: Map<String, String> = mapOf(),
  override var extractorData: String? = null,
  override var type: ExtractorLinkType = inferTypeFromUrl(url),
  open var kid: String? = null,
  open var key: String? = null,
  open var uuid: UUID = UUID(0L, 0L),
  open var kty: String? = "oct",
  open var keyRequestParameters: HashMap<String, String> = hashMapOf(),
  open var licenseUrl: String? = null,
  override var audioTracks: List<AudioFile> = emptyList()
) : ExtractorLink(source, name, url, referer, quality, headers, extractorData, type, audioTracks)

suspend fun newExtractorLink(
  source: String,
  name: String,
  url: String,
  type: ExtractorLinkType? = null,
  initializer: suspend ExtractorLink.() -> Unit = {}
): ExtractorLink {
  val builder = ExtractorLink(
    source = source,
    name = name,
    url = url,
    referer = "",
    quality = Qualities.Unknown.value,
    headers = mapOf(),
    extractorData = null,
    type = type ?: inferTypeFromUrl(url)
  )
  builder.initializer()
  return builder
}

enum class Qualities(var value: Int, val defaultPriority: Int) {
  Unknown(400, 4),
  P144(144, 0),
  P240(240, 2),
  P360(360, 3),
  P480(480, 4),
  P720(720, 5),
  P1080(1080, 6),
  P1440(1440, 7),
  P2160(2160, 8);

  companion object {
    fun getStringByInt(qual: Int?): String = when (qual) {
      0 -> "Auto"
      Unknown.value, null -> ""
      P2160.value -> "4K"
      else -> "${qual}p"
    }

    fun getStringByIntFull(quality: Int): String = when (quality) {
      0 -> "Auto"
      Unknown.value -> "Unknown"
      P2160.value -> "4K"
      else -> "${quality}p"
    }
  }
}

fun getQualityFromName(qualityName: String?): Int {
  if (qualityName == null) return Qualities.Unknown.value
  val match = qualityName.lowercase().replace("p", "").trim()
  return when (match) {
    "4k", "uhd" -> Qualities.P2160.value
    "fhd" -> Qualities.P1080.value
    "hd" -> Qualities.P720.value
    "sd" -> Qualities.P480.value
    else -> match.filter { it.isDigit() }.toIntOrNull() ?: Qualities.Unknown.value
  }
}

private val packedRegex = Regex("""eval\(function\(p,a,c,k,e,.*\)\)""")

fun getPacked(string: String): String? = packedRegex.find(string)?.value

fun getAndUnpack(string: String): String {
  val packedText = getPacked(string)
  return JsUnpacker(packedText).unpack() ?: string
}

fun httpsify(url: String): String {
  return if (url.startsWith("//")) "https:$url" else url
}

val schemaStripRegex = Regex("""^(https?:|)//(www\.|)""")

fun ExtractorApi.fixUrl(url: String): String {
  if (url.startsWith("http") || url.startsWith("{\"")) return url
  if (url.isEmpty()) return ""
  return if (url.startsWith("//")) {
    "https:$url"
  } else if (url.startsWith('/')) {
    mainUrl.trimEnd('/') + url
  } else {
    "${mainUrl.trimEnd('/')}/$url"
  }
}

abstract class ExtractorApi {
  abstract val name: String
  abstract val mainUrl: String
  abstract val requiresReferer: Boolean
  var sourcePlugin: String? = null

  open suspend fun getUrl(
    url: String,
    referer: String? = null,
    subtitleCallback: (SubtitleFile) -> Unit,
    callback: (ExtractorLink) -> Unit
  ) {
    getUrl(url, referer)?.forEach(callback)
  }

  suspend fun getSafeUrl(
    url: String,
    referer: String? = null,
    subtitleCallback: (SubtitleFile) -> Unit,
    callback: (ExtractorLink) -> Unit
  ) {
    try {
      getUrl(url, referer, subtitleCallback, callback)
    } catch (e: Throwable) {
      if (e is CancellationException) throw e
      logError(e)
    }
  }

  open suspend fun getUrl(url: String, referer: String? = null): List<ExtractorLink>? {
    return emptyList()
  }

  open fun getExtractorUrl(id: String): String = id
}

val extractorApis: AtomicMutableList<ExtractorApi> = atomicListOf(
  *BuiltInExtractors.defaultExtractors().toTypedArray()
)

suspend fun loadExtractor(
  url: String,
  subtitleCallback: (SubtitleFile) -> Unit,
  callback: (ExtractorLink) -> Unit
): Boolean = loadExtractor(url = url, referer = null, subtitleCallback = subtitleCallback, callback = callback)

@Throws(CancellationException::class)
suspend fun loadExtractor(
  url: String,
  referer: String? = null,
  subtitleCallback: (SubtitleFile) -> Unit,
  callback: (ExtractorLink) -> Unit
): Boolean {
  coroutineScope { ensureActive() }
  val currentUrl = httpsify(url.trim())
  if (currentUrl.isBlank()) return false

  val lowerClean = currentUrl.substringBefore('?').substringBefore('#').lowercase()
  if (lowerClean.endsWith(".m3u8") || lowerClean.endsWith(".mp4") || lowerClean.endsWith(".mkv")) {
    val hostLabel = runCatching { URI(currentUrl).host ?: "Direct" }.getOrDefault("Direct")
    callback(
      newExtractorLink(hostLabel, hostLabel, currentUrl) {
        this.referer = referer.orEmpty()
      }
    )
    return true
  }

  val compareUrl = currentUrl.lowercase().replace(schemaStripRegex, "")
  val snapshot = extractorApis.withLock { toList() }

  for (index in snapshot.lastIndex downTo 0) {
    val extractor = snapshot[index]
    val extMain = extractor.mainUrl.lowercase().replace(schemaStripRegex, "").trimEnd('/')
    if (extMain.isNotEmpty() && compareUrl.startsWith(extMain)) {
      var emitted = false
      try {
        extractor.getUrl(currentUrl, referer, subtitleCallback) { link ->
          emitted = true
          callback(link)
        }
      } catch (e: Throwable) {
        if (e is CancellationException) throw e
        logError(e)
      }
      if (emitted) return true
    }
  }

  // Fallback: match by domain root name (mirror domains like vidmoly.to / vidmoly.me / filelions.*)
  val targetHostRoot = runCatching {
    URI(currentUrl).host?.lowercase()?.removePrefix("www.")?.substringBefore('.')
  }.getOrNull()
  if (!targetHostRoot.isNullOrBlank() && targetHostRoot.length >= 4) {
    for (index in snapshot.lastIndex downTo 0) {
      val extractor = snapshot[index]
      val extHostRoot = runCatching {
        URI(extractor.mainUrl).host?.lowercase()?.removePrefix("www.")?.substringBefore('.')
      }.getOrNull()
      if (extHostRoot == targetHostRoot) {
        var emitted = false
        try {
          extractor.getUrl(currentUrl, referer, subtitleCallback) { link ->
            emitted = true
            callback(link)
          }
        } catch (e: Throwable) {
          if (e is CancellationException) throw e
          logError(e)
        }
        if (emitted) return true
      }
    }
  }

  // Universal fallback: scrape JWPlayer / PlayerJS / Packer HLS & MP4 streams directly from embed HTML
  return tryUniversalEmbedExtraction(currentUrl, referer, subtitleCallback, callback)
}

private val mediaLinkRegex = Regex(
  """["'](https?://[^"'\s<>\\]+?\.(?:m3u8|mp4)(?:\?[^"'\s<>\\]*)?)["']""",
  RegexOption.IGNORE_CASE
)
private val escapedMediaLinkRegex = Regex(
  """["'](https?:\\/\\/[^"'\s<>]+?\.(?:m3u8|mp4)(?:\?[^"'\s<>]*)?)["']""",
  RegexOption.IGNORE_CASE
)
private val subLinkRegex = Regex(
  """["'](https?://[^"'\s<>\\]+?\.(?:vtt|srt)(?:\?[^"'\s<>\\]*)?)["']""",
  RegexOption.IGNORE_CASE
)

internal suspend fun tryUniversalEmbedExtraction(
  embedUrl: String,
  referer: String?,
  subtitleCallback: (SubtitleFile) -> Unit,
  callback: (ExtractorLink) -> Unit
): Boolean {
  return try {
    val origin = runCatching {
      val u = URI(embedUrl)
      "${u.scheme}://${u.authority}"
    }.getOrDefault(embedUrl)

    val resp = app.get(
      embedUrl,
      referer = referer ?: origin,
      headers = mapOf("User-Agent" to USER_AGENT)
    )
    val rawHtml = resp.text
    val unpacked = if (!getPacked(rawHtml).isNullOrEmpty()) {
      rawHtml + "\n" + getAndUnpack(rawHtml)
    } else {
      rawHtml
    }

    val foundUrls = linkedSetOf<String>()
    for (m in mediaLinkRegex.findAll(unpacked)) {
      foundUrls.add(m.groupValues[1])
    }
    for (m in escapedMediaLinkRegex.findAll(unpacked)) {
      foundUrls.add(m.groupValues[1].replace("\\/", "/"))
    }

    for (s in subLinkRegex.findAll(unpacked)) {
      subtitleCallback(newSubtitleFile("TR", s.groupValues[1]))
    }

    val hostName = runCatching {
      URI(embedUrl).host?.removePrefix("www.") ?: "Embed"
    }.getOrDefault("Embed")

    var count = 0
    for (streamUrl in foundUrls) {
      if (streamUrl.contains(".jpg", true) || streamUrl.contains(".png", true)) continue
      count++
      callback(
        newExtractorLink(hostName, hostName, streamUrl) {
          this.referer = embedUrl
          this.headers = mapOf("Origin" to origin, "Referer" to embedUrl)
        }
      )
    }
    count > 0
  } catch (e: Exception) {
    if (e is CancellationException) throw e
    logError(e)
    false
  }
}
