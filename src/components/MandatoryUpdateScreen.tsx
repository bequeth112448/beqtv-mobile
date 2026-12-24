import React from "react";
import { ActivityIndicator, SafeAreaView, StatusBar, StyleSheet, Text, View } from "react-native";
import { COLORS, RADII, useTheme } from "../theme";
import { FocusablePressable } from "./FocusablePressable";

type MandatoryUpdateScreenProps = {
  mode: "apk" | "ota";
  versionLabel?: string;
  updating: boolean;
  error?: string;
  onAction: () => void;
};

export function MandatoryUpdateScreen({
  mode,
  versionLabel,
  updating,
  error,
  onAction
}: MandatoryUpdateScreenProps) {
  const theme = useTheme();
  const isApk = mode === "apk";

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <StatusBar barStyle="light-content" />
      <View style={styles.center}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.accentBorder
            }
          ]}
        >
          <View style={[styles.brandMark, { backgroundColor: theme.accent }]}>
            <Text style={styles.brandMarkText}>B</Text>
          </View>

          <Text style={styles.title}>
            {isApk ? "Zorunlu APK Güncellemesi" : "Zorunlu Güncelleme"}
          </Text>

          <Text style={styles.desc}>
            {isApk
              ? `BeqTV ${versionLabel || "yeni sürüm"} yayınlandı. Uygulamayı kullanmaya devam edebilmek için yeni APK sürümünü yüklemelisin.`
              : updating
                ? "Yeni güncelleme indiriliyor ve uygulama otomatik yeniden başlatılacak…"
                : "Yeni bir güncelleme hazır. Uygulamayı kullanmaya devam edebilmek için güncelleme yapılmalıdır."}
          </Text>

          {updating && !isApk && (
            <View style={styles.progressRow}>
              <ActivityIndicator color={theme.accent} size="large" />
            </View>
          )}

          {!!error && <Text style={styles.errorText}>{error}</Text>}

          <FocusablePressable
            hasTVPreferredFocus
            disabled={updating && !isApk}
            onPress={onAction}
            style={[
              styles.actionBtn,
              { backgroundColor: theme.accent },
              updating && !isApk && styles.disabled
            ]}
          >
            <Text style={styles.actionText}>
              {isApk
                ? `Yeni APK İndir${versionLabel ? ` (${versionLabel})` : ""}`
                : updating
                  ? "Güncelleniyor…"
                  : "Şimdi Güncelle"}
            </Text>
          </FocusablePressable>

          <Text style={styles.note}>
            Bu güncelleme zorunludur; tamamlanmadan uygulamaya giriş yapılamaz.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 22
  },
  card: {
    width: "100%",
    maxWidth: 420,
    borderRadius: RADII.lg,
    borderWidth: 1.5,
    padding: 24,
    alignItems: "center",
    gap: 14
  },
  brandMark: {
    width: 58,
    height: 58,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center"
  },
  brandMarkText: {
    color: "#050506",
    fontSize: 28,
    fontWeight: "900"
  },
  title: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center"
  },
  desc: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center"
  },
  progressRow: {
    paddingVertical: 8
  },
  errorText: {
    color: COLORS.error,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 16
  },
  actionBtn: {
    width: "100%",
    height: 46,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4
  },
  actionText: {
    color: COLORS.background,
    fontSize: 14,
    fontWeight: "900"
  },
  disabled: {
    opacity: 0.7
  },
  note: {
    color: COLORS.muted,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 15
  }
});
