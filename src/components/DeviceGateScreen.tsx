import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { APP_ICON_DATA_URI } from "../assets/appIconData";
import { verifyAdminPin, type DeviceAccessResult } from "../deviceAuthLogic";
import { FocusablePressable } from "./FocusablePressable";
import { ScreenBackdrop } from "./ScreenBackdrop";
import { COLORS, RADII, useTheme } from "../theme";
import { useTvScale } from "../tvScale";

type DeviceGateScreenProps = {
  isTvLayout: boolean;
  deviceCode: string;
  access: DeviceAccessResult;
  checking: boolean;
  onRecheck: () => void;
  onAdminUnlock: () => void;
};

export function DeviceGateScreen({
  isTvLayout,
  deviceCode,
  access,
  checking,
  onRecheck,
  onAdminUnlock
}: DeviceGateScreenProps) {
  const theme = useTheme();
  const tv = useTvScale(isTvLayout);
  const tapCountRef = useRef(0);
  const lastTapAtRef = useRef(0);

  const [adminModalVisible, setAdminModalVisible] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");

  // Auto-recheck every 20 seconds while on the approval screen
  useEffect(() => {
    const timer = setInterval(() => {
      onRecheck();
    }, 20_000);
    return () => clearInterval(timer);
  }, [onRecheck]);

  const handleLogoTap = () => {
    const now = Date.now();
    if (now - lastTapAtRef.current > 2200) {
      tapCountRef.current = 0;
    }
    lastTapAtRef.current = now;
    tapCountRef.current += 1;
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      setPinInput("");
      setPinError("");
      setAdminModalVisible(true);
    }
  };

  const handlePinSubmit = () => {
    if (verifyAdminPin(pinInput)) {
      setAdminModalVisible(false);
      setPinInput("");
      setPinError("");
      onAdminUnlock();
    } else {
      setPinError("Yönetici şifresi hatalı.");
    }
  };

  const isBlocked = access.reason === "blocked";
  const isExpired = access.reason === "expired";
  const statusTitle = isBlocked
    ? "Erişim Engellendi"
    : isExpired
      ? "Cihaz Süresi Doldu"
      : "Yönetici Onayı Bekleniyor";
  const statusDesc = isBlocked
    ? "Bu cihazın uygulamaya erişimi yönetici tarafından engellenmiştir."
    : isExpired
      ? "Bu cihaz için tanımlanan erişim süresi sona ermiştir. Yenilemek için yöneticiyle iletişime geçin."
      : "Bu cihaz henüz onaylanmadı. Aşağıdaki cihaz kodunu yöneticiye iletin; onaylandıktan sonra uygulama otomatik açılır.";
  const badgeBg = isBlocked || isExpired ? "rgba(239,68,68,0.16)" : "rgba(245,158,11,0.16)";
  const badgeBorder = isBlocked || isExpired ? "rgba(239,68,68,0.42)" : "rgba(245,158,11,0.42)";
  const badgeColor = isBlocked || isExpired ? "#FCA5A5" : "#FCD34D";
  const deviceTypeLabel = isTvLayout
    ? "Android TV"
    : Platform.OS === "android"
      ? "Android Telefon / Tablet"
      : "Mobil Cihaz";

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <ScreenBackdrop />
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.borderTint
          },
          isTvLayout && { maxWidth: tv.dim(460, 560), padding: tv.pad(24, 34) }
        ]}
      >
        <Pressable onPress={handleLogoTap} hitSlop={12} style={styles.logoWrap}>
          <Image
            source={{ uri: APP_ICON_DATA_URI }}
            style={[
              styles.logoImg,
              isTvLayout && { width: tv.dim(64, 78), height: tv.dim(64, 78) }
            ]}
            resizeMode="cover"
          />
          <Text
            style={[
              styles.brandTitle,
              { color: "#F8FAFC" },
              isTvLayout && { fontSize: tv.font(22, 28) }
            ]}
          >
            BeqTV
          </Text>
        </Pressable>

        <View
          style={[
            styles.statusBadge,
            { backgroundColor: badgeBg, borderColor: badgeBorder }
          ]}
        >
          <Text style={[styles.statusBadgeText, { color: badgeColor }]}>{statusTitle}</Text>
        </View>

        <Text
          style={[
            styles.descText,
            { color: COLORS.textSecondary },
            isTvLayout && { fontSize: tv.font(13, 16), lineHeight: tv.font(19, 24) }
          ]}
        >
          {statusDesc}
        </Text>

        <View
          style={[
            styles.codeBox,
            {
              backgroundColor: theme.card,
              borderColor: theme.accentBorder
            }
          ]}
        >
          <Text style={[styles.codeLabel, { color: COLORS.textSecondary }]}>
            CİHAZ KODU • {deviceTypeLabel.toUpperCase()}
          </Text>
          <Text
            selectable
            style={[
              styles.codeValue,
              { color: theme.accent },
              isTvLayout && { fontSize: tv.font(26, 34) }
            ]}
          >
            {deviceCode}
          </Text>
        </View>

        <FocusablePressable
          disableFocusScale
          hasTVPreferredFocus={isTvLayout}
          disabled={checking}
          onPress={onRecheck}
          style={[
            styles.recheckBtn,
            { backgroundColor: theme.accent },
            checking && { opacity: 0.75 }
          ]}
        >
          {checking ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text
              style={[
                styles.recheckBtnText,
                isTvLayout && { fontSize: tv.font(14, 17) }
              ]}
            >
              Tekrar Kontrol Et
            </Text>
          )}
        </FocusablePressable>
      </View>

      <Modal
        visible={adminModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAdminModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderTint
              }
            ]}
          >
            <Text style={styles.modalTitle}>Yönetici Girişi</Text>
            <Text style={styles.modalSub}>
              Bu cihazı yönetici olarak açmak için yönetici şifresini girin.
            </Text>
            <TextInput
              value={pinInput}
              onChangeText={text => {
                setPinInput(text);
                if (pinError) setPinError("");
              }}
              secureTextEntry
              keyboardType="number-pad"
              placeholder="Yönetici şifresi"
              placeholderTextColor={theme.textMuted}
              onSubmitEditing={handlePinSubmit}
              autoFocus
              style={[
                styles.pinInput,
                {
                  backgroundColor: theme.card,
                  borderColor: pinError ? "#EF4444" : theme.borderTint,
                  color: "#F8FAFC"
                }
              ]}
            />
            {!!pinError && <Text style={styles.errorText}>{pinError}</Text>}
            <View style={styles.modalActions}>
              <FocusablePressable
                onPress={() => setAdminModalVisible(false)}
                style={[
                  styles.modalBtnSecondary,
                  { backgroundColor: theme.card, borderColor: theme.borderTint }
                ]}
              >
                <Text style={styles.modalBtnSecondaryText}>Vazgeç</Text>
              </FocusablePressable>
              <FocusablePressable
                onPress={handlePinSubmit}
                style={[styles.modalBtnPrimary, { backgroundColor: theme.accent }]}
              >
                <Text style={styles.modalBtnPrimaryText}>Giriş Yap</Text>
              </FocusablePressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  card: {
    width: "100%",
    maxWidth: 420,
    borderRadius: RADII.xl,
    borderWidth: 1,
    padding: 22,
    alignItems: "center",
    gap: 14
  },
  logoWrap: {
    alignItems: "center",
    gap: 8
  },
  logoImg: {
    width: 60,
    height: 60,
    borderRadius: 16
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 0.4
  },
  statusBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: "800"
  },
  descText: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center"
  },
  codeBox: {
    width: "100%",
    borderWidth: 1,
    borderRadius: RADII.lg,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: "center",
    gap: 4
  },
  codeLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8
  },
  codeValue: {
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: 2.2
  },
  recheckBtn: {
    width: "100%",
    height: 46,
    borderRadius: RADII.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4
  },
  recheckBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800"
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20
  },
  modalCard: {
    width: "100%",
    maxWidth: 360,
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
    fontSize: 13,
    lineHeight: 18
  },
  pinInput: {
    borderWidth: 1,
    borderRadius: RADII.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 4,
    textAlign: "center"
  },
  errorText: {
    color: "#F87171",
    fontSize: 12,
    fontWeight: "700"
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
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "800"
  }
});
