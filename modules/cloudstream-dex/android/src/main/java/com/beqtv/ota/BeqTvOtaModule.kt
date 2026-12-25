package com.beqtv.ota

import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.FileOutputStream
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * Self-contained GitHub-hosted OTA bundle loader for BeqTV.
 *
 * Replaces Expo's cloud update server (u.expo.dev) with direct HTTPS downloads
 * from GitHub (raw.githubusercontent.com / ota-updates branch) with SHA-256
 * verification, app-version isolation, and safe fallback to the embedded APK bundle.
 */
class BeqTvOtaModule : Module() {
  private val executor = Executors.newSingleThreadExecutor()
  private val httpClient = OkHttpClient.Builder()
    .connectTimeout(15, TimeUnit.SECONDS)
    .readTimeout(60, TimeUnit.SECONDS)
    .followRedirects(true)
    .followSslRedirects(true)
    .build()

  private val reactContext: Context
    get() = appContext.reactContext ?: throw IllegalStateException("React context unavailable")

  override fun definition() = ModuleDefinition {
    Name("BeqTvOta")

    Function("getOtaInfo") {
      val ctx = reactContext
      val prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      val pkgVersion = getInstalledVersionName(ctx)
      val activePath = prefs.getString(KEY_ACTIVE_BUNDLE_PATH, null)
      val activeVersion = prefs.getString(KEY_ACTIVE_APP_VERSION, null)
      val activeId = prefs.getString(KEY_ACTIVE_OTA_ID, null)
      val isMatching = !activePath.isNullOrBlank() &&
        activeVersion == pkgVersion &&
        File(activePath).let { it.exists() && it.length() > MIN_BUNDLE_BYTES }
      mapOf(
        "supported" to true,
        "appVersion" to pkgVersion,
        "activeOtaId" to if (isMatching) (activeId ?: "") else "",
        "activeBundlePath" to if (isMatching) (activePath ?: "") else ""
      )
    }

    Function("markLaunchHealthy") {
      val prefs = reactContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      prefs.edit().remove(KEY_PENDING_OTA_ID).apply()
      true
    }

    Function("clearOtaBundle") {
      clearStoredBundle(reactContext)
      true
    }

    AsyncFunction("downloadAndVerifyBundle") { url: String, expectedSha256: String, otaId: String, appVersion: String, promise: Promise ->
      val ctx = reactContext
      executor.execute {
        var tempFile: File? = null
        try {
          val installedVersion = getInstalledVersionName(ctx)
          if (appVersion.isNotBlank() && installedVersion.isNotBlank() && appVersion != installedVersion) {
            promise.reject("OTA_VERSION_MISMATCH", "Güncelleme farklı bir APK sürümü ($appVersion) için.", null)
            return@execute
          }

          if (!url.startsWith("https://")) {
            promise.reject("OTA_INVALID_URL", "OTA bağlantısı HTTPS olmalıdır.", null)
            return@execute
          }

          val otaDir = File(ctx.filesDir, OTA_DIR_NAME)
          if (!otaDir.exists()) otaDir.mkdirs()

          tempFile = File(otaDir, "pending_${System.currentTimeMillis()}.tmp")
          val request = Request.Builder()
            .url(url)
            .header("User-Agent", "BeqTV-OTA/$installedVersion")
            .build()

          httpClient.newCall(request).execute().use { resp ->
            if (!resp.isSuccessful) {
              promise.reject("OTA_HTTP_ERROR", "Güncelleme indirilemedi (HTTP ${resp.code}).", null)
              return@execute
            }
            val body = resp.body ?: run {
              promise.reject("OTA_EMPTY_BODY", "Güncelleme paketi boş döndü.", null)
              return@execute
            }

            val digest = MessageDigest.getInstance("SHA-256")
            FileOutputStream(tempFile).use { out ->
              body.byteStream().use { input ->
                val buffer = ByteArray(16 * 1024)
                var read: Int
                while (input.read(buffer).also { read = it } != -1) {
                  digest.update(buffer, 0, read)
                  out.write(buffer, 0, read)
                }
              }
            }

            val actualBytes = tempFile.length()
            if (actualBytes < MIN_BUNDLE_BYTES) {
              tempFile.delete()
              promise.reject("OTA_TOO_SMALL", "İndirilen paket geçersiz görünüyor ($actualBytes bayt).", null)
              return@execute
            }

            val actualSha = digest.digest().joinToString("") { "%02x".format(it) }
            if (expectedSha256.isNotBlank() && !actualSha.equals(expectedSha256.trim(), ignoreCase = true)) {
              tempFile.delete()
              promise.reject("OTA_HASH_MISMATCH", "Güncelleme dosyası doğrulaması başarısız oldu.", null)
              return@execute
            }

            val targetFile = File(otaDir, ACTIVE_BUNDLE_NAME)
            if (targetFile.exists()) targetFile.delete()
            if (!tempFile.renameTo(targetFile)) {
              tempFile.copyTo(targetFile, overwrite = true)
              tempFile.delete()
            }

            val prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val saved = prefs.edit()
              .putString(KEY_ACTIVE_BUNDLE_PATH, targetFile.absolutePath)
              .putString(KEY_ACTIVE_OTA_ID, otaId)
              .putString(KEY_ACTIVE_APP_VERSION, installedVersion)
              .putString(KEY_PENDING_OTA_ID, otaId)
              .commit()

            if (!saved) {
              promise.reject("OTA_SAVE_ERROR", "Güncelleme bilgisi kaydedilemedi.", null)
              return@execute
            }

            promise.resolve(
              mapOf(
                "ok" to true,
                "otaId" to otaId,
                "sha256" to actualSha,
                "sizeBytes" to actualBytes
              )
            )
          }
        } catch (e: Throwable) {
          try {
            tempFile?.delete()
          } catch (_: Throwable) {
          }
          promise.reject("OTA_DOWNLOAD_ERROR", e.message ?: "Güncelleme indirilemedi.", e)
        }
      }
    }

    Function("reloadApp") {
      val ctx = reactContext
      val handler = Handler(Looper.getMainLooper())
      handler.post {
        try {
          val launchIntent = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)
          if (launchIntent != null) {
            launchIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            ctx.startActivity(launchIntent)
          }
        } catch (_: Throwable) {
        }
        handler.postDelayed({
          try {
            Runtime.getRuntime().exit(0)
          } catch (_: Throwable) {
          }
        }, 250L)
      }
      true
    }

