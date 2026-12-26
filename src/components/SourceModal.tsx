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
import { useTvScale } from "../tvScale";
import { FocusablePressable } from "./FocusablePressable";
import { TvTextInput } from "./TvTextInput";
import {
  CheckIcon,
  ChevronRightIcon,
  CloseIcon,
  EditIcon,
  TrashIcon,
  UploadIcon
} from "./PlayerIcons";

type SourceModalProps = {
  isTvLayout?: boolean;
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

export const SourceModal = React.memo(function SourceModal({
  isTvLayout = false,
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
  const tvUi = Boolean(Platform.isTV || isTvLayout);
  const tv = useTvScale(tvUi);
  if (!visible) return null;

  return (
    <Modal animationType={tvUi ? "fade" : "slide"} onRequestClose={onClose} transparent visible={visible}>
      <View style={[styles.modalBackdrop, tvUi && styles.modalBackdropTv]}>
        <Pressable
          accessible={false}
          focusable={false}
          accessibilityLabel="Kaynak penceresini kapat"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={[styles.modalKeyboard, tvUi && styles.modalKeyboardTv]}
        >
          <ScrollView
            bounces={false}
            keyboardShouldPersistTaps="handled"
            style={[styles.sourcePanelScroll, tvUi && styles.sourcePanelScrollTv]}
            contentContainerStyle={[
              styles.sourcePanel,
              tvUi && styles.sourcePanelTv,
              { backgroundColor: theme.surfaceElevated, borderColor: theme.borderTint }
            ]}
          >
            {!tvUi && <View style={styles.modalHandle} />}
            <View style={styles.modalHeading}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.modalTitle, tvUi && { fontSize: tv.font(18, 24) }]}>
                  M3U Kanal Listeleri
                </Text>
                <Text style={[styles.modalSubtitle, tvUi && { fontSize: tv.font(12, 15) }]}>
                  Birden fazla liste ekleyip istediklerini işaretleyebilirsin
                </Text>
              </View>
              <FocusablePressable
                accessibilityLabel="Kapat"
                disableFocusScale
                focusRadius={12}
                onPress={onClose}
                style={[styles.modalClose, tvUi && { width: tv.dim(34, 44), height: tv.dim(34, 44) }]}
              >
                <CloseIcon size={tvUi ? 20 : 16} color={COLORS.text} />
              </FocusablePressable>
            </View>

            <Text style={[styles.fieldLabel, tvUi && { fontSize: tv.font(10, 13) }]}>
              LİSTE ADI (İSTEĞE BAĞLI)
            </Text>
            <TvTextInput
              isTvLayout={tvUi}
              hasTVPreferredFocus={tvUi}
              autoCapitalize="words"
              returnKeyType="next"
              onChangeText={onChangeName}
              placeholder="Örn: Ulusal Kanallar, Spor Listem"
              placeholderTextColor={COLORS.muted}
              containerStyle={[
                styles.urlInput,
                tvUi && { height: tv.dim(44, 52), justifyContent: "center" },
                { backgroundColor: theme.surface, borderColor: theme.borderTint, marginBottom: 14, flex: 0 }
              ]}
              style={[
                styles.urlInput,
                tvUi && { height: tv.dim(44, 52), fontSize: tv.font(13, 17) },
                { backgroundColor: theme.surface, borderColor: theme.borderTint, marginBottom: 14 }
              ]}
              value={playlistName}
            />

            <Text style={[styles.fieldLabel, tvUi && { fontSize: tv.font(10, 13) }]}>M3U LİNKİ</Text>
            <TvTextInput
              isTvLayout={tvUi}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              onChangeText={onChangeUrl}
              onSubmitEditing={onLoadUrl}
              placeholder="https://ornek.com/kanallar.m3u"
              placeholderTextColor={COLORS.muted}
              returnKeyType="go"
              containerStyle={[
                styles.urlInput,
                tvUi && { height: tv.dim(44, 52), justifyContent: "center" },
                { backgroundColor: theme.surface, borderColor: theme.borderTint, flex: 0 }
              ]}
              style={[
                styles.urlInput,
                tvUi && { height: tv.dim(44, 52), fontSize: tv.font(13, 17) },
                { backgroundColor: theme.surface, borderColor: theme.borderTint }
              ]}
              value={playlistUrl}
            />
            <FocusablePressable
              accessibilityRole="button"
              disableFocusScale
              disabled={loading}
              focusRadius={RADII.md}
              onPress={onLoadUrl}
              style={[
                styles.loadButton,
                tvUi && { height: tv.dim(46, 52) },
                { backgroundColor: theme.accent },
                loading && styles.disabled
              ]}
            >
              {loading ? (
                <ActivityIndicator color={theme.onAccent} size="small" />
              ) : (
                <Text style={[styles.loadButtonText, tvUi && { fontSize: tv.font(13, 16) }, { color: theme.onAccent }]}>
                  Bağlantıdan Ekle
                </Text>
              )}
            </FocusablePressable>

            <View style={styles.orDivider}>
              <View style={styles.dividerLine} />
              <Text style={[styles.orText, tvUi && { fontSize: tv.font(10, 13) }]}>VEYA</Text>
              <View style={styles.dividerLine} />
            </View>

            <FocusablePressable
              accessibilityRole="button"
              disableFocusScale
              disabled={loading}
              focusRadius={RADII.md}
              onPress={onChooseFile}
              style={[
                styles.fileButton,
                { backgroundColor: theme.card, borderColor: theme.borderTint },
                loading && styles.disabled
              ]}
            >
              <View style={[styles.fileIcon, { backgroundColor: theme.accentSoft }]}>
                <UploadIcon size={tvUi ? 22 : 18} color={theme.accent} />
              </View>
              <View style={styles.fileButtonCopy}>
                <Text style={[styles.fileButtonText, tvUi && { fontSize: tv.font(13, 16) }]}>
                  Cihazdan dosya seç
                </Text>
                <Text style={[styles.fileButtonHint, tvUi && { fontSize: tv.font(11, 14) }]}>
                  .m3u veya .m3u8 (Maks. 10 MB)
                </Text>
              </View>
              <ChevronRightIcon size={tvUi ? 22 : 18} color={COLORS.muted} />
            </FocusablePressable>

            {!!notice && <Text style={[styles.notice, tvUi && { fontSize: tv.font(11, 14) }]}>{notice}</Text>}
            {!!error && (
              <Text accessibilityRole="alert" style={[styles.error, tvUi && { fontSize: tv.font(11, 14) }]}>
                {error}
              </Text>
            )}

            {/* Saved playlists list with checkboxes */}
            {playlists.length > 0 && (
              <View style={styles.savedSection}>
                <Text style={[styles.fieldLabel, tvUi && { fontSize: tv.font(10, 13) }]}>
                  KAYITLI LİSTELER ({playlists.length})
                </Text>
                {playlists.map(pl => (
                  <View
                    key={pl.id}
                    style={[
                      styles.savedRow,
                      { backgroundColor: theme.card, borderColor: theme.borderTint },
                      pl.enabled && { borderColor: theme.accentBorder }
                    ]}
                  >
                    <FocusablePressable
                      containerStyle={{ flex: 1, minWidth: 0 }}
                      disableFocusScale
                      focusRadius={RADII.sm}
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
                        {pl.enabled && <CheckIcon size={12} color={theme.onAccent} />}
                      </View>
                      <View style={styles.savedInfo}>
                        <Text numberOfLines={1} style={[styles.savedName, tvUi && { fontSize: tv.font(13, 16) }]}>
                          {pl.name}
                        </Text>
                        <Text style={[styles.savedMeta, tvUi && { fontSize: tv.font(11, 13) }]}>
                          {pl.channels.length} kanal •{" "}
                          {pl.sourceType === "local" ? "Yerel Dosya" : "İnternet"}
                        </Text>
                      </View>
                    </FocusablePressable>

                    <FocusablePressable
                      accessibilityLabel="Listeyi düzenle"
                      disableFocusScale
                      onPress={() => onEditPlaylist(pl)}
                      style={[styles.iconActionBtn, { borderColor: theme.accentBorder, backgroundColor: theme.accentSoft }]}
                    >
                      <EditIcon size={14} color={theme.accent} />
                    </FocusablePressable>

                    <FocusablePressable
                      accessibilityLabel="Listeyi sil"
                      disableFocusScale
                      onPress={() => onRemovePlaylist(pl.id)}
                      style={[styles.iconActionBtn, styles.deleteBtn]}
                    >
                      <TrashIcon size={14} color={COLORS.error} />
                    </FocusablePressable>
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
});

const styles = StyleSheet.create({
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.72)"
  },
  modalBackdropTv: {
    justifyContent: "center",
    alignItems: "center",
    padding: 24
  },
  modalKeyboard: {
    flex: 1,
    justifyContent: "flex-end"
  },
  modalKeyboardTv: {
    flex: 0,
    width: "100%",
    maxWidth: 560,
    justifyContent: "center"
  },
  sourcePanelScroll: {
    flexGrow: 0,
    maxHeight: "88%"
  },
  sourcePanelScrollTv: {
    maxHeight: "92%"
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
  sourcePanelTv: {
    borderRadius: 24,
    borderBottomWidth: 1,
    paddingTop: 20,
    paddingBottom: 24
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
