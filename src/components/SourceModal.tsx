import React from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import type { SavedPlaylist } from "../playlistStorage";
import { COLORS, RADII, useTheme } from "../theme";
import {
  CheckIcon,
  ChevronRightIcon,
  CloseIcon,
  EditIcon,
  TrashIcon,
  UploadIcon
} from "./PlayerIcons";

type SourceModalProps = {
  visible: boolean;
  playlistName: string;
  playlistUrl: string;
  playlists: SavedPlaylist[];
  loading: boolean;
  notice: string;
  error: string;
  onChangeName: (name: string) => void;
  onChangeUrl: (url: string) => void;
  onLoadUrl: () => void;
  onChooseFile: () => void;
  onTogglePlaylist: (playlistId: string) => void;
  onEditPlaylist: (playlist: SavedPlaylist) => void;
  onRemovePlaylist: (playlistId: string) => void;
  onClose: () => void;
};

export function SourceModal({
  visible,
  playlistName,
  playlistUrl,
  playlists,
  loading,
  notice,
  error,
  onChangeName,
  onChangeUrl,
  onLoadUrl,
  onChooseFile,
  onTogglePlaylist,
  onEditPlaylist,
  onRemovePlaylist,
  onClose
}: SourceModalProps) {
  const theme = useTheme();

  return (
    <Modal animationType="slide" onRequestClose={onClose} transparent visible={visible}>
      <View style={styles.modalBackdrop}>
        <Pressable
          accessibilityLabel="Kaynak penceresini kapat"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalKeyboard}
        >
          <ScrollView
            bounces={false}
            keyboardShouldPersistTaps="handled"
            style={styles.sourcePanelScroll}
            contentContainerStyle={[
              styles.sourcePanel,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
            ]}
          >
            <View style={styles.modalHandle} />
            <View style={styles.modalHeading}>
              <View>
                <Text style={styles.modalTitle}>M3U Kanal Listeleri</Text>
                <Text style={styles.modalSubtitle}>
                  Birden fazla liste ekleyip istediklerini işaretleyebilirsin
                </Text>
              </View>
              <Pressable accessibilityLabel="Kapat" onPress={onClose} style={styles.modalClose}>
                <CloseIcon size={16} color={COLORS.text} />
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>LİSTE ADI (İSTEĞE BAĞLI)</Text>
            <TextInput
              autoCapitalize="words"
              onChangeText={onChangeName}
              placeholder="Örn: Ulusal Kanallar, Spor Listem"
              placeholderTextColor={COLORS.muted}
              style={[
                styles.urlInput,
                { backgroundColor: theme.surface, borderColor: theme.borderTint, marginBottom: 14 }
              ]}
              value={playlistName}
            />

            <Text style={styles.fieldLabel}>M3U LİNKİ</Text>
            <TextInput
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              onChangeText={onChangeUrl}
              onSubmitEditing={onLoadUrl}
              placeholder="https://ornek.com/kanallar.m3u"
              placeholderTextColor={COLORS.muted}
              returnKeyType="go"
              style={[styles.urlInput, { backgroundColor: theme.surface, borderColor: theme.borderTint }]}
              value={playlistUrl}
            />
            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={onLoadUrl}
              style={({ pressed }) => [
                styles.loadButton,
                { backgroundColor: theme.accent },
                pressed && styles.pressed,
                loading && styles.disabled
              ]}
            >
              {loading ? (
                <ActivityIndicator color={COLORS.background} size="small" />
              ) : (
                <Text style={styles.loadButtonText}>Bağlantıdan Ekle</Text>
              )}
            </Pressable>

            <View style={styles.orDivider}>
              <View style={styles.dividerLine} />
              <Text style={styles.orText}>VEYA</Text>
              <View style={styles.dividerLine} />
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={loading}
              onPress={onChooseFile}
              style={({ pressed }) => [
                styles.fileButton,
                { backgroundColor: theme.card, borderColor: theme.borderTint },
                pressed && { borderColor: theme.accentBorder },
                loading && styles.disabled
              ]}
            >
              <View style={[styles.fileIcon, { backgroundColor: theme.accentSoft }]}>
                <UploadIcon size={18} color={theme.accent} />
              </View>
              <View style={styles.fileButtonCopy}>
                <Text style={styles.fileButtonText}>Telefondan dosya seç</Text>
                <Text style={styles.fileButtonHint}>.m3u veya .m3u8 (Maks. 10 MB)</Text>
              </View>
              <ChevronRightIcon size={18} color={COLORS.muted} />
            </Pressable>

            {!!notice && <Text style={styles.notice}>{notice}</Text>}
            {!!error && (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            )}

            {/* Saved playlists list with checkboxes */}
            {playlists.length > 0 && (
              <View style={styles.savedSection}>
                <Text style={styles.fieldLabel}>KAYITLI LİSTELER ({playlists.length})</Text>
                {playlists.map(pl => (
                  <View
                    key={pl.id}
                    style={[
                      styles.savedRow,
                      { backgroundColor: theme.card, borderColor: theme.borderTint },
                      pl.enabled && { borderColor: theme.accentBorder }
                    ]}
                  >
                    <Pressable
                      onPress={() => onTogglePlaylist(pl.id)}
                      style={styles.savedCheckTouch}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          pl.enabled && {
                            backgroundColor: theme.accent,
                            borderColor: theme.accent
                          }
                        ]}
                      >
                        {pl.enabled && <CheckIcon size={12} color="#050506" />}
                      </View>
                      <View style={styles.savedInfo}>
                        <Text numberOfLines={1} style={styles.savedName}>
                          {pl.name}
                        </Text>
                        <Text style={styles.savedMeta}>
                          {pl.channels.length} kanal •{" "}
                          {pl.sourceType === "local" ? "Yerel Dosya" : "İnternet"}
                        </Text>
                      </View>
                    </Pressable>

                    <Pressable
                      accessibilityLabel="Listeyi düzenle"
                      onPress={() => onEditPlaylist(pl)}
                      style={[styles.iconActionBtn, { borderColor: theme.accentBorder, backgroundColor: theme.accentSoft }]}
                    >
                      <EditIcon size={14} color={theme.accent} />
                    </Pressable>

                    <Pressable
                      accessibilityLabel="Listeyi sil"
                      onPress={() => onRemovePlaylist(pl.id)}
                      style={[styles.iconActionBtn, styles.deleteBtn]}
                    >
                      <TrashIcon size={14} color={COLORS.error} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}

            <Text style={styles.helperText}>
              Yalnızca izleme hakkına sahip olduğun yayınları ekle.
            </Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.72)"
  },
  modalKeyboard: {
    flex: 1,
    justifyContent: "flex-end"
  },
  sourcePanelScroll: {
    flexGrow: 0,
    maxHeight: "88%"
  },
  sourcePanel: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 32,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceElevated
  },
  modalHandle: {
    width: 40,
    height: 4,
    alignSelf: "center",
    marginBottom: 18,
    borderRadius: 2,
    backgroundColor: COLORS.muted
  },
  modalHeading: {
    marginBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800"
  },
  modalSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 3
  },
  modalClose: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.card
  },
  modalCloseText: {
    color: COLORS.text,
    fontSize: 22,
    lineHeight: 24
  },
  fieldLabel: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1
  },
  urlInput: {
    height: 46,
    marginTop: 6,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    backgroundColor: COLORS.surface,
    color: COLORS.text,
    fontSize: 13
  },
  loadButton: {
    height: 46,
    marginTop: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.accent,
    borderRadius: RADII.md
  },
  pressed: {
    opacity: 0.8
  },
  disabled: {
    opacity: 0.55
  },
  loadButtonText: {
    color: COLORS.background,
    fontSize: 13,
    fontWeight: "800"
  },
  orDivider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginVertical: 16
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border
  },
  orText: {
    color: COLORS.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1
  },
  fileButton: {
    minHeight: 60,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: RADII.md,
    backgroundColor: COLORS.card
  },
  fileButtonPressed: {
    borderColor: COLORS.accentBorder
  },
  fileIcon: {
    width: 38,
    height: 38,
    marginRight: 12,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.accentSoft
  },
  fileIconText: {
    color: COLORS.accent,
    fontSize: 20,
    fontWeight: "700"
  },
  fileButtonCopy: {
    flex: 1
  },
  fileButtonText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  fileButtonHint: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 3
  },
  fileButtonArrow: {
    color: COLORS.muted,
    fontSize: 22
  },
  savedSection: {
    marginTop: 20,
    gap: 8
  },
  savedRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: RADII.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10
  },
  savedCheckTouch: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.muted,
    alignItems: "center",
    justifyContent: "center"
  },
  checkmark: {
    color: "#050506",
    fontSize: 13,
    fontWeight: "900"
  },
  savedInfo: {
    flex: 1,
    minWidth: 0
  },
  savedName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700"
  },
  savedMeta: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 2
  },
  iconActionBtn: {
    width: 32,
    height: 32,
    borderRadius: RADII.sm,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1
  },
  deleteBtn: {
    backgroundColor: COLORS.errorSoft,
    borderColor: "transparent"
  },
  deleteBtnText: {
    color: COLORS.error,
    fontSize: 11,
    fontWeight: "700"
  },
  editBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADII.sm,
    borderWidth: 1
  },
  editBtnText: {
    fontSize: 11,
    fontWeight: "700"
  },
  helperText: {
    color: COLORS.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 14
  },
  notice: {
    color: COLORS.green,
    fontSize: 12,
    marginTop: 10
  },
  error: {
    color: COLORS.error,
    fontSize: 12,
    marginTop: 10
  }
});
