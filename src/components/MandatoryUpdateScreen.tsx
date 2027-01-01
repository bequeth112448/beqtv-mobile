import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  findNodeHandle
} from "react-native";
import { COLORS, RADII, useTheme } from "../theme";
import { FocusablePressable } from "./FocusablePressable";

import { useTvScale } from "../tvScale";

type MandatoryUpdateScreenProps = {
  isTvLayout?: boolean;
  mode: "apk" | "ota";
  versionLabel?: string;
  releaseNotes?: string;
  updating: boolean;
  error?: string;
  onUpdate: () => void;
  onExit: () => void;
};

export function MandatoryUpdateScreen({
  isTvLayout = false,
  mode,
  versionLabel,
  releaseNotes,
  updating,
  error,
  onUpdate,
  onExit
}: MandatoryUpdateScreenProps) {
  const theme = useTheme();
  const tvUi = Boolean(Platform.isTV || isTvLayout);
  const tv = useTvScale(tvUi);
  const isApk = mode === "apk";
  const cleanNotes = (releaseNotes || "").trim();

  const updateBtnRef = useRef<React.ComponentRef<typeof Pressable> | null>(null);
  const exitBtnRef = useRef<React.ComponentRef<typeof Pressable> | null>(null);
  const [updateNode, setUpdateNode] = useState<number | undefined>(undefined);
  const [exitNode, setExitNode] = useState<number | undefined>(undefined);
  const hasAnyFocusRef = useRef(false);

  useEffect(() => {
    if (!tvUi) return;
    const syncNodes = () => {
      try {
        const u = updateBtnRef.current ? findNodeHandle(updateBtnRef.current) : null;
        const e = exitBtnRef.current ? findNodeHandle(exitBtnRef.current) : null;
        setUpdateNode(typeof u === "number" ? u : undefined);
        setExitNode(typeof e === "number" ? e : undefined);
      } catch {
        // ignore handle errors
      }
    };
    const focusUpdate = () => {
      syncNodes();
      if (!hasAnyFocusRef.current && !(updating && !isApk)) {
        try {
          (updateBtnRef.current as unknown as { focus?: () => void } | null)?.focus?.();
        } catch {
          // ignore
        }
      }
    };
    const t1 = setTimeout(focusUpdate, 80);
    const t2 = setTimeout(focusUpdate, 360);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isApk, tvUi, updating]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <StatusBar barStyle="light-content" hidden={tvUi} />
      <View style={styles.center}>
        <View
          style={[
            styles.card,
            tvUi && { maxWidth: 540, padding: tv.pad(24, 30) },
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.borderTint
            }
          ]}
        >
          <View style={[styles.brandMark, { backgroundColor: theme.accent }]}>
            <Text style={[styles.brandMarkText, { color: theme.onAccent }]}>B</Text>
          </View>

          <Text style={[styles.title, tvUi && { fontSize: tv.font(20, 26) }]}>
            {isApk ? "Yeni APK Güncellemesi" : "Yeni Güncelleme Hazır"}
          </Text>

          <Text style={[styles.desc, tvUi && { fontSize: tv.font(13, 17), lineHeight: Math.round(tv.font(13, 17) * 1.45) }]}>
            {isApk
              ? `BeqTV ${versionLabel || "yeni sürüm"} mevcut. Güncellemeyi yapmak ister misin?`
              : updating
                ? "Güncelleme indiriliyor ve uygulama yeniden başlatılacak…"
                : "Yeni bir güncelleme bulundu. Güncellemeyi yapmak ister misin?"}
          </Text>

          {!!cleanNotes && (
            <View
              style={[
                styles.notesBox,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.borderTint
                }
              ]}
            >
              <Text style={[styles.notesLabel, { color: theme.accent }, tvUi && { fontSize: tv.font(11, 13) }]}>
                GÜNCELLEME NOTU
              </Text>
              <Text style={[styles.notesText, tvUi && { fontSize: tv.font(12, 15), lineHeight: Math.round(tv.font(12, 15) * 1.45) }]}>
                {cleanNotes}
              </Text>
            </View>
          )}

          {updating && !isApk && (
            <View style={styles.progressRow}>
              <ActivityIndicator color={theme.accent} size="large" />
            </View>
          )}

          {!!error && <Text style={[styles.errorText, tvUi && { fontSize: tv.font(11, 14) }]}>{error}</Text>}

          <View style={styles.actions}>
            <FocusablePressable
              pressableRef={updateBtnRef}
              hasTVPreferredFocus={tvUi}
              focusable={!(updating && !isApk)}
              disabled={updating && !isApk}
              focusRadius={RADII.md}
              focusBorderColor="#FFFFFF"
              nextFocusDown={exitNode}
              nextFocusUp={updateNode}
              nextFocusLeft={updateNode}
              nextFocusRight={updateNode}
              onFocus={() => {
                hasAnyFocusRef.current = true;
              }}
              onPress={onUpdate}
              style={[
                styles.actionBtn,
                tvUi && { height: tv.dim(46, 54) },
                { backgroundColor: theme.accent },
                updating && !isApk && styles.disabled
              ]}
            >
              <Text style={[styles.actionText, tvUi && { fontSize: tv.font(14, 17) }, { color: theme.onAccent }]}>
                {updating && !isApk ? "Güncelleniyor…" : "Güncelle"}
              </Text>
            </FocusablePressable>

            <FocusablePressable
              pressableRef={exitBtnRef}
              focusable
              focusRadius={RADII.md}
              nextFocusUp={updating && !isApk ? exitNode : updateNode}
              nextFocusDown={exitNode}
              nextFocusLeft={exitNode}
              nextFocusRight={exitNode}
              onFocus={() => {
                hasAnyFocusRef.current = true;
              }}
              onPress={onExit}
              style={[styles.exitBtn, tvUi && { height: tv.dim(44, 52) }, { backgroundColor: theme.card }]}
            >
              <Text style={[styles.exitText, tvUi && { fontSize: tv.font(13, 16) }]}>Çıkış</Text>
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
  notesBox: {
    width: "100%",
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    gap: 4
  },
  notesLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7
  },
  notesText: {
    color: "#E2E8F0",
    fontSize: 12,
    lineHeight: 18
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
