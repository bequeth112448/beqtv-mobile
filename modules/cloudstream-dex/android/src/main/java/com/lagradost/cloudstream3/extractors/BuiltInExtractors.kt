@file:Suppress("UNUSED", "MemberVisibilityCanBePrivate")

package com.lagradost.cloudstream3.extractors

import com.fasterxml.jackson.annotation.JsonProperty
import com.lagradost.cloudstream3.SubtitleFile
import com.lagradost.cloudstream3.USER_AGENT
import com.lagradost.cloudstream3.app
import com.lagradost.cloudstream3.base64DecodeArray
import com.lagradost.cloudstream3.extractors.helper.AesHelper
import com.lagradost.cloudstream3.newSubtitleFile
import com.lagradost.cloudstream3.utils.AppUtils.tryParseJson
import com.lagradost.cloudstream3.utils.ExtractorApi
import com.lagradost.cloudstream3.utils.ExtractorLink
import com.lagradost.cloudstream3.utils.ExtractorLinkType
import com.lagradost.cloudstream3.utils.M3u8Helper
import com.lagradost.cloudstream3.utils.Qualities
import com.lagradost.cloudstream3.utils.fixUrl
import com.lagradost.cloudstream3.utils.getQualityFromName
import com.lagradost.cloudstream3.utils.newExtractorLink
import com.lagradost.cloudstream3.utils.tryUniversalEmbedExtraction
import java.net.URI
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

open class VidHidePro : ExtractorApi() {
  override var name: String = "VidHidePro"
  override var mainUrl: String = "https://vidhidepro.com"
  override var requiresReferer: Boolean = true

  override suspend fun getUrl(
    url: String,
    referer: String?,
    subtitleCallback: (SubtitleFile) -> Unit,
    callback: (ExtractorLink) -> Unit
  ) {
    val embedUrl = when {
      url.contains("/d/") -> url.replace("/d/", "/v/")
      url.contains("/download/") -> url.replace("/download/", "/v/")
      url.contains("/file/") -> url.replace("/file/", "/v/")
      else -> url.replace("/f/", "/v/")
    }
    tryUniversalEmbedExtraction(embedUrl, referer ?: mainUrl, subtitleCallback, callback)
  }
}

class VidHidePro1 : VidHidePro() { override var mainUrl = "https://filelions.live" }
class VidHidePro2 : VidHidePro() { override var mainUrl = "https://filelions.online" }
class VidHidePro3 : VidHidePro() { override var mainUrl = "https://filelions.to" }
class VidHidePro4 : VidHidePro() { override var mainUrl = "https://kinoger.be" }
class VidHidePro5 : VidHidePro() { override var mainUrl = "https://vidhidevip.com" }
class VidHidePro6 : VidHidePro() { override var mainUrl = "https://vidhidepre.com" }
class VidHideHub : VidHidePro() { override var mainUrl = "https://vidhidehub.com" }
class Ryderjet : VidHidePro() { override var mainUrl = "https://ryderjet.com" }
class Smoothpre : VidHidePro() { override var name = "EarnVids"; override var mainUrl = "https://smoothpre.com" }
class Dhtpre : VidHidePro() { override var name = "EarnVids"; override var mainUrl = "https://dhtpre.com" }
class Peytonepre : VidHidePro() { override var name = "EarnVids"; override var mainUrl = "https://peytonepre.com" }

open class DoodLaExtractor : ExtractorApi() {
  override var name: String = "DoodStream"
  override var mainUrl: String = "https://dood.la"
  override var requiresReferer: Boolean = false

  private val alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789"

