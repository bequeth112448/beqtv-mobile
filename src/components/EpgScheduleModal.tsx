import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { FlashList } from "@shopify/flash-list";
import {
  formatEpgTime,
  normalizeEpgChannelName,
  type EpgProgramme
} from "../epgService";
import type { Channel } from "../playlist";
import { ChannelLogo } from "./ChannelLogo";
import { FocusablePressable } from "./FocusablePressable";
import { COLORS, RADII, useTheme } from "../theme";
import { useTvScale } from "../tvScale";

type EpgRowItem = {
  key: string;
  channel: Channel;
  programmes: EpgProgramme[];
  current: EpgProgramme | null;
  upcoming: EpgProgramme[];
  progressPct: number;
};

type EpgScheduleModalProps = {
  visible: boolean;
  isTvLayout: boolean;
  channels: Channel[];
  epgMap: Record<string, EpgProgramme[]>;
  loading: boolean;
  onRefresh: () => void;
  onSelectChannel: (channel: Channel) => void;
  onClose: () => void;
};

export function EpgScheduleModal({
  visible,
  isTvLayout,
  channels,
  epgMap,
  loading,
  onRefresh,
  onSelectChannel,
  onClose
}: EpgScheduleModalProps) {
  const theme = useTheme();
  const tv = useTvScale(isTvLayout);
  const [query, setQuery] = useState("");

  const epgRows = useMemo<EpgRowItem[]>(() => {
    if (!visible) return [];
    const now = Date.now();
    const seen = new Set<string>();
    const rows: EpgRowItem[] = [];

    for (const ch of channels) {
      const norm = normalizeEpgChannelName(ch.name);
      if (!norm || seen.has(norm)) continue;
      const list = epgMap[norm];
      if (!list || list.length === 0) continue;
      const current = list.find(p => p.s <= now && p.e > now) || null;
      const upcoming = list.filter(p => p.s > now).slice(0, 3);
      if (!current && upcoming.length === 0) continue;

      seen.add(norm);
      const progressPct =
        current && current.e > current.s
          ? Math.max(0, Math.min(100, Math.round(((now - current.s) / (current.e - current.s)) * 100)))
          : 0;
      rows.push({
        key: `${ch.id}-${norm}`,
        channel: ch,
        programmes: list,
        current,
        upcoming,
        progressPct
      });
    }

    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      r =>
        r.channel.name.toLowerCase().includes(q) ||
        (r.current?.t || "").toLowerCase().includes(q) ||
        r.upcoming.some(u => u.t.toLowerCase().includes(q))
    );
  }, [channels, epgMap, query, visible]);

  const renderRow = ({ item, index }: { item: EpgRowItem; index: number }) => (
    <FocusablePressable
      disableFocusScale
      focusRadius={RADII.md}
      hasTVPreferredFocus={isTvLayout && index === 0}
      onPress={() => {
        onSelectChannel(item.channel);
        onClose();
      }}
      style={[
        styles.rowCard,
        {
          backgroundColor: theme.card,
          borderColor: theme.borderTint
        },
        isTvLayout && { padding: tv.pad(12, 16), gap: 8 }
      ]}
    >
      <View style={styles.rowHeader}>
        <ChannelLogo
          name={item.channel.name}
          uri={item.channel.logo}
          size={isTvLayout ? tv.dim(34, 44) : 34}
        />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            style={[
              styles.channelTitle,
              isTvLayout && { fontSize: tv.font(14, 18) }
            ]}
          >
            {item.channel.name}
          </Text>
          {item.current ? (
            <Text
              numberOfLines={1}
              style={[
                styles.nowText,
                { color: "#93C5FD" },
                isTvLayout && { fontSize: tv.font(12, 16) }
              ]}
            >
              Şimdi: {formatEpgTime(item.current.s)}–{formatEpgTime(item.current.e)}{" "}
              {item.current.t}
            </Text>
          ) : (
            <Text style={[styles.nowText, { color: COLORS.textSecondary }]}>
              Yaklaşan yayınlar
            </Text>
          )}
        </View>
        <Text style={[styles.watchHint, { color: theme.accent }]}>İzle</Text>
      </View>

      {item.current && (
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${item.progressPct}%`, backgroundColor: theme.accent }
            ]}
          />
        </View>
      )}

      {item.upcoming.length > 0 && (
        <View style={styles.upcomingList}>
          {item.upcoming.map((u, idx) => (
            <Text
              key={`${item.key}-u-${idx}`}
              numberOfLines={1}
              style={[
                styles.upcomingText,
                isTvLayout && { fontSize: tv.font(11, 14) }
              ]}
            >
              {formatEpgTime(u.s)}–{formatEpgTime(u.e)}  {u.t}
            </Text>
          ))}
        </View>
      )}
    </FocusablePressable>
  );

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
            isTvLayout && { maxWidth: 980, height: "86%", padding: tv.pad(18, 24) }
          ]}
        >
          <View style={styles.topBar}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, isTvLayout && { fontSize: tv.font(18, 24) }]}>
                Canlı TV Yayın Akışı (EPG)
              </Text>
              <Text style={[styles.sub, isTvLayout && { fontSize: tv.font(11, 14) }]}>
                {epgRows.length} kanalda aktif yayın akışı • İzlemek için kanala tıkla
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
              onPress={onClose}
              style={[
                styles.headerBtn,
                { backgroundColor: theme.card, borderColor: theme.borderTint }
              ]}
            >
              <Text style={[styles.headerBtnText, { color: "#F8FAFC" }]}>Kapat</Text>
            </FocusablePressable>
          </View>

          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Kanal veya program ara…"
            placeholderTextColor={COLORS.muted}
            style={[
              styles.searchInput,
              {
                backgroundColor: theme.card,
                borderColor: theme.borderTint,
                color: "#F8FAFC"
              },
              isTvLayout && { fontSize: tv.font(13, 16), paddingVertical: 10 }
            ]}
          />

          {loading && epgRows.length === 0 ? (
            <View style={styles.centerBox}>
              <ActivityIndicator color={theme.accent} size="large" />
              <Text style={styles.emptyText}>Yayın akışı yükleniyor…</Text>
            </View>
          ) : (
            <View style={{ flex: 1, minHeight: 200 }}>
              <FlashList
                data={epgRows}
                keyExtractor={item => item.key}
                renderItem={renderRow}
                contentContainerStyle={{ paddingBottom: 14 }}
                ListEmptyComponent={
                  <View style={styles.centerBox}>
                    <Text style={styles.emptyText}>
                      {query.trim()
                        ? "Aramayla eşleşen yayın bulunamadı."
                        : "Şu anda eşleşen yayın akışı yok. Yenile butonuna basabilirsin."}
                    </Text>
                  </View>
                }
              />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.78)",
    alignItems: "center",
    justifyContent: "center",
    padding: 14
  },
  sheet: {
    width: "100%",
    maxWidth: 680,
    height: "84%",
    borderRadius: RADII.lg,
    borderWidth: 1,
    padding: 14,
    gap: 10
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  title: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "900"
  },
  sub: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2
  },
  headerBtn: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  headerBtnText: {
    fontSize: 12,
    fontWeight: "800"
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13
  },
  rowCard: {
    borderWidth: 1,
    borderRadius: RADII.md,
    padding: 11,
    gap: 6,
    marginBottom: 8
  },
  rowHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  channelTitle: {
    color: "#F8FAFC",
    fontSize: 14,
    fontWeight: "800"
  },
  nowText: {
    fontSize: 12,
    fontWeight: "700",
    marginTop: 1
  },
  watchHint: {
    fontSize: 12,
    fontWeight: "800"
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: "rgba(148,163,184,0.22)",
    overflow: "hidden"
  },
  progressFill: {
    height: "100%",
    borderRadius: 2
  },
  upcomingList: {
    gap: 2
  },
  upcomingText: {
    color: COLORS.textSecondary,
    fontSize: 11
  },
  centerBox: {
    flex: 1,
    paddingVertical: 40,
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
