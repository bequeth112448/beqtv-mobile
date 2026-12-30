import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View
} from "react-native";
import { File as ExpoFile } from "expo-file-system";
import { normalizeDeviceCode, type DeviceRegistry } from "../deviceAuthLogic";
import {
  DEVICE_ADMIN_PANEL_URL,
  approveDeviceViaApi,
  blockDeviceViaApi,
  deleteAdminPrimaryPlaylist,
  deleteDeviceViaApi,
  fetchAdminDefaults,
  fetchAdminDevices,
  loadAdminSession,
  logoutAdminSessionViaApi,
  pollAdminGooglePairing,
  pushAdminDefaults,
  saveAdminDefaults,
  saveAdminSession,
  setGateEnabledViaApi,
  startAdminGooglePairing,
  uploadAdminManagedM3u,
  watchAdminDevicesViaApi,
  type AdminDeviceItem,
  type ManagedM3uItem,
  type PrimaryServerPlaylistInfo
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
  if (!iso) return { isOnline: false, label: "Giriş kaydı yok" };
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return { isOnline: false, label: "Giriş kaydı yok" };
  const diffMs = Math.max(0, Date.now() - ms);
  const dateObj = new Date(ms);
  const timeStr = dateObj.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  const dateStr = dateObj.toLocaleDateString("tr-TR", { day: "2-digit", month: "short" });
  if (diffMs <= ONLINE_WINDOW_MS) return { isOnline: true, label: `Çevrimiçi • ${timeStr}` };
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 60) return { isOnline: false, label: `${diffMin} dk önce (${timeStr})` };
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return { isOnline: false, label: `${diffHours} sa önce (${timeStr})` };
  return { isOnline: false, label: `${dateStr} ${timeStr}` };
}

