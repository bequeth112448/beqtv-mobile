import React, { useMemo } from "react";
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import {
  formatEpgTime,
  getEpgProgressPct,
  normalizeEpgChannelName,
  type EpgProgramme
} from "../epgService";
import { ChannelLogo } from "./ChannelLogo";
import { FocusablePressable } from "./FocusablePressable";
import { COLORS, RADII, useTheme } from "../theme";
import { useTvScale } from "../tvScale";

type ChannelEpgModalProps = {
  visible: boolean;
  isTvLayout: boolean;
  channelName: string;
  channelLogo?: string;
  epgMap: Record<string, EpgProgramme[]>;
  loading: boolean;
  onRefresh: () => void;
  onClose: () => void;
};

function formatDurationMin(startMs: number, endMs: number): string {
  const min = Math.max(1, Math.round((endMs - startMs) / 60_000));
  if (min >= 60) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m > 0 ? `${h} sa ${m} dk` : `${h} sa`;
  }
  return `${min} dk`;
}

export function ChannelEpgModal({
  visible,
  isTvLayout,
  channelName,
  channelLogo,
  epgMap,
  loading,
  onRefresh,
  onClose
}: ChannelEpgModalProps) {
  const theme = useTheme();
  const tv = useTvScale(isTvLayout);

  const { current, progressPct, remainingMin, timeline } = useMemo(() => {
    if (!visible) {
      return {
        current: null as EpgProgramme | null,
        progressPct: 0,
        remainingMin: 0,
        timeline: [] as EpgProgramme[]
      };
    }
    const now = Date.now();
    const key = normalizeEpgChannelName(channelName);
    const list = key ? epgMap[key] || [] : [];
    const cur = list.find(p => p.s <= now && p.e > now) || null;
    const pct = cur ? getEpgProgressPct(cur, now) : 0;
    const rem = cur ? Math.max(1, Math.ceil((cur.e - now) / 60_000)) : 0;
    const cutoffPast = now - 3 * 60 * 60 * 1000;
    const visibleList = list.filter(p => p.e >= cutoffPast).slice(0, 30);
    return {
      current: cur,
      progressPct: pct,
      remainingMin: rem,
      timeline: visibleList
    };
  }, [channelName, epgMap, visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.borderTint
            },
            isTvLayout && {
              maxWidth: 780,
              maxHeight: "86%",
              padding: tv.pad(18, 24)
            }
          ]}
        >
          <View style={styles.topBar}>
            <ChannelLogo
              name={channelName}
              uri={channelLogo}
              size={isTvLayout ? tv.dim(38, 48) : 38}
            />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                numberOfLines={1}
                style={[styles.title, isTvLayout && { fontSize: tv.font(17, 23) }]}
              >
                {channelName}
              </Text>
              <Text style={[styles.sub, isTvLayout && { fontSize: tv.font(11, 14) }]}>
                Yayın Akışı (EPG)
              </Text>
            </View>
            <FocusablePressable
              disableFocusScale
              onPress={onRefresh}
              style={[
                styles.headerBtn,
                { backgroundColor: theme.card, borderColor: theme.accentBorder }
              ]}
            >
              <Text style={[styles.headerBtnText, { color: theme.accent }]}>
                Yenile
              </Text>
            </FocusablePressable>
            <FocusablePressable
              disableFocusScale
              hasTVPreferredFocus={isTvLayout}
              onPress={onClose}
              style={[
                styles.headerBtn,
                { backgroundColor: theme.card, borderColor: theme.borderTint }
              ]}
            >
              <Text style={[styles.headerBtnText, { color: COLORS.text }]}>
                Kapat
              </Text>
            </FocusablePressable>
          </View>

          {current && (
            <View
              style={[
                styles.nowCard,
                {
                  backgroundColor: theme.active,
                  borderColor: theme.accentBorder
                }
              ]}
            >
              <View style={styles.nowBadgeRow}>
                <View style={styles.nowDot} />
                <Text style={[styles.nowLabel, isTvLayout && { fontSize: tv.font(10, 12.5) }]}>
                  ŞU AN YAYINDA
                </Text>
                <Text style={[styles.nowTime, isTvLayout && { fontSize: tv.font(11, 13.5) }]}>
                  {formatEpgTime(current.s)}–{formatEpgTime(current.e)} • {remainingMin} dk kaldı
                </Text>
              </View>
              <Text
                style={[
                  styles.nowTitle,
                  isTvLayout && { fontSize: tv.font(15, 20) }
                ]}
              >
                {current.t}
              </Text>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${progressPct}%`, backgroundColor: theme.accent }
                  ]}
                />
              </View>
            </View>
          )}

          {loading && timeline.length === 0 ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={theme.accent} size="large" />
              <Text style={styles.emptyText}>Yayın akışı yükleniyor…</Text>
            </View>
          ) : timeline.length === 0 ? (
            <View style={styles.centerBox}>
              <Text style={styles.emptyText}>
                Bu kanal için yayın akışı verisi bulunamadı.
              </Text>
            </View>
          ) : (
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.listContent}
            >
              {timeline.map((prog, idx) => {
                const now = Date.now();
                const isLiveNow = prog.s <= now && prog.e > now;
                const isPast = prog.e <= now;
                const pct = isLiveNow ? getEpgProgressPct(prog, now) : 0;
                return (
                  <View
                    key={`${prog.s}-${idx}`}
                    style={[
                      styles.itemRow,
                      {
                        backgroundColor: isLiveNow ? theme.active : theme.card,
                        borderColor: isLiveNow ? theme.accentBorder : theme.borderTint,
                        opacity: isPast ? 0.58 : 1
                      }
                    ]}
                  >
                    <View style={styles.timeCol}>
                      <Text
                        style={[
                          styles.timeStart,
                          isLiveNow && { color: "#93C5FD" },
                          isTvLayout && { fontSize: tv.font(12, 16) }
                        ]}
                      >
                        {formatEpgTime(prog.s)}
                      </Text>
                      <Text
                        style={[
                          styles.timeEnd,
                          isTvLayout && { fontSize: tv.font(10, 13) }
                        ]}
                      >
                        {formatEpgTime(prog.e)}
                      </Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        numberOfLines={2}
                        style={[
                          styles.itemTitle,
                          isLiveNow && { color: "#F8FAFC" },
                          isTvLayout && { fontSize: tv.font(13, 17) }
                        ]}
                      >
                        {prog.t}
                      </Text>
                      <Text
                        style={[
                          styles.itemMeta,
                          isLiveNow && { color: "#93C5FD" },
                          isTvLayout && { fontSize: tv.font(10, 13) }
                        ]}
                      >
                        {isLiveNow
                          ? "Canlı Yayında"
                          : isPast
                            ? "Bitti"
                            : "Yaklaşan"}{" "}
                        • {formatDurationMin(prog.s, prog.e)}
                      </Text>
                      {isLiveNow && (
                        <View style={styles.itemProgressTrack}>
                          <View
                            style={[
                              styles.progressFill,
                              { width: `${pct}%`, backgroundColor: "#3B82F6" }
                            ]}
                          />
                        </View>
                      )}
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.78)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16
  },
  sheet: {
    width: "100%",
    maxWidth: 640,
    maxHeight: "88%",
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
    gap: 12
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  title: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800"
  },
  sub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 1
  },
  headerBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADII.md,
    borderWidth: 1
  },
  headerBtnText: {
    fontSize: 12,
    fontWeight: "700"
  },
  nowCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    gap: 6
  },
  nowBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexWrap: "wrap"
  },
  nowDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#60A5FA"
  },
  nowLabel: {
    color: "#93C5FD",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.4
  },
  nowTime: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "600",
    marginLeft: "auto"
  },
  nowTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800"
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.12)",
    overflow: "hidden",
    marginTop: 2
  },
  itemProgressTrack: {
    height: 2.5,
    borderRadius: 2,
    backgroundColor: "rgba(147,197,253,0.2)",
    overflow: "hidden",
    marginTop: 5
  },
  progressFill: {
    height: "100%",
    borderRadius: 2
  },
  listContent: {
    gap: 8,
    paddingBottom: 6
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADII.md,
    borderWidth: 1
  },
  timeCol: {
    width: 52,
    alignItems: "flex-start"
  },
  timeStart: {
    color: COLORS.text,
    fontSize: 12.5,
    fontWeight: "800"
  },
  timeEnd: {
    color: COLORS.muted,
    fontSize: 10.5,
    marginTop: 1
  },
  itemTitle: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  itemMeta: {
    color: COLORS.muted,
    fontSize: 10.5,
    marginTop: 2
  },
  centerBox: {
    paddingVertical: 36,
    alignItems: "center",
    justifyContent: "center",
    gap: 10
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    textAlign: "center"
  }
});
