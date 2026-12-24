const {
  withAndroidManifest,
  withAppBuildGradle,
  withGradleProperties
} = require("expo/config-plugins");

/**
 * Configures Android release builds for BeqTV:
 * 1. Enables cleartext (HTTP) traffic for IPTV / .ts streams.
 * 2. Disables R8 code shrinking/minification in release builds (matching official
 *    CloudStream's isMinifyEnabled = false) so dynamically loaded .cs3 Kotlin DEX
 *    plugins can resolve all kotlin.*, kotlinx.*, okhttp3.*, jackson.*, and
 *    com.lagradost.* classes/methods at runtime without NoClassDefFoundError.
 */
module.exports = function withCleartextTraffic(config) {
  config = withAndroidManifest(config, modConfig => {
    const application = modConfig.modResults.manifest.application?.[0];
    if (application && application.$) {
      application.$["android:usesCleartextTraffic"] = "true";
    }
    return modConfig;
  });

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
    modConfig.modResults.contents = contents;
    return modConfig;
  });

  return config;
};
