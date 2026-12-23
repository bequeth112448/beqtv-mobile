package com.lagradost.cloudstream3

enum class TvType {
  Movie,
  AnimeMovie,
  TvSeries,
  Cartoon,
  Anime,
  OVA,
  Torrent,
  Documentary,
  AsianDrama,
  Live,
  NSFW,
  Others,
  Music,
  AudioBook,
  CustomMedia,
  Audio
}

enum class SearchQuality {
  CAM,
  CamRip,
  HDCam,
  Telesync,
  Workprint,
  Telecine,
  HQ,
  HD,
  HDR,
  BlueRay,
  DVD,
  SD,
  FourK,
  UHD,
  SDR,
  WebRip
}

data class MainPageData(
  val name: String,
  val data: String,
  val horizontalImages: Boolean = false
)

data class MainPageRequest(
  val name: String,
  val data: String,
  val horizontalImages: Boolean = false
)

interface SearchResponse {
  val name: String
  val url: String
  val apiName: String
  val type: TvType?
  val posterUrl: String?
  val posterHeaders: Map<String, String>?
  val id: Int?
  val quality: SearchQuality?
}

data class MovieSearchResponse(
  override val name: String,
  override val url: String,
  override val apiName: String = "",
  override val type: TvType? = TvType.Movie,
  override var posterUrl: String? = null,
  var year: Int? = null,
  override var id: Int? = null,
  override var quality: SearchQuality? = null,
  override var posterHeaders: Map<String, String>? = null
) : SearchResponse

data class TvSeriesSearchResponse(
  override val name: String,
  override val url: String,
  override val apiName: String = "",
  override val type: TvType? = TvType.TvSeries,
  override var posterUrl: String? = null,
  var year: Int? = null,
  var episodes: Int? = null,
  override var id: Int? = null,
  override var quality: SearchQuality? = null,
  override var posterHeaders: Map<String, String>? = null
) : SearchResponse

data class AnimeSearchResponse(
  override val name: String,
  override val url: String,
  override val apiName: String = "",
  override val type: TvType? = TvType.Anime,
  override var posterUrl: String? = null,
  var year: Int? = null,
  override var id: Int? = null,
  override var quality: SearchQuality? = null,
  override var posterHeaders: Map<String, String>? = null
) : SearchResponse

data class LiveSearchResponse(
  override val name: String,
  override val url: String,
  override val apiName: String = "",
  override val type: TvType? = TvType.Live,
  override var posterUrl: String? = null,
  override var id: Int? = null,
  override var quality: SearchQuality? = null,
  override var posterHeaders: Map<String, String>? = null,
  var lang: String? = null
) : SearchResponse

data class HomePageList(
  val name: String,
  val list: List<SearchResponse>,
  val isHorizontalImages: Boolean = false
)

data class HomePageResponse(
  val items: List<HomePageList>,
  val hasNext: Boolean = false
)

data class Episode(
  var data: String,
  var name: String? = null,
  var season: Int? = null,
  var episode: Int? = null,
  var posterUrl: String? = null,
  var rating: Int? = null,
  var description: String? = null,
  var date: Long? = null
)

interface LoadResponse {
  val name: String
  val url: String
  val apiName: String
  val type: TvType
  val posterUrl: String?
  val backgroundPosterUrl: String?
  val year: Int?
  val plot: String?
  val rating: Int?
  val tags: List<String>?
}

data class MovieLoadResponse(
  override val name: String,
  override val url: String,
  override val apiName: String,
  override val type: TvType = TvType.Movie,
  var dataUrl: String = "",
  override var posterUrl: String? = null,
  override var backgroundPosterUrl: String? = null,
  override var year: Int? = null,
  override var plot: String? = null,
  override var rating: Int? = null,
  override var tags: List<String>? = null
) : LoadResponse

data class TvSeriesLoadResponse(
  override val name: String,
  override val url: String,
  override val apiName: String,
  override val type: TvType = TvType.TvSeries,
  var episodes: List<Episode> = emptyList(),
  override var posterUrl: String? = null,
  override var backgroundPosterUrl: String? = null,
  override var year: Int? = null,
  override var plot: String? = null,
  override var rating: Int? = null,
  override var tags: List<String>? = null
) : LoadResponse

data class SubtitleFile(
  val lang: String,
  val url: String,
  val headers: Map<String, String>? = null
)

data class ExtractorLink(
  val source: String,
  val name: String,
  val url: String,
  val referer: String = "",
  val quality: Int = 0,
  val isM3u8: Boolean = false,
  val headers: Map<String, String> = mapOf(),
  val extractorData: String? = null
)