  override suspend fun getUrl(
    url: String,
    referer: String?,
    subtitleCallback: (SubtitleFile) -> Unit,
    callback: (ExtractorLink) -> Unit
  ) {
    val embedUrl = url.replace("/d/", "/e/")
    val req = app.get(embedUrl, referer = referer)
    val host = runCatching {
      val u = URI(req.url)
      "${u.scheme}://${u.host}"
    }.getOrDefault(mainUrl)
    val html = req.text
    val passMd5Path = Regex("/pass_md5/[^'\"]+").find(html)?.value ?: return
    val md5Url = host + passMd5Path
    val token = md5Url.substringAfterLast("/")
    val randomTail = buildString { repeat(10) { append(alphabet.random()) } }
    val trueUrl = app.get(md5Url, referer = req.url).text + randomTail + "?token=$token&expiry=${System.currentTimeMillis()}"
    val quality = Regex("\\d{3,4}[pP]")
      .find(html.substringAfter("<title>", "").substringBefore("</title>", ""))
      ?.value

    callback(
      newExtractorLink(this.name, this.name, trueUrl) {
        this.referer = "$host/"
        this.quality = getQualityFromName(quality)
      }
    )
  }
}

class Doodspro : DoodLaExtractor() { override var mainUrl = "https://doods.pro" }
class Dsvplay : DoodLaExtractor() { override var mainUrl = "https://dsvplay.com" }
class D0000d : DoodLaExtractor() { override var mainUrl = "https://d0000d.com" }
class D000dCom : DoodLaExtractor() { override var mainUrl = "https://d000d.com" }
class DoodstreamCom : DoodLaExtractor() { override var mainUrl = "https://doodstream.com" }
class Dooood : DoodLaExtractor() { override var mainUrl = "https://dooood.com" }
class DoodWfExtractor : DoodLaExtractor() { override var mainUrl = "https://dood.wf" }
class DoodCxExtractor : DoodLaExtractor() { override var mainUrl = "https://dood.cx" }
class DoodShExtractor : DoodLaExtractor() { override var mainUrl = "https://dood.sh" }
class DoodWatchExtractor : DoodLaExtractor() { override var mainUrl = "https://dood.watch" }
class DoodPmExtractor : DoodLaExtractor() { override var mainUrl = "https://dood.pm" }
class DoodToExtractor : DoodLaExtractor() { override var mainUrl = "https://dood.to" }
class DoodSoExtractor : DoodLaExtractor() { override var mainUrl = "https://dood.so" }
class DoodWsExtractor : DoodLaExtractor() { override var mainUrl = "https://dood.ws" }
class DoodYtExtractor : DoodLaExtractor() { override var mainUrl = "https://dood.yt" }
class Ds2play : DoodLaExtractor() { override var mainUrl = "https://ds2play.com" }
class Ds2video : DoodLaExtractor() { override var mainUrl = "https://ds2video.com" }
class Vide0Net : DoodLaExtractor() { override var mainUrl = "https://vide0.net" }
class MyVidPlay : DoodLaExtractor() { override var mainUrl = "https://myvidplay.com" }
class Playmogo : DoodLaExtractor() { override var mainUrl = "https://playmogo.com" }

open class VidStack : ExtractorApi() {
  override var name: String = "Vidstack"
  override var mainUrl: String = "https://vidstack.io"
  override var requiresReferer: Boolean = true

  override suspend fun getUrl(
    url: String,
    referer: String?,
    subtitleCallback: (SubtitleFile) -> Unit,
    callback: (ExtractorLink) -> Unit
  ) {
    val headers = mapOf("User-Agent" to USER_AGENT)
    val hash = url.substringAfterLast("#").substringAfter("/")
    val baseurl = runCatching {
      val u = URI(url)
      "${u.scheme}://${u.host}"
    }.getOrDefault(mainUrl)

    val encoded = app.get("$baseurl/api/v1/video?id=$hash", headers = headers, referer = referer).text.trim()
    val key = "kiemtienmua911ca"
    val ivList = listOf("1234567890oiuytr", "0123456789abcdef")
    val decryptedText = ivList.firstNotNullOfOrNull { iv ->
      runCatching { AesHelper.decryptAES(encoded, key, iv) }.getOrNull()
    } ?: return

    val m3u8 = Regex("\"source\":\"(.*?)\"").find(decryptedText)
      ?.groupValues?.getOrNull(1)
      ?.replace("\\/", "/")
      .orEmpty()
    if (m3u8.isBlank()) return

    Regex("\"subtitle\":\\{(.*?)\\}").find(decryptedText)?.groupValues?.getOrNull(1)?.let { section ->
      Regex("\"([^\"]+)\":\\s*\"([^\"]+)\"").findAll(section).forEach { match ->
        val lang = match.groupValues[1]
        val rawPath = match.groupValues[2].substringBefore('#').replace("\\/", "/")
        if (rawPath.isNotEmpty()) {
          subtitleCallback(newSubtitleFile(lang, fixUrl("$baseurl$rawPath")))
        }
      }
    }

    callback(
      newExtractorLink(this.name, this.name, m3u8, ExtractorLinkType.M3U8) {
        this.referer = url
        this.quality = Qualities.Unknown.value
      }
    )
  }
}

