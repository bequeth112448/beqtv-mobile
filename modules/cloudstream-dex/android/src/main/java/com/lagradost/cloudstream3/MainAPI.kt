@file:Suppress(
  "UNUSED",
  "UnusedReceiverParameter",
  "MemberVisibilityCanBePrivate"
)

package com.lagradost.cloudstream3

import android.util.Base64
import com.fasterxml.jackson.annotation.JsonAutoDetect
import com.fasterxml.jackson.annotation.JsonProperty
import com.fasterxml.jackson.core.JsonParser
import com.fasterxml.jackson.databind.DeserializationFeature
import com.fasterxml.jackson.databind.json.JsonMapper
import com.fasterxml.jackson.module.kotlin.kotlinModule
import com.lagradost.cloudstream3.mvvm.logError
import com.lagradost.cloudstream3.mvvm.safe
import com.lagradost.cloudstream3.syncproviders.SyncIdName
import com.lagradost.cloudstream3.utils.AppUtils.toJson
import com.lagradost.cloudstream3.utils.AppUtils.tryParseJson
import com.lagradost.cloudstream3.utils.AtomicList
import com.lagradost.cloudstream3.utils.Coroutines.atomicListOf
import com.lagradost.cloudstream3.utils.ExtractorLink
import com.lagradost.cloudstream3.utils.SubtitleHelper
import kotlinx.serialization.json.Json
import okhttp3.Interceptor
import java.net.URI
import java.text.SimpleDateFormat
import java.util.Locale
import kotlin.math.absoluteValue
import kotlin.math.roundToInt

const val AllLanguagesName = "universal"

const val USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"

class ErrorLoadingException(message: String? = null) : Exception(message)

@OptIn(kotlinx.serialization.ExperimentalSerializationApi::class)
val json: Json by lazy {
  Json {
    encodeDefaults = true
    explicitNulls = false
    ignoreUnknownKeys = true
    isLenient = true
  }
}

val mapper: JsonMapper by lazy {
  JsonMapper.builder()
    .addModule(kotlinModule())
    .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false)
    .configure(JsonParser.Feature.ALLOW_UNQUOTED_FIELD_NAMES, true)
    .configure(JsonParser.Feature.ALLOW_SINGLE_QUOTES, true)
    .build()
}

object APIHolder {
  val unixTimeMS: Long
    get() = System.currentTimeMillis()
  val unixTime: Long
    get() = unixTimeMS / 1000L

  val allProviders = atomicListOf<MainAPI>()
  var apis: AtomicList<MainAPI> = atomicListOf()
  var apiMap: Map<String, Int>? = null

  fun initAll() {
    allProviders.withLock {
      for (api in this) {
        api.init()
      }
    }
    apiMap = null
  }

  fun String.capitalize(): String {
    return this.replaceFirstChar { if (it.isLowerCase()) it.titlecase() else it.toString() }
  }

  fun addPluginMapping(plugin: MainAPI) {
    apis.withLock {
      apis = apis + plugin
    }
    initMap(true)
  }

  fun removePluginMapping(plugin: MainAPI) {
    apis.withLock {
      apis = apis.filter { it != plugin }
    }
    initMap(true)
  }

  private fun initMap(forcedUpdate: Boolean = false) {
    apis.withLock {
      if (apiMap == null || forcedUpdate) {
        apiMap = apis.mapIndexed { index, api -> api.name to index }.toMap()
      }
    }
  }

  fun getApiFromNameNull(apiName: String?): MainAPI? {
    if (apiName == null) return null
    return allProviders.withLock {
      initMap()
      apis.withLock {
        apiMap?.get(apiName)?.let { apis.getOrNull(it) }
          ?: allProviders.firstOrNull { it.name == apiName }
      }
    }
  }

  fun getApiFromUrlNull(url: String?): MainAPI? {
    if (url == null) return null
    return allProviders.withLock {
      allProviders.firstOrNull { url.startsWith(it.mainUrl) }
    }
  }

  suspend fun getCaptchaToken(url: String, key: String, referer: String? = null): String? {
    return try {
      val uri = URI(url)
      val domain = base64Encode("${uri.scheme}://${uri.host}:443".encodeToByteArray())
        .replace("\n", "")
        .replace("=", ".")
      val vToken = app.get(
        "https://www.google.com/recaptcha/api.js?render=$key",
        referer = referer,
        cacheTime = 0
      ).text.substringAfter("releases/").substringBefore("/")
      val recapToken = app.get(
        "https://www.google.com/recaptcha/api2/anchor?ar=1&hl=en&size=invisible&cb=cs3&k=$key&co=$domain&v=$vToken"
      ).document.selectFirst("#recaptcha-token")?.attr("value") ?: return null
      app.post(
        "https://www.google.com/recaptcha/api2/reload?k=$key",
        data = mapOf(
          "v" to vToken,
          "k" to key,
          "c" to recapToken,
          "co" to domain,
          "sa" to "",
          "reason" to "q"
        ),
        cacheTime = 0
      ).text.substringAfter("rresp,\"").substringAfter("rresp\",\"").substringBefore("\"")
    } catch (e: Exception) {
      logError(e)
      null
    }
  }
}

enum class ProviderType {
  MetaProvider,
  DirectProvider
}

enum class VPNStatus {
  None,
  MightBeNeeded,
  Torrent
}

enum class ShowStatus {
  Completed,
  Ongoing
}

enum class DubStatus(val id: Int) {
  None(-1),
  Dubbed(1),
  Subbed(0)
}

enum class TvType(val value: Int? = null) {
  Movie(1),
  AnimeMovie(2),
  TvSeries(3),
  Cartoon(4),
  Anime(5),
  OVA(6),
  Torrent(7),
  Documentary(8),
  AsianDrama(9),
  Live(10),
  NSFW(11),
  Others(12),
  Music(13),
  AudioBook(14),
  CustomMedia(15),
  Audio(16),
  Podcast(17),
  Video(18)
}

