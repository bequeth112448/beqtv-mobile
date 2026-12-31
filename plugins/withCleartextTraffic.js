const fs = require("fs");
const path = require("path");
const {
  withAndroidManifest,
  withAndroidStyles,
  withAppBuildGradle,
  withDangerousMod,
  withGradleProperties,
  withMainActivity,
  withMainApplication
} = require("expo/config-plugins");

/**
 * Configures Android release builds for BeqTV:
 * 1. Enables cleartext (HTTP) traffic for IPTV / .ts streams.
 * 2. Adds Wi-Fi/multicast/network permissions for LAN remote discovery and
 *    REQUEST_INSTALL_PACKAGES for in-app APK updates.
 * 3. Adds Android TV Leanback launcher category, optional features, and banner
 *    so BeqTV appears directly in Android TV Apps & Home screen.
 * 4. Disables R8 code shrinking/minification in release builds (matching official
 *    CloudStream's isMinifyEnabled = false) so dynamically loaded .cs3 Kotlin DEX
 *    plugins can resolve all kotlin.*, kotlinx.*, okhttp3.*, jackson.*, and
 *    com.lagradost.* classes/methods at runtime without NoClassDefFoundError.
 */
module.exports = function withCleartextTraffic(config) {
  config = withAndroidManifest(config, modConfig => {
    const manifest = modConfig.modResults.manifest;
    const application = manifest.application?.[0];
    if (application && application.$) {
      application.$["android:usesCleartextTraffic"] = "true";
      application.$["android:largeHeap"] = "true";
      application.$["android:banner"] = "@drawable/tv_banner";
    }
    if (!Array.isArray(manifest["uses-permission"])) {
      manifest["uses-permission"] = [];
    }
    const requiredPerms = [
      "android.permission.ACCESS_WIFI_STATE",
      "android.permission.CHANGE_WIFI_MULTICAST_STATE",
      "android.permission.ACCESS_NETWORK_STATE",
      "android.permission.REQUEST_INSTALL_PACKAGES"
    ];
    for (const perm of requiredPerms) {
      const exists = manifest["uses-permission"].some(
        p => p?.$?.["android:name"] === perm
      );
      if (!exists) {
        manifest["uses-permission"].push({
          $: { "android:name": perm }
        });
      }
    }

    if (!Array.isArray(manifest["uses-feature"])) {
      manifest["uses-feature"] = [];
    }
    const optionalFeatures = [
      "android.software.leanback",
      "android.hardware.touchscreen"
    ];
    for (const feat of optionalFeatures) {
      const existing = manifest["uses-feature"].find(
        f => f?.$?.["android:name"] === feat
      );
      if (existing && existing.$) {
        existing.$["android:required"] = "false";
      } else {
        manifest["uses-feature"].push({
          $: { "android:name": feat, "android:required": "false" }
        });
      }
    }

    // Ensure main launcher activity also exposes LEANBACK_LAUNCHER for Android TV
    const activities = application?.activity || [];
    for (const activity of activities) {
      const filters = activity?.["intent-filter"] || [];
      for (const filter of filters) {
        const categories = filter?.category || [];
        const isMainLauncher = categories.some(
          c => c?.$?.["android:name"] === "android.intent.category.LAUNCHER"
        );
        if (!isMainLauncher) continue;
        const hasLeanback = categories.some(
          c => c?.$?.["android:name"] === "android.intent.category.LEANBACK_LAUNCHER"
        );
        if (!hasLeanback) {
          categories.push({
            $: { "android:name": "android.intent.category.LEANBACK_LAUNCHER" }
          });
          filter.category = categories;
        }
      }
    }

    return modConfig;
  });

  config = withDangerousMod(config, [
    "android",
    async modConfig => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const resDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        "app/src/main/res"
      );
      const copies = [
        [
          path.join(projectRoot, "assets/tv-banner.png"),
          path.join(resDir, "drawable/tv_banner.png")
        ],
        [
          path.join(projectRoot, "assets/tv-banner-xhdpi.png"),
          path.join(resDir, "drawable-xhdpi/tv_banner.png")
        ]
      ];
      for (const [src, dest] of copies) {
        if (fs.existsSync(src)) {
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          fs.copyFileSync(src, dest);
        }
      }
      const glassPatch = path.join(projectRoot, "scripts/patch-glass-tabs.cjs");
      if (fs.existsSync(glassPatch)) {
        require(glassPatch);
      }
      return modConfig;
    }
  ]);

  config = withGradleProperties(config, modConfig => {
    const props = modConfig.modResults;
    const overrides = {
      "android.enableMinifyInReleaseBuilds": "false",
      "android.enableProguardInReleaseBuilds": "false",
      "android.enableShrinkResourcesInReleaseBuilds": "false"
    };
    for (const [key, value] of Object.entries(overrides)) {
      const existing = props.find(p => p.type === "property" && p.key === key);
      if (existing) {
        existing.value = value;
      } else {
        props.push({ type: "property", key, value });
      }
    }
    return modConfig;
  });

  config = withAppBuildGradle(config, modConfig => {
    let contents = modConfig.modResults.contents;
    if (modConfig.modResults.language === "groovy") {
      contents = contents.replace(
        /minifyEnabled\s+(enableMinifyInReleaseBuilds|enableProguardInReleaseBuilds|true)/g,
        "minifyEnabled false"
      );
      contents = contents.replace(
        /shrinkResources\s+([^\n]+)/g,
        "shrinkResources false"
      );
    } else {
      contents = contents.replace(
        /isMinifyEnabled\s*=\s*([^\n]+)/g,
        "isMinifyEnabled = false"
      );
      contents = contents.replace(
        /isShrinkResources\s*=\s*([^\n]+)/g,
        "isShrinkResources = false"
      );
    }
    if (!contents.includes("jackson-databind:2.13.5")) {
      const jacksonForceBlock =
        modConfig.modResults.language === "groovy"
          ? `\nconfigurations.all {\n    resolutionStrategy {\n        force "com.fasterxml.jackson.core:jackson-core:2.13.5"\n        force "com.fasterxml.jackson.core:jackson-annotations:2.13.5"\n        force "com.fasterxml.jackson.core:jackson-databind:2.13.5"\n        force "com.fasterxml.jackson.module:jackson-module-kotlin:2.13.5"\n    }\n}\n`
          : `\nconfigurations.all {\n    resolutionStrategy {\n        force(\n            "com.fasterxml.jackson.core:jackson-core:2.13.5",\n            "com.fasterxml.jackson.core:jackson-annotations:2.13.5",\n            "com.fasterxml.jackson.core:jackson-databind:2.13.5",\n            "com.fasterxml.jackson.module:jackson-module-kotlin:2.13.5"\n        )\n    }\n}\n`;
      contents = `${contents}\n${jacksonForceBlock}`;
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

  config = withMainApplication(config, modConfig => {
    let contents = modConfig.modResults.contents;
    if (contents.includes("BeqTvOtaModule.resolveBundleFile")) {
      return modConfig;
    }
    if (modConfig.modResults.language === "kt") {
      // Support DefaultReactNativeHost (older/bridge) templates
      if (/override fun getJSMainModuleName\(\)/.test(contents) && !/override fun getJSBundleFile\(\)/.test(contents)) {
        contents = contents.replace(
          /override fun getJSMainModuleName\(\)/,
          `override fun getJSBundleFile(): String? {\n            return com.beqtv.ota.BeqTvOtaModule.resolveBundleFile(applicationContext) ?: super.getJSBundleFile()\n          }\n\n          override fun getJSMainModuleName()`
        );
      }
      // Support Expo SDK 58+ ReactHost templates (jsBundleFilePath parameter in getDefaultReactHost)
      if (/getDefaultReactHost\(/.test(contents) && !contents.includes("jsBundleFilePath")) {
        contents = contents.replace(
          /getDefaultReactHost\(\s*context\s*=\s*applicationContext\s*,/,
          `getDefaultReactHost(\n        context = applicationContext,\n        jsBundleFilePath = com.beqtv.ota.BeqTvOtaModule.resolveBundleFile(applicationContext),`
        );
      }
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

  // Forward hardware Android TV remote numeric (0-9) and CH+/CH- keys to JS via DeviceEventEmitter
  config = withMainActivity(config, modConfig => {
    let contents = modConfig.modResults.contents;
    if (contents.includes("onTvNumericKey")) {
      return modConfig;
    }
    if (modConfig.modResults.language === "kt") {
      if (!contents.includes("import android.view.KeyEvent")) {
        contents = contents.replace(
          /import android\.os\.Bundle/,
          `import android.os.Bundle\nimport android.view.KeyEvent\nimport android.widget.EditText\nimport com.facebook.react.ReactApplication\nimport com.facebook.react.modules.core.DeviceEventManagerModule`
        );
      }
      const dispatchSnippet = `
  override fun dispatchKeyEvent(event: KeyEvent): Boolean {
    if (event.action == KeyEvent.ACTION_DOWN && currentFocus !is EditText) {
      val digit = when (event.keyCode) {
        KeyEvent.KEYCODE_0, KeyEvent.KEYCODE_NUMPAD_0 -> "0"
        KeyEvent.KEYCODE_1, KeyEvent.KEYCODE_NUMPAD_1 -> "1"
        KeyEvent.KEYCODE_2, KeyEvent.KEYCODE_NUMPAD_2 -> "2"
        KeyEvent.KEYCODE_3, KeyEvent.KEYCODE_NUMPAD_3 -> "3"
        KeyEvent.KEYCODE_4, KeyEvent.KEYCODE_NUMPAD_4 -> "4"
        KeyEvent.KEYCODE_5, KeyEvent.KEYCODE_NUMPAD_5 -> "5"
        KeyEvent.KEYCODE_6, KeyEvent.KEYCODE_NUMPAD_6 -> "6"
        KeyEvent.KEYCODE_7, KeyEvent.KEYCODE_NUMPAD_7 -> "7"
        KeyEvent.KEYCODE_8, KeyEvent.KEYCODE_NUMPAD_8 -> "8"
        KeyEvent.KEYCODE_9, KeyEvent.KEYCODE_NUMPAD_9 -> "9"
        else -> null
      }
      val channelStep = when (event.keyCode) {
        KeyEvent.KEYCODE_CHANNEL_UP, KeyEvent.KEYCODE_PAGE_UP -> -1
        KeyEvent.KEYCODE_CHANNEL_DOWN, KeyEvent.KEYCODE_PAGE_DOWN -> 1
        else -> null
      }
      if (digit != null || channelStep != null) {
        try {
          val reactCtx = (application as? ReactApplication)?.reactHost?.currentReactContext
          val emitter = reactCtx?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
          if (digit != null) {
            emitter?.emit("onTvNumericKey", digit)
          } else if (channelStep != null) {
            emitter?.emit("onTvChannelStep", channelStep)
          }
        } catch (_: Throwable) {
          // Safe fallback if React context isn't ready yet
        }
      }
    }
    return super.dispatchKeyEvent(event)
  }
`;
      const lastBrace = contents.lastIndexOf("}");
      if (lastBrace > 0) {
        contents = contents.slice(0, lastBrace) + dispatchSnippet + contents.slice(lastBrace);
      }
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

  // Emit exact hardware systemBars/navigationBars/displayCutout insets (in dp) to JS so
  // edge-to-edge phones with 3-button navigation bars never cover the bottom Liquid Glass bar.
  config = withMainActivity(config, modConfig => {
    let contents = modConfig.modResults.contents;
    if (contents.includes("onAndroidWindowInsets")) {
      return modConfig;
    }
    if (modConfig.modResults.language === "kt") {
      if (!contents.includes("import androidx.core.view.ViewCompat")) {
        contents = contents.replace(
          /import android\.os\.Bundle/,
          `import android.os.Bundle\nimport android.view.View\nimport androidx.core.view.ViewCompat\nimport androidx.core.view.WindowInsetsCompat\nimport com.facebook.react.bridge.Arguments`
        );
      }
      const insetsSnippet = `
  private var lastInsetTopDp = -1f
  private var lastInsetBottomDp = -1f
  private var lastInsetLeftDp = -1f
  private var lastInsetRightDp = -1f

  private fun emitWindowInsets(insetsView: View?, liveInsets: WindowInsetsCompat? = null, force: Boolean = false) {
    val view = insetsView ?: window?.decorView ?: return
    val compat = liveInsets ?: ViewCompat.getRootWindowInsets(view) ?: return
    val bars = compat.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
    val d = resources.displayMetrics.density.coerceAtLeast(1f)
    val topDp = bars.top / d
    val bottomDp = bars.bottom / d
    val leftDp = bars.left / d
    val rightDp = bars.right / d
    if (!force &&
      kotlin.math.abs(topDp - lastInsetTopDp) < 0.5f &&
      kotlin.math.abs(bottomDp - lastInsetBottomDp) < 0.5f &&
      kotlin.math.abs(leftDp - lastInsetLeftDp) < 0.5f &&
      kotlin.math.abs(rightDp - lastInsetRightDp) < 0.5f
    ) {
      return
    }
    lastInsetTopDp = topDp
    lastInsetBottomDp = bottomDp
    lastInsetLeftDp = leftDp
    lastInsetRightDp = rightDp
    try {
      val reactCtx = (application as? ReactApplication)?.reactHost?.currentReactContext ?: return
      val map = Arguments.createMap().apply {
        putDouble("top", topDp.toDouble())
        putDouble("bottom", bottomDp.toDouble())
        putDouble("left", leftDp.toDouble())
        putDouble("right", rightDp.toDouble())
      }
      reactCtx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        ?.emit("onAndroidWindowInsets", map)
    } catch (_: Throwable) {
      // Safe fallback if React context isn't ready yet
    }
  }

  private fun installWindowInsetsListener() {
    val decor = window?.decorView ?: return
    ViewCompat.setOnApplyWindowInsetsListener(decor) { v, insets ->
      emitWindowInsets(v, liveInsets = insets, force = false)
      insets
    }
    decor.post {
      ViewCompat.requestApplyInsets(decor)
      emitWindowInsets(decor, force = true)
    }
  }

  override fun onResume() {
    super.onResume()
    installWindowInsetsListener()
    window?.decorView?.postDelayed({ emitWindowInsets(window?.decorView, force = true) }, 450L)
    window?.decorView?.postDelayed({ emitWindowInsets(window?.decorView, force = true) }, 1400L)
  }

  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (hasFocus) {
      emitWindowInsets(window?.decorView, force = true)
    }
  }
`;
      const lastBrace = contents.lastIndexOf("}");
      if (lastBrace > 0) {
        contents = contents.slice(0, lastBrace) + insetsSnippet + contents.slice(lastBrace);
      }
    }
    modConfig.modResults.contents = contents;
    return modConfig;
  });

  // Disable Android's default gray rectangular focus highlight (seen on WSA/desktop/TV when
  // navigating with arrow keys or Tab) so only BeqTV's custom rounded theme ring is shown.
  config = withAndroidStyles(config, modConfig => {
    const resources = modConfig.modResults.resources;
    const stylesList = resources?.style || [];
    const appTheme = stylesList.find(s => s?.$?.name === "AppTheme");
    if (appTheme) {
      if (!Array.isArray(appTheme.item)) {
        appTheme.item = [];
      }
      const existing = appTheme.item.find(
        item => item?.$?.name === "android:defaultFocusHighlightEnabled"
      );
      if (existing) {
        existing._ = "false";
      } else {
        appTheme.item.push({
          $: { name: "android:defaultFocusHighlightEnabled" },
          _: "false"
        });
      }
    }
    return modConfig;
  });

  return config;
};
