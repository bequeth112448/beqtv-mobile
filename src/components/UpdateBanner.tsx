import React from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { COLORS, RADII, useTheme } from "../theme";
import { FocusablePressable } from "./FocusablePressable";
import { CloseIcon } from "./PlayerIcons";

import { useTvScale } from "../tvScale";

type UpdateBannerProps = {
  isTvLayout?: boolean;
  visible: boolean;
  updating: boolean;
  onPressUpdate: () => void;
  onDismiss: () => void;
};

export const UpdateBanner = React.memo(function UpdateBanner({
  isTvLayout = false,
  visible,
  updating,
  onPressUpdate,
  onDismiss
}: UpdateBannerProps) {
  const theme = useTheme();
  const tv = useTvScale(isTvLayout);
  if (!visible) return null;

  return (
    <View
      style={[
        styles.banner,
        isTvLayout && { marginHorizontal: tv.pad(14, 40), paddingVertical: tv.pad(10, 12) },
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.accentBorder
        }
      ]}
    >
      <View style={[styles.dot, { backgroundColor: theme.accent }]} />
      <View style={styles.copy}>
        <Text numberOfLines={1} style={[styles.title, isTvLayout && { fontSize: tv.font(12, 16) }]}>
          Yeni Güncelleme Hazır
        </Text>
        <Text numberOfLines={1} style={[styles.sub, isTvLayout && { fontSize: tv.font(10, 13) }]}>
          {updating
            ? "İndiriliyor ve yeniden başlatılıyor…"
            : "En son iyileştirmeleri hemen yükle"}
        </Text>
      </View>

      <FocusablePressable
        disableFocusScale
        disabled={updating}
        focusRadius={RADII.sm}
        onPress={onPressUpdate}
        style={[
          styles.updateBtn,
          isTvLayout && { paddingHorizontal: tv.pad(14, 18), paddingVertical: tv.pad(7, 10) },
          { backgroundColor: theme.accent },
          updating && styles.disabled
        ]}
      >
        {updating ? (
          <ActivityIndicator size="small" color={theme.onAccent} />
        ) : (
          <Text style={[styles.updateBtnText, isTvLayout && { fontSize: tv.font(11, 14) }, { color: theme.onAccent }]}>
            Güncelle
          </Text>
        )}
      </FocusablePressable>

      <FocusablePressable
        disableFocusScale
        focusRadius={8}
        accessibilityLabel="Güncelleme uyarısını gizle"
        onPress={onDismiss}
        style={[styles.closeBtn, isTvLayout && { width: tv.dim(28, 38), height: tv.dim(28, 38) }]}
      >
        <CloseIcon size={isTvLayout ? 18 : 14} color={COLORS.textSecondary} />
      </FocusablePressable>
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
