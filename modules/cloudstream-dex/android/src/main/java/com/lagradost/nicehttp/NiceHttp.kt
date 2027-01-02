@file:Suppress("UNUSED", "MemberVisibilityCanBePrivate")

package com.lagradost.nicehttp

import kotlinx.coroutines.suspendCancellableCoroutine
import okhttp3.CacheControl
import okhttp3.Call
import okhttp3.Callback
import okhttp3.FormBody
import okhttp3.Headers
import okhttp3.Headers.Companion.toHeaders
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.Interceptor
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import okhttp3.ResponseBody
import okhttp3.ResponseBody.Companion.toResponseBody
import org.json.JSONArray
import org.json.JSONObject
import org.jsoup.Jsoup
import org.jsoup.nodes.Document
import java.io.File
import java.io.IOException
import java.net.URLEncoder
import java.security.SecureRandom
import java.security.cert.X509Certificate
import java.util.concurrent.TimeUnit
import javax.net.ssl.SSLContext
import javax.net.ssl.TrustManager
import javax.net.ssl.X509TrustManager
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlin.reflect.KClass

interface ResponseParser {
  fun <T : Any> parse(text: String, kClass: KClass<T>): T
  fun <T : Any> parseSafe(text: String, kClass: KClass<T>): T?
  fun writeValueAsString(obj: Any): String
}

data class JsonAsString(val string: String)

object RequestBodyTypes {
  const val JSON = "application/json;charset=utf-8"
  const val TEXT = "text/plain;charset=utf-8"
}

class NiceFile(
  val name: String,
  val fileName: String,
  val file: File?,
  val fileType: String?
) {
  constructor(name: String, value: String) : this(name, value, null, null)
  constructor(name: String, file: File) : this(name, file.name, file, null)
  constructor(file: File) : this(file.name, file)
}

fun Map<String, String>.toNiceFiles(): List<NiceFile> =
  this.map { NiceFile(it.key, it.value) }

internal fun Headers.parseCookieMap(headerName: String): Map<String, String> {
  val result = linkedMapOf<String, String>()
  for (value in values(headerName)) {
    val firstPart = value.substringBefore(';')
    val eq = firstPart.indexOf('=')
    if (eq > 0) {
      val k = firstPart.substring(0, eq).trim()
      val v = firstPart.substring(eq + 1).trim()
      if (k.isNotEmpty()) result[k] = v
    }
  }
  return result
}

val Response.cookies: Map<String, String>
  get() = this.headers.parseCookieMap("Set-Cookie")

val Request.cookies: Map<String, String>
  get() = this.headers.parseCookieMap("Cookie")

class NiceResponse(
  val okhttpResponse: Response,
  val parser: ResponseParser?
) {
  private val cachedBytes: ByteArray by lazy {
    try {
      okhttpResponse.use { resp ->
        val body = resp.body ?: return@use ByteArray(0)
        val maxBytes = 6 * 1024 * 1024
        val contentLength = resp.header("content-length")?.toLongOrNull() ?: -1L
        if (contentLength > maxBytes) {
          return@use ByteArray(0)
        }
        val out = java.io.ByteArrayOutputStream()
        val buf = ByteArray(16 * 1024)
        var total = 0
        body.byteStream().use { input ->
          while (true) {
            val read = input.read(buf)
            if (read <= 0) break
            total += read
            if (total > maxBytes) break
            out.write(buf, 0, read)
          }
        }
        out.toByteArray()
      }
    } catch (_: Throwable) {
      ByteArray(0)
    }
  }

  val text: String by lazy {
    cachedBytes.toString(Charsets.UTF_8)
  }

  val textLarge: String by lazy { text }

  val url: String by lazy { okhttpResponse.request.url.toString() }

  val cookies: Map<String, String> by lazy { okhttpResponse.cookies }

  val body: ResponseBody by lazy {
    cachedBytes.toResponseBody(okhttpResponse.body?.contentType())
  }

  val code: Int = okhttpResponse.code
  val headers: Headers = okhttpResponse.headers

  val size: Long? by lazy {
    okhttpResponse.headers["content-length"]?.toLongOrNull()
  }

  val isSuccessful: Boolean = okhttpResponse.isSuccessful

  val document: Document by lazy { Jsoup.parse(text, url) }
  val documentLarge: Document by lazy { document }

  inline fun <reified T : Any> parsed(): T {
    return parser!!.parse(this.text, T::class)
  }

  inline fun <reified T : Any> parsedSafe(): T? {
    return try {
      parser?.parseSafe(this.text, T::class)
    } catch (_: Exception) {
      null
    }
  }

  inline fun <reified T : Any> parsedLarge(): T = parsed()
  inline fun <reified T : Any> parsedSafeLarge(): T? = parsedSafe()

  override fun toString(): String = text
}