fun TvType.isMovieType(): Boolean = when (this) {
  TvType.AnimeMovie, TvType.Live, TvType.Movie, TvType.Torrent, TvType.Video -> true
  else -> false
}

fun TvType.isLiveStream(): Boolean = this == TvType.Live

fun TvType?.isEpisodeBased(): Boolean = when (this) {
  TvType.Anime, TvType.AsianDrama, TvType.Cartoon, TvType.TvSeries -> true
  else -> false
}

enum class SearchQuality(val value: Int? = null) {
  Cam(1),
  CamRip(2),
  HdCam(3),
  Telesync(4),
  WorkPrint(5),
  Telecine(6),
  HQ(7),
  HD(8),
  HDR(9),
  BlueRay(10),
  DVD(11),
  SD(12),
  FourK(13),
  UHD(14),
  SDR(15),
  WebRip(16)
}

enum class ActorRole {
  Main,
  Supporting,
  Background
}

enum class SimklSyncServices(val originalName: String) {
  Simkl("simkl"),
  Imdb("imdb"),
  Tmdb("tmdb"),
  AniList("anilist"),
  Mal("mal")
}

@JsonAutoDetect(fieldVisibility = JsonAutoDetect.Visibility.ANY)
class Score private constructor(
  @JsonProperty("data") private val data: Int
) {
  override fun hashCode(): Int = data.hashCode()
  override fun equals(other: Any?): Boolean = other is Score && data == other.data

  fun toOld(): Int = toInt(10000)
  fun toByte(maxScore: Int): Byte = toLong(maxScore).toByte()
  fun toInt(maxScore: Int = 10): Int = toLong(maxScore).toInt()
  fun toLong(maxScore: Int = 10): Long = (data.toLong() * maxScore.toLong()) / MAX.toLong()
  fun toFloat(maxScore: Int = 10): Float = (data.toFloat() / MAX.toFloat()) * maxScore.toFloat()
  fun toDouble(maxScore: Int = 10): Double = (data.toDouble() / MAX.toDouble()) * maxScore.toDouble()

  override fun toString(): String = toString(10)

  fun toStringNull(
    minScore: Double,
    maxScore: Int,
    decimals: Int = 1,
    removeTrailingZeros: Boolean = true,
    decimalChar: Char = '.'
  ): String? {
    if (toDouble() < minScore) return null
    return toString(maxScore, decimals, removeTrailingZeros, decimalChar)
  }

  fun toString(
    maxScore: Int,
    decimals: Int = 1,
    removeTrailingZeros: Boolean = true,
    decimalChar: Char = '.'
  ): String {
    val value = toDouble(maxScore)
    val formatted = String.format(Locale.US, "%.${decimals.coerceIn(0, 4)}f", value)
    val trimmed = if (removeTrailingZeros && formatted.contains('.')) {
      formatted.trimEnd('0').trimEnd('.')
    } else {
      formatted
    }
    return if (decimalChar == '.') trimmed else trimmed.replace('.', decimalChar)
  }

  companion object {
    const val MAX: Int = 1_000_000_000
    const val MIN: Int = 0
    const val MAX_ZEROS: Int = 9

    fun fromOld(value: Int?): Score? {
      if (value == null || value < 0 || value > 10000) return null
      return Score(value * 100_000)
    }

    fun from(value: Int?, maxScore: Int): Score? {
      if (value == null || maxScore <= 0 || value < 0 || value > maxScore) return null
      return Score((MAX / maxScore) * value)
    }

    fun from(value: Double?, maxScore: Int): Score? {
      if (value == null || maxScore <= 0 || value < 0.0 || value > maxScore) return null
      return Score(((MAX / maxScore).toDouble() * value).roundToInt())
    }

    fun from(value: Float?, maxScore: Int): Score? {
      if (value == null || maxScore <= 0 || value < 0.0f || value > maxScore) return null
      return Score(((MAX / maxScore).toFloat() * value).roundToInt())
    }

    fun from(value: String?, maxScore: Int): Score? =
      from(value?.trim()?.replace(',', '.')?.toDoubleOrNull()?.absoluteValue, maxScore)

    fun from5(value: Int?): Score? = from(value, 5)
    fun from10(value: Int?): Score? = from(value, 10)
    fun from100(value: Int?): Score? = from(value, 100)
    fun from5(value: Double?): Score? = from(value, 5)
    fun from10(value: Double?): Score? = from(value, 10)
    fun from100(value: Double?): Score? = from(value, 100)
    fun from5(value: Float?): Score? = from(value, 5)
    fun from10(value: Float?): Score? = from(value, 10)
    fun from100(value: Float?): Score? = from(value, 100)
    fun from5(value: String?): Score? = from(value, 5)
    fun from10(value: String?): Score? = from(value, 10)
    fun from100(value: String?): Score? = from(value, 100)
  }
}

data class ProvidersInfoJson(
  @JsonProperty("name") var name: String,
  @JsonProperty("url") var url: String,
  @JsonProperty("credentials") var credentials: String? = null,
  @JsonProperty("status") var status: Int
)

data class SettingsJson(
  @JsonProperty("enableAdult") var enableAdult: Boolean = false
)

data class MainPageData(
  val name: String,
  val data: String,
  val horizontalImages: Boolean = false
)

data class MainPageRequest(
  val name: String,
  val data: String,
  val horizontalImages: Boolean
)

data class SubtitleFile(
  var lang: String,
  var url: String,
  var headers: Map<String, String>? = null
) {
  constructor(lang: String, url: String) : this(lang = lang, url = url, headers = null)

  val langTag: String?
    get() = SubtitleHelper.fromCodeToLangTagIETF(lang) ?: SubtitleHelper.fromLanguageToTagIETF(lang, true)
}

suspend fun newSubtitleFile(
  lang: String,
  url: String,
  initializer: suspend SubtitleFile.() -> Unit = {}
): SubtitleFile {
  val builder = SubtitleFile(lang, url)
  builder.initializer()
  return builder
}

