import React, { useState } from "react";
import { ActivityIndicator, Linking, StyleSheet, Text, View } from "react-native";
import type { DeviceRegistry } from "../deviceAuthLogic";
import { DEVICE_ADMIN_PANEL_URL } from "../deviceAuthStorage";
import { FocusablePressable } from "./FocusablePressable";
import { COLORS, RADII, useTheme } from "../theme";
import { useTvScale } from "../tvScale";

type AdminDevicePanelProps = {
  isTvLayout: boolean;
  deviceCode: string;
  registry: DeviceRegistry;
  onRefreshRegistry: () => Promise<void>;
  onAdminLogout: () => void;
};

export function AdminDevicePanel({
  isTvLayout,
  deviceCode,
  registry,
  onRefreshRegistry,
  onAdminLogout
}: AdminDevicePanelProps) {
  const theme = useTheme();
  const tv = useTvScale(isTvLayout);

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [statusErr, setStatusErr] = useState("");

  const handleOpenWebPanel = async () => {
    setStatusMsg("");
    setStatusErr("");
    try {
      await Linking.openURL(DEVICE_ADMIN_PANEL_URL);
      setStatusMsg("Yönetim paneli tarayıcıda açıldı.");
    } catch {
      setStatusErr("Tarayıcı açılamadı. Adres: " + DEVICE_ADMIN_PANEL_URL);
    }
  };

  const handleRefresh = async () => {
    setBusy(true);
    setStatusMsg("");
    setStatusErr("");
    try {
      await onRefreshRegistry();
      setStatusMsg("Cihaz durumu Firebase üzerinden güncellendi.");
    } catch (err) {
      setStatusErr(err instanceof Error ? err.message : "Durum yenilenemedi.");
    } finally {
      setBusy(false);
    }
  };

  const gateText = registry.gateEnabled ? "Aktif" : "Kapalı (tüm cihazlar girebilir)";

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.accentBorder
        },
        isTvLayout && { padding: tv.pad(16, 22), gap: 12 }
      ]}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.accent }]}>
            Yönetici • Firebase Cihaz Onay Sistemi
          </Text>
          <Text style={[styles.sub, { color: COLORS.textSecondary }]}>
            Bu cihaz: {deviceCode} • Onay sistemi: {gateText}
          </Text>
        </View>
        <FocusablePressable
          onPress={onAdminLogout}
          style={[
            styles.smallBtn,
            { backgroundColor: theme.card, borderColor: theme.borderTint }
          ]}
        >
          <Text style={[styles.smallBtnText, { color: COLORS.textSecondary }]}>Çıkış</Text>
        </FocusablePressable>
      </View>

      <Text style={styles.desc}>
        Artık GitHub token gerekmez. Yeni cihazlar uygulamayı açtığında otomatik olarak
        &quot;Onay Bekleyenler&quot; listesine düşer. Tüm onay, engelleme ve sistem aç/kapat
        işlemlerini Google ile giriş yaparak web yönetim panelinden yapabilirsiniz.
      </Text>

      <FocusablePressable
        onPress={() => void handleOpenWebPanel()}
        style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
      >
        <Text style={styles.primaryBtnText}>
          Web Yönetim Panelini Aç (Google ile Giriş)
        </Text>
      </FocusablePressable>

      <View style={styles.urlBox}>
        <Text style={styles.urlLabel}>Panel Adresi (TV veya bilgisayar için):</Text>
        <Text style={styles.urlText} selectable>
          {DEVICE_ADMIN_PANEL_URL}
        </Text>
      </View>

      <View style={styles.actionBar}>
        <FocusablePressable
          disabled={busy}
          onPress={() => void handleRefresh()}
          style={[
            styles.smallBtn,
            { backgroundColor: theme.card, borderColor: theme.borderTint }
          ]}
        >
          {busy ? (
            <ActivityIndicator size="small" color={theme.accent} />
          ) : (
            <Text style={[styles.smallBtnText, { color: "#F8FAFC" }]}>
              Durumu Yenile
            </Text>
          )}
        </FocusablePressable>
      </View>

      {!!statusMsg && <Text style={styles.successText}>{statusMsg}</Text>}
      {!!statusErr && <Text style={styles.errorText}>{statusErr}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: RADII.lg,
    padding: 14,
    gap: 10
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  title: {
    fontSize: 15,
    fontWeight: "800"
  },
  sub: {
    fontSize: 12,
    marginTop: 2
  },
  desc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18
  },
  actionBar: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap"
  },
  smallBtn: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 92,
    alignItems: "center",
    justifyContent: "center"
  },
  smallBtnText: {
    fontSize: 12,
    fontWeight: "700"
  },
  primaryBtn: {
    minHeight: 42,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center"
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
  },
  urlBox: {
    backgroundColor: "rgba(15,23,42,0.65)",
    borderRadius: RADII.md,
    padding: 10,
    gap: 4
  },
  urlLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700"
  },
  urlText: {
    color: "#93C5FD",
    fontSize: 12,
    fontWeight: "600"
  },
  successText: {
    color: "#86EFAC",
    fontSize: 12,
    fontWeight: "700"
  },
  errorText: {
    color: "#FCA5A5",
    fontSize: 12,
    fontWeight: "700"
  }
});
