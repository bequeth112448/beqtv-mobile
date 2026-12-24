@file:Suppress("UNUSED")

package com.lagradost.cloudstream3.mvvm

import com.lagradost.api.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

fun logError(throwable: Throwable) {
  Log.e("CloudStreamDex", throwable.message ?: "Error", throwable)
}

fun <T> safe(apiCall: () -> T): T? {
  return try {
    apiCall.invoke()
  } catch (throwable: Throwable) {
    logError(throwable)
    null
  }
}

suspend fun <T> safeAsync(apiCall: suspend () -> T): T? {
  return try {
    apiCall.invoke()
  } catch (throwable: Throwable) {
    logError(throwable)
    null
  }
}

suspend fun <T> normalSafeApiCall(apiCall: suspend () -> T): T? {
  return safeAsync(apiCall)
}

fun CoroutineScope.launchSafe(block: suspend CoroutineScope.() -> Unit): Job {
  return this.launch {
    try {
      block()
    } catch (t: Throwable) {
      logError(t)
    }
  }
}
