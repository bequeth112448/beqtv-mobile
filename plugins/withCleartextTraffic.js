const { withAndroidManifest } = require("expo/config-plugins");

/**
 * Enables cleartext (HTTP) traffic on Android release builds so HTTP IPTV
 * and .ts streams work in standalone APKs as well as in Expo Go.
 */
module.exports = function withCleartextTraffic(config) {
  return withAndroidManifest(config, modConfig => {
    const application = modConfig.modResults.manifest.application?.[0];
    if (application && application.$) {
      application.$["android:usesCleartextTraffic"] = "true";
    }
    return modConfig;
  });
};
