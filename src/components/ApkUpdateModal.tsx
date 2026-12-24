import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Text,
  View
} from "react-native";
import * as LegacyFileSystem from "expo-file-system/legacy";
import { COLORS, RADII, useTheme } from "../theme";
import { AnimatedModalCard } from "./AnimatedModalCard";
import { FocusablePressable } from "./FocusablePressable";

type ApkUpdateModalProps = {
  visible: boolean;
  version: string;
  apkUrl: string | null;
  onClose: () => void;
};

type DownloadPhase = "idle" | "downloading" | "ready" | "error";

function formatMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0.0 MB";
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ApkUpdateModal({
  visible,
  version,
  apkUrl,
  onClose
}: ApkUpdateModalProps) {
  const theme = useTheme();
  const [phase, setPhase] = useState<DownloadPhase>("idle");
  const [progress, setProgress] = useState(0);
  const [writtenBytes, setWrittenBytes] = useState(0);
  const [totalBytes, setTotalBytes] = useState(0);
  const [downloadedUri, setDownloadedUri] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const downloadRef = useRef<LegacyFileSystem.DownloadResumable | null>(null);
  const cancelledRef = useRef(false);

  async function launchInstaller(fileUri: string) {
    try {
      if (Platform.OS === "android") {
        const contentUri = await LegacyFileSystem.getContentUriAsync(fileUri);
        await Linking.openURL(contentUri);
      } else {
        await Linking.openURL(fileUri);
      }
    } catch {
      setErrorMsg(
        "Otomatik kurulum başlatılamadı. Bilinmeyen uygulama yükleme iznini kontrol et veya 'Kurulumu Başlat'a tekrar bas."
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
      const resumable = LegacyFileSystem.createDownloadResumable(
        apkUrl,
        destUri,
        {},
        dp => {
          if (cancelledRef.current) return;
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
      setErrorMsg(
        err instanceof Error ? err.message : "APK indirilemedi. Bağlantını kontrol et."
      );
    } finally {
      downloadRef.current = null;
    }
  }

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
              borderColor: theme.accentBorder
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
                  Tarayıcı açmadan doğrudan indiriliyor. Bitince kurulum penceresi açılacak.
                </Text>
              </View>
            </View>
          )}

          {phase === "ready" && (
            <Text style={styles.readyText}>
              Kurulum penceresi otomatik açılmadıysa aşağıdaki "Kurulumu Başlat" butonuna basabilirsin.
            </Text>
          )}

          {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

          <View style={styles.actions}>
            {phase === "ready" && downloadedUri && (
              <FocusablePressable
                containerStyle={styles.primaryBtnWrap}
                hasTVPreferredFocus
                onPress={() => void launchInstaller(downloadedUri)}
                style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
              >
                <Text style={styles.primaryBtnText}>Kurulumu Başlat</Text>
              </FocusablePressable>
            )}

            {phase === "error" && (
              <FocusablePressable
                containerStyle={styles.primaryBtnWrap}
                hasTVPreferredFocus
                onPress={() => void startDownload()}
                style={[styles.primaryBtn, { backgroundColor: theme.accent }]}
              >
                <Text style={styles.primaryBtnText}>Tekrar Dene</Text>
              </FocusablePressable>
            )}

            <FocusablePressable
              onPress={handleCancelOrClose}
              style={[styles.secondaryBtn, { backgroundColor: theme.card }]}
            >
              <Text style={styles.secondaryBtnText}>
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