class Server1uns : VidStack() {
  override var mainUrl: String = "https://server1.uns.bio"
}

open class ByseSX : ExtractorApi() {
  override var name: String = "Byse"
  override var mainUrl: String = "https://byse.sx"
  override var requiresReferer: Boolean = true

  private data class DetailsRoot(@JsonProperty("embed_frame_url") val embedFrameUrl: String = "")
  private data class Playback(
    @JsonProperty("iv") val iv: String = "",
    @JsonProperty("payload") val payload: String = "",
    @JsonProperty("key_parts") val keyParts: List<String> = emptyList()
  )
  private data class PlaybackRoot(@JsonProperty("playback") val playback: Playback? = null)
  private data class SourceItem(@JsonProperty("url") val url: String? = null)
  private data class PlaybackDecrypt(@JsonProperty("sources") val sources: List<SourceItem>? = null)

  private fun b64UrlDecode(s: String): ByteArray {
    val fixed = s.replace('-', '+').replace('_', '/')
    val pad = (4 - fixed.length % 4) % 4
    return base64DecodeArray(fixed + "=".repeat(pad))
  }

  override suspend fun getUrl(
    url: String,
    referer: String?,
    subtitleCallback: (SubtitleFile) -> Unit,
    callback: (ExtractorLink) -> Unit
  ) {
    val base = runCatching { val u = URI(url); "${u.scheme}://${u.host}" }.getOrDefault(mainUrl)
    val code = runCatching { URI(url).path.trimEnd('/').substringAfterLast('/') }.getOrDefault("")
    if (code.isBlank()) return

    val details = app.get("$base/api/videos/$code/embed/details", referer = referer).parsedSafe<DetailsRoot>() ?: return
    val embedFrameUrl = details.embedFrameUrl.ifBlank { return }
    val embedBase = runCatching { val u = URI(embedFrameUrl); "${u.scheme}://${u.host}" }.getOrDefault(base)
    val embedCode = runCatching { URI(embedFrameUrl).path.trimEnd('/').substringAfterLast('/') }.getOrDefault(code)

    val pbRoot = app.get(
      "$embedBase/api/videos/$embedCode/embed/playback",
      headers = mapOf("referer" to embedFrameUrl, "x-embed-parent" to url)
    ).parsedSafe<PlaybackRoot>() ?: return
    val pb = pbRoot.playback ?: return
    if (pb.keyParts.size < 2) return

    val keyBytes = b64UrlDecode(pb.keyParts[0]) + b64UrlDecode(pb.keyParts[1])
    val ivBytes = b64UrlDecode(pb.iv)
    val cipherBytes = b64UrlDecode(pb.payload)

    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
    cipher.init(Cipher.DECRYPT_MODE, SecretKeySpec(keyBytes, "AES"), GCMParameterSpec(128, ivBytes))
    val plain = cipher.doFinal(cipherBytes).toString(Charsets.UTF_8).removePrefix("\uFEFF")
    val streamUrl = tryParseJson<PlaybackDecrypt>(plain)?.sources?.firstOrNull()?.url ?: return

    M3u8Helper.generateM3u8(name, streamUrl, embedFrameUrl).forEach(callback)
  }
}

class Bysezejataos : ByseSX() { override var name = "Bysezejataos"; override var mainUrl = "https://bysezejataos.com" }
class ByseBuho : ByseSX() { override var name = "ByseBuho"; override var mainUrl = "https://bysebuho.com" }
class ByseVepoin : ByseSX() { override var name = "ByseVepoin"; override var mainUrl = "https://bysevepoin.com" }
class ByseQekaho : ByseSX() { override var name = "ByseQekaho"; override var mainUrl = "https://byseqekaho.com" }