data class AudioFile(
  @JsonProperty("url") var url: String,
  @JsonProperty("headers") var headers: Map<String, String>? = null
)

suspend fun newAudioFile(
  url: String,
  initializer: suspend AudioFile.() -> Unit = {}
): AudioFile {
  val builder = AudioFile(url)
  builder.initializer()
  return builder
}

interface IDownloadableMinimum {
  val url: String
  val referer: String
  val headers: Map<String, String>
}

data class HomePageList(
  val name: String,
  var list: List<SearchResponse>,
  val isHorizontalImages: Boolean = false
)

data class HomePageResponse(
  val items: List<HomePageList>,
  val hasNext: Boolean = false
)

data class SearchResponseList(
  val items: List<SearchResponse>,
  val hasNext: Boolean = false
)

data class Actor(
  val name: String,
  val image: String? = null
)

data class ActorData(
  val actor: Actor,
  val role: ActorRole? = null,
  val roleString: String? = null,
  val voiceActor: Actor? = null
)

data class TrailerData(
  val extractorUrl: String,
  val referer: String?,
  val raw: Boolean,
  val headers: Map<String, String> = mapOf()
)

data class NextAiring(
  val episode: Int,
  val unixTime: Long,
  val season: Int? = null
)

data class SeasonData(
  @JsonProperty("season") val season: Int,
  @JsonProperty("name") val name: String? = null,
  @JsonProperty("displaySeason") val displaySeason: Int? = null
)

interface SearchResponse {
  val name: String
  val url: String
  val apiName: String
  var type: TvType?
  var posterUrl: String?
  var posterHeaders: Map<String, String>?
  var id: Int?
  var quality: SearchQuality?
  var score: Score?
}

data class AnimeSearchResponse(
  override val name: String,
  override val url: String,
  override val apiName: String,
  override var type: TvType? = null,
  override var posterUrl: String? = null,
  var year: Int? = null,
  var dubStatus: MutableSet<DubStatus>? = null,
  var otherName: String? = null,
  var episodes: MutableMap<DubStatus, Int> = mutableMapOf(),
  override var id: Int? = null,
  override var quality: SearchQuality? = null,
  override var posterHeaders: Map<String, String>? = null,
  override var score: Score? = null
) : SearchResponse

data class TorrentSearchResponse(
  override val name: String,
  override val url: String,
  override val apiName: String,
  override var type: TvType?,
  override var posterUrl: String?,
  override var id: Int? = null,
  override var quality: SearchQuality? = null,
  override var posterHeaders: Map<String, String>? = null,
  override var score: Score? = null
) : SearchResponse {
  constructor(
    name: String,
    url: String,
    apiName: String,
    type: TvType?,
    posterUrl: String?,
    id: Int? = null,
    quality: SearchQuality? = null,
    posterHeaders: Map<String, String>? = null
  ) : this(name, url, apiName, type, posterUrl, id, quality, posterHeaders, null)
}

data class MovieSearchResponse(
  override val name: String,
  override val url: String,
  override val apiName: String,
  override var type: TvType? = null,
  override var posterUrl: String? = null,
  var year: Int? = null,
  override var id: Int? = null,
  override var quality: SearchQuality? = null,
  override var posterHeaders: Map<String, String>? = null,
  override var score: Score? = null
) : SearchResponse {
  constructor(
    name: String,
    url: String,
    apiName: String,
    type: TvType?,
    posterUrl: String?,
    year: Int? = null,
    id: Int? = null,
    quality: SearchQuality? = null,
    posterHeaders: Map<String, String>? = null
  ) : this(name, url, apiName, type, posterUrl, year, id, quality, posterHeaders, null)
}

data class LiveSearchResponse(
  override val name: String,
  override val url: String,
  override val apiName: String,
  override var type: TvType? = null,
  override var posterUrl: String? = null,
  override var id: Int? = null,
  override var quality: SearchQuality? = null,
  override var posterHeaders: Map<String, String>? = null,
  var lang: String? = null,
  override var score: Score? = null
) : SearchResponse {
  constructor(
    name: String,
    url: String,
    apiName: String,
    type: TvType?,
    posterUrl: String?,
    id: Int? = null,
    quality: SearchQuality? = null,
    posterHeaders: Map<String, String>? = null,
    lang: String? = null
  ) : this(name, url, apiName, type, posterUrl, id, quality, posterHeaders, lang, null)
}

data class TvSeriesSearchResponse(
  override val name: String,
  override val url: String,
  override val apiName: String,
  override var type: TvType? = null,
  override var posterUrl: String? = null,
  var year: Int? = null,
  var episodes: Int? = null,
  override var id: Int? = null,
  override var quality: SearchQuality? = null,
  override var posterHeaders: Map<String, String>? = null,
  override var score: Score? = null
) : SearchResponse {
  constructor(
    name: String,
    url: String,
    apiName: String,
    type: TvType?,
    posterUrl: String?,
    year: Int? = null,
    episodes: Int? = null,
    id: Int? = null,
    quality: SearchQuality? = null,
    posterHeaders: Map<String, String>? = null
  ) : this(name, url, apiName, type, posterUrl, year, episodes, id, quality, posterHeaders, null)
}

interface LoadResponse {
  var name: String
  var url: String
  var apiName: String
  var type: TvType
  var posterUrl: String?
  var year: Int?
  var plot: String?
  var score: Score?
  var tags: List<String>?
  var duration: Int?
  var trailers: MutableList<TrailerData>
  var recommendations: List<SearchResponse>?
  var actors: List<ActorData>?
  var comingSoon: Boolean
  var syncData: MutableMap<String, String>
  var posterHeaders: Map<String, String>?
  var backgroundPosterUrl: String?
  var logoUrl: String?
  var contentRating: String?
  var uniqueUrl: String

  var rating: Int?
    set(value) {
      this.score = Score.fromOld(value)
    }
    get() = score?.toOld()

