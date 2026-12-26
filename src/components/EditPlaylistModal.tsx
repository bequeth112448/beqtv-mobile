import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import type { SavedPlaylist } from "../playlistStorage";
import { COLORS, RADII, useTheme } from "../theme";
import { useTvScale } from "../tvScale";
import { FocusablePressable } from "./FocusablePressable";
import { CloseIcon } from "./PlayerIcons";
import { TvTextInput } from "./TvTextInput";

type EditPlaylistModalProps = {
  isTvLayout?: boolean;
  playlist: SavedPlaylist | null;
  saving: boolean;
  error: string;
  onSave: (playlistId: string, name: string, url?: string) => void;
  onClose: () => void;
};

export const EditPlaylistModal = React.memo(function EditPlaylistModal({
  isTvLayout = false,
  playlist,
  saving,
  error,
  onSave,
  onClose
}: EditPlaylistModalProps) {
  const theme = useTheme();
  const tvUi = Boolean(Platform.isTV || isTvLayout);
  const tv = useTvScale(tvUi);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");

  useEffect(() => {
    if (playlist) {
      setName(playlist.name);
      setUrl(playlist.url || "");
    }
  }, [playlist?.id, playlist?.name, playlist?.url]);

  if (!playlist) return null;

  return (
    <Modal animationType="fade" transparent visible onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          accessible={false}
          focusable={false}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={styles.keyboardWrap}
        >
          <View
            style={[
              styles.card,
              tvUi && { maxWidth: 580, padding: tv.pad(20, 26) },
              { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
            ]}
          >
            <View style={styles.header}>
              <Text style={[styles.title, tvUi && { fontSize: tv.font(17, 22) }]}>
                M3U Listesini Düzenle
              </Text>
              <FocusablePressable
                accessibilityLabel="Kapat"
                disableFocusScale
                focusRadius={10}
                onPress={onClose}
                style={[styles.closeBtn, tvUi && { width: tv.dim(32, 42), height: tv.dim(32, 42) }]}
              >
                <CloseIcon size={tvUi ? 20 : 16} color={COLORS.text} />
              </FocusablePressable>
            </View>

            <Text style={[styles.label, tvUi && { fontSize: tv.font(10, 13) }]}>LİSTE ADI</Text>
            <TvTextInput
              isTvLayout={tvUi}
              hasTVPreferredFocus={tvUi}
              value={name}
              onChangeText={setName}
              returnKeyType={playlist.sourceType === "url" ? "next" : "done"}
              placeholder="Liste adı"
              placeholderTextColor={COLORS.muted}
              containerStyle={[
                styles.input,
                tvUi && { height: tv.dim(44, 52), justifyContent: "center" },
                { backgroundColor: theme.surface, borderColor: theme.borderTint, flex: 0 }
              ]}
              style={[
                styles.input,
                tvUi && { height: tv.dim(44, 52), fontSize: tv.font(13, 17) },
                { backgroundColor: theme.surface, borderColor: theme.borderTint }
              ]}
            />

            {playlist.sourceType === "url" && (
              <>
                <Text style={[styles.label, { marginTop: 14 }, tvUi && { fontSize: tv.font(10, 13) }]}>
                  M3U LİNKİ
                </Text>
                <TvTextInput
                  isTvLayout={tvUi}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  returnKeyType="done"
                  value={url}
                  onChangeText={setUrl}
                  placeholder="https://ornek.com/kanallar.m3u"
                  placeholderTextColor={COLORS.muted}
                  containerStyle={[
                    styles.input,
                    tvUi && { height: tv.dim(44, 52), justifyContent: "center" },
                    { backgroundColor: theme.surface, borderColor: theme.borderTint, flex: 0 }
                  ]}
                  style={[
                    styles.input,
                    tvUi && { height: tv.dim(44, 52), fontSize: tv.font(13, 17) },
                    { backgroundColor: theme.surface, borderColor: theme.borderTint }
                  ]}
                />
              </>
            )}

            {!!error && <Text style={[styles.errorText, tvUi && { fontSize: tv.font(11, 14) }]}>{error}</Text>}

            <View style={styles.actions}>
              <FocusablePressable
                containerStyle={styles.actionBtnWrap}
                disableFocusScale
                focusRadius={RADII.md}
                onPress={onClose}
                style={[styles.cancelBtn, tvUi && { height: tv.dim(42, 50) }, { backgroundColor: theme.card }]}
              >
                <Text style={[styles.cancelText, tvUi && { fontSize: tv.font(13, 16) }]}>İptal</Text>
              </FocusablePressable>
              <FocusablePressable
                containerStyle={styles.actionBtnWrap}
                disableFocusScale
                focusRadius={RADII.md}
                disabled={saving}
                onPress={() =>
                  onSave(
                    playlist.id,
                    name,
                    playlist.sourceType === "url" ? url : undefined
                  )
                }
                style={[styles.saveBtn, tvUi && { height: tv.dim(42, 50) }, { backgroundColor: theme.accent }]}
              >
                {saving ? (
                  <ActivityIndicator color={theme.onAccent} size="small" />
                ) : (
                  <Text style={[styles.saveText, tvUi && { fontSize: tv.font(13, 16) }, { color: theme.onAccent }]}>
                    Kaydet
                  </Text>
                )}
              </FocusablePressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    justifyContent: "center",
    padding: 20
  },
  keyboardWrap: {
    width: "100%",
    maxWidth: 420,
    alignSelf: "center"
  },
  card: {
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 20
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16
  },
  title: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800"
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card
  },
  closeText: {
    color: COLORS.text,
    fontSize: 22,
    lineHeight: 24
  },
  label: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1
  },
  input: {
    height: 46,
    marginTop: 6,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    color: COLORS.text,
    fontSize: 13
  },
  errorText: {
    color: COLORS.error,
    fontSize: 12,
    marginTop: 10
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 18
  },
  actionBtnWrap: {
    flex: 1,
    minWidth: 0
  },
  cancelBtn: {
    width: "100%",
    height: 44,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  cancelText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  saveBtn: {
    width: "100%",
    height: 44,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center"
  },
  saveText: {
    color: "#050506",
    fontSize: 13,
    fontWeight: "800"
  }
});