open class GenericEmbedExtractor(
  override var name: String,
  override var mainUrl: String,
  override var requiresReferer: Boolean = true
) : ExtractorApi() {
  override suspend fun getUrl(
    url: String,
    referer: String?,
    subtitleCallback: (SubtitleFile) -> Unit,
    callback: (ExtractorLink) -> Unit
  ) {
    tryUniversalEmbedExtraction(url, referer ?: mainUrl, subtitleCallback, callback)
  }
}

class PixelDrainExtractor(
  override var mainUrl: String = "https://pixeldrain.com"
) : ExtractorApi() {
  override var name: String = "PixelDrain"
  override var requiresReferer: Boolean = false

  override suspend fun getUrl(
    url: String,
    referer: String?,
    subtitleCallback: (SubtitleFile) -> Unit,
    callback: (ExtractorLink) -> Unit
  ) {
    val id = Regex("/u/([A-Za-z0-9]+)").find(url)?.groupValues?.getOrNull(1)
      ?: url.trimEnd('/').substringAfterLast('/')
    if (id.isNotBlank()) {
      callback(
        newExtractorLink(name, name, "$mainUrl/api/file/$id?download", ExtractorLinkType.VIDEO) {
          this.referer = url
        }
      )
    }
  }
}

object BuiltInExtractors {
  fun defaultExtractors(): List<ExtractorApi> = listOf(
    VidHidePro(),
    VidHidePro1(),
    VidHidePro2(),
    VidHidePro3(),
    VidHidePro4(),
    VidHidePro5(),
    VidHidePro6(),
    VidHideHub(),
    Ryderjet(),
    Smoothpre(),
    Dhtpre(),
    Peytonepre(),
    DoodLaExtractor(),
    Doodspro(),
    Dsvplay(),
    D0000d(),
    D000dCom(),
    DoodstreamCom(),
    Dooood(),
    DoodWfExtractor(),
    DoodCxExtractor(),
    DoodShExtractor(),
    DoodWatchExtractor(),
    DoodPmExtractor(),
    DoodToExtractor(),
    DoodSoExtractor(),
    DoodWsExtractor(),
    DoodYtExtractor(),
    Ds2play(),
    Ds2video(),
    Vide0Net(),
    MyVidPlay(),
    Playmogo(),
    VidStack(),
    Server1uns(),
    ByseSX(),
    Bysezejataos(),
    ByseBuho(),
    ByseVepoin(),
    ByseQekaho(),
    PixelDrainExtractor("https://pixeldrain.com"),
    PixelDrainExtractor("https://pixeldrain.dev"),
    GenericEmbedExtractor("VidMoly", "https://vidmoly.to"),
    GenericEmbedExtractor("VidMoly", "https://vidmoly.me"),
    GenericEmbedExtractor("VidMoly", "https://vidmoly.net"),
    GenericEmbedExtractor("FileMoon", "https://filemoon.sx"),
    GenericEmbedExtractor("FileMoon", "https://filemoon.in"),
    GenericEmbedExtractor("StreamWish", "https://streamwish.to"),
    GenericEmbedExtractor("Voe", "https://voe.sx"),
    GenericEmbedExtractor("SibNet", "https://video.sibnet.ru"),
    GenericEmbedExtractor("Sendvid", "https://sendvid.com"),
    GenericEmbedExtractor("Uqload", "https://uqload.to"),
    GenericEmbedExtractor("StreamTape", "https://streamtape.com"),
    GenericEmbedExtractor("Mp4Upload", "https://www.mp4upload.com"),
    GenericEmbedExtractor("ContentX", "https://contentx.me"),
    GenericEmbedExtractor("RapidVid", "https://rapidvid.net"),
    GenericEmbedExtractor("VidMoxy", "https://vidmoxy.com"),
    GenericEmbedExtractor("HDMomPlayer", "https://hdmomplayer.com"),
    GenericEmbedExtractor("HDPlayerSystem", "https://hdplayersystem.live"),
    GenericEmbedExtractor("VideoSeyred", "https://videoseyred.in"),
    GenericEmbedExtractor("TauVideo", "https://tau-video.xyz")
  )
}
