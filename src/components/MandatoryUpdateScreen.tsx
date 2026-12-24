import React from "react";
import { ActivityIndicator, Platform, SafeAreaView, StatusBar, StyleSheet, Text, View } from "react-native";
import { COLORS, RADII, useTheme } from "../theme";
import { FocusablePressable } from "./FocusablePressable";

type MandatoryUpdateScreenProps = {
  mode: "apk" | "ota";
  versionLabel?: string;
  updating: boolean;
  error?: string;
  onUpdate: () => void;
  onExit: () => void;
};

export function MandatoryUpdateScreen({
  mode,
  versionLabel,
  updating,
  error,
  onUpdate,
  onExit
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
              borderColor: theme.borderTint
            }
          ]}
        >
          <View style={[styles.brandMark, { backgroundColor: theme.accent }]}>
            <Text style={styles.brandMarkText}>B</Text>
          </View>

          <Text style={styles.title}>
            {isApk ? "Yeni APK Güncellemesi" : "Yeni Güncelleme Hazır"}
          </Text>

          <Text style={styles.desc}>
            {isApk
              ? `BeqTV ${versionLabel || "yeni sürüm"} mevcut. Güncellemeyi yapmak ister misin?`
              : updating
                ? "Güncelleme indiriliyor ve uygulama yeniden başlatılacak…"
                : "Yeni bir güncelleme bulundu. Güncellemeyi yapmak ister misin?"}
          </Text>

          {updating && !isApk && (
            <View style={styles.progressRow}>
              <ActivityIndicator color={theme.accent} size="large" />
            </View>
          )}

          {!!error && <Text style={styles.errorText}>{error}</Text>}

          <View style={styles.actions}>
            <FocusablePressable
              hasTVPreferredFocus={Platform.isTV}
              disabled={updating && !isApk}
              onPress={onUpdate}
              style={[
                styles.actionBtn,
                { backgroundColor: theme.accent },
                updating && !isApk && styles.disabled
              ]}
            >
              <Text style={styles.actionText}>
                {updating && !isApk ? "Güncelleniyor…" : "Güncelle"}
              </Text>
            </FocusablePressable>

            <FocusablePressable
              disabled={updating && !isApk}
              onPress={onExit}
              style={[styles.exitBtn, { backgroundColor: theme.card }]}
            >
              <Text style={styles.exitText}>Çıkış</Text>
            </FocusablePressable>
          </View>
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
  actions: {
    width: "100%",
    gap: 10,
    marginTop: 4
  },
  actionBtn: {
    width: "100%",
    height: 46,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center"
  },
  actionText: {
    color: COLORS.background,
    fontSize: 14,
    fontWeight: "900"
  },
  exitBtn: {
    width: "100%",
    height: 44,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  exitText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: "800"
  },
  disabled: {
    opacity: 0.7
  }
});
