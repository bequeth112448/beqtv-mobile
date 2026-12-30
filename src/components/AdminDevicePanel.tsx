import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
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
  watchAdminDevicesViaApi,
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

const ONLINE_WINDOW_MS = 150_000;

function formatLastSeen(iso?: string): { isOnline: boolean; label: string } {
  if (!iso) {
    return { isOnline: false, label: "Henüz giriş kaydı yok" };
  }
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) {
    return { isOnline: false, label: "Henüz giriş kaydı yok" };
  }
  const diffMs = Math.max(0, Date.now() - ms);
  const dateObj = new Date(ms);
  const timeStr = dateObj.toLocaleTimeString("tr-TR", {
    hour: "2-digit",
    minute: "2-digit"
  });
  const dateStr = dateObj.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "short"
  });

  if (diffMs <= ONLINE_WINDOW_MS) {
    return { isOnline: true, label: `Şu an aktif • ${timeStr}` };
  }
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 60) {
    return { isOnline: false, label: `Son açılış: ${diffMin} dk önce (${timeStr})` };
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return { isOnline: false, label: `Son açılış: ${diffHours} sa önce (${timeStr})` };
  }
  return { isOnline: false, label: `Son açılış: ${dateStr} ${timeStr}` };
}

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

  // Modal for entering/editing device name and approval duration while approving or renaming
  const [approveTarget, setApproveTarget] = useState<AdminDeviceItem | null>(null);
  const [approveLabelInput, setApproveLabelInput] = useState("");
  const [approveDurationDays, setApproveDurationDays] = useState<number>(0);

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

  const liveVersionRef = useRef(0);

  const loadDevicesList = useCallback(
    async (tokenOverride?: string, silent = false) => {
      const tok = (tokenOverride ?? adminToken).trim();
      if (!tok) return;
      if (!silent) {
        setBusy(true);
        setStatusErr("");
      }
      try {
        const res = await fetchAdminDevices(tok);
        if (!mountedRef.current) return;
        if (typeof res.version === "number") {
          liveVersionRef.current = res.version;
        }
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
        if (!silent) {
          setStatusErr(err instanceof Error ? err.message : "Cihaz listesi alınamadı.");
        }
      } finally {
        if (mountedRef.current && !silent) setBusy(false);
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

  // Instant real-time long-poll (sub-second updates on any device register/approve/block/delete/ping)
  useEffect(() => {
    if (!adminToken) return;
    let active = true;
    let controller: AbortController | null = null;
    const loop = async () => {
      while (active) {
        controller = new AbortController();
        try {
          const res = await watchAdminDevicesViaApi({
            token: adminToken,
            sinceVersion: liveVersionRef.current,
            signal: controller.signal
          });
          if (!active) break;
          if (typeof res.version === "number") {
            liveVersionRef.current = res.version;
          }
          if (res.changed) {
            setGateEnabled(res.gateEnabled !== false);
            setDevices(Array.isArray(res.devices) ? res.devices : []);
          }
        } catch (err) {
          if (!active) break;
          const status = (err as { status?: number } | null)?.status;
          if (status === 401 || status === 403) {
            await saveAdminSession("", "");
            if (active) {
              setAdminToken("");
              setAdminEmail("");
              setDevices([]);
            }
            break;
          }
          await new Promise(r => setTimeout(r, 3000));
        }
      }
    };
    void loop();
    return () => {
      active = false;
      controller?.abort();
    };
  }, [adminToken]);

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
    }, `${label || code} onaylandı.`);
  };

  const openApproveModal = (d: AdminDeviceItem) => {
    setApproveTarget(d);
    setApproveLabelInput(d.label || "");
    if (d.expiresAt) {
      const expMs = Date.parse(d.expiresAt);
      const daysLeft = Number.isFinite(expMs) ? Math.max(0, Math.ceil((expMs - Date.now()) / 86_400_000)) : 0;
      setApproveDurationDays(daysLeft >= 60 ? 90 : daysLeft >= 15 ? 30 : daysLeft > 0 ? 7 : 0);
    } else {
      setApproveDurationDays(0);
    }
  };

  const confirmApproveModal = () => {
    if (!approveTarget) return;
    const target = approveTarget;
    const cleanLabel = approveLabelInput.trim();
    const durationDays = approveDurationDays;
    setApproveTarget(null);
    const durSuffix = durationDays > 0 ? ` (${durationDays} gün)` : " (süresiz)";
    void runAdminAction(
      () =>
        approveDeviceViaApi(adminToken, {
          code: target.code,
          label: cleanLabel,
          deviceType: target.deviceType || "mobile",
          durationDays
        }),
      `${cleanLabel || target.code} onaylandı${durSuffix}.`
    );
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
  const onlineCount = devices.filter(d => formatLastSeen(d.lastSeenAt).isOnline).length;

  const renderDeviceRow = (
    d: AdminDeviceItem,
    mode: "pending" | "approved" | "blocked"
  ) => {
    const typeLabel = d.deviceType === "tv" ? "Android TV" : "Telefon / Tablet";
    const presence = formatLastSeen(d.lastSeenAt || d.updatedAt || d.createdAt);
    const customLabel = (d.label || "").trim();
    const hwName = (d.deviceName || "").trim();
    const displayName = customLabel || hwName || "İsimsiz Cihaz";
    const borderColor =
      mode === "blocked"
        ? "rgba(239,68,68,0.38)"
        : mode === "pending"
          ? "rgba(245,158,11,0.48)"
          : presence.isOnline
            ? "rgba(34,197,94,0.48)"
            : theme.borderTint;

    return (
      <View
        key={`${mode}-${d.code}`}
        style={[
          styles.deviceRow,
          { backgroundColor: theme.card, borderColor }
        ]}
      >
        <View style={styles.deviceTopRow}>
          <View style={{ flex: 1 }}>
            <Text
              style={[
                styles.deviceNameBig,
                mode === "blocked" && { color: "#FCA5A5" },
                mode === "pending" && { color: "#FCD34D" },
                isTvLayout && { fontSize: tv.font(17, 21) }
              ]}
              numberOfLines={1}
            >
              {displayName}
            </Text>
            {!!customLabel && !!hwName && (
              <Text style={styles.deviceHwName} numberOfLines={1}>
                Cihaz: {hwName}
              </Text>
            )}
            <View style={styles.presenceRow}>
              <View
                style={[
                  styles.statusDot,
                  { backgroundColor: presence.isOnline ? "#22C55E" : "#64748B" }
                ]}
              />
              <Text
                style={[
                  styles.presenceText,
                  { color: presence.isOnline ? "#86EFAC" : COLORS.textSecondary }
                ]}
              >
                {presence.label}
              </Text>
            </View>
            <Text style={styles.deviceMeta}>
              {d.code} • {typeLabel}
              {d.appVersion ? ` • v${d.appVersion}` : ""}
              {d.expiresAt
                ? (() => {
                    const expMs = Date.parse(d.expiresAt);
                    if (!Number.isFinite(expMs)) return "";
                    const daysLeft = Math.ceil((expMs - Date.now()) / 86_400_000);
                    return daysLeft > 0 ? ` • Kalan: ${daysLeft} gün` : " • Süresi doldu";
                  })()
                : ""}
            </Text>
          </View>
        </View>

        <View style={styles.rowActions}>
          {mode !== "approved" && (
            <FocusablePressable
              disabled={busy}
              onPress={() => openApproveModal(d)}
              style={[styles.chipBtn, { borderColor: "rgba(34,197,94,0.6)", backgroundColor: "rgba(34,197,94,0.12)" }]}
            >
              <Text style={[styles.chipBtnText, { color: "#86EFAC" }]}>
                Onayla
              </Text>
            </FocusablePressable>
          )}
          {mode === "approved" && (
            <FocusablePressable
              disabled={busy}
              onPress={() => openApproveModal(d)}
              style={[styles.chipBtn, { borderColor: theme.accentBorder }]}
            >
              <Text style={[styles.chipBtnText, { color: theme.accent }]}>
                Düzenle
              </Text>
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
                  `${displayName} engellendi.`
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
                `${displayName} silindi.`
              )
            }
            style={[styles.chipBtn, { borderColor: "rgba(239,68,68,0.55)" }]}
          >
            <Text style={[styles.chipBtnText, { color: "#FCA5A5" }]}>Sil</Text>
          </FocusablePressable>
        </View>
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
              <Text style={styles.primaryBtnText}>Google ile Giriş Yap</Text>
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
            <View style={[styles.statPill, { backgroundColor: theme.card, borderColor: "rgba(34,197,94,0.45)" }]}>
              <Text style={[styles.statNum, { color: "#4ADE80" }]}>{onlineCount}</Text>
              <Text style={styles.statLbl}>Aktif</Text>
            </View>
            <View style={[styles.statPill, { backgroundColor: theme.card, borderColor: "rgba(245,158,11,0.4)" }]}>
              <Text style={[styles.statNum, { color: "#FCD34D" }]}>{pendingDevices.length}</Text>
              <Text style={styles.statLbl}>Bekleyen</Text>
            </View>
            <View style={[styles.statPill, { backgroundColor: theme.card, borderColor: "rgba(56,189,248,0.4)" }]}>
              <Text style={[styles.statNum, { color: "#7DD3FC" }]}>{approvedDevices.length}</Text>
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
                placeholder="Cihaz adı (ör. Salon TV)"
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

      {/* Modal: Enter device name while approving or renaming */}
      <Modal
        visible={Boolean(approveTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setApproveTarget(null)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.accentBorder
              }
            ]}
          >
            <Text style={styles.modalTitle}>
              {approveTarget?.status === "approved" ? "Cihaz Adını Düzenle" : "Cihazı Onayla"}
            </Text>
            <Text style={styles.modalSub}>
              {approveTarget?.deviceName ? `${approveTarget.deviceName} • ` : ""}
              {approveTarget?.code} •{" "}
              {approveTarget?.deviceType === "tv" ? "Android TV" : "Telefon / Tablet"}
            </Text>
            <TextInput
              value={approveLabelInput}
              onChangeText={setApproveLabelInput}
              placeholder="Cihaz adı (ör. Ahmet Telefon, Salon TV)"
              placeholderTextColor={theme.textMuted}
              onSubmitEditing={confirmApproveModal}
              autoFocus
              style={[
                styles.modalInput,
                {
                  backgroundColor: theme.card,
                  borderColor: theme.borderTint,
                  color: "#F8FAFC"
                }
              ]}
            />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {[
                { days: 0, label: "Süresiz" },
                { days: 7, label: "7 Gün" },
                { days: 30, label: "30 Gün" },
                { days: 90, label: "90 Gün" }
              ].map(opt => {
                const active = approveDurationDays === opt.days;
                return (
                  <FocusablePressable
                    key={opt.days}
                    onPress={() => setApproveDurationDays(opt.days)}
                    style={[
                      styles.chipBtn,
                      {
                        backgroundColor: active ? theme.accent : theme.card,
                        borderColor: active ? theme.accent : theme.borderTint
                      }
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipBtnText,
                        { color: active ? "#082F49" : "#E2E8F0", fontWeight: active ? "900" : "700" }
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </FocusablePressable>
                );
              })}
            </View>
            <View style={styles.modalActions}>
              <FocusablePressable
                onPress={() => setApproveTarget(null)}
                style={[
                  styles.modalBtnSecondary,
                  { backgroundColor: theme.card, borderColor: theme.borderTint }
                ]}
              >
                <Text style={styles.modalBtnSecondaryText}>Vazgeç</Text>
              </FocusablePressable>
              <FocusablePressable
                onPress={confirmApproveModal}
                style={[styles.modalBtnPrimary, { backgroundColor: "#22C55E" }]}
              >
                <Text style={styles.modalBtnPrimaryText}>
                  {approveTarget?.status === "approved" ? "Kaydet" : "Onayla"}
                </Text>
              </FocusablePressable>
            </View>
          </View>
        </View>
      </Modal>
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
    gap: 6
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
    fontSize: 10,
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
    gap: 8,
    paddingTop: 4
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontStyle: "italic"
  },
  deviceRow: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8
  },
  deviceTopRow: {
    flexDirection: "row",
    alignItems: "flex-start"
  },
  deviceNameBig: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.2
  },
  deviceHwName: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 2
  },
  presenceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4
  },
  presenceText: {
    fontSize: 12,
    fontWeight: "700"
  },
  deviceMeta: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 3
  },
  rowActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6
  },
  chipBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  chipBtnText: {
    fontSize: 12,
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
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  modalCard: {
    width: "100%",
    maxWidth: 380,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 20,
    gap: 12
  },
  modalTitle: {
    color: "#F8FAFC",
    fontSize: 17,
    fontWeight: "800"
  },
  modalSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700"
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    fontWeight: "600"
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4
  },
  modalBtnSecondary: {
    flex: 1,
    height: 42,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  modalBtnSecondaryText: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "700"
  },
  modalBtnPrimary: {
    flex: 1,
    height: 42,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center"
  },
  modalBtnPrimaryText: {
    color: "#052E16",
    fontSize: 13,
    fontWeight: "800"
  }
});