private val mustHaveBody = setOf("POST", "PUT", "PATCH")
private val cantHaveBody = setOf("GET", "HEAD")

fun addParamsToUrl(url: String, params: Map<String, String>): String {
  if (params.isEmpty()) return url
  val parsed = url.toHttpUrlOrNull()
  if (parsed != null) {
    val builder = parsed.newBuilder()
    params.forEach { (k, v) -> builder.addQueryParameter(k, v) }
    return builder.build().toString()
  }
  val sep = if (url.contains("?")) "&" else "?"
  val query = params.entries.joinToString("&") {
    "${URLEncoder.encode(it.key, "UTF-8")}=${URLEncoder.encode(it.value, "UTF-8")}"
  }
  return "$url$sep$query"
}

fun getHeaders(
  headers: Map<String, String>,
  referer: String?,
  cookie: Map<String, String>
): Headers {
  val refererMap = if (!referer.isNullOrBlank()) mapOf("referer" to referer) else emptyMap()
  val cookieMap = if (cookie.isNotEmpty()) {
    mapOf("Cookie" to cookie.entries.joinToString("; ") { "${it.key}=${it.value}" })
  } else {
    emptyMap()
  }
  val merged = linkedMapOf<String, String>()
  for ((k, v) in headers) merged[k.lowercase()] = v
  for ((k, v) in cookieMap) merged[k.lowercase()] = v
  for ((k, v) in refererMap) merged[k.lowercase()] = v
  return merged.toHeaders()
}

fun getData(
  method: String,
  data: Map<String, String>?,
  files: List<NiceFile>?,
  json: Any?,
  requestBody: RequestBody?,
  responseParser: ResponseParser?
): RequestBody? {
  val upper = method.uppercase()
  if (cantHaveBody.contains(upper)) return null
  if (requestBody != null) return requestBody

  val body: RequestBody? = when {
    !data.isNullOrEmpty() -> {
      val builder = FormBody.Builder()
      data.forEach { (k, v) -> builder.add(k, v) }
      builder.build()
    }
    json != null -> {
      val jsonString = when (json) {
        is JSONObject -> json.toString()
        is JSONArray -> json.toString()
        is String -> json
        is JsonAsString -> json.string
        else -> responseParser?.writeValueAsString(json) ?: json.toString()
      }
      val type = if (json is String) RequestBodyTypes.TEXT else RequestBodyTypes.JSON
      jsonString.toRequestBody(type.toMediaTypeOrNull())
    }
    !files.isNullOrEmpty() -> {
      val builder = MultipartBody.Builder().setType(MultipartBody.FORM)
      files.forEach { item ->
        if (item.file != null) {
          builder.addFormDataPart(
            item.name,
            item.fileName,
            item.file.asRequestBody(item.fileType?.toMediaTypeOrNull())
          )
        } else {
          builder.addFormDataPart(item.name, item.fileName)
        }
      }
      builder.build()
    }
    else -> null
  }

  return body ?: if (mustHaveBody.contains(upper)) FormBody.Builder().build() else null
}

