import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View
} from "react-native";
import { normalizeDeviceCode, type DeviceRegistry } from "../deviceAuthLogic";
import {
  DEVICE_ADMIN_PANEL_URL,
  approveDeviceViaApi,
  blockDeviceViaApi,
  deleteDeviceViaApi,
  fetchAdminDevices,
  loadAdminSession,
  logoutAdminSessionViaApi,
  pollAdminGooglePairing,
  saveAdminSession,
  setGateEnabledViaApi,
  startAdminGooglePairing,
  type AdminDeviceItem
} from "../deviceAuthStorage";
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

  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [adminToken, setAdminToken] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [gateEnabled, setGateEnabled] = useState(registry.gateEnabled);
  const [devices, setDevices] = useState<AdminDeviceItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [pairing, setPairing] = useState(false);
  const [pairUrl, setPairUrl] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [statusErr, setStatusErr] = useState("");

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopPolling();
    };
  }, [stopPolling]);

  const loadDevicesList = useCallback(
    async (tokenOverride?: string) => {
      const tok = (tokenOverride ?? adminToken).trim();
      if (!tok) return;
      setBusy(true);
      setStatusErr("");
      try {
        const res = await fetchAdminDevices(tok);
        if (!mountedRef.current) return;
        setGateEnabled(res.gateEnabled !== false);
        setDevices(Array.isArray(res.devices) ? res.devices : []);
      } catch (err) {
        if (!mountedRef.current) return;
        const status = (err as { status?: number } | null)?.status;
        if (status === 401 || status === 403) {
          await saveAdminSession("", "");
          setAdminToken("");
          setAdminEmail("");
          setDevices([]);
        }
        setStatusErr(err instanceof Error ? err.message : "Cihaz listesi alınamadı.");
      } finally {
        if (mountedRef.current) setBusy(false);
      }
    },
    [adminToken]
  );

  useEffect(() => {
    let active = true;
    void (async () => {
      const session = await loadAdminSession();
      if (!active) return;
      setAdminToken(session.token);
      setAdminEmail(session.email);
      setSessionLoaded(true);
      if (session.token) {
        await loadDevicesList(session.token);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleStartGoogleLogin = async () => {
    stopPolling();
    setStatusMsg("");
    setStatusErr("");
    setPairing(true);
    try {
      const start = await startAdminGooglePairing();
      if (!mountedRef.current) return;
      setPairUrl(start.pairUrl);
      await Linking.openURL(start.pairUrl).catch(() => {});
      setStatusMsg(
        "Tarayıcıda Google hesabınızla giriş yapıp \"Uygulamaya Yetki Ver\" butonuna basın."
      );

      pollTimerRef.current = setInterval(() => {
        void (async () => {
          try {
            const polled = await pollAdminGooglePairing(
              start.sessionId,
              start.pollSecret
            );
            if (!mountedRef.current) return;
            if (polled.status === "authorized" && polled.token) {
              stopPolling();
              setPairing(false);
              setPairUrl("");
              const email = polled.email || "Yönetici";
              await saveAdminSession(polled.token, email);
              setAdminToken(polled.token);
              setAdminEmail(email);
              setStatusMsg("Google girişi tamamlandı.");
              await loadDevicesList(polled.token);
              void onRefreshRegistry();
            } else if (polled.status === "expired") {
              stopPolling();
              setPairing(false);
              setPairUrl("");
              setStatusErr("Giriş süresi doldu. Tekrar deneyin.");
            }
          } catch {
            // keep polling briefly on transient network hiccup
          }
        })();
      }, 2000);
    } catch (err) {
      if (!mountedRef.current) return;
      setPairing(false);
      setPairUrl("");
      setStatusErr(err instanceof Error ? err.message : "Google girişi başlatılamadı.");
    }
  };

  const handleCancelPairing = () => {
    stopPolling();
    setPairing(false);
    setPairUrl("");
    setStatusMsg("");
  };

  const handleGoogleSignOut = async () => {
    stopPolling();
    const tok = adminToken;
    setAdminToken("");
    setAdminEmail("");
    setDevices([]);
    setStatusMsg("Google oturumu kapatıldı.");
    setStatusErr("");
    await saveAdminSession("", "");
    await logoutAdminSessionViaApi(tok);
  };

  const runAdminAction = async (
    action: () => Promise<unknown>,
    successMsg: string
  ) => {
    if (!adminToken) return;
    setBusy(true);
    setStatusMsg("");
    setStatusErr("");
    try {
      await action();
      await loadDevicesList(adminToken);
      void onRefreshRegistry();
      if (mountedRef.current) setStatusMsg(successMsg);
    } catch (err) {
      if (mountedRef.current) {
        setStatusErr(err instanceof Error ? err.message : "İşlem başarısız.");
      }
    } finally {
      if (mountedRef.current) setBusy(false);
    }
  };

  const handleAddApprove = () => {
    const code = normalizeDeviceCode(newCode);
    if (!code) {
      setStatusErr("Geçerli bir cihaz kodu girin (ör. BTV-4K9M-28).");
      return;
    }
    const label = newLabel.trim();
    void runAdminAction(async () => {
      await approveDeviceViaApi(adminToken, { code, label });
      setNewCode("");
      setNewLabel("");
    }, `${code} onaylandı.`);
  };

  const handleToggleGate = (nextVal: boolean) => {
    void runAdminAction(async () => {
      const res = await setGateEnabledViaApi(adminToken, nextVal);
      setGateEnabled(res.gateEnabled);
    }, nextVal ? "Onay sistemi açıldı." : "Onay sistemi kapatıldı.");
  };

  const pendingDevices = devices.filter(d => d.status === "pending");
  const approvedDevices = devices.filter(d => d.status === "approved");
  const blockedDevices = devices.filter(d => d.status === "blocked");

  const renderDeviceRow = (
    d: AdminDeviceItem,
    mode: "pending" | "approved" | "blocked"
  ) => {
    const typeLabel = d.deviceType === "tv" ? "Android TV" : "Telefon / Tablet";
    const borderColor =
      mode === "blocked"
        ? "rgba(239,68,68,0.35)"
        : mode === "pending"
          ? "rgba(245,158,11,0.4)"
          : theme.borderTint;
    return (
      <View
        key={`${mode}-${d.code}`}
        style={[
          styles.deviceRow,
          { backgroundColor: theme.card, borderColor }
        ]}
      >
        <View style={{ flex: 1, minWidth: 120 }}>
          <Text
            style={[
              styles.deviceCode,
              mode === "blocked" && { color: "#FCA5A5" },
              mode === "pending" && { color: "#FCD34D" }
            ]}
          >
            {d.code}
          </Text>
          <Text style={styles.deviceMeta}>
            {d.label || "İsimsiz"} • {typeLabel}
            {d.appVersion ? ` • v${d.appVersion}` : ""}
          </Text>
        </View>
        {mode !== "approved" && (
          <FocusablePressable
            disabled={busy}
            onPress={() =>
              void runAdminAction(
                () =>
                  approveDeviceViaApi(adminToken, {
                    code: d.code,
                    label: d.label || "",
                    deviceType: d.deviceType || "mobile"
                  }),
                `${d.code} onaylandı.`
              )
            }
            style={[styles.chipBtn, { borderColor: "rgba(34,197,94,0.55)" }]}
          >
            <Text style={[styles.chipBtnText, { color: "#86EFAC" }]}>Onayla</Text>
          </FocusablePressable>
        )}
        {mode !== "blocked" && (
          <FocusablePressable
            disabled={busy}
            onPress={() =>
              void runAdminAction(
                () =>
                  blockDeviceViaApi(adminToken, {
                    code: d.code,
                    label: d.label || ""
                  }),
                `${d.code} engellendi.`
              )
            }
            style={[styles.chipBtn, { borderColor: "rgba(245,158,11,0.55)" }]}
          >
            <Text style={[styles.chipBtnText, { color: "#FCD34D" }]}>Engelle</Text>
          </FocusablePressable>
        )}
        <FocusablePressable
          disabled={busy}
          onPress={() =>
            void runAdminAction(
              () => deleteDeviceViaApi(adminToken, d.code),
              `${d.code} silindi.`
            )
          }
          style={[styles.chipBtn, { borderColor: "rgba(239,68,68,0.55)" }]}
        >
          <Text style={[styles.chipBtnText, { color: "#FCA5A5" }]}>Sil</Text>
        </FocusablePressable>
      </View>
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
            Yönetici • Cihaz Onay Paneli
          </Text>
          <Text style={[styles.sub, { color: COLORS.textSecondary }]}>
            Bu cihaz: {deviceCode}
            {adminEmail ? ` • ${adminEmail}` : ""}
          </Text>
        </View>
        <FocusablePressable
          onPress={onAdminLogout}
          style={[
            styles.smallBtn,
            { backgroundColor: theme.card, borderColor: theme.borderTint }
          ]}
        >
          <Text style={[styles.smallBtnText, { color: COLORS.textSecondary }]}>
            Kilitle
          </Text>
        </FocusablePressable>
      </View>

      {!sessionLoaded ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="small" color={theme.accent} />
        </View>
      ) : !adminToken ? (
        <View style={styles.loginSection}>
          <Text style={styles.desc}>
            Onay bekleyen cihazları doğrudan uygulama içinden görmek, onaylamak ve
            engellemek için yönetici Google hesabınızla giriş yapın.
          </Text>

          {!pairing ? (
            <FocusablePressable
              onPress={() => void handleStartGoogleLogin()}
              style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
            >
              <Text style={styles.primaryBtnText}>
                Google ile Giriş Yap
              </Text>
            </FocusablePressable>
          ) : (
            <View style={styles.pairWaitBox}>
              <ActivityIndicator size="small" color={theme.accent} />
              <Text style={styles.pairWaitText}>
                Tarayıcıda Google girişini tamamlayıp &quot;Uygulamaya Yetki Ver&quot;
                butonuna basın…
              </Text>
              {!!pairUrl && (
                <Text style={styles.urlText} selectable>
                  {pairUrl}
                </Text>
              )}
              <View style={styles.actionBar}>
                <FocusablePressable
                  onPress={() => void Linking.openURL(pairUrl).catch(() => {})}
                  style={[
                    styles.smallBtn,
                    { backgroundColor: theme.card, borderColor: theme.accentBorder }
                  ]}
                >
                  <Text style={[styles.smallBtnText, { color: theme.accent }]}>
                    Tarayıcıyı Tekrar Aç
                  </Text>
                </FocusablePressable>
                <FocusablePressable
                  onPress={handleCancelPairing}
                  style={[
                    styles.smallBtn,
                    { backgroundColor: theme.card, borderColor: theme.borderTint }
                  ]}
                >
                  <Text style={[styles.smallBtnText, { color: "#FCA5A5" }]}>
                    İptal
                  </Text>
                </FocusablePressable>
              </View>
            </View>
          )}
        </View>
      ) : (
        <>
          <View style={styles.toggleRow}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.rowLabel}>Onay Sistemini Aktif Tut</Text>
              <Text style={styles.rowSub}>
                Açıkken onaylanmayan cihazlar uygulamaya giremez.
              </Text>
            </View>
            <Switch
              value={gateEnabled}
              disabled={busy}
              onValueChange={handleToggleGate}
              trackColor={{ false: "#334155", true: theme.accent }}
              thumbColor="#FFFFFF"
            />
          </View>

          <View style={styles.statsRow}>
            <View style={[styles.statPill, { backgroundColor: theme.card, borderColor: "rgba(245,158,11,0.4)" }]}>
              <Text style={[styles.statNum, { color: "#FCD34D" }]}>{pendingDevices.length}</Text>
              <Text style={styles.statLbl}>Bekleyen</Text>
            </View>
            <View style={[styles.statPill, { backgroundColor: theme.card, borderColor: "rgba(34,197,94,0.4)" }]}>
              <Text style={[styles.statNum, { color: "#86EFAC" }]}>{approvedDevices.length}</Text>
              <Text style={styles.statLbl}>Onaylı</Text>
            </View>
            <View style={[styles.statPill, { backgroundColor: theme.card, borderColor: "rgba(239,68,68,0.4)" }]}>
              <Text style={[styles.statNum, { color: "#FCA5A5" }]}>{blockedDevices.length}</Text>
              <Text style={styles.statLbl}>Engelli</Text>
            </View>
          </View>

          <View style={styles.actionBar}>
            <FocusablePressable
              disabled={busy}
              onPress={() => void loadDevicesList()}
              style={[
                styles.smallBtn,
                { backgroundColor: theme.card, borderColor: theme.accentBorder }
              ]}
            >
              {busy ? (
                <ActivityIndicator size="small" color={theme.accent} />
              ) : (
                <Text style={[styles.smallBtnText, { color: theme.accent }]}>Yenile</Text>
              )}
            </FocusablePressable>
            <FocusablePressable
              onPress={() =>
                void Linking.openURL(DEVICE_ADMIN_PANEL_URL).catch(() => {})
              }
              style={[
                styles.smallBtn,
                { backgroundColor: theme.card, borderColor: theme.borderTint }
              ]}
            >
              <Text style={[styles.smallBtnText, { color: "#F8FAFC" }]}>Web Paneli</Text>
            </FocusablePressable>
            <FocusablePressable
              onPress={() => void handleGoogleSignOut()}
              style={[
                styles.smallBtn,
                { backgroundColor: theme.card, borderColor: "rgba(239,68,68,0.4)" }
              ]}
            >
              <Text style={[styles.smallBtnText, { color: "#FCA5A5" }]}>
                Google Çıkışı
              </Text>
            </FocusablePressable>
          </View>

          <View style={styles.addBox}>
            <Text style={styles.sectionLabel}>Manuel Cihaz Ekle / Onayla</Text>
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
              onPress={handleAddApprove}
              style={[
                styles.primaryBtn,
                { backgroundColor: theme.accent },
                busy && { opacity: 0.7 }
              ]}
            >
              <Text style={styles.primaryBtnText}>Onayla ve Ekle</Text>
            </FocusablePressable>
          </View>

          <View style={styles.listSection}>
            <Text style={styles.sectionLabel}>
              Onay Bekleyen Cihazlar ({pendingDevices.length})
            </Text>
            {pendingDevices.length === 0 ? (
              <Text style={styles.emptyText}>Onay bekleyen cihaz yok.</Text>
            ) : (
              pendingDevices.map(d => renderDeviceRow(d, "pending"))
            )}
          </View>

          <View style={styles.listSection}>
            <Text style={styles.sectionLabel}>
              Onaylı Cihazlar ({approvedDevices.length})
            </Text>
            {approvedDevices.length === 0 ? (
              <Text style={styles.emptyText}>Henüz onaylı cihaz yok.</Text>
            ) : (
              approvedDevices.map(d => renderDeviceRow(d, "approved"))
            )}
          </View>

          {blockedDevices.length > 0 && (
            <View style={styles.listSection}>
              <Text style={styles.sectionLabel}>
                Engellenen Cihazlar ({blockedDevices.length})
              </Text>
              {blockedDevices.map(d => renderDeviceRow(d, "blocked"))}
            </View>
          )}
        </>
      )}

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
  centerBox: {
    paddingVertical: 16,
    alignItems: "center"
  },
  loginSection: {
    gap: 10
  },
  pairWaitBox: {
    backgroundColor: "rgba(15,23,42,0.6)",
    borderRadius: RADII.md,
    padding: 12,
    gap: 8,
    alignItems: "center"
  },
  pairWaitText: {
    color: "#E2E8F0",
    fontSize: 12,
    textAlign: "center",
    lineHeight: 17
  },
  urlText: {
    color: "#93C5FD",
    fontSize: 11,
    textAlign: "center"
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
  statsRow: {
    flexDirection: "row",
    gap: 8
  },
  statPill: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: 8,
    alignItems: "center"
  },
  statNum: {
    fontSize: 18,
    fontWeight: "900"
  },
  statLbl: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700"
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
    minWidth: 74,
    alignItems: "center",
    justifyContent: "center"
  },
  smallBtnText: {
    fontSize: 12,
    fontWeight: "700"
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
    minHeight: 40,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignItems: "center",
    justifyContent: "center"
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
  },
  listSection: {
    gap: 6,
    paddingTop: 4
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontStyle: "italic"
  },
  deviceRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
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
    paddingHorizontal: 9,
    paddingVertical: 6
  },
  chipBtnText: {
    fontSize: 11,
    fontWeight: "700"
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
