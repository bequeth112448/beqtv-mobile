import React, { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View
} from "react-native";
import {
  blockDevice,
  normalizeDeviceCode,
  removeDevice,
  setGateEnabled,
  upsertApprovedDevice,
  type DeviceRegistry
} from "../deviceAuthLogic";
import { FocusablePressable } from "./FocusablePressable";
import { COLORS, RADII, useTheme } from "../theme";
import { useTvScale } from "../tvScale";

type AdminDevicePanelProps = {
  isTvLayout: boolean;
  deviceCode: string;
  registry: DeviceRegistry;
  adminPat: string;
  onSavePat: (pat: string) => void;
  onRefreshRegistry: () => Promise<void>;
  onSaveRegistry: (next: DeviceRegistry) => Promise<void>;
  onAdminLogout: () => void;
};

export function AdminDevicePanel({
  isTvLayout,
  deviceCode,
  registry,
  adminPat,
  onSavePat,
  onRefreshRegistry,
  onSaveRegistry,
  onAdminLogout
}: AdminDevicePanelProps) {
  const theme = useTheme();
  const tv = useTvScale(isTvLayout);

  const [patInput, setPatInput] = useState(adminPat);
  const [showPatBox, setShowPatBox] = useState(!adminPat);
  const [newCode, setNewCode] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [statusErr, setStatusErr] = useState("");

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setBusy(true);
    setStatusMsg("");
    setStatusErr("");
    try {
      await fn();
      setStatusMsg(successText);
    } catch (err) {
      setStatusErr(err instanceof Error ? err.message : "İşlem başarısız.");
    } finally {
      setBusy(false);
    }
  };

  const handleSavePatPress = () => {
    const clean = patInput.trim();
    onSavePat(clean);
    setShowPatBox(false);
    setStatusErr("");
    setStatusMsg(clean ? "GitHub token bu cihazda şifreli kaydedildi." : "GitHub token silindi.");
  };

  const handleApproveNew = () => {
    const code = normalizeDeviceCode(newCode);
    if (!code) {
      setStatusErr("Geçerli bir cihaz kodu girin (ör. BTV-4K9M-28).");
      return;
    }
    if (!adminPat.trim()) {
      setShowPatBox(true);
      setStatusErr("Kaydetmek için önce GitHub token (PAT) girin.");
      return;
    }
    const next = upsertApprovedDevice(registry, { code, label: newLabel });
    void runAction(async () => {
      await onSaveRegistry(next);
      setNewCode("");
      setNewLabel("");
    }, `${code} onaylandı.`);
  };

  const handleToggleGate = (enabled: boolean) => {
    if (!adminPat.trim()) {
      setShowPatBox(true);
      setStatusErr("Değiştirmek için önce GitHub token (PAT) girin.");
      return;
    }
    void runAction(
      () => onSaveRegistry(setGateEnabled(registry, enabled)),
      enabled ? "Cihaz onayı aktif edildi." : "Cihaz onayı geçici kapatıldı."
    );
  };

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
            Yönetici • Cihaz Onay Sistemi
          </Text>
          <Text style={[styles.sub, { color: COLORS.textSecondary }]}>
            Bu cihaz: {deviceCode} • {registry.approved.length} onaylı / {registry.blocked.length} engelli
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

      {/* Gate Toggle */}
      <View style={styles.toggleRow}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={styles.rowLabel}>Onay Sistemini Aktif Tut</Text>
          <Text style={styles.rowSub}>
            Açıkken onaylanmayan cihazlar uygulamaya giremez.
          </Text>
        </View>
        <Switch
          value={registry.gateEnabled}
          disabled={busy}
          onValueChange={handleToggleGate}
          trackColor={{ false: "#334155", true: theme.accent }}
          thumbColor="#FFFFFF"
        />
      </View>

      {/* GitHub PAT Config */}
      <View style={styles.actionBar}>
        <FocusablePressable
          onPress={() => setShowPatBox(v => !v)}
          style={[
            styles.smallBtn,
            { backgroundColor: theme.card, borderColor: adminPat ? theme.accentBorder : "#F59E0B" }
          ]}
        >
          <Text style={[styles.smallBtnText, { color: adminPat ? theme.accent : "#FCD34D" }]}>
            {adminPat ? "GitHub Token Güncelle" : "GitHub Token Gir (Gerekli)"}
          </Text>
        </FocusablePressable>
        <FocusablePressable
          disabled={busy}
          onPress={() =>
            void runAction(() => onRefreshRegistry(), "Cihaz listesi yenilendi.")
          }
          style={[
            styles.smallBtn,
            { backgroundColor: theme.card, borderColor: theme.borderTint }
          ]}
        >
          <Text style={[styles.smallBtnText, { color: "#F8FAFC" }]}>Yenile</Text>
        </FocusablePressable>
      </View>

      {showPatBox && (
        <View style={styles.patBox}>
          <Text style={styles.rowSub}>
            Sadece bu cihazda şifreli (SecureStore) saklanır, APK içine gömülmez.
          </Text>
          <TextInput
            value={patInput}
            onChangeText={setPatInput}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="github_pat_... veya ghp_..."
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              {
                backgroundColor: theme.card,
                borderColor: theme.borderTint,
                color: "#F8FAFC"
              }
            ]}
          />
          <FocusablePressable
            onPress={handleSavePatPress}
            style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
          >
            <Text style={styles.primaryBtnText}>Token Kaydet</Text>
          </FocusablePressable>
        </View>
      )}

      {/* Add / Approve Device */}
      <View style={styles.addBox}>
        <Text style={styles.sectionLabel}>Cihaz Ekle / Onayla</Text>
        <View style={styles.inputRow}>
          <TextInput
            value={newCode}
            onChangeText={setNewCode}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="BTV-XXXX-XX"
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              {
                flex: 1,
                backgroundColor: theme.card,
                borderColor: theme.borderTint,
                color: "#F8FAFC"
              }
            ]}
          />
          <TextInput
            value={newLabel}
            onChangeText={setNewLabel}
            placeholder="Ad (ör. Salon TV)"
            placeholderTextColor={theme.textMuted}
            style={[
              styles.input,
              {
                flex: 1,
                backgroundColor: theme.card,
                borderColor: theme.borderTint,
                color: "#F8FAFC"
              }
            ]}
          />
        </View>
        <FocusablePressable
          disabled={busy}
          onPress={handleApproveNew}
          style={[
            styles.primaryBtn,
            { backgroundColor: theme.accent },
            busy && { opacity: 0.7 }
          ]}
        >
          {busy ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>Onayla ve Kaydet</Text>
          )}
        </FocusablePressable>
      </View>

      {!!statusMsg && <Text style={styles.successText}>{statusMsg}</Text>}
      {!!statusErr && <Text style={styles.errorText}>{statusErr}</Text>}

      {/* Approved List */}
      {registry.approved.length > 0 && (
        <View style={styles.listSection}>
          <Text style={styles.sectionLabel}>Onaylı Cihazlar ({registry.approved.length})</Text>
          {registry.approved.map(entry => (
            <View
              key={`app-${entry.code}`}
              style={[
                styles.deviceRow,
                { backgroundColor: theme.card, borderColor: theme.borderTint }
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.deviceCode}>{entry.code}</Text>
                <Text style={styles.deviceMeta}>
                  {entry.label || "İsimsiz cihaz"}
                  {entry.expiresAt ? ` • Bitiş: ${entry.expiresAt.slice(0, 10)}` : ""}
                </Text>
              </View>
              <FocusablePressable
                disabled={busy}
                onPress={() =>
                  void runAction(
                    () => onSaveRegistry(blockDevice(registry, { code: entry.code })),
                    `${entry.code} engellendi.`
                  )
                }
                style={[styles.chipBtn, { borderColor: "rgba(245,158,11,0.5)" }]}
              >
                <Text style={[styles.chipBtnText, { color: "#FCD34D" }]}>Engelle</Text>
              </FocusablePressable>
              <FocusablePressable
                disabled={busy}
                onPress={() =>
                  void runAction(
                    () => onSaveRegistry(removeDevice(registry, entry.code)),
                    `${entry.code} silindi.`
                  )
                }
                style={[styles.chipBtn, { borderColor: "rgba(239,68,68,0.5)" }]}
              >
                <Text style={[styles.chipBtnText, { color: "#FCA5A5" }]}>Sil</Text>
              </FocusablePressable>
            </View>
          ))}
        </View>
      )}

      {/* Blocked List */}
      {registry.blocked.length > 0 && (
        <View style={styles.listSection}>
          <Text style={styles.sectionLabel}>Engellenen Cihazlar ({registry.blocked.length})</Text>
          {registry.blocked.map(entry => (
            <View
              key={`blk-${entry.code}`}
              style={[
                styles.deviceRow,
                { backgroundColor: theme.card, borderColor: "rgba(239,68,68,0.35)" }
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.deviceCode, { color: "#FCA5A5" }]}>{entry.code}</Text>
                <Text style={styles.deviceMeta}>{entry.label || "Engelli cihaz"}</Text>
              </View>
              <FocusablePressable
                disabled={busy}
                onPress={() =>
                  void runAction(
                    () =>
                      onSaveRegistry(
                        upsertApprovedDevice(registry, { code: entry.code, label: entry.label })
                      ),
                    `${entry.code} tekrar onaylandı.`
                  )
                }
                style={[styles.chipBtn, { borderColor: "rgba(34,197,94,0.5)" }]}
              >
                <Text style={[styles.chipBtnText, { color: "#86EFAC" }]}>Onayla</Text>
              </FocusablePressable>
              <FocusablePressable
                disabled={busy}
                onPress={() =>
                  void runAction(
                    () => onSaveRegistry(removeDevice(registry, entry.code)),
                    `${entry.code} silindi.`
                  )
                }
                style={[styles.chipBtn, { borderColor: "rgba(239,68,68,0.5)" }]}
              >
                <Text style={[styles.chipBtnText, { color: "#FCA5A5" }]}>Sil</Text>
              </FocusablePressable>
            </View>
          ))}
        </View>
      )}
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
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4
  },
  rowLabel: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "700"
  },
  rowSub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2
  },
  actionBar: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap"
  },
  smallBtn: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 11,
    paddingVertical: 7
  },
  smallBtnText: {
    fontSize: 12,
    fontWeight: "700"
  },
  patBox: {
    gap: 8
  },
  addBox: {
    gap: 8,
    paddingTop: 4
  },
  sectionLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
    textTransform: "uppercase"
  },
  inputRow: {
    flexDirection: "row",
    gap: 8
  },
  input: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13
  },
  primaryBtn: {
    height: 38,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center"
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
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
  },
  listSection: {
    gap: 6,
    paddingTop: 4
  },
  deviceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  deviceCode: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  deviceMeta: {
    color: COLORS.textSecondary,
    fontSize: 11
  },
  chipBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5
  },
  chipBtnText: {
    fontSize: 11,
    fontWeight: "700"
  }
});
