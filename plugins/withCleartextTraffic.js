const fs = require("fs");
const path = require("path");
const {
  withAndroidManifest,
  withAppBuildGradle,
  withDangerousMod,
  withGradleProperties,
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

  return config;
};