  companion object {
    var malIdPrefix = ""
    var kitsuIdPrefix = ""
    var aniListIdPrefix = ""
    var simklIdPrefix = ""
    var isTrailersEnabled = true

    fun addIdToString(idString: String?, database: SimklSyncServices, id: String?): String? {
      if (id == null) return idString
      return (readIdFromString(idString) + mapOf(database to id)).toJson()
    }

    fun readIdFromString(idString: String?): Map<SimklSyncServices, String> {
      return tryParseJson<Map<SimklSyncServices, String>>(idString) ?: emptyMap()
    }

    fun LoadResponse.isMovie(): Boolean {
      return this.type.isMovieType() || this is MovieLoadResponse
    }

    @JvmName("addActorNames")
    fun LoadResponse.addActors(actors: List<String>?) {
      this.actors = actors?.map { ActorData(Actor(it)) }
    }

    @JvmName("addActors")
    fun LoadResponse.addActors(actors: List<Pair<Actor, String?>>?) {
      this.actors = actors?.map { (actor, role) -> ActorData(actor, roleString = role) }
    }

    @JvmName("addActorsRole")
    fun LoadResponse.addActors(actors: List<Pair<Actor, ActorRole?>>?) {
      this.actors = actors?.map { (actor, role) -> ActorData(actor, role = role) }
    }

    @JvmName("addActorsOnly")
    fun LoadResponse.addActors(actors: List<Actor>?) {
      this.actors = actors?.map { actor -> ActorData(actor) }
    }

    private fun LoadResponse.addSimklIdInternal(database: SimklSyncServices, id: String?) {
      safe {
        val next = addIdToString(this.syncData[simklIdPrefix], database, id) ?: return@safe
        this.syncData[simklIdPrefix] = next
      }
    }

    fun LoadResponse.getMalId(): String? = this.syncData[malIdPrefix]
    fun LoadResponse.getKitsuId(): String? = this.syncData[kitsuIdPrefix]
    fun LoadResponse.getAniListId(): String? = this.syncData[aniListIdPrefix]
    fun LoadResponse.getImdbId(): String? = safe { readIdFromString(this.syncData[simklIdPrefix])[SimklSyncServices.Imdb] }
    fun LoadResponse.getTMDbId(): String? = safe { readIdFromString(this.syncData[simklIdPrefix])[SimklSyncServices.Tmdb] }

    fun LoadResponse.addMalId(id: Int?) {
      if (id == null) return
      this.syncData[malIdPrefix] = id.toString()
      this.addSimklIdInternal(SimklSyncServices.Mal, id.toString())
    }

    fun LoadResponse.addKitsuId(id: Int?) {
      if (id == null) return
      this.syncData[kitsuIdPrefix] = id.toString()
    }

    fun LoadResponse.addKitsuId(id: String?) {
      if (id.isNullOrBlank()) return
      this.syncData[kitsuIdPrefix] = id
    }

    fun LoadResponse.addAniListId(id: Int?) {
      if (id == null) return
      this.syncData[aniListIdPrefix] = id.toString()
      this.addSimklIdInternal(SimklSyncServices.AniList, id.toString())
    }

    fun LoadResponse.addSimklId(id: Int?) {
      if (id == null) return
      this.addSimklIdInternal(SimklSyncServices.Simkl, id.toString())
    }

    fun LoadResponse.addImdbId(id: String?) {
      this.addSimklIdInternal(SimklSyncServices.Imdb, id)
    }

    fun LoadResponse.addImdbUrl(url: String?) {
      if (url.isNullOrBlank()) return
      val id = Regex("tt\\d+").find(url)?.value ?: return
      addImdbId(id)
    }

    fun LoadResponse.addTraktId(id: String?) {}

    fun LoadResponse.addTMDbId(id: String?) {
      this.addSimklIdInternal(SimklSyncServices.Tmdb, id)
    }

    @Suppress("RedundantSuspendModifier")
    suspend fun LoadResponse.addTrailer(
      trailerUrl: String?,
      referer: String? = null,
      addRaw: Boolean = false
    ) {
      if (!isTrailersEnabled || trailerUrl.isNullOrBlank()) return
      this.trailers.add(TrailerData(trailerUrl, referer, addRaw))
    }

    @Suppress("RedundantSuspendModifier")
    suspend fun LoadResponse.addTrailer(
      trailerUrl: String?,
      referer: String? = null,
      addRaw: Boolean = false,
      headers: Map<String, String> = mapOf()
    ) {
      if (!isTrailersEnabled || trailerUrl.isNullOrBlank()) return
      this.trailers.add(TrailerData(trailerUrl, referer, addRaw, headers))
    }

    @Suppress("RedundantSuspendModifier")
    suspend fun LoadResponse.addTrailer(
      trailerUrls: List<String>?,
      referer: String? = null,
      addRaw: Boolean = false
    ) {
      if (!isTrailersEnabled || trailerUrls == null) return
      this.trailers.addAll(trailerUrls.map { TrailerData(it, referer, addRaw) })
    }

    fun LoadResponse.addScore(score: String?, maxValue: Int = 10) {
      this.score = Score.from(score, maxValue)
    }

    fun LoadResponse.addScore(score: Score?) {
      this.score = score
    }

    fun LoadResponse.addRating(text: String?) {
      this.score = Score.from10(text)
    }

    fun LoadResponse.addRating(value: Int?) {
      this.score = Score.fromOld(value)
    }

    fun LoadResponse.addDuration(input: String?) {
      this.duration = getDurationFromString(input) ?: this.duration
    }
  }
}

interface EpisodeResponse {
  var showStatus: ShowStatus?
  var nextAiring: NextAiring?
  var seasonNames: List<SeasonData>?
  fun getLatestEpisodes(): Map<DubStatus, Int?>
  fun getTotalEpisodeIndex(episode: Int, season: Int): Int
}

@JvmName("addSeasonNamesString")
fun EpisodeResponse.addSeasonNames(names: List<String>) {
  this.seasonNames = if (names.isEmpty()) null else names.mapIndexed { idx, s -> SeasonData(idx + 1, s) }
}

