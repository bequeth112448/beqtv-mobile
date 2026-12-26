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
import { FocusablePressable } from "./FocusablePressable";
import { CloseIcon } from "./PlayerIcons";

type EditPlaylistModalProps = {
  playlist: SavedPlaylist | null;
  saving: boolean;
  error: string;
  onSave: (playlistId: string, name: string, url?: string) => void;
  onClose: () => void;
};

export const EditPlaylistModal = React.memo(function EditPlaylistModal({
  playlist,
  saving,
  error,
  onSave,
  onClose
}: EditPlaylistModalProps) {
  const theme = useTheme();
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
              { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
            ]}
          >
            <View style={styles.header}>
              <Text style={styles.title}>M3U Listesini Düzenle</Text>
              <FocusablePressable accessibilityLabel="Kapat" disableFocusScale onPress={onClose} style={styles.closeBtn}>
                <CloseIcon size={16} color={COLORS.text} />
              </FocusablePressable>
            </View>

            <Text style={styles.label}>LİSTE ADI</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Liste adı"
              placeholderTextColor={COLORS.muted}
              style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.borderTint }]}
            />

            {playlist.sourceType === "url" && (
              <>
                <Text style={[styles.label, { marginTop: 14 }]}>M3U LİNKİ</Text>
                <TextInput
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  value={url}
                  onChangeText={setUrl}
                  placeholder="https://ornek.com/kanallar.m3u"
                  placeholderTextColor={COLORS.muted}
                  style={[styles.input, { backgroundColor: theme.surface, borderColor: theme.borderTint }]}
                />
              </>
            )}

            {!!error && <Text style={styles.errorText}>{error}</Text>}

            <View style={styles.actions}>
              <FocusablePressable
                containerStyle={styles.actionBtnWrap}
                disableFocusScale
                onPress={onClose}
                style={[styles.cancelBtn, { backgroundColor: theme.card }]}
              >
                <Text style={styles.cancelText}>İptal</Text>
              </FocusablePressable>
              <FocusablePressable
                containerStyle={styles.actionBtnWrap}
                disableFocusScale
                disabled={saving}
                hasTVPreferredFocus={Platform.isTV}
                onPress={() =>
                  onSave(
                    playlist.id,
                    name,
                    playlist.sourceType === "url" ? url : undefined
                  )
                }
                style={[styles.saveBtn, { backgroundColor: theme.accent }]}
              >
                {saving ? (
                  <ActivityIndicator color={COLORS.background} size="small" />
                ) : (
                  <Text style={styles.saveText}>Kaydet</Text>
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
