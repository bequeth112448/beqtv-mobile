package com.beqtv.player

import android.app.Activity
import android.graphics.Bitmap
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.view.PixelCopy
import android.view.SurfaceView
import android.view.TextureView
import android.view.View
import android.view.ViewGroup
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.abs

/**
 * Ultra-lightweight native frozen-frame & black-screen detector for Android / Android TV.
 *
 * Samples a tiny 32x18 (576 pixel) luma bitmap every ~2s ONLY while explicitly enabled
 * by JS during live playback. Works with both TextureView (getBitmap) and SurfaceView
 * (PixelCopy, API 26+) without touching 4K hardware decoding.
 */
class BeqTvFrameMonitorModule : Module() {
  private val sampleWidth = 32
  private val sampleHeight = 18
  private val sampleCount = sampleWidth * sampleHeight

  private val mainHandler = Handler(Looper.getMainLooper())
  private var workerThread: HandlerThread? = null
  private var workerHandler: Handler? = null

  private val running = AtomicBoolean(false)
  private val captureInFlight = AtomicBoolean(false)

  @Volatile
  private var intervalMs: Long = 2000L
  @Volatile
  private var frozenThresholdMs: Long = 5000L

  private var reusableBitmap: Bitmap? = null
  private var pixelBuffer = IntArray(sampleCount)
  private var prevLuma: IntArray? = null
  private var currLuma = IntArray(sampleCount)

  private var frozenSinceMs: Long = 0L
  private var blackSinceMs: Long = 0L
  private var lastEventSentMs: Long = 0L

  private val tickRunnable = object : Runnable {
    override fun run() {
      if (!running.get()) return
      captureOnce()
      if (running.get()) {
        mainHandler.postDelayed(this, intervalMs)
      }
    }
  }

  private fun ensureWorker(): Handler {
    val existing = workerHandler
    if (existing != null && workerThread?.isAlive == true) return existing
    val thread = HandlerThread("beqtv-frame-monitor").apply { start() }
    workerThread = thread
    return Handler(thread.looper).also { workerHandler = it }
  }

  private fun ensureBitmap(): Bitmap {
    val existing = reusableBitmap
    if (existing != null && !existing.isRecycled &&
      existing.width == sampleWidth && existing.height == sampleHeight
    ) {
      return existing
    }
    return Bitmap.createBitmap(sampleWidth, sampleHeight, Bitmap.Config.ARGB_8888).also {
      reusableBitmap = it
    }
  }

  private fun resetInternalBaseline() {
    prevLuma = null
    frozenSinceMs = 0L
    blackSinceMs = 0L
    lastEventSentMs = 0L
  }

  private fun findLargestVideoView(root: View?): View? {
    if (root == null || root.visibility != View.VISIBLE) return null
    var best: View? = null
    var bestArea = 0L

    fun walk(view: View) {
      if (view.visibility != View.VISIBLE) return
      if (view is TextureView || view is SurfaceView) {
        val w = view.width.toLong()
        val h = view.height.toLong()
        val area = w * h
        if (w >= 160 && h >= 90 && area > bestArea) {
          bestArea = area
          best = view
        }
      }
      if (view is ViewGroup) {
        val count = view.childCount
        for (i in 0 until count) {
          val child = view.getChildAt(i)
          if (child != null) walk(child)
        }
      }
    }

    walk(root)
    return best
  }