fun OkHttpClient.Builder.ignoreAllSSLErrors(): OkHttpClient.Builder {
  return try {
    val trustManager = object : X509TrustManager {
      override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
      override fun checkClientTrusted(certs: Array<X509Certificate>, authType: String) = Unit
      override fun checkServerTrusted(certs: Array<X509Certificate>, authType: String) = Unit
    }
    val sslContext = SSLContext.getInstance("TLS").apply {
      init(null, arrayOf<TrustManager>(trustManager), SecureRandom())
    }
    sslSocketFactory(sslContext.socketFactory, trustManager)
    hostnameVerifier { _, _ -> true }
  } catch (_: Throwable) {
    this
  }
}

fun requestCreator(
  method: String,
  url: String,
  headers: Map<String, String> = emptyMap(),
  referer: String? = null,
  params: Map<String, String> = emptyMap(),
  cookies: Map<String, String> = emptyMap(),
  data: Map<String, String>? = null,
  files: List<NiceFile>? = null,
  json: Any? = null,
  requestBody: RequestBody? = null,
  cacheTime: Int? = null,
  cacheUnit: TimeUnit? = null,
  responseParser: ResponseParser? = null
): Request {
  return Request.Builder()
    .url(addParamsToUrl(url, params))
    .headers(getHeaders(headers, referer, cookies))
    .method(method, getData(method, data, files, json, requestBody, responseParser))
    .apply {
      if (cacheTime != null && cacheUnit != null && cacheTime > 0) {
        cacheControl(CacheControl.Builder().maxAge(cacheTime, cacheUnit).build())
      }
    }
    .build()
}

suspend fun Call.awaitResponse(): Response = suspendCancellableCoroutine { cont ->
  cont.invokeOnCancellation {
    try {
      cancel()
    } catch (_: Throwable) {
    }
  }
  enqueue(object : Callback {
    override fun onFailure(call: Call, e: IOException) {
      if (cont.isActive) cont.resumeWithException(e)
    }

    override fun onResponse(call: Call, response: Response) {
      if (cont.isActive) cont.resume(response) else response.close()
    }
  })
}