@JvmName("addSeasonNamesSeasonData")
fun EpisodeResponse.addSeasonNames(names: List<SeasonData>) {
  this.seasonNames = names.ifEmpty { null }
}

data class Episode(
  var data: String,
  var name: String? = null,
  var season: Int? = null,
  var episode: Int? = null,
  var posterUrl: String? = null,
  var score: Score? = null,
  var description: String? = null,
  var date: Long? = null,
  var runTime: Int? = null
) {
  var rating: Int?
    set(value) {
      this.score = Score.from(value, 100)
    }
    get() = score?.toInt(100)
}

fun Episode.addDate(date: String?, format: String = "yyyy-MM-dd") {
  if (date.isNullOrBlank()) return
  this.date = try {
    SimpleDateFormat(format, Locale.US).parse(date.trim())?.time
  } catch (_: Throwable) {
    null
  }
}

fun Episode.addDate(date: java.util.Date?) {
  this.date = date?.time
}

data class TorrentLoadResponse(
  override var name: String,
  override var url: String,
  override var apiName: String,
  var magnet: String?,
  var torrent: String?,
  override var plot: String?,
  override var type: TvType = TvType.Torrent,
  override var posterUrl: String? = null,
  override var year: Int? = null,
  override var score: Score? = null,
  override var tags: List<String>? = null,
  override var duration: Int? = null,
  override var trailers: MutableList<TrailerData> = mutableListOf(),
  override var recommendations: List<SearchResponse>? = null,
  override var actors: List<ActorData>? = null,
  override var comingSoon: Boolean = false,
  override var syncData: MutableMap<String, String> = mutableMapOf(),
  override var posterHeaders: Map<String, String>? = null,
  override var backgroundPosterUrl: String? = null,
  override var logoUrl: String? = null,
  override var contentRating: String? = null,
  override var uniqueUrl: String = url
) : LoadResponse

data class AnimeLoadResponse(
  var engName: String? = null,
  var japName: String? = null,
  override var name: String,
  override var url: String,
  override var apiName: String,
  override var type: TvType,
  override var posterUrl: String? = null,
  override var year: Int? = null,
  var episodes: MutableMap<DubStatus, List<Episode>> = mutableMapOf(),
  override var showStatus: ShowStatus? = null,
  override var plot: String? = null,
  override var tags: List<String>? = null,
  var synonyms: List<String>? = null,
  override var score: Score? = null,
  override var duration: Int? = null,
  override var trailers: MutableList<TrailerData> = mutableListOf(),
  override var recommendations: List<SearchResponse>? = null,
  override var actors: List<ActorData>? = null,
  override var comingSoon: Boolean = false,
  override var syncData: MutableMap<String, String> = mutableMapOf(),
  override var posterHeaders: Map<String, String>? = null,
  override var nextAiring: NextAiring? = null,
  override var seasonNames: List<SeasonData>? = null,
  override var backgroundPosterUrl: String? = null,
  override var logoUrl: String? = null,
  override var contentRating: String? = null,
  override var uniqueUrl: String = url
) : LoadResponse, EpisodeResponse {
  override fun getLatestEpisodes(): Map<DubStatus, Int?> {
    return episodes.mapValues { (_, list) -> list.maxOfOrNull { it.episode ?: 0 } }
  }

  override fun getTotalEpisodeIndex(episode: Int, season: Int): Int = episode
}

fun AnimeLoadResponse.addEpisodes(status: DubStatus, episodes: List<Episode>?) {
  if (episodes.isNullOrEmpty()) return
  this.episodes[status] = (this.episodes[status] ?: emptyList()) + episodes
}

data class LiveStreamLoadResponse(
  override var name: String,
  override var url: String,
  override var apiName: String,
  var dataUrl: String,
  override var posterUrl: String? = null,
  override var year: Int? = null,
  override var plot: String? = null,
  override var type: TvType = TvType.Live,
  override var score: Score? = null,
  override var tags: List<String>? = null,
  override var duration: Int? = null,
  override var trailers: MutableList<TrailerData> = mutableListOf(),
  override var recommendations: List<SearchResponse>? = null,
  override var actors: List<ActorData>? = null,
  override var comingSoon: Boolean = false,
  override var syncData: MutableMap<String, String> = mutableMapOf(),
  override var posterHeaders: Map<String, String>? = null,
  override var backgroundPosterUrl: String? = null,
  override var logoUrl: String? = null,
  override var contentRating: String? = null,
  override var uniqueUrl: String = url
) : LoadResponse

data class MovieLoadResponse(
  override var name: String,
  override var url: String,
  override var apiName: String,
  override var type: TvType,
  var dataUrl: String,
  override var posterUrl: String? = null,
  override var year: Int? = null,
  override var plot: String? = null,
  override var score: Score? = null,
  override var tags: List<String>? = null,
  override var duration: Int? = null,
  override var trailers: MutableList<TrailerData> = mutableListOf(),
  override var recommendations: List<SearchResponse>? = null,
  override var actors: List<ActorData>? = null,
  override var comingSoon: Boolean = false,
  override var syncData: MutableMap<String, String> = mutableMapOf(),
  override var posterHeaders: Map<String, String>? = null,
  override var backgroundPosterUrl: String? = null,
  override var logoUrl: String? = null,
  override var contentRating: String? = null,
  override var uniqueUrl: String = url
) : LoadResponse

