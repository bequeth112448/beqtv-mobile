import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { COLORS, RADII, useTheme } from "../theme";
import { FocusablePressable } from "./FocusablePressable";
import { CloseIcon } from "./PlayerIcons";

type UpdateBannerProps = {
  visible: boolean;
  updating: boolean;
  onPressUpdate: () => void;
  onDismiss: () => void;
};

export const UpdateBanner = React.memo(function UpdateBanner({
  visible,
  updating,
  onPressUpdate,
  onDismiss
}: UpdateBannerProps) {
  const theme = useTheme();
  if (!visible) return null;

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.accentBorder
        }
      ]}
    >
      <View style={[styles.dot, { backgroundColor: theme.accent }]} />
      <View style={styles.copy}>
        <Text numberOfLines={1} style={styles.title}>
          Yeni Güncelleme Hazır
        </Text>
        <Text numberOfLines={1} style={styles.sub}>
          {updating
            ? "İndiriliyor ve yeniden başlatılıyor…"
            : "En son iyileştirmeleri hemen yükle"}
        </Text>
      </View>

      <FocusablePressable
        disableFocusScale
        disabled={updating}
        onPress={onPressUpdate}
        style={[
          styles.updateBtn,
          { backgroundColor: theme.accent },
          updating && styles.disabled
        ]}
      >
        {updating ? (
          <ActivityIndicator size="small" color={theme.onAccent} />
        ) : (
          <Text style={[styles.updateBtnText, { color: theme.onAccent }]}>Güncelle</Text>
        )}
      </FocusablePressable>

      {!updating && (
        <FocusablePressable
          disableFocusScale
          accessibilityLabel="Güncelleme uyarısını gizle"
          onPress={onDismiss}
          style={styles.closeBtn}
        >
          <CloseIcon size={14} color={COLORS.textSecondary} />
        </FocusablePressable>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 14,
    marginTop: 8,
    marginBottom: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADII.lg,
    borderWidth: 1,
    gap: 10
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4
  },
  copy: {
    flex: 1,
    minWidth: 0
  },
  title: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800"
  },
  sub: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 1
  },
  updateBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADII.sm,
    minWidth: 74,
    alignItems: "center",
    justifyContent: "center"
  },
  updateBtnText: {
    color: COLORS.background,
    fontSize: 11,
    fontWeight: "900"
  },
  disabled: {
    opacity: 0.7
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)"
  },
  closeText: {
    color: COLORS.textSecondary,
    fontSize: 18,
    lineHeight: 20
  }
});
