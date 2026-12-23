package com.lagradost.cloudstream3

import okhttp3.FormBody
import okhttp3.Headers.Companion.toHeaders
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.jsoup.Jsoup
import org.jsoup.nodes.Document
import java.net.URL
import java.util.concurrent.TimeUnit

class NiceResponse(
  val text: String,
  val url: String,
  val code: Int
) {
  val document: Document by lazy { Jsoup.parse(text, url) }
  val isSuccessful: Boolean get() = code in 200..299
}

object app {
  private val client = OkHttpClient.Builder()
    .connectTimeout(20, TimeUnit.SECONDS)
    .readTimeout(25, TimeUnit.SECONDS)
    .followRedirects(true)
    .build()

  suspend fun get(
    url: String,
    headers: Map<String, String> = emptyMap(),
    referer: String? = null,
    params: Map<String, String> = emptyMap()
  ): NiceResponse {
    val finalUrl = buildUrlWithParams(url, params)
    val allHeaders = headers.toMutableMap()
    if (!referer.isNullOrBlank()) allHeaders["Referer"] = referer
    if (!allHeaders.containsKey("User-Agent")) {
      allHeaders["User-Agent"] = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36"
    }
    val request = Request.Builder()
      .url(finalUrl)
      .headers(allHeaders.toHeaders())
      .get()
      .build()
    client.newCall(request).execute().use { resp ->
      return NiceResponse(resp.body?.string().orEmpty(), resp.request.url.toString(), resp.code)
    }
  }

  suspend fun post(
    url: String,
    headers: Map<String, String> = emptyMap(),
    data: Map<String, String> = emptyMap(),
    json: Any? = null,
    referer: String? = null
  ): NiceResponse {
    val allHeaders = headers.toMutableMap()
    if (!referer.isNullOrBlank()) allHeaders["Referer"] = referer
    if (!allHeaders.containsKey("User-Agent")) {
      allHeaders["User-Agent"] = "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36"
    }

    val body = if (json != null) {
      json.toString().toRequestBody("application/json; charset=utf-8".toMediaTypeOrNull())
    } else {
      val form = FormBody.Builder()
      data.forEach { (k, v) -> form.add(k, v) }
      form.build()
    }

    val request = Request.Builder()
      .url(url)
      .headers(allHeaders.toHeaders())
      .post(body)
      .build()
    client.newCall(request).execute().use { resp ->
      return NiceResponse(resp.body?.string().orEmpty(), resp.request.url.toString(), resp.code)
    }
  }

  private fun buildUrlWithParams(url: String, params: Map<String, String>): String {
    if (params.isEmpty()) return url
    val sep = if (url.contains("?")) "&" else "?"
    val query = params.entries.joinToString("&") {
      "${java.net.URLEncoder.encode(it.key, "UTF-8")}=${java.net.URLEncoder.encode(it.value, "UTF-8")}"
    }
    return "$url$sep$query"
  }
}

open class MainAPI {
  open var name: String = "Plugin"
  open var mainUrl: String = "https://example.com"
  open var lang: String = "tr"
  open var hasMainPage: Boolean = false
  open var hasQuickSearch: Boolean = false
  open val supportedTypes: Set<TvType> = setOf(TvType.Movie, TvType.TvSeries)
  open val mainPage: List<MainPageData> = emptyList()

  open suspend fun getMainPage(page: Int, request: MainPageRequest): HomePageResponse? = null
  open suspend fun search(query: String): List<SearchResponse>? = emptyList()
  open suspend fun load(url: String): LoadResponse? = null
  open suspend fun loadLinks(
    data: String,
    isCasting: Boolean,
    subtitleCallback: (SubtitleFile) -> Unit,
    callback: (ExtractorLink) -> Unit
  ): Boolean = false

  fun fixUrl(url: String): String {
    if (url.isBlank()) return ""
    if (url.startsWith("http://") || url.startsWith("https://")) return url
    if (url.startsWith("//")) return "https:$url"
    return try {
      URL(URL(mainUrl), url).toString()
    } catch (_: Exception) {
      url
    }
  }

  fun fixUrlNull(url: String?): String? {
    if (url.isNullOrBlank()) return null
    return fixUrl(url)
  }

  fun newMovieSearchResponse(
    name: String,
    url: String,
    type: TvType = TvType.Movie,
    initializer: MovieSearchResponse.() -> Unit = {}
  ): MovieSearchResponse = MovieSearchResponse(name, fixUrl(url), this.name, type).apply(initializer)

  fun newTvSeriesSearchResponse(
    name: String,
    url: String,
    type: TvType = TvType.TvSeries,
    initializer: TvSeriesSearchResponse.() -> Unit = {}
  ): TvSeriesSearchResponse = TvSeriesSearchResponse(name, fixUrl(url), this.name, type).apply(initializer)

  fun newAnimeSearchResponse(
    name: String,
    url: String,
    type: TvType = TvType.Anime,
    initializer: AnimeSearchResponse.() -> Unit = {}
  ): AnimeSearchResponse = AnimeSearchResponse(name, fixUrl(url), this.name, type).apply(initializer)

  fun newLiveSearchResponse(
    name: String,
    url: String,
    type: TvType = TvType.Live,
    initializer: LiveSearchResponse.() -> Unit = {}
  ): LiveSearchResponse = LiveSearchResponse(name, fixUrl(url), this.name, type).apply(initializer)

  suspend fun newMovieLoadResponse(
    name: String,
    url: String,
    type: TvType = TvType.Movie,
    dataUrl: String,
    initializer: suspend MovieLoadResponse.() -> Unit = {}
  ): MovieLoadResponse = MovieLoadResponse(name, fixUrl(url), this.name, type, dataUrl).apply { initializer() }

  suspend fun newTvSeriesLoadResponse(
    name: String,
    url: String,
    type: TvType = TvType.TvSeries,
    episodes: List<Episode>,
    initializer: suspend TvSeriesLoadResponse.() -> Unit = {}
  ): TvSeriesLoadResponse = TvSeriesLoadResponse(name, fixUrl(url), this.name, type, episodes).apply { initializer() }

  fun newEpisode(
    data: String,
    initializer: Episode.() -> Unit = {}
  ): Episode = Episode(data).apply(initializer)

  fun newHomePageResponse(
    items: List<HomePageList>,
    hasNext: Boolean = false
  ): HomePageResponse = HomePageResponse(items, hasNext)

  fun newHomePageResponse(
    item: HomePageList,
    hasNext: Boolean = false
  ): HomePageResponse = HomePageResponse(listOf(item), hasNext)
}