data class TvSeriesLoadResponse(
  override var name: String,
  override var url: String,
  override var apiName: String,
  override var type: TvType,
  var episodes: List<Episode>,
  override var posterUrl: String? = null,
  override var year: Int? = null,
  override var plot: String? = null,
  override var showStatus: ShowStatus? = null,
  override var score: Score? = null,
  override var tags: List<String>? = null,
  override var duration: Int? = null,
  override var trailers: MutableList<TrailerData> = mutableListOf(),
  override var recommendations: List<SearchResponse>? = null,
  override var actors: List<ActorData>? = null,
  override var comingSoon: Boolean = false,
  override var syncData: MutableMap<String, String> = mutableMapOf(),
  override var posterHeaders: Map<String, String>? = null,
  override var nextAiring: NextAiring? = null,
  override var seasonNames: List<SeasonData>? = null,
  override var backgroundPosterUrl: String? = null,
  override var logoUrl: String? = null,
  override var contentRating: String? = null,
  override var uniqueUrl: String = url
) : LoadResponse, EpisodeResponse {
  override fun getLatestEpisodes(): Map<DubStatus, Int?> {
    return mapOf(DubStatus.None to episodes.maxOfOrNull { it.episode ?: 0 })
  }

  override fun getTotalEpisodeIndex(episode: Int, season: Int): Int = episode
}

abstract class MainAPI {
  companion object {
    var overrideData: HashMap<String, ProvidersInfoJson>? = null
    var settingsForProvider: SettingsJson = SettingsJson()
  }

  fun init() {
    overrideData?.get(this::class.simpleName)?.let { data ->
      overrideWithNewData(data)
    }
  }

  fun overrideWithNewData(data: ProvidersInfoJson) {
    if (!canBeOverridden) return
    this.name = data.name
    if (data.url.isNotBlank() && data.url != "NONE") this.mainUrl = data.url
    this.storedCredentials = data.credentials
  }

  open var name: String = "NONE"
  open var mainUrl: String = "NONE"
  open var storedCredentials: String? = null
  open var canBeOverridden: Boolean = true
  open var sequentialMainPage: Boolean = false
  open var sequentialMainPageDelay: Long = 0L
  open var sequentialMainPageScrollDelay: Long = 0L
  var lastHomepageRequest: Long = 0L
  open var lang: String = "en"
  open val instantLinkLoading: Boolean = false
  open val hasChromecastSupport: Boolean = true
  open val hasDownloadSupport: Boolean = true
  open val usesWebView: Boolean = false
  var sourcePlugin: String? = null
  open val hasMainPage: Boolean = false
  open val hasQuickSearch: Boolean = false
  open val loadLinksTimeoutMs: Long? = null
  open val getMainPageTimeoutMs: Long? = null
  open val searchTimeoutMs: Long? = null
  open val quickSearchTimeoutMs: Long? = null
  open val loadTimeoutMs: Long? = null
  open val supportedSyncNames: Set<SyncIdName> = setOf()
  open val supportedTypes: Set<TvType> = setOf(
    TvType.Movie,
    TvType.TvSeries,
    TvType.Cartoon,
    TvType.Anime,
    TvType.OVA
  )
  open val vpnStatus: VPNStatus = VPNStatus.None
  open val providerType: ProviderType = ProviderType.DirectProvider
  open val mainPage: List<MainPageData> = listOf(MainPageData("", "", false))

  open suspend fun getMainPage(page: Int, request: MainPageRequest): HomePageResponse? {
    throw NotImplementedError()
  }

  open suspend fun search(query: String, page: Int): SearchResponseList? {
    val searchResults = search(query) ?: return null
    return newSearchResponseList(searchResults, false)
  }

  open suspend fun search(query: String): List<SearchResponse>? {
    throw NotImplementedError()
  }

  open suspend fun quickSearch(query: String): List<SearchResponse>? {
    throw NotImplementedError()
  }

  open suspend fun load(url: String): LoadResponse? {
    throw NotImplementedError()
  }

  open suspend fun extractorVerifierJob(extractorData: String?) {
    throw NotImplementedError()
  }

  open suspend fun loadLinks(
    data: String,
    isCasting: Boolean,
    subtitleCallback: (SubtitleFile) -> Unit,
    callback: (ExtractorLink) -> Unit
  ): Boolean {
    throw NotImplementedError()
  }

  open fun getVideoInterceptor(extractorLink: ExtractorLink): Interceptor? = null

  open suspend fun getLoadUrl(name: SyncIdName, id: String): String? = null
}

fun mainPage(url: String, name: String, horizontalImages: Boolean = false): MainPageData {
  return MainPageData(name = name, data = url, horizontalImages = horizontalImages)
}

fun mainPageOf(vararg elements: MainPageData): List<MainPageData> = elements.toList()

fun mainPageOf(vararg elements: Pair<String, String>): List<MainPageData> =
  elements.map { (url, name) -> MainPageData(name = name, data = url) }

fun newHomePageResponse(
  name: String,
  list: List<SearchResponse>,
  hasNext: Boolean? = null
): HomePageResponse = HomePageResponse(listOf(HomePageList(name, list)), hasNext ?: list.isNotEmpty())

fun newHomePageResponse(
  data: MainPageRequest,
  list: List<SearchResponse>,
  hasNext: Boolean? = null
): HomePageResponse = HomePageResponse(
  listOf(HomePageList(data.name, list, data.horizontalImages)),
  hasNext ?: list.isNotEmpty()
)

fun newHomePageResponse(
  list: HomePageList,
  hasNext: Boolean? = null
): HomePageResponse = HomePageResponse(listOf(list), hasNext ?: list.list.isNotEmpty())

fun newHomePageResponse(
  list: List<HomePageList>,
  hasNext: Boolean? = null
): HomePageResponse = HomePageResponse(list, hasNext ?: list.any { it.list.isNotEmpty() })

fun newSearchResponseList(
  list: List<SearchResponse>,
  hasNext: Boolean? = null
): SearchResponseList = SearchResponseList(list, hasNext ?: list.isNotEmpty())

fun List<SearchResponse>.toNewSearchResponseList(hasNext: Boolean? = null): SearchResponseList =
  newSearchResponseList(this, hasNext)

fun MainAPI.newTorrentSearchResponse(
  name: String,
  url: String,
  type: TvType = TvType.Torrent,
  fix: Boolean = true,
  initializer: TorrentSearchResponse.() -> Unit = {}
): TorrentSearchResponse =
  TorrentSearchResponse(name, if (fix) fixUrl(url) else url, this.name, type, null).apply(initializer)

