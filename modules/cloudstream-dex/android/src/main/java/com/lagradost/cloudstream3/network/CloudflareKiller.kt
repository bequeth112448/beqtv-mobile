@file:Suppress("UNUSED")

package com.lagradost.cloudstream3.network

import okhttp3.Headers
import okhttp3.Headers.Companion.toHeaders
import okhttp3.Interceptor
import okhttp3.Response

class CloudflareKiller : Interceptor {
  val savedCookies: MutableMap<String, Map<String, String>> = mutableMapOf()

  fun getCookieHeaders(url: String): Headers {
    val host = try {
      java.net.URI(url).host.orEmpty()
    } catch (_: Throwable) {
      ""
    }
    val cookies = savedCookies[host] ?: return emptyMap<String, String>().toHeaders()
    if (cookies.isEmpty()) return emptyMap<String, String>().toHeaders()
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
    return response
  }
}