  private fun captureOnce() {
    if (!captureInFlight.compareAndSet(false, true)) return
    val activity: Activity? = appContext.currentActivity
    val root = activity?.window?.decorView
    val videoView = findLargestVideoView(root)
    if (videoView == null) {
      captureInFlight.set(false)
      return
    }

    val bitmap = try {
      ensureBitmap()
    } catch (_: Throwable) {
      captureInFlight.set(false)
      return
    }

    when (videoView) {
      is TextureView -> {
        try {
          if (!videoView.isAvailable) {
            captureInFlight.set(false)
            return
          }
          val surfaceTexture = videoView.surfaceTexture
          if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && surfaceTexture != null) {
            val tempSurface = try {
              android.view.Surface(surfaceTexture)
            } catch (_: Throwable) {
              null
            }
            if (tempSurface != null && tempSurface.isValid) {
              val handler = ensureWorker()
              try {
                PixelCopy.request(
                  tempSurface,
                  bitmap,
                  { copyResult ->
                    try {
                      if (copyResult == PixelCopy.SUCCESS) {
                        analyzeBitmap(bitmap)
                      }
                    } finally {
                      try {
                        tempSurface.release()
                      } catch (_: Throwable) {}
                      captureInFlight.set(false)
                    }
                  },
                  handler
                )
                return
              } catch (_: Throwable) {
                try {
                  tempSurface.release()
                } catch (_: Throwable) {}
                // Fall through to getBitmap fallback
              }
            } else {
              try {
                tempSurface?.release()
              } catch (_: Throwable) {}
            }
          }
          val captured = videoView.getBitmap(bitmap)
          if (captured == null) {
            captureInFlight.set(false)
            return
          }
          ensureWorker().post {
            try {
              analyzeBitmap(captured)
            } finally {
              captureInFlight.set(false)
            }
          }
        } catch (_: Throwable) {
          captureInFlight.set(false)
        }
      }
      is SurfaceView -> {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !videoView.holder.surface.isValid) {
          captureInFlight.set(false)
          return
        }
        try {
          val handler = ensureWorker()
          PixelCopy.request(
            videoView,
            bitmap,
            { copyResult ->
              try {
                if (copyResult == PixelCopy.SUCCESS) {
                  analyzeBitmap(bitmap)
                }
              } finally {
                captureInFlight.set(false)
              }
            },
            handler
          )
        } catch (_: Throwable) {
          captureInFlight.set(false)
        }
      }
      else -> captureInFlight.set(false)
    }
  }

  private fun analyzeBitmap(bitmap: Bitmap) {
    if (!running.get()) return
    try {
      bitmap.getPixels(pixelBuffer, 0, sampleWidth, 0, 0, sampleWidth, sampleHeight)
    } catch (_: Throwable) {
      return
    }

    var sumLuma = 0L
    var maxLuma = 0
    for (i in 0 until sampleCount) {
      val px = pixelBuffer[i]
      val r = (px shr 16) and 0xFF
      val g = (px shr 8) and 0xFF
      val b = px and 0xFF
      val luma = (r * 77 + g * 150 + b * 29) shr 8
      currLuma[i] = luma
      sumLuma += luma
      if (luma > maxLuma) maxLuma = luma
    }

    val avgLuma = sumLuma.toDouble() / sampleCount.toDouble()
    val now = System.currentTimeMillis()

    // Black screen check (nearly all pixels dark)
    val isBlack = avgLuma < 6.0 && maxLuma < 18
    if (isBlack) {
      if (blackSinceMs == 0L) blackSinceMs = now
      val blackDuration = now - blackSinceMs
      if (blackDuration >= frozenThresholdMs && now - lastEventSentMs >= frozenThresholdMs) {
        lastEventSentMs = now
        sendEvent(
          "onFrozenFrame",
          mapOf(
            "reason" to "black",
            "durationMs" to blackDuration,
            "avgLuma" to avgLuma
          )
        )
        return
      }
    } else {
      blackSinceMs = 0L
    }

    // Identical/frozen frame check
    val previous = prevLuma
    if (previous != null) {
      var diffSum = 0L
      for (i in 0 until sampleCount) {
        diffSum += abs(currLuma[i] - previous[i])
      }
      val avgDiff = diffSum.toDouble() / sampleCount.toDouble()
      if (avgDiff < 1.2) {
        if (frozenSinceMs == 0L) frozenSinceMs = now
        val frozenDuration = now - frozenSinceMs
        if (frozenDuration >= frozenThresholdMs && now - lastEventSentMs >= frozenThresholdMs) {
          lastEventSentMs = now
          sendEvent(
            "onFrozenFrame",
            mapOf(
              "reason" to "frozen",
              "durationMs" to frozenDuration,
              "avgDiff" to avgDiff
            )
          )
        }
      } else {
        frozenSinceMs = 0L
      }
    } else {
      prevLuma = IntArray(sampleCount)
    }

    val dest = prevLuma
    if (dest != null) {
      System.arraycopy(currLuma, 0, dest, 0, sampleCount)
    }
  }

  private fun stopInternal() {
    running.set(false)
    mainHandler.removeCallbacks(tickRunnable)
    resetInternalBaseline()
  }

  override fun definition() = ModuleDefinition {
    Name("BeqTvFrameMonitor")

    Events("onFrozenFrame")

    Function("startMonitoring") { requestedIntervalMs: Int?, requestedThresholdMs: Int? ->
      val nextInterval = (requestedIntervalMs ?: 2000).coerceIn(1000, 5000).toLong()
      val nextThreshold = (requestedThresholdMs ?: 5000).coerceIn(3000, 20000).toLong()
      intervalMs = nextInterval
      frozenThresholdMs = nextThreshold
      mainHandler.post {
        mainHandler.removeCallbacks(tickRunnable)
        resetInternalBaseline()
        running.set(true)
        mainHandler.postDelayed(tickRunnable, nextInterval)
      }
      true
    }

    Function("stopMonitoring") {
      mainHandler.post {
        stopInternal()
      }
      true
    }

    Function("resetBaseline") {
      mainHandler.post {
        resetInternalBaseline()
      }
      true
    }

    OnDestroy {
      stopInternal()
      reusableBitmap?.recycle()
      reusableBitmap = null
      workerThread?.quitSafely()
      workerThread = null
      workerHandler = null
    }
  }
}