fun MainAPI.newMovieSearchResponse(
  name: String,
  url: String,
  type: TvType = TvType.Movie,
  fix: Boolean = true,
  initializer: MovieSearchResponse.() -> Unit = {}
): MovieSearchResponse =
  MovieSearchResponse(name, if (fix) fixUrl(url) else url, this.name, type).apply(initializer)

fun MainAPI.newLiveSearchResponse(
  name: String,
  url: String,
  type: TvType = TvType.Live,
  fix: Boolean = true,
  initializer: LiveSearchResponse.() -> Unit = {}
): LiveSearchResponse =
  LiveSearchResponse(name, if (fix) fixUrl(url) else url, this.name, type).apply(initializer)

fun MainAPI.newTvSeriesSearchResponse(
  name: String,
  url: String,
  type: TvType = TvType.TvSeries,
  fix: Boolean = true,
  initializer: TvSeriesSearchResponse.() -> Unit = {}
): TvSeriesSearchResponse =
  TvSeriesSearchResponse(name, if (fix) fixUrl(url) else url, this.name, type).apply(initializer)

fun MainAPI.newAnimeSearchResponse(
  name: String,
  url: String,
  type: TvType = TvType.Anime,
  fix: Boolean = true,
  initializer: AnimeSearchResponse.() -> Unit = {}
): AnimeSearchResponse =
  AnimeSearchResponse(name, if (fix) fixUrl(url) else url, this.name, type).apply(initializer)

fun SearchResponse.addQuality(quality: String) {
  this.quality = getQualityFromString(quality)
}

fun SearchResponse.addPoster(url: String?, headers: Map<String, String>? = null) {
  this.posterUrl = url
  this.posterHeaders = headers
}

fun LoadResponse.addPoster(url: String?, headers: Map<String, String>? = null) {
  this.posterUrl = url
  this.posterHeaders = headers
}

fun AnimeSearchResponse.addDubStatus(status: DubStatus, episodes: Int? = null) {
  this.dubStatus = dubStatus?.also { it.add(status) } ?: mutableSetOf(status)
  if (this.type?.isMovieType() != true && episodes != null && episodes > 0) {
    this.episodes[status] = episodes
  }
}

fun AnimeSearchResponse.addDubStatus(isDub: Boolean, episodes: Int? = null) {
  addDubStatus(if (isDub) DubStatus.Dubbed else DubStatus.Subbed, episodes)
}

fun AnimeSearchResponse.addDub(episodes: Int?) {
  if (episodes == null || episodes <= 0) return
  addDubStatus(DubStatus.Dubbed, episodes)
}

fun AnimeSearchResponse.addSub(episodes: Int?) {
  if (episodes == null || episodes <= 0) return
  addDubStatus(DubStatus.Subbed, episodes)
}

fun AnimeSearchResponse.addDubStatus(
  dubExist: Boolean,
  subExist: Boolean,
  dubEpisodes: Int? = null,
  subEpisodes: Int? = null
) {
  if (dubExist) addDubStatus(DubStatus.Dubbed, dubEpisodes)
  if (subExist) addDubStatus(DubStatus.Subbed, subEpisodes)
}

fun AnimeSearchResponse.addDubStatus(status: String, episodes: Int? = null) {
  if (status.contains("(dub)", ignoreCase = true)) {
    addDubStatus(DubStatus.Dubbed, episodes)
  } else if (status.contains("(sub)", ignoreCase = true)) {
    addDubStatus(DubStatus.Subbed, episodes)
  }
}

suspend fun MainAPI.newTorrentLoadResponse(
  name: String,
  url: String,
  magnet: String? = null,
  torrent: String? = null,
  initializer: suspend TorrentLoadResponse.() -> Unit = {}
): TorrentLoadResponse {
  val builder = TorrentLoadResponse(
    name = name,
    url = url,
    apiName = this.name,
    magnet = magnet,
    torrent = torrent,
    plot = null,
    comingSoon = magnet.isNullOrBlank() && torrent.isNullOrBlank()
  )
  builder.initializer()
  return builder
}

suspend fun MainAPI.newAnimeLoadResponse(
  name: String,
  url: String,
  type: TvType,
  comingSoonIfNone: Boolean = true,
  initializer: suspend AnimeLoadResponse.() -> Unit = {}
): AnimeLoadResponse {
  val builder = AnimeLoadResponse(name = name, url = url, apiName = this.name, type = type)
  builder.initializer()
  if (comingSoonIfNone) {
    builder.comingSoon = builder.episodes.values.all { it.isEmpty() }
  }
  return builder
}

suspend fun MainAPI.newLiveStreamLoadResponse(
  name: String,
  url: String,
  dataUrl: String,
  initializer: suspend LiveStreamLoadResponse.() -> Unit = {}
): LiveStreamLoadResponse {
  val builder = LiveStreamLoadResponse(
    name = name,
    url = url,
    apiName = this.name,
    dataUrl = dataUrl,
    comingSoon = dataUrl.isBlank()
  )
  builder.initializer()
  return builder
}

suspend fun <T> MainAPI.newMovieLoadResponse(
  name: String,
  url: String,
  type: TvType,
  data: T?,
  initializer: suspend MovieLoadResponse.() -> Unit = {}
): MovieLoadResponse {
  if (data is String) {
    return newMovieLoadResponse(name, url, type, dataUrl = data, initializer = initializer)
  }
  val dataUrl = data?.toJson() ?: ""
  val builder = MovieLoadResponse(
    name = name,
    url = url,
    apiName = this.name,
    type = type,
    dataUrl = dataUrl,
    comingSoon = dataUrl.isBlank()
  )
  builder.initializer()
  return builder
}

suspend fun MainAPI.newMovieLoadResponse(
  name: String,
  url: String,
  type: TvType,
  dataUrl: String,
  initializer: suspend MovieLoadResponse.() -> Unit = {}
): MovieLoadResponse {
  val builder = MovieLoadResponse(
    name = name,
    url = url,
    apiName = this.name,
    type = type,
    dataUrl = dataUrl,
    comingSoon = dataUrl.isBlank()
  )
  builder.initializer()
  return builder
}