    OnDestroy {
      executor.shutdownNow()
    }
  }

  companion object {
    private const val PREFS_NAME = "beqtv_ota"
    private const val OTA_DIR_NAME = "beqtv-ota"
    private const val ACTIVE_BUNDLE_NAME = "active.hbc"
    private const val KEY_ACTIVE_BUNDLE_PATH = "active_bundle_path"
    private const val KEY_ACTIVE_OTA_ID = "active_ota_id"
    private const val KEY_ACTIVE_APP_VERSION = "active_app_version"
    private const val KEY_PENDING_OTA_ID = "pending_ota_id"
    private const val MIN_BUNDLE_BYTES = 100L * 1024L

    @JvmStatic
    fun getInstalledVersionName(context: Context): String {
      return try {
        val pkgInfo = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          context.packageManager.getPackageInfo(
            context.packageName,
            PackageManager.PackageInfoFlags.of(0)
          )
        } else {
          @Suppress("DEPRECATION")
          context.packageManager.getPackageInfo(context.packageName, 0)
        }
        pkgInfo.versionName ?: ""
      } catch (_: Throwable) {
        ""
      }
    }

    @JvmStatic
    fun clearStoredBundle(context: Context) {
      try {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val path = prefs.getString(KEY_ACTIVE_BUNDLE_PATH, null)
        if (!path.isNullOrBlank()) {
          val f = File(path)
          if (f.exists()) f.delete()
        }
        val activeFile = File(File(context.filesDir, OTA_DIR_NAME), ACTIVE_BUNDLE_NAME)
        if (activeFile.exists()) activeFile.delete()
        prefs.edit()
          .remove(KEY_ACTIVE_BUNDLE_PATH)
          .remove(KEY_ACTIVE_OTA_ID)
          .remove(KEY_ACTIVE_APP_VERSION)
          .remove(KEY_PENDING_OTA_ID)
          .apply()
      } catch (_: Throwable) {
      }
    }

    /**
     * Called from MainApplication.getJSBundleFile() on app startup.
     * Returns the downloaded GitHub OTA bundle path if valid and matching the installed APK version,
     * otherwise falls back to null (embedded APK bundle).
     */
    @JvmStatic
    fun resolveBundleFile(context: Context): String? {
      return try {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val bundlePath = prefs.getString(KEY_ACTIVE_BUNDLE_PATH, null) ?: return null
        val savedVersion = prefs.getString(KEY_ACTIVE_APP_VERSION, null)
        val installedVersion = getInstalledVersionName(context)
        val bundleFile = File(bundlePath)

        if (!bundleFile.exists() || bundleFile.length() < MIN_BUNDLE_BYTES) {
          clearStoredBundle(context)
          return null
        }

        if (savedVersion.isNullOrBlank() || installedVersion.isNullOrBlank() || savedVersion != installedVersion) {
          clearStoredBundle(context)
          return null
        }

        bundleFile.absolutePath
      } catch (_: Throwable) {
        null
      }
    }
  }
}