function getDeviceExpiryLabel(expiresAt?: string): string {
  if (!expiresAt) return "Süresiz";
  const expMs = Date.parse(expiresAt);
  if (!Number.isFinite(expMs)) return "Süresiz";
  const daysLeft = Math.ceil((expMs - Date.now()) / 86_400_000);
  return daysLeft > 0 ? `${daysLeft} gün kaldı` : "Süresi doldu";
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
  const [statusMsg, setStatusMsg] = useState("");
  const [statusErr, setStatusErr] = useState("");

  // Selected device detail modal
  const [selectedDevice, setSelectedDevice] = useState<AdminDeviceItem | null>(null);

  // Manual approve modal
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [newCode, setNewCode] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [newDurationDays, setNewDurationDays] = useState<number>(0);

  // Approve / Rename existing device modal
  const [approveTarget, setApproveTarget] = useState<AdminDeviceItem | null>(null);
  const [approveLabelInput, setApproveLabelInput] = useState("");
  const [approveDurationDays, setApproveDurationDays] = useState<number>(0);

  // Managed defaults (Repo & M3U) modal with clean segmented tabs
  const [defaultsModalOpen, setDefaultsModalOpen] = useState(false);
  const [defaultsTab, setDefaultsTab] = useState<"repos" | "m3u">("repos");
  const [defaultsLoading, setDefaultsLoading] = useState(false);
  const [defaultsBusy, setDefaultsBusy] = useState(false);
  const [defaultsPushVersion, setDefaultsPushVersion] = useState(0);
  const [managedM3u, setManagedM3u] = useState<ManagedM3uItem[]>([]);
  const [primaryPlaylist, setPrimaryPlaylist] = useState<PrimaryServerPlaylistInfo | null>(null);
  const [managedRepos, setManagedRepos] = useState<string[]>([]);
  const [m3uNameInput, setM3uNameInput] = useState("");
  const [m3uUrlInput, setM3uUrlInput] = useState("");
  const [repoUrlInput, setRepoUrlInput] = useState("");
  const [defaultsMsg, setDefaultsMsg] = useState("");
  const [defaultsErr, setDefaultsErr] = useState("");

  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);
  const liveVersionRef = useRef(0);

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
        if (typeof res.version === "number") liveVersionRef.current = res.version;
        setGateEnabled(res.gateEnabled !== false);
        const list = Array.isArray(res.devices) ? res.devices : [];
        setDevices(list);
        setSelectedDevice(prev => (prev ? list.find(d => d.code === prev.code) || null : null));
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
      if (session.token) await loadDevicesList(session.token);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Instant real-time long-poll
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
          if (typeof res.version === "number") liveVersionRef.current = res.version;
          if (res.changed) {
            setGateEnabled(res.gateEnabled !== false);
            const list = Array.isArray(res.devices) ? res.devices : [];
            setDevices(list);
            setSelectedDevice(prev => (prev ? list.find(d => d.code === prev.code) || null : null));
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
      setStatusMsg("Tarayıcıda Google girişini tamamlayıp onaylayın.");
      pollTimerRef.current = setInterval(() => {
        void (async () => {
          try {
            const polled = await pollAdminGooglePairing(start.sessionId, start.pollSecret);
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
            // retry silently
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
    setSelectedDevice(null);
    setStatusMsg("Google oturumu kapatıldı.");
    setStatusErr("");
    await saveAdminSession("", "");
    await logoutAdminSessionViaApi(tok);
  };

  const runAdminAction = async (action: () => Promise<unknown>, successMsg: string) => {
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
    const durationDays = newDurationDays;
    setManualModalOpen(false);
    void runAdminAction(async () => {
      await approveDeviceViaApi(adminToken, { code, label, durationDays });
      setNewCode("");
      setNewLabel("");
      setNewDurationDays(0);
    }, `${label || code} onaylandı.`);
  };

  const openApproveModal = (d: AdminDeviceItem) => {
    setSelectedDevice(null);
    setApproveTarget(d);
    setApproveLabelInput(d.label || "");
    if (d.expiresAt) {
      const expMs = Date.parse(d.expiresAt);
      const daysLeft = Number.isFinite(expMs)
        ? Math.max(0, Math.ceil((expMs - Date.now()) / 86_400_000))
        : 0;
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

  const openDefaultsModal = async () => {
    setDefaultsModalOpen(true);
    setDefaultsMsg("");
    setDefaultsErr("");
    setDefaultsLoading(true);
    try {
      const data = await fetchAdminDefaults(adminToken);
      if (!mountedRef.current) return;
      setManagedM3u(Array.isArray(data.m3uLists) ? data.m3uLists : []);
      setPrimaryPlaylist(data.primaryPlaylist ?? null);
      setManagedRepos(Array.isArray(data.repoUrls) ? data.repoUrls : []);
      setDefaultsPushVersion(data.pushVersion || 0);
    } catch (err) {
      if (!mountedRef.current) return;
      setDefaultsErr(err instanceof Error ? err.message : "Kaynaklar alınamadı.");
    } finally {
      if (mountedRef.current) setDefaultsLoading(false);
    }
  };

  const handleAddManagedM3u = () => {
    const url = m3uUrlInput.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) {
      setDefaultsErr("Geçerli bir M3U URL adresi girin.");
      return;
    }
    const name = m3uNameInput.trim() || "M3U Liste";
    setDefaultsErr("");
    setManagedM3u(prev =>
      prev.some(i => i.url === url)
        ? prev
        : [...prev, { name, url, sourceType: "url", enabled: true }]
    );
    setM3uNameInput("");
    setM3uUrlInput("");
  };

  const handlePickAndUploadM3u = async () => {
    setDefaultsErr("");
    setDefaultsMsg("");
    try {
      const result = await ExpoFile.pickFileAsync({ mimeTypes: "*/*" });
      if (result.canceled) return;
      const fileObj = result.result;
      if (!fileObj) return;
      const content = await fileObj.text();
      if (!content.trim() || !content.includes("#EXTINF")) {
        setDefaultsErr("Seçilen dosya geçerli bir M3U listesi değil.");
        return;
      }
      if (content.length > 900_000) {
        setDefaultsErr("M3U dosyası 900 KB sınırını aşıyor.");
        return;
      }
      const fallbackName =
        (fileObj.name || "Yüklenen M3U").replace(/\.(m3u8?|txt)$/i, "").trim() || "Yüklenen M3U";
      const name = m3uNameInput.trim() || fallbackName;
      setDefaultsBusy(true);
      const uploaded = await uploadAdminManagedM3u(adminToken, { name, content });
      if (!mountedRef.current) return;
      setManagedM3u(prev => [
        ...prev,
        { id: uploaded.id, name: uploaded.name, url: "", sourceType: "file", enabled: true }
      ]);
      setM3uNameInput("");
      setDefaultsMsg(`"${uploaded.name}" yüklendi. Kaydedip gönderin.`);
    } catch (err) {
      if (!mountedRef.current) return;
      setDefaultsErr(
        err instanceof Error ? err.message : "M3U dosyası seçilemedi veya yüklenemedi."
      );
    } finally {
      if (mountedRef.current) setDefaultsBusy(false);
    }
  };

  const handleDeletePrimary = async () => {
    setDefaultsBusy(true);
    setDefaultsErr("");
    setDefaultsMsg("");
    try {
      await deleteAdminPrimaryPlaylist(adminToken);
      if (!mountedRef.current) return;
      setPrimaryPlaylist(null);
      setDefaultsMsg("Sunucu ana kanal listesi silindi.");
    } catch (err) {
      if (!mountedRef.current) return;
      setDefaultsErr(err instanceof Error ? err.message : "Ana liste silinemedi.");
    } finally {
      if (mountedRef.current) setDefaultsBusy(false);
    }
  };

  const handleAddManagedRepo = () => {
    const url = repoUrlInput.trim();
    if (!/^https?:\/\/\S+$/i.test(url)) {
      setDefaultsErr("Geçerli bir repo JSON URL adresi girin.");
      return;
    }
    setDefaultsErr("");
    setManagedRepos(prev => (prev.includes(url) ? prev : [...prev, url]));
    setRepoUrlInput("");
  };

  const handleSaveAndMaybePushDefaults = async (shouldPush: boolean) => {
    setDefaultsBusy(true);
    setDefaultsMsg("");
    setDefaultsErr("");
    try {
      const saved = await saveAdminDefaults(adminToken, {
        m3uLists: managedM3u,
        repoUrls: managedRepos
      });
      if (!mountedRef.current) return;
      setManagedM3u(saved.m3uLists);
      setManagedRepos(saved.repoUrls);
      setDefaultsPushVersion(saved.pushVersion);
      if (shouldPush) {
        const pushed = await pushAdminDefaults(adminToken);
        if (!mountedRef.current) return;
        setDefaultsPushVersion(pushed.pushVersion);
        setDefaultsMsg(`Tüm cihazlara gönderildi (v${pushed.pushVersion}).`);
      } else {
        setDefaultsMsg("Kaydedildi.");
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setDefaultsErr(err instanceof Error ? err.message : "İşlem başarısız.");
    } finally {
      if (mountedRef.current) setDefaultsBusy(false);
    }
  };

  const pendingDevices = devices.filter(d => d.status === "pending");
  const approvedDevices = devices.filter(d => d.status === "approved");
  const blockedDevices = devices.filter(d => d.status === "blocked");
  const onlineCount = devices.filter(d => formatLastSeen(d.lastSeenAt).isOnline).length;
  const totalM3uCount = managedM3u.length + (primaryPlaylist ? 1 : 0);

  const renderDeviceRow = (d: AdminDeviceItem, mode: "pending" | "approved" | "blocked") => {
    const presence = formatLastSeen(d.lastSeenAt || d.updatedAt || d.createdAt);
    const displayName = (d.label || "").trim() || (d.deviceName || "").trim() || d.code;
    const tone =
      mode === "blocked" ? "#FCA5A5" : mode === "pending" ? "#FCD34D" : "#86EFAC";
    const border =
      mode === "blocked"
        ? "rgba(239,68,68,0.28)"
        : mode === "pending"
          ? "rgba(245,158,11,0.38)"
          : presence.isOnline
            ? "rgba(34,197,94,0.38)"
            : theme.borderTint;

    return (
      <FocusablePressable
        key={`${mode}-${d.code}`}
        disableFocusScale
        onPress={() => setSelectedDevice(d)}
        style={[styles.deviceRow, { backgroundColor: theme.card, borderColor: border }]}
      >
        <View
          style={[
            styles.dot,
            { backgroundColor: presence.isOnline ? "#22C55E" : "#475569" }
          ]}
        />
        <Text
          numberOfLines={1}
          style={[
            styles.deviceName,
            mode === "blocked" && { color: "#FCA5A5" },
            mode === "pending" && { color: "#FCD34D" },
            isTvLayout && { fontSize: tv.font(14, 17) }
          ]}
        >
          {displayName}
        </Text>
        <View style={[styles.typePill, { backgroundColor: "rgba(255,255,255,0.06)" }]}>
          <Text style={[styles.typePillText, { color: tone }]}>
            {d.deviceType === "tv" ? "TV" : "Mobil"}
          </Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </FocusablePressable>
    );
  };

  const renderDurationChips = (value: number, onChange: (days: number) => void) => (
    <View style={styles.chipRow}>
      {[
        { days: 0, label: "Süresiz" },
        { days: 7, label: "7 Gün" },
        { days: 30, label: "30 Gün" },
        { days: 90, label: "90 Gün" }
      ].map(opt => {
        const active = value === opt.days;
        return (
          <FocusablePressable
            key={opt.days}
            disableFocusScale
            containerStyle={{ flex: 1 }}
            onPress={() => onChange(opt.days)}
            style={[
              styles.durationChip,
              {
                backgroundColor: active ? theme.accent : theme.card,
                borderColor: active ? theme.accent : theme.borderTint
              }
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.durationChipText,
                { color: active ? "#082F49" : "#E2E8F0" }
              ]}
            >
              {opt.label}
            </Text>
          </FocusablePressable>
        );
      })}
    </View>
  );

  const selectedPresence = selectedDevice
    ? formatLastSeen(selectedDevice.lastSeenAt || selectedDevice.updatedAt || selectedDevice.createdAt)
    : null;
  const selectedDisplayName = selectedDevice
    ? (selectedDevice.label || "").trim() || (selectedDevice.deviceName || "").trim() || "İsimsiz Cihaz"
    : "";

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder },
        isTvLayout && { padding: tv.pad(16, 22), gap: 12 }
      ]}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.title, { color: theme.accent }]}>Yönetici Paneli</Text>
          <Text numberOfLines={1} style={styles.sub}>
            {deviceCode}
            {adminEmail ? ` • ${adminEmail}` : ""}
          </Text>
        </View>
        <FocusablePressable
          disableFocusScale
          onPress={onAdminLogout}
          style={[
            styles.logoutBtn,
            { backgroundColor: "rgba(239,68,68,0.12)", borderColor: "rgba(239,68,68,0.45)" }
          ]}
        >
          <Text style={styles.logoutBtnText}>Yönetici Çıkış</Text>
        </FocusablePressable>
      </View>

      {!sessionLoaded ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="small" color={theme.accent} />
        </View>
      ) : !adminToken ? (
        <View style={styles.loginBox}>
          <Text style={styles.desc}>
            Cihazları ve başlangıç kaynaklarını yönetmek için yönetici Google hesabınızla giriş yapın.
          </Text>
          {!pairing ? (
            <FocusablePressable
              disableFocusScale
              onPress={() => void handleStartGoogleLogin()}
              style={[styles.primaryFullBtn, { backgroundColor: theme.accent }]}
            >
              <Text style={styles.primaryFullBtnText}>Google ile Giriş Yap</Text>
            </FocusablePressable>
          ) : (
            <View style={styles.pairBox}>
              <ActivityIndicator size="small" color={theme.accent} />
              <Text style={styles.pairText}>
                Tarayıcıda Google girişini tamamlayıp onaylayın…
              </Text>
              <View style={styles.rowGap}>
                <FocusablePressable
                  disableFocusScale
                  containerStyle={{ flex: 1 }}
                  onPress={() => void Linking.openURL(pairUrl).catch(() => {})}
                  style={[styles.utilBtn, { backgroundColor: theme.card, borderColor: theme.accentBorder }]}
                >
                  <Text style={[styles.utilBtnText, { color: theme.accent }]}>Tekrar Aç</Text>
                </FocusablePressable>
                <FocusablePressable
                  disableFocusScale
                  containerStyle={{ flex: 1 }}
                  onPress={handleCancelPairing}
                  style={[styles.utilBtn, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
                >
                  <Text style={[styles.utilBtnText, { color: "#FCA5A5" }]}>İptal</Text>
                </FocusablePressable>
              </View>
            </View>
          )}
        </View>
      ) : (
        <>
          {/* Compact Gate Toggle */}
          <View style={[styles.gateRow, { backgroundColor: theme.card, borderColor: theme.borderTint }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.gateTitle}>Cihaz Onay Sistemi</Text>
              <Text style={styles.gateSub}>
                {gateEnabled ? "Onaysız cihazlar giriş yapamaz" : "Tüm cihazlar doğrudan girebilir"}
              </Text>
            </View>
            <Switch
              value={gateEnabled}
              disabled={busy}
              onValueChange={handleToggleGate}
              trackColor={{ false: "#334155", true: theme.accentSoft }}
              thumbColor={gateEnabled ? theme.accent : "#CBD5E1"}
            />
          </View>

          {/* Compact Stats Strip */}
          <View style={styles.statsRow}>
            {[
              { n: onlineCount, l: "Aktif", c: "#4ADE80", bc: "rgba(34,197,94,0.35)" },
              { n: pendingDevices.length, l: "Bekleyen", c: "#FCD34D", bc: "rgba(245,158,11,0.35)" },
              { n: approvedDevices.length, l: "Onaylı", c: "#7DD3FC", bc: "rgba(56,189,248,0.35)" },
              { n: blockedDevices.length, l: "Engelli", c: "#FCA5A5", bc: "rgba(239,68,68,0.35)" }
            ].map(s => (
              <View
                key={s.l}
                style={[styles.statBox, { backgroundColor: theme.card, borderColor: s.bc }]}
              >
                <Text style={[styles.statNum, { color: s.c }]}>{s.n}</Text>
                <Text style={styles.statLbl}>{s.l}</Text>
              </View>
            ))}
          </View>

          {/* Primary 2-Column Actions */}
          <View style={styles.rowGap}>
            <FocusablePressable
              disableFocusScale
              containerStyle={{ flex: 1 }}
              onPress={() => {
                setStatusErr("");
                setManualModalOpen(true);
              }}
              style={[
                styles.mainActionBtn,
                { backgroundColor: "rgba(34,197,94,0.14)", borderColor: "rgba(34,197,94,0.5)" }
              ]}
            >
              <Text style={[styles.mainActionText, { color: "#86EFAC" }]}>+ Manuel Onayla</Text>
            </FocusablePressable>
            <FocusablePressable
              disableFocusScale
              containerStyle={{ flex: 1 }}
              onPress={() => {
                setDefaultsTab("repos");
                void openDefaultsModal();
              }}
              style={[
                styles.mainActionBtn,
                { backgroundColor: theme.active, borderColor: theme.accentBorder }
              ]}
            >
              <Text style={[styles.mainActionText, { color: theme.accent }]}>Kaynaklar (Repo/M3U)</Text>
            </FocusablePressable>
          </View>

          {/* Minimal Utility Strip */}
          <View style={styles.rowGap}>
            <FocusablePressable
              disableFocusScale
              containerStyle={{ flex: 1 }}
              disabled={busy}
              onPress={() => void loadDevicesList()}
              style={[styles.utilBtn, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
            >
              {busy ? (
                <ActivityIndicator size="small" color={theme.accent} />
              ) : (
                <Text style={styles.utilBtnText}>Yenile</Text>
              )}
            </FocusablePressable>
            <FocusablePressable
              disableFocusScale
              containerStyle={{ flex: 1 }}
              onPress={() => void Linking.openURL(DEVICE_ADMIN_PANEL_URL).catch(() => {})}
              style={[styles.utilBtn, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
            >
              <Text style={styles.utilBtnText}>Web Panel</Text>
            </FocusablePressable>
            <FocusablePressable
              disableFocusScale
              containerStyle={{ flex: 1 }}
              onPress={() => void handleGoogleSignOut()}
              style={[styles.utilBtn, { backgroundColor: theme.card, borderColor: "rgba(239,68,68,0.35)" }]}
            >
              <Text style={[styles.utilBtnText, { color: "#FCA5A5" }]}>Google Çıkış</Text>
            </FocusablePressable>
          </View>

          {/* Device Lists */}
          {pendingDevices.length > 0 && (
            <View style={styles.listGroup}>
              <Text style={styles.groupLabel}>Bekleyen ({pendingDevices.length})</Text>
              {pendingDevices.map(d => renderDeviceRow(d, "pending"))}
            </View>
          )}

          <View style={styles.listGroup}>
            <Text style={styles.groupLabel}>Onaylı ({approvedDevices.length})</Text>
            {approvedDevices.length === 0 ? (
              <Text style={styles.emptyText}>Henüz onaylı cihaz yok.</Text>
            ) : (
              approvedDevices.map(d => renderDeviceRow(d, "approved"))
            )}
          </View>

          {blockedDevices.length > 0 && (
            <View style={styles.listGroup}>
              <Text style={styles.groupLabel}>Engelli ({blockedDevices.length})</Text>
              {blockedDevices.map(d => renderDeviceRow(d, "blocked"))}
            </View>
          )}
        </>
      )}

      {!!statusMsg && <Text style={styles.successText}>{statusMsg}</Text>}
      {!!statusErr && <Text style={styles.errorText}>{statusErr}</Text>}

      {/* MODAL 1: Device Detail & Actions */}
      <Modal
        visible={Boolean(selectedDevice)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedDevice(null)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }
            ]}
          >
            <Text style={styles.modalTitle} numberOfLines={1}>
              {selectedDisplayName}
            </Text>
            {selectedDevice && (
              <View style={[styles.detailGrid, { backgroundColor: theme.card, borderColor: theme.borderTint }]}>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Kod</Text>
                  <Text style={styles.detailVal}>{selectedDevice.code}</Text>
                </View>
                {!!selectedDevice.deviceName && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Cihaz</Text>
                    <Text style={styles.detailVal} numberOfLines={1}>{selectedDevice.deviceName}</Text>
                  </View>
                )}
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Tür / Sürüm</Text>
                  <Text style={styles.detailVal}>
                    {selectedDevice.deviceType === "tv" ? "Android TV" : "Mobil"}
                    {selectedDevice.appVersion ? ` • v${selectedDevice.appVersion}` : ""}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={styles.detailKey}>Durum</Text>
                  <Text
                    style={[
                      styles.detailVal,
                      {
                        color:
                          selectedDevice.status === "approved"
                            ? "#86EFAC"
                            : selectedDevice.status === "blocked"
                              ? "#FCA5A5"
                              : "#FCD34D"
                      }
                    ]}
                  >
                    {selectedDevice.status === "approved"
                      ? `Onaylı (${getDeviceExpiryLabel(selectedDevice.expiresAt)})`
                      : selectedDevice.status === "blocked"
                        ? "Engelli"
                        : "Bekliyor"}
                  </Text>
                </View>
                {selectedPresence && (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailKey}>Aktiflik</Text>
                    <Text
                      style={[
                        styles.detailVal,
                        { color: selectedPresence.isOnline ? "#4ADE80" : COLORS.textSecondary }
                      ]}
                    >
                      {selectedPresence.label}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {selectedDevice && (
              <View style={styles.rowGap}>
                <FocusablePressable
                  disableFocusScale
                  containerStyle={{ flex: 1 }}
                  disabled={busy}
                  onPress={() => openApproveModal(selectedDevice)}
                  style={[
                    styles.modalActionBtn,
                    {
                      backgroundColor:
                        selectedDevice.status === "approved" ? theme.active : "rgba(34,197,94,0.16)",
                      borderColor:
                        selectedDevice.status === "approved" ? theme.accentBorder : "rgba(34,197,94,0.55)"
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.modalActionText,
                      { color: selectedDevice.status === "approved" ? theme.accent : "#86EFAC" }
                    ]}
                  >
                    {selectedDevice.status === "approved" ? "Düzenle" : "Onayla"}
                  </Text>
                </FocusablePressable>

                {selectedDevice.status !== "blocked" && (
                  <FocusablePressable
                    disableFocusScale
                    containerStyle={{ flex: 1 }}
                    disabled={busy}
                    onPress={() => {
                      const target = selectedDevice;
                      setSelectedDevice(null);
                      void runAdminAction(
                        () => blockDeviceViaApi(adminToken, { code: target.code, label: target.label || "" }),
                        `${selectedDisplayName} engellendi.`
                      );
                    }}
                    style={[
                      styles.modalActionBtn,
                      { backgroundColor: "rgba(245,158,11,0.12)", borderColor: "rgba(245,158,11,0.5)" }
                    ]}
                  >
                    <Text style={[styles.modalActionText, { color: "#FCD34D" }]}>Engelle</Text>
                  </FocusablePressable>
                )}

                <FocusablePressable
                  disableFocusScale
                  containerStyle={{ flex: 1 }}
                  disabled={busy}
                  onPress={() => {
                    const target = selectedDevice;
                    setSelectedDevice(null);
                    void runAdminAction(
                      () => deleteDeviceViaApi(adminToken, target.code),
                      `${selectedDisplayName} silindi.`
                    );
                  }}
                  style={[
                    styles.modalActionBtn,
                    { backgroundColor: "rgba(239,68,68,0.12)", borderColor: "rgba(239,68,68,0.5)" }
                  ]}
                >
                  <Text style={[styles.modalActionText, { color: "#FCA5A5" }]}>Sil</Text>
                </FocusablePressable>
              </View>
            )}

            <FocusablePressable
              disableFocusScale
              onPress={() => setSelectedDevice(null)}
              style={[styles.modalCloseBtn, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
            >
              <Text style={styles.modalBtnSecondaryText}>Kapat</Text>
            </FocusablePressable>
          </View>
        </View>
      </Modal>

      {/* MODAL 2: Manual Device Approve */}
      <Modal
        visible={manualModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setManualModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }
            ]}
          >
            <Text style={styles.modalTitle}>Manuel Cihaz Onayla</Text>
            <Text style={styles.modalSub}>Cihaz kodu ve isteğe bağlı isim girin.</Text>
            <TextInput
              value={newCode}
              onChangeText={setNewCode}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder="BTV-XXXX-XX"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.modalInput,
                { backgroundColor: theme.card, borderColor: theme.borderTint, color: "#F8FAFC" }
              ]}
            />
            <TextInput
              value={newLabel}
              onChangeText={setNewLabel}
              placeholder="Cihaz adı (ör. Salon TV)"
              placeholderTextColor={theme.textMuted}
              style={[
                styles.modalInput,
                { backgroundColor: theme.card, borderColor: theme.borderTint, color: "#F8FAFC" }
              ]}
            />
            {renderDurationChips(newDurationDays, setNewDurationDays)}
            <View style={styles.modalActions}>
              <FocusablePressable
                disableFocusScale
                containerStyle={{ flex: 1 }}
                onPress={() => setManualModalOpen(false)}
                style={[styles.modalBtnSecondary, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
              >
                <Text style={styles.modalBtnSecondaryText}>Vazgeç</Text>
              </FocusablePressable>
              <FocusablePressable
                disableFocusScale
                containerStyle={{ flex: 1 }}
                onPress={handleAddApprove}
                style={[styles.modalBtnPrimary, { backgroundColor: "#22C55E" }]}
              >
                <Text style={styles.modalBtnPrimaryText}>Onayla</Text>
              </FocusablePressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL 3: Approve / Rename Existing Device */}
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
              { backgroundColor: theme.surfaceElevated, borderColor: theme.accentBorder }
            ]}
          >
            <Text style={styles.modalTitle}>
              {approveTarget?.status === "approved" ? "Cihazı Düzenle" : "Cihazı Onayla"}
            </Text>
            <Text style={styles.modalSub} numberOfLines={1}>
              {approveTarget?.code}
              {approveTarget?.deviceName ? ` • ${approveTarget.deviceName}` : ""}
            </Text>
            <TextInput
              value={approveLabelInput}
              onChangeText={setApproveLabelInput}
              placeholder="Cihaz adı (ör. Ahmet Telefon)"
              placeholderTextColor={theme.textMuted}
              onSubmitEditing={confirmApproveModal}
              style={[
                styles.modalInput,
                { backgroundColor: theme.card, borderColor: theme.borderTint, color: "#F8FAFC" }
              ]}
            />
            {renderDurationChips(approveDurationDays, setApproveDurationDays)}
            <View style={styles.modalActions}>
              <FocusablePressable
                disableFocusScale
                containerStyle={{ flex: 1 }}
                onPress={() => setApproveTarget(null)}
                style={[styles.modalBtnSecondary, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
              >
                <Text style={styles.modalBtnSecondaryText}>Vazgeç</Text>
              </FocusablePressable>
              <FocusablePressable
                disableFocusScale
                containerStyle={{ flex: 1 }}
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

      {/* MODAL 4: Managed Resources (Segmented Tabs: Repolar | M3U Listeleri) */}
      <Modal
        visible={defaultsModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDefaultsModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                maxWidth: 460,
                maxHeight: "88%",
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.accentBorder
              }
            ]}
          >
            <View style={styles.modalHeaderRow}>
              <Text style={[styles.modalTitle, { flex: 1 }]}>Kaynaklar</Text>
              <Text style={styles.versionTag}>v{defaultsPushVersion}</Text>
            </View>

            {/* Segmented Tab Bar */}
            <View style={[styles.tabBar, { backgroundColor: theme.card, borderColor: theme.borderTint }]}>
              <FocusablePressable
                disableFocusScale
                containerStyle={{ flex: 1 }}
                onPress={() => setDefaultsTab("repos")}
                style={[
                  styles.tabBtn,
                  defaultsTab === "repos" && { backgroundColor: theme.active, borderColor: theme.accentBorder }
                ]}
              >
                <Text
                  style={[
                    styles.tabBtnText,
                    { color: defaultsTab === "repos" ? theme.accent : COLORS.textSecondary }
                  ]}
                >
                  Repolar ({managedRepos.length})
                </Text>
              </FocusablePressable>
              <FocusablePressable
                disableFocusScale
                containerStyle={{ flex: 1 }}
                onPress={() => setDefaultsTab("m3u")}
                style={[
                  styles.tabBtn,
                  defaultsTab === "m3u" && { backgroundColor: theme.active, borderColor: theme.accentBorder }
                ]}
              >
                <Text
                  style={[
                    styles.tabBtnText,
                    { color: defaultsTab === "m3u" ? theme.accent : COLORS.textSecondary }
                  ]}
                >
                  M3U Listeleri ({totalM3uCount})
                </Text>
              </FocusablePressable>
            </View>

            {defaultsLoading ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="small" color={theme.accent} />
              </View>
            ) : (
              <ScrollView
                style={{ flexShrink: 1, flexGrow: 0 }}
                nestedScrollEnabled
                showsVerticalScrollIndicator
                contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
              >
                {defaultsTab === "repos" ? (
                  <>
                    {managedRepos.length === 0 ? (
                      <Text style={styles.emptyText}>Henüz repo eklenmedi.</Text>
                    ) : (
                      managedRepos.map((url, idx) => (
                        <View
                          key={`${url}-${idx}`}
                          style={[styles.resourceItem, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
                        >
                          <Text numberOfLines={1} style={styles.resourceUrl}>
                            {url}
                          </Text>
                          <FocusablePressable
                            disableFocusScale
                            onPress={() => setManagedRepos(prev => prev.filter((_, i) => i !== idx))}
                            style={[styles.delMiniBtn, { borderColor: "rgba(239,68,68,0.45)" }]}
                          >
                            <Text style={styles.delMiniText}>Sil</Text>
                          </FocusablePressable>
                        </View>
                      ))
                    )}
                    <View style={styles.inputRow}>
                      <TextInput
                        value={repoUrlInput}
                        onChangeText={setRepoUrlInput}
                        autoCapitalize="none"
                        autoCorrect={false}
                        placeholder="https://.../repo.json"
                        placeholderTextColor={theme.textMuted}
                        style={[
                          styles.input,
                          { flex: 1, backgroundColor: theme.card, borderColor: theme.borderTint, color: "#F8FAFC" }
                        ]}
                      />
                      <FocusablePressable
                        disableFocusScale
                        onPress={handleAddManagedRepo}
                        style={[styles.addMiniBtn, { backgroundColor: theme.accent }]}
                      >
                        <Text style={styles.addMiniText}>Ekle</Text>
                      </FocusablePressable>
                    </View>
                  </>
                ) : (
                  <>
                    {primaryPlaylist && (
                      <View
                        style={[styles.resourceItem, { backgroundColor: theme.active, borderColor: theme.accentBorder }]}
                      >
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text numberOfLines={1} style={[styles.resourceName, { color: theme.accent }]}>
                            {primaryPlaylist.name}
                          </Text>
                          <Text numberOfLines={1} style={styles.resourceUrl}>
                            {primaryPlaylist.channelCount} kanal •{" "}
                            {Math.max(1, Math.round(primaryPlaylist.bytes / 1024))} KB • Sunucu
                          </Text>
                        </View>
                        <FocusablePressable
                          disableFocusScale
                          disabled={defaultsBusy}
                          onPress={() => void handleDeletePrimary()}
                          style={[styles.delMiniBtn, { borderColor: "rgba(239,68,68,0.45)" }]}
                        >
                          <Text style={styles.delMiniText}>Sil</Text>
                        </FocusablePressable>
                      </View>
                    )}
                    {managedM3u.map((item, idx) => (
                      <View
                        key={`${item.id || item.url}-${idx}`}
                        style={[styles.resourceItem, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
                      >
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text numberOfLines={1} style={styles.resourceName}>
                            {item.name}
                          </Text>
                          <Text numberOfLines={1} style={styles.resourceUrl}>
                            {item.sourceType === "file" ? "Sunucu Dosyası (.m3u)" : item.url}
                          </Text>
                        </View>
                        <FocusablePressable
                          disableFocusScale
                          onPress={() => setManagedM3u(prev => prev.filter((_, i) => i !== idx))}
                          style={[styles.delMiniBtn, { borderColor: "rgba(239,68,68,0.45)" }]}
                        >
                          <Text style={styles.delMiniText}>Sil</Text>
                        </FocusablePressable>
                      </View>
                    ))}
                    <TextInput
                      value={m3uNameInput}
                      onChangeText={setM3uNameInput}
                      placeholder="Liste adı (ör. Ulusal Kanallar)"
                      placeholderTextColor={theme.textMuted}
                      style={[
                        styles.input,
                        { backgroundColor: theme.card, borderColor: theme.borderTint, color: "#F8FAFC" }
                      ]}
                    />
                    <View style={styles.inputRow}>
                      <TextInput
                        value={m3uUrlInput}
                        onChangeText={setM3uUrlInput}
                        autoCapitalize="none"
                        autoCorrect={false}
                        placeholder="https://.../liste.m3u"
                        placeholderTextColor={theme.textMuted}
                        style={[
                          styles.input,
                          { flex: 1, backgroundColor: theme.card, borderColor: theme.borderTint, color: "#F8FAFC" }
                        ]}
                      />
                      <FocusablePressable
                        disableFocusScale
                        onPress={handleAddManagedM3u}
                        style={[styles.addMiniBtn, { backgroundColor: theme.accent }]}
                      >
                        <Text style={styles.addMiniText}>Ekle</Text>
                      </FocusablePressable>
                    </View>
                    <FocusablePressable
                      disableFocusScale
                      disabled={defaultsBusy}
                      onPress={() => void handlePickAndUploadM3u()}
                      style={[
                        styles.uploadFileBtn,
                        { backgroundColor: theme.active, borderColor: theme.accentBorder }
                      ]}
                    >
                      <Text style={[styles.uploadFileText, { color: theme.accent }]}>
                        + Dosyadan M3U Seç ve Yükle
                      </Text>
                    </FocusablePressable>
                  </>
                )}

                {!!defaultsMsg && <Text style={styles.successText}>{defaultsMsg}</Text>}
                {!!defaultsErr && <Text style={styles.errorText}>{defaultsErr}</Text>}
              </ScrollView>
            )}

            <View style={styles.modalActions}>
              <FocusablePressable
                disableFocusScale
                containerStyle={{ flex: 1 }}
                disabled={defaultsBusy}
                onPress={() => void handleSaveAndMaybePushDefaults(false)}
                style={[styles.modalBtnSecondary, { backgroundColor: theme.card, borderColor: theme.accentBorder }]}
              >
                <Text style={[styles.modalBtnSecondaryText, { color: theme.accent }]}>Kaydet</Text>
              </FocusablePressable>
              <FocusablePressable
                disableFocusScale
                containerStyle={{ flex: 1.35 }}
                disabled={defaultsBusy}
                onPress={() => void handleSaveAndMaybePushDefaults(true)}
                style={[styles.modalBtnPrimary, { backgroundColor: "#22C55E" }]}
              >
                {defaultsBusy ? (
                  <ActivityIndicator size="small" color="#052E16" />
                ) : (
                  <Text style={styles.modalBtnPrimaryText} numberOfLines={1}>
                    Tüm Cihazlara Gönder
                  </Text>
                )}
              </FocusablePressable>
            </View>
            <FocusablePressable
              disableFocusScale
              onPress={() => setDefaultsModalOpen(false)}
              style={[styles.modalCloseBtn, { backgroundColor: theme.card, borderColor: theme.borderTint }]}
            >
              <Text style={styles.modalBtnSecondaryText}>Kapat</Text>
            </FocusablePressable>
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
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 0.2
  },
  sub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2
  },
  logoutBtn: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 11,
    paddingVertical: 7
  },
  logoutBtnText: {
    color: "#FCA5A5",
    fontSize: 11.5,
    fontWeight: "800"
  },
  centerBox: {
    paddingVertical: 18,
    alignItems: "center"
  },
  loginBox: {
    gap: 10
  },
  desc: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18
  },
  primaryFullBtn: {
    height: 42,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center"
  },
  primaryFullBtnText: {
    color: "#082F49",
    fontSize: 13.5,
    fontWeight: "900"
  },
  pairBox: {
    gap: 10,
    paddingVertical: 8,
    alignItems: "center"
  },
  pairText: {
    color: "#E2E8F0",
    fontSize: 12,
    textAlign: "center"
  },
  gateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 9
  },
  gateTitle: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "800"
  },
  gateSub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 1
  },
  statsRow: {
    flexDirection: "row",
    gap: 6
  },
  statBox: {
    flex: 1,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingVertical: 7,
    alignItems: "center"
  },
  statNum: {
    fontSize: 17,
    fontWeight: "900"
  },
  statLbl: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700"
  },
  rowGap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7
  },
  mainActionBtn: {
    width: "100%",
    height: 38,
    borderWidth: 1,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8
  },
  mainActionText: {
    fontSize: 12,
    fontWeight: "800"
  },
  utilBtn: {
    width: "100%",
    height: 34,
    borderWidth: 1,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8
  },
  utilBtnText: {
    color: "#E2E8F0",
    fontSize: 11.5,
    fontWeight: "700"
  },
  listGroup: {
    gap: 6,
    marginTop: 2
  },
  groupLabel: {
    color: COLORS.textSecondary,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase"
  },
  emptyText: {
    color: COLORS.muted,
    fontSize: 12,
    fontStyle: "italic",
    paddingVertical: 4
  },
  deviceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4
  },
  deviceName: {
    flex: 1,
    color: "#F8FAFC",
    fontSize: 14,
    fontWeight: "800"
  },
  typePill: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2
  },
  typePillText: {
    fontSize: 10.5,
    fontWeight: "800"
  },
  chevron: {
    color: COLORS.muted,
    fontSize: 18,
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
    backgroundColor: "rgba(0,0,0,0.78)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16
  },
  modalCard: {
    width: "100%",
    maxWidth: 380,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 16,
    gap: 11
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  versionTag: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "800"
  },
  modalTitle: {
    color: "#F8FAFC",
    fontSize: 17,
    fontWeight: "900"
  },
  modalSub: {
    color: COLORS.textSecondary,
    fontSize: 12
  },
  modalInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontWeight: "600"
  },
  detailGrid: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12
  },
  detailKey: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600"
  },
  detailVal: {
    color: "#F8FAFC",
    fontSize: 12.5,
    fontWeight: "800",
    flexShrink: 1,
    textAlign: "right"
  },
  chipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6
  },
  durationChip: {
    width: "100%",
    height: 34,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  durationChipText: {
    fontSize: 11,
    fontWeight: "800"
  },
  modalActionBtn: {
    width: "100%",
    height: 38,
    borderWidth: 1,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center"
  },
  modalActionText: {
    fontSize: 12.5,
    fontWeight: "800"
  },
  tabBar: {
    flexDirection: "row",
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 3,
    gap: 4
  },
  tabBtn: {
    width: "100%",
    height: 34,
    borderWidth: 1,
    borderColor: "transparent",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  tabBtnText: {
    fontSize: 12,
    fontWeight: "800"
  },
  resourceItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  resourceName: {
    color: "#F8FAFC",
    fontSize: 12.5,
    fontWeight: "800"
  },
  resourceUrl: {
    flex: 1,
    color: COLORS.textSecondary,
    fontSize: 11
  },
  delMiniBtn: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  delMiniText: {
    color: "#FCA5A5",
    fontSize: 11,
    fontWeight: "800"
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  input: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12.5
  },
  addMiniBtn: {
    height: 38,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center"
  },
  addMiniText: {
    color: "#082F49",
    fontSize: 12,
    fontWeight: "900"
  },
  uploadFileBtn: {
    width: "100%",
    height: 38,
    borderWidth: 1,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center"
  },
  uploadFileText: {
    fontSize: 12,
    fontWeight: "800"
  },
  modalActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0
  },
  modalBtnSecondary: {
    width: "100%",
    height: 40,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  modalBtnSecondaryText: {
    color: "#F8FAFC",
    fontSize: 12.5,
    fontWeight: "700"
  },
  modalBtnPrimary: {
    width: "100%",
    height: 40,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8
  },
  modalBtnPrimaryText: {
    color: "#052E16",
    fontSize: 12.5,
    fontWeight: "900"
  },
  modalCloseBtn: {
    width: "100%",
    height: 38,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0
  }
});
