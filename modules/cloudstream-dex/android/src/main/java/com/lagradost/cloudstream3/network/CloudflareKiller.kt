@file:Suppress("UNUSED")

package com.lagradost.cloudstream3.network

import android.webkit.CookieManager
import okhttp3.Headers
import okhttp3.Headers.Companion.toHeaders
import okhttp3.Interceptor
import okhttp3.Request
import okhttp3.Response
import java.net.URI
import java.util.concurrent.ConcurrentHashMap

class CloudflareKiller : Interceptor {
  companion object {
    const val TAG = "CloudflareKiller"
    private val ERROR_CODES = listOf(403, 503)
    private val CLOUDFLARE_SERVERS = listOf("cloudflare-nginx", "cloudflare")

    fun parseCookieMap(cookie: String): Map<String, String> {
      return cookie.split(";").associate {
        val eq = it.indexOf('=')
        if (eq > 0) {
          it.substring(0, eq).trim() to it.substring(eq + 1).trim()
        } else {
          "" to ""
        }
      }.filter { it.key.isNotBlank() && it.value.isNotBlank() }
    }
  }

  val savedCookies: MutableMap<String, Map<String, String>> = ConcurrentHashMap()

  private fun getWebViewCookie(url: String): String? {
    return try {
      CookieManager.getInstance()?.getCookie(url)
    } catch (_: Throwable) {
      null
    }
  }

  private fun tryLoadWebViewClearance(request: Request): Map<String, String>? {
    val host = request.url.host
    val cookie = getWebViewCookie(request.url.toString()) ?: return null
    if (!cookie.contains("cf_clearance")) return null
    val parsed = parseCookieMap(cookie)
    if (parsed.isNotEmpty()) {
      savedCookies[host] = parsed
      return parsed
    }
    return null
  }

  fun getCookieHeaders(url: String): Headers {
    val host = try {
      URI(url).host.orEmpty()
    } catch (_: Throwable) {
      ""
    }
    val cookies = savedCookies[host] ?: run {
      val wv = getWebViewCookie(url)
      if (wv != null && wv.contains("cf_clearance")) {
        parseCookieMap(wv).also { if (it.isNotEmpty()) savedCookies[host] = it }
      } else {
        null
      }
    }
    if (cookies.isNullOrEmpty()) return emptyMap<String, String>().toHeaders()
    val cookieHeader = cookies.entries.joinToString("; ") { "${it.key}=${it.value}" }
    return mapOf("Cookie" to cookieHeader).toHeaders()
  }

  override fun intercept(chain: Interceptor.Chain): Response {
    val request = chain.request()
    val host = request.url.host
    val existing = savedCookies[host]
    val finalReq = if (!existing.isNullOrEmpty() && request.header("Cookie") == null) {
      request.newBuilder()
        .header("Cookie", existing.entries.joinToString("; ") { "${it.key}=${it.value}" })
        .build()
    } else {
      request
    }
    val response = chain.proceed(finalReq)
    val setCookies = response.headers("Set-Cookie")
    if (setCookies.isNotEmpty()) {
      val map = (savedCookies[host] ?: emptyMap()).toMutableMap()
      for (sc in setCookies) {
        val pair = sc.substringBefore(';')
        val eq = pair.indexOf('=')
        if (eq > 0) {
          map[pair.substring(0, eq).trim()] = pair.substring(eq + 1).trim()
        }
      }
      savedCookies[host] = map
    }
    if (
      response.header("Server")?.lowercase() in CLOUDFLARE_SERVERS &&
      response.code in ERROR_CODES &&
      existing.isNullOrEmpty()
    ) {
      val clearance = tryLoadWebViewClearance(request)
      if (!clearance.isNullOrEmpty()) {
        response.close()
        val retryReq = request.newBuilder()
          .header("Cookie", clearance.entries.joinToString("; ") { "${it.key}=${it.value}" })
          .build()
        return chain.proceed(retryReq)
      }
    }
    return response
  }
}
