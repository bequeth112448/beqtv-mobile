import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Text,
  View
} from "react-native";
import * as LegacyFileSystem from "expo-file-system/legacy";
import {
  canNativeInstallPackages,
  installNativeApk,
  isNativeApkInstallerSupported,
  openNativeInstallPermissionSettings
} from "../remote/remoteBridge";
import { COLORS, RADII, useTheme } from "../theme";
import { AnimatedModalCard } from "./AnimatedModalCard";
import { FocusablePressable } from "./FocusablePressable";

import { useTvScale } from "../tvScale";

type ApkUpdateModalProps = {
  isTvLayout?: boolean;
  visible: boolean;
  version: string;
  apkUrl: string | null;
  onClose: () => void;
};

type DownloadPhase = "idle" | "downloading" | "permission" | "ready" | "error";

function formatMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0.0 MB";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ApkUpdateModal({
  isTvLayout = false,
  visible,
  version,
  apkUrl,
  onClose
}: ApkUpdateModalProps) {
  const theme = useTheme();
  const tvUi = Boolean(Platform.isTV || isTvLayout);
  const tv = useTvScale(tvUi);
  const [phase, setPhase] = useState<DownloadPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [writtenBytes, setWrittenBytes] = useState(0);
  const [totalBytes, setTotalBytes] = useState(0);
  const [downloadedUri, setDownloadedUri] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [needsBrowserFallback, setNeedsBrowserFallback] = useState(false);
  const downloadRef = useRef<LegacyFileSystem.DownloadResumable | null>(null);
  const cancelledRef = useRef(false);
  const hasNativeInstaller = Platform.OS === "android" && isNativeApkInstallerSupported();

  async function openInBrowser() {
    if (!apkUrl) return;
    try {
      await Linking.openURL(apkUrl);
    } catch {
      setErrorMsg("Tarayıcı açılamadı. Güncelleme bağlantısını kontrol et.");
    }
  }

  async function launchInstaller(fileUri: string) {
    setErrorMsg("");
    setNeedsBrowserFallback(false);

    if (Platform.OS === "android" && hasNativeInstaller) {
      const allowed = canNativeInstallPackages();
      if (allowed === false) {
        setPhase("permission");
        return;
      }
      const res = await installNativeApk(fileUri);
      if (cancelledRef.current) return;
      if (res.ok) {
        setPhase("ready");
        return;
      }
      if (res.needsPermission) {
        setPhase("permission");
        return;
      }
      setPhase("ready");
      setNeedsBrowserFallback(true);
      setErrorMsg(
        res.error || "Paket yükleyici başlatılamadı. İzin ayarlarını kontrol edip tekrar dene."
      );
      return;
    }

    // Legacy fallback for older APKs (v1.0.0 / v1.1.0) that lack REQUEST_INSTALL_PACKAGES
    try {
      if (Platform.OS === "android") {
        const contentUri = await LegacyFileSystem.getContentUriAsync(fileUri);
        if (cancelledRef.current) return;
        await Linking.openURL(contentUri);
      } else {
        await Linking.openURL(fileUri);
      }
      if (cancelledRef.current) return;
      setNeedsBrowserFallback(true);
    } catch {
      if (cancelledRef.current) return;
      setNeedsBrowserFallback(true);
      setErrorMsg(
        "Mevcut sürümde bilinmeyen uygulama yükleme izni tanımlı değil. Bu tek seferlik geçiş için aşağıdaki 'Tarayıcıdan İndir' butonuyla yeni APK'yı kur; sonraki tüm sürümler otomatik paket yükleyiciyle kurulacak."
      );
    }
  }

  async function handleOpenPermissionSettings() {
    const opened = await openNativeInstallPermissionSettings();
    if (!opened) {
      setErrorMsg(
        "Ayarlar açılamadı. Cihaz Ayarları → Uygulamalar → BeqTV → Bilinmeyen uygulamaları yükle seçeneğini aç."
      );
    }
  }

  async function startDownload() {
    if (!apkUrl) return;
    cancelledRef.current = false;
    setPhase("downloading");
    setProgress(0);
    setWrittenBytes(0);
    setTotalBytes(0);
    setErrorMsg("");
    setNeedsBrowserFallback(false);
    setDownloadedUri(null);

    const cacheDir = LegacyFileSystem.cacheDirectory;
    if (!cacheDir) {
      setPhase("error");
      setErrorMsg("Önbellek klasörüne erişilemedi.");
      return;
    }

    const destUri = `${cacheDir}BeqTV-update.apk`;
    try {
      await LegacyFileSystem.deleteAsync(destUri, { idempotent: true });
    } catch {
      // ignore
    }

    try {
      let lastEmitAt = 0;
      const resumable = LegacyFileSystem.createDownloadResumable(
        apkUrl,
        destUri,
        {},
        dp => {
          if (cancelledRef.current) return;
          const now = Date.now();
          const done =
            dp.totalBytesExpectedToWrite > 0 &&
            dp.totalBytesWritten >= dp.totalBytesExpectedToWrite;
          if (!done && now - lastEmitAt < 140) return;
          lastEmitAt = now;
          setWrittenBytes(dp.totalBytesWritten);
          setTotalBytes(dp.totalBytesExpectedToWrite);
          if (dp.totalBytesExpectedToWrite > 0) {
            setProgress(
              Math.min(1, dp.totalBytesWritten / dp.totalBytesExpectedToWrite)
            );
          }
        }
      );
      downloadRef.current = resumable;
      const result = await resumable.downloadAsync();
      if (cancelledRef.current) return;
      if (!result?.uri) {
        throw new Error("İndirme tamamlanamadı.");
      }
      setProgress(1);
      setDownloadedUri(result.uri);
      setPhase("ready");
      await launchInstaller(result.uri);
    } catch (err) {
      if (cancelledRef.current) return;
      setPhase("error");
      setNeedsBrowserFallback(true);
      setErrorMsg(
        err instanceof Error ? err.message : "APK indirilemedi. Bağlantını kontrol et."
      );
    } finally {
      downloadRef.current = null;
    }
  }

  // Auto-resume Package Installer the moment the user grants "Install unknown apps" and returns
  useEffect(() => {
    if (!visible || phase !== "permission" || !downloadedUri || !hasNativeInstaller) {
      return;
    }
    const sub = AppState.addEventListener("change", nextState => {
      if (nextState === "active" && canNativeInstallPackages() === true) {
        void launchInstaller(downloadedUri);
      }
    });
    return () => {
      sub.remove();
    };
  }, [visible, phase, downloadedUri, hasNativeInstaller]);

  useEffect(() => {
    if (visible && apkUrl) {
      void startDownload();
    }
    return () => {
      cancelledRef.current = true;
      const active = downloadRef.current;
      if (active) {
        void active.cancelAsync().catch(() => {});
        downloadRef.current = null;
      }
    };
  }, [visible, apkUrl]);

  function handleCancelOrClose() {
    cancelledRef.current = true;
    const active = downloadRef.current;
    if (active) {
      void active.cancelAsync().catch(() => {});
      downloadRef.current = null;
    }
    onClose();
  }

  const percent = Math.round(progress * 100);

  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      onRequestClose={handleCancelOrClose}
    >
      <View style={styles.backdrop}>
        <AnimatedModalCard
          visible={visible}
          style={[
            styles.card,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.borderTint
            }
          ]}
        >
          <View style={styles.header}>
            <View style={[styles.badge, { backgroundColor: theme.accentSoft }]}>
              <Text style={[styles.badgeText, { color: theme.accent }]}>APK</Text>
            </View>
            <View style={styles.headerCopy}>
              <Text style={styles.title}>
                BeqTV {version ? `${version}` : "Güncellemesi"}
              </Text>
              <Text style={styles.sub}>
                {phase === "downloading"
                  ? "Uygulama içinde indiriliyor…"
                  : phase === "permission"
                    ? "Kurulum izni bekleniyor"
                    : phase === "ready"
                      ? "İndirme tamamlandı, kuruluma hazır"
                      : phase === "error"
                        ? "İndirme sırasında hata oluştu"
                        : "Hazırlanıyor…"}
              </Text>
            </View>
          </View>

          {phase === "downloading" && (
            <View style={styles.progressSection}>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.max(3, percent)}%`,
                      backgroundColor: theme.accent
                    }
                  ]}
                />
              </View>
              <View style={styles.statsRow}>
                <Text style={styles.statsText}>
                  {formatMb(writtenBytes)}
                  {totalBytes > 0 ? ` / ${formatMb(totalBytes)}` : ""}
                </Text>
                <Text style={[styles.percentText, { color: theme.accent }]}>
                  {percent}%
                </Text>
              </View>
              <View style={styles.spinnerRow}>
                <ActivityIndicator size="small" color={theme.accent} />
                <Text style={styles.hintText}>
                  Tarayıcı açmadan doğrudan indiriliyor. Bitince paket yükleyici açılacak.
                </Text>
              </View>
            </View>
          )}

          {phase === "permission" && (
            <Text style={styles.readyText}>
              Otomatik kurulum için BeqTV'ye "Bilinmeyen uygulamaları yükle" iznini ver. İzni açıp geri döndüğünde kurulum kendiliğinden başlayacak.
            </Text>
          )}

          {phase === "ready" && (
            <Text style={styles.readyText}>
              {hasNativeInstaller
                ? "Paket yükleyici açılmadıysa aşağıdaki 'Kurulumu Başlat' butonuna basabilirsin."
                : "Mevcut APK'da otomatik kurulum izni eksikse aşağıdaki 'Tarayıcıdan İndir' butonunu kullanabilirsin; yeni sürümden sonra tüm güncellemeler doğrudan paket yükleyiciyle kurulacak."}
            </Text>
          )}

          {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

          <View style={styles.actions}>
            {phase === "permission" && (
              <FocusablePressable
                containerStyle={styles.primaryBtnWrap}
                hasTVPreferredFocus={tvUi}
                focusRadius={RADII.md}
                onPress={() => void handleOpenPermissionSettings()}
                style={[styles.primaryBtn, tvUi && { height: tv.dim(44, 52) }, { backgroundColor: theme.accent }]}
              >
                <Text style={[styles.primaryBtnText, tvUi && { fontSize: tv.font(13, 16) }, { color: theme.onAccent }]}>
                  İzin Ayarlarını Aç
                </Text>
              </FocusablePressable>
            )}

            {phase === "ready" && downloadedUri && !needsBrowserFallback && (
              <FocusablePressable
                containerStyle={styles.primaryBtnWrap}
                hasTVPreferredFocus={tvUi}
                focusRadius={RADII.md}
                onPress={() => void launchInstaller(downloadedUri)}
                style={[styles.primaryBtn, tvUi && { height: tv.dim(44, 52) }, { backgroundColor: theme.accent }]}
              >
                <Text style={[styles.primaryBtnText, tvUi && { fontSize: tv.font(13, 16) }, { color: theme.onAccent }]}>
                  Kurulumu Başlat
                </Text>
              </FocusablePressable>
            )}

            {phase === "ready" && needsBrowserFallback && apkUrl && (
              <FocusablePressable
                containerStyle={styles.primaryBtnWrap}
                hasTVPreferredFocus={tvUi}
                focusRadius={RADII.md}
                onPress={() => void openInBrowser()}
                style={[styles.primaryBtn, tvUi && { height: tv.dim(44, 52) }, { backgroundColor: theme.accent }]}
              >
                <Text style={[styles.primaryBtnText, tvUi && { fontSize: tv.font(13, 16) }, { color: theme.onAccent }]}>
                  Tarayıcıdan İndir
                </Text>
              </FocusablePressable>
            )}

            {phase === "error" && (
              <FocusablePressable
                containerStyle={styles.primaryBtnWrap}
                hasTVPreferredFocus={tvUi}
                focusRadius={RADII.md}
                onPress={() => void startDownload()}
                style={[styles.primaryBtn, tvUi && { height: tv.dim(44, 52) }, { backgroundColor: theme.accent }]}
              >
                <Text style={[styles.primaryBtnText, tvUi && { fontSize: tv.font(13, 16) }, { color: theme.onAccent }]}>
                  Tekrar Dene
                </Text>
              </FocusablePressable>
            )}

            <FocusablePressable
              hasTVPreferredFocus={tvUi && (phase === "idle" || phase === "downloading")}
              focusRadius={RADII.md}
              onPress={handleCancelOrClose}
              style={[styles.secondaryBtn, tvUi && { height: tv.dim(42, 50) }, { backgroundColor: theme.card }]}
            >
              <Text style={[styles.secondaryBtnText, tvUi && { fontSize: tv.font(13, 16) }]}>
                {phase === "downloading" ? "İptal" : "Kapat"}
              </Text>
            </FocusablePressable>
          </View>
        </AnimatedModalCard>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(3, 4, 7, 0.84)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  card: {
    width: "100%",
    maxWidth: 420,
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 18,
    gap: 14
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12
  },
  badge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center"
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.6
  },
  headerCopy: {
    flex: 1,
    minWidth: 0
  },
  title: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800"
  },
  sub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2
  },
  progressSection: {
    gap: 8
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: "rgba(255,255,255,0.12)",
    overflow: "hidden"
  },
  progressFill: {
    height: "100%",
    borderRadius: 4
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  statsText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "600"
  },
  percentText: {
    fontSize: 12,
    fontWeight: "900"
  },
  spinnerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2
  },
  hintText: {
    flex: 1,
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 15
  },
  readyText: {
    color: COLORS.green,
    fontSize: 12,
    lineHeight: 17
  },
  errorText: {
    color: COLORS.error,
    fontSize: 11,
    lineHeight: 16
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 2
  },
  primaryBtnWrap: {
    flex: 1,
    minWidth: 0
  },
  primaryBtn: {
    width: "100%",
    height: 42,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center"
  },
  primaryBtnText: {
    color: COLORS.background,
    fontSize: 12,
    fontWeight: "900"
  },
  secondaryBtn: {
    minWidth: 96,
    height: 42,
    paddingHorizontal: 16,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700"
  }
});