suspend fun MainAPI.newTvSeriesLoadResponse(
  name: String,
  url: String,
  type: TvType,
  episodes: List<Episode>,
  initializer: suspend TvSeriesLoadResponse.() -> Unit = {}
): TvSeriesLoadResponse {
  val builder = TvSeriesLoadResponse(
    name = name,
    url = url,
    apiName = this.name,
    type = type,
    episodes = episodes,
    comingSoon = episodes.isEmpty()
  )
  builder.initializer()
  return builder
}

fun MainAPI.newEpisode(
  url: String,
  initializer: Episode.() -> Unit = {},
  fix: Boolean = true
): Episode {
  val builder = Episode(data = if (fix) fixUrl(url) else url)
  builder.initializer()
  return builder
}

fun <T> MainAPI.newEpisode(
  data: T,
  initializer: Episode.() -> Unit = {}
): Episode {
  if (data is String) return newEpisode(url = data, initializer = initializer)
  val builder = Episode(data = data?.toJson() ?: throw ErrorLoadingException("invalid newEpisode"))
  builder.initializer()
  return builder
}

fun base64DecodeArray(string: String): ByteArray {
  val cleaned = string.trim()
  return try {
    Base64.decode(cleaned, Base64.DEFAULT)
  } catch (_: Throwable) {
    Base64.decode(cleaned, Base64.URL_SAFE)
  }
}

fun base64Decode(string: String): String {
  val bytes = base64DecodeArray(string)
  return try {
    bytes.toString(Charsets.UTF_8)
  } catch (_: Throwable) {
    buildString(bytes.size) {
      for (b in bytes) append((b.toInt() and 0xFF).toChar())
    }
  }
}

fun base64Encode(array: ByteArray): String {
  return Base64.encodeToString(array, Base64.NO_WRAP)
}

fun fixTitle(str: String): String {
  return str.trim().split(Regex("\\s+")).joinToString(" ") { word ->
    word.replaceFirstChar { ch -> if (ch.isLowerCase()) ch.titlecase() else ch.toString() }
  }
}

fun MainAPI.fixUrlNull(url: String?): String? {
  if (url.isNullOrEmpty()) return null
  return fixUrl(url)
}

fun MainAPI.fixUrl(url: String): String {
  if (url.startsWith("http") || url.startsWith("{\"") || url.startsWith("[")) {
    return url
  }
  if (url.isEmpty()) return ""
  return if (url.startsWith("//")) {
    "https:$url"
  } else if (url.startsWith('/')) {
    mainUrl.trimEnd('/') + url
  } else {
    "${mainUrl.trimEnd('/')}/$url"
  }
}

fun MainAPI.updateUrl(url: String): String {
  return try {
    val orig = URI(url)
    val base = URI(mainUrl)
    URI(base.scheme, base.authority, orig.path, orig.query, orig.fragment).toString()
  } catch (_: Throwable) {
    url
  }
}

fun sortUrls(urls: Set<ExtractorLink>): List<ExtractorLink> = urls.sortedBy { -it.quality }

fun getQualityFromString(string: String?): SearchQuality? {
  val check = (string ?: return null).trim().lowercase().replace(" ", "")
  return when (check) {
    "cam" -> SearchQuality.Cam
    "camrip", "rip" -> SearchQuality.CamRip
    "hdcam", "hdtc", "hdts" -> SearchQuality.HdCam
    "highquality", "hq" -> SearchQuality.HQ
    "highdefinition", "hdrip", "hd", "hdtv", "fhd" -> SearchQuality.HD
    "telecine", "tc" -> SearchQuality.Telecine
    "telesync", "ts" -> SearchQuality.Telesync
    "dvd", "dvdrip", "dvdscr" -> SearchQuality.DVD
    "blueray", "bluray", "blu", "br", "blue" -> SearchQuality.BlueRay
    "standard", "sd" -> SearchQuality.SD
    "4k" -> SearchQuality.FourK
    "uhd" -> SearchQuality.UHD
    "wp", "workprint" -> SearchQuality.WorkPrint
    "webrip", "webdl", "web" -> SearchQuality.WebRip
    "hdr" -> SearchQuality.HDR
    "sdr" -> SearchQuality.SDR
    else -> null
  }
}

fun getDurationFromString(input: String?): Int? {
  val cleanInput = input?.trim()?.replace(" ", "") ?: return null
  Regex("(\\d+\\shr)|(\\d+\\shour)|(\\d+\\smin)|(\\d+\\ssec)").findAll(input).let { values ->
    var seconds = 0
    values.forEach { m ->
      val timeText = m.value
      if (timeText.isNotBlank()) {
        val time = timeText.filter { it.isDigit() }.toIntOrNull() ?: 0
        val scale = timeText.filter { !it.isDigit() }.trim()
        seconds += when (scale) {
          "hr", "hour" -> time * 3600
          "min" -> time * 60
          "sec" -> time
          else -> 0
        }
      }
    }
    if (seconds > 0) return seconds / 60
  }
  Regex("([0-9]+)h.*?([0-9]+)m").find(cleanInput)?.groupValues?.let { v ->
    val h = v.getOrNull(1)?.toIntOrNull()
    val m = v.getOrNull(2)?.toIntOrNull()
    if (h != null && m != null) return h * 60 + m
  }
  Regex("([0-9]+)m").find(cleanInput)?.groupValues?.getOrNull(1)?.toIntOrNull()?.let { return it }
  return null
}

fun fetchUrls(text: String?): List<String> {
  if (text.isNullOrEmpty()) return emptyList()
  val linkRegex =
    Regex("""(https?://(www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_+.~#?&/=]*))""")
  return linkRegex.findAll(text).map { it.value.trim().removeSurrounding("\"") }.toList()
}