open class Requests(
  var baseClient: OkHttpClient = OkHttpClient.Builder()
    .connectionPool(okhttp3.ConnectionPool(24, 5, TimeUnit.MINUTES))
    .dispatcher(okhttp3.Dispatcher().apply {
      maxRequests = 96
      maxRequestsPerHost = 12
    })
    .connectTimeout(6, TimeUnit.SECONDS)
    .readTimeout(10, TimeUnit.SECONDS)
    .writeTimeout(8, TimeUnit.SECONDS)
    .followRedirects(true)
    .followSslRedirects(true)
    .build(),
  var defaultHeaders: Map<String, String> = mapOf(
    "user-agent" to "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
  ),
  var defaultReferer: String? = null,
  var defaultData: Map<String, String> = emptyMap(),
  var defaultCookies: Map<String, String> = emptyMap(),
  var defaultCacheTime: Int = 0,
  var defaultCacheTimeUnit: TimeUnit = TimeUnit.MINUTES,
  var defaultTimeOut: Long = 0L,
  var responseParser: ResponseParser? = null
) {
  @Volatile
  private var diskCacheAttached = false

  fun configureHttpCache(cacheDir: java.io.File, maxSizeBytes: Long = 24L * 1024L * 1024L) {
    if (diskCacheAttached || maxSizeBytes <= 0L) return
    synchronized(this) {
      if (diskCacheAttached) return
      try {
        if (!cacheDir.exists()) cacheDir.mkdirs()
        baseClient = baseClient.newBuilder()
          .cache(okhttp3.Cache(cacheDir, maxSizeBytes))
          .build()
        diskCacheAttached = true
      } catch (_: Throwable) {
        // Ignore cache init errors on restricted storage
      }
    }
  }

  open suspend fun custom(
    method: String,
    url: String,
    headers: Map<String, String> = emptyMap(),
    referer: String? = null,
    params: Map<String, String> = emptyMap(),
    cookies: Map<String, String> = emptyMap(),
    data: Map<String, String>? = defaultData,
    files: List<NiceFile>? = null,
    json: Any? = null,
    requestBody: RequestBody? = null,
    allowRedirects: Boolean = true,
    cacheTime: Int = defaultCacheTime,
    cacheUnit: TimeUnit = defaultCacheTimeUnit,
    timeout: Long = defaultTimeOut,
    interceptor: Interceptor? = null,
    verify: Boolean = true,
    responseParser: ResponseParser? = this.responseParser
  ): NiceResponse {
    val needsCustomClient =
      !allowRedirects || timeout > 0 || !verify || interceptor != null
    val effectiveClient: OkHttpClient = if (!needsCustomClient) {
      baseClient
    } else {
      val clientBuilder = baseClient.newBuilder()
        .followRedirects(allowRedirects)
        .followSslRedirects(allowRedirects)

      if (timeout > 0) {
        clientBuilder
          .callTimeout(timeout, TimeUnit.SECONDS)
          .connectTimeout(timeout, TimeUnit.SECONDS)
          .readTimeout(timeout, TimeUnit.SECONDS)
          .writeTimeout(timeout, TimeUnit.SECONDS)
      }
      if (!verify) {
        clientBuilder.ignoreAllSSLErrors()
      }
      if (interceptor != null) {
        clientBuilder.addInterceptor(interceptor)
      }
      clientBuilder.build()
    }

    val mergedHeaders = defaultHeaders + headers
    val mergedCookies = defaultCookies + cookies
    val effectiveReferer = referer ?: defaultReferer

    val req = requestCreator(
      method = method,
      url = url,
      headers = mergedHeaders,
      referer = effectiveReferer,
      params = params,
      cookies = mergedCookies,
      data = data,
      files = files,
      json = json,
      requestBody = requestBody,
      cacheTime = cacheTime,
      cacheUnit = cacheUnit,
      responseParser = responseParser
    )

    val response = effectiveClient.newCall(req).awaitResponse()
    return NiceResponse(response, responseParser)
  }

  suspend fun get(
    url: String,
    headers: Map<String, String> = mapOf(),
    referer: String? = null,
    params: Map<String, String> = mapOf(),
    cookies: Map<String, String> = mapOf(),
    allowRedirects: Boolean = true,
    cacheTime: Int = defaultCacheTime,
    cacheUnit: TimeUnit = defaultCacheTimeUnit,
    timeout: Long = defaultTimeOut,
    interceptor: Interceptor? = null,
    verify: Boolean = true,
    responseParser: ResponseParser? = this.responseParser
  ): NiceResponse = custom(
    "GET", url, headers, referer, params, cookies, null, null, null, null,
    allowRedirects, cacheTime, cacheUnit, timeout, interceptor, verify, responseParser
  )

  suspend fun post(
    url: String,
    headers: Map<String, String> = mapOf(),
    referer: String? = null,
    params: Map<String, String> = mapOf(),
    cookies: Map<String, String> = mapOf(),
    data: Map<String, String>? = defaultData,
    files: List<NiceFile>? = null,
    json: Any? = null,
    requestBody: RequestBody? = null,
    allowRedirects: Boolean = true,
    cacheTime: Int = defaultCacheTime,
    cacheUnit: TimeUnit = defaultCacheTimeUnit,
    timeout: Long = defaultTimeOut,
    interceptor: Interceptor? = null,
    verify: Boolean = true,
    responseParser: ResponseParser? = this.responseParser
  ): NiceResponse = custom(
    "POST", url, headers, referer, params, cookies, data, files, json, requestBody,
    allowRedirects, cacheTime, cacheUnit, timeout, interceptor, verify, responseParser
  )

  suspend fun put(
    url: String,
    headers: Map<String, String> = mapOf(),
    referer: String? = null,
    params: Map<String, String> = mapOf(),
    cookies: Map<String, String> = mapOf(),
    data: Map<String, String>? = defaultData,
    files: List<NiceFile>? = null,
    json: Any? = null,
    requestBody: RequestBody? = null,
    allowRedirects: Boolean = true,
    cacheTime: Int = defaultCacheTime,
    cacheUnit: TimeUnit = defaultCacheTimeUnit,
    timeout: Long = defaultTimeOut,
    interceptor: Interceptor? = null,
    verify: Boolean = true,
    responseParser: ResponseParser? = this.responseParser
  ): NiceResponse = custom(
    "PUT", url, headers, referer, params, cookies, data, files, json, requestBody,
    allowRedirects, cacheTime, cacheUnit, timeout, interceptor, verify, responseParser
  )

  suspend fun delete(
    url: String,
    headers: Map<String, String> = mapOf(),
    referer: String? = null,
    params: Map<String, String> = mapOf(),
    cookies: Map<String, String> = mapOf(),
    data: Map<String, String>? = defaultData,
    files: List<NiceFile>? = null,
    json: Any? = null,
    requestBody: RequestBody? = null,
    allowRedirects: Boolean = true,
    cacheTime: Int = defaultCacheTime,
    cacheUnit: TimeUnit = defaultCacheTimeUnit,
    timeout: Long = defaultTimeOut,
    interceptor: Interceptor? = null,
    verify: Boolean = true,
    responseParser: ResponseParser? = this.responseParser
  ): NiceResponse = custom(
    "DELETE", url, headers, referer, params, cookies, data, files, json, requestBody,
    allowRedirects, cacheTime, cacheUnit, timeout, interceptor, verify, responseParser
  )

  suspend fun head(
    url: String,
    headers: Map<String, String> = mapOf(),
    referer: String? = null,
    params: Map<String, String> = mapOf(),
    cookies: Map<String, String> = mapOf(),
    allowRedirects: Boolean = true,
    cacheTime: Int = defaultCacheTime,
    cacheUnit: TimeUnit = defaultCacheTimeUnit,
    timeout: Long = defaultTimeOut,
    interceptor: Interceptor? = null,
    verify: Boolean = true,
    responseParser: ResponseParser? = this.responseParser
  ): NiceResponse = custom(
    "HEAD", url, headers, referer, params, cookies, null, null, null, null,
    allowRedirects, cacheTime, cacheUnit, timeout, interceptor, verify, responseParser
  )

  suspend fun patch(
    url: String,
    headers: Map<String, String> = mapOf(),
    referer: String? = null,
    params: Map<String, String> = mapOf(),
    cookies: Map<String, String> = mapOf(),
    data: Map<String, String>? = defaultData,
    files: List<NiceFile>? = null,
    json: Any? = null,
    requestBody: RequestBody? = null,
    allowRedirects: Boolean = true,
    cacheTime: Int = defaultCacheTime,
    cacheUnit: TimeUnit = defaultCacheTimeUnit,
    timeout: Long = defaultTimeOut,
    interceptor: Interceptor? = null,
    verify: Boolean = true,
    responseParser: ResponseParser? = this.responseParser
  ): NiceResponse = custom(
    "PATCH", url, headers, referer, params, cookies, data, files, json, requestBody,
    allowRedirects, cacheTime, cacheUnit, timeout, interceptor, verify, responseParser
  )

  suspend fun options(
    url: String,
    headers: Map<String, String> = mapOf(),
    referer: String? = null,
    params: Map<String, String> = mapOf(),
    cookies: Map<String, String> = mapOf(),
    data: Map<String, String>? = defaultData,
    files: List<NiceFile>? = null,
    json: Any? = null,
    requestBody: RequestBody? = null,
    allowRedirects: Boolean = true,
    cacheTime: Int = defaultCacheTime,
    cacheUnit: TimeUnit = defaultCacheTimeUnit,
    timeout: Long = defaultTimeOut,
    interceptor: Interceptor? = null,
    verify: Boolean = true,
    responseParser: ResponseParser? = this.responseParser
  ): NiceResponse = custom(
    "OPTIONS", url, headers, referer, params, cookies, data, files, json, requestBody,
    allowRedirects, cacheTime, cacheUnit, timeout, interceptor, verify, responseParser
  )
}
