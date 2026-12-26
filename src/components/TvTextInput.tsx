import React, { type ComponentRef, useEffect, useRef, useState } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle
} from "react-native";
import { COLORS } from "../theme";
import { FocusablePressable } from "./FocusablePressable";

type TvTextInputProps = Omit<TextInputProps, "style"> & {
  isTvLayout: boolean;
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  focusRadius?: number;
  hasTVPreferredFocus?: boolean;
};

/**
 * Android TV-friendly TextInput wrapper.
 * On TV D-pad layouts, passing focus over the input does NOT pop up the full-screen IME
 * keyboard — users press OK/Enter to start editing, and Done/Submit/Blur returns cleanly
 * to D-pad navigation. On phone/tablet it renders a plain TextInput directly.
 */
export const TvTextInput = React.memo(function TvTextInput({
  isTvLayout,
  style,
  containerStyle,
  focusRadius = 10,
  hasTVPreferredFocus,
  value,
  placeholder,
  placeholderTextColor = COLORS.muted,
  onFocus,
  onBlur,
  onSubmitEditing,
  ...rest
}: TvTextInputProps) {
  const [editing, setEditing] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput> | null>(null);
  const focusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (focusTimerRef.current) {
        clearTimeout(focusTimerRef.current);
        focusTimerRef.current = null;
      }
    };
  }, []);

  if (!isTvLayout) {
    return (
      <TextInput
        {...rest}
        value={value}
        placeholder={placeholder}
        placeholderTextColor={placeholderTextColor}
        onFocus={onFocus}
        onBlur={onBlur}
        onSubmitEditing={onSubmitEditing}
        style={style}
      />
    );
  }

  if (editing) {
    return (
      <TextInput
        {...rest}
        ref={inputRef}
        autoFocus
        value={value}
        placeholder={placeholder}
        placeholderTextColor={placeholderTextColor}
        onFocus={onFocus}
        onBlur={e => {
          setEditing(false);
          onBlur?.(e);
        }}
        onSubmitEditing={e => {
          setEditing(false);
          onSubmitEditing?.(e);
        }}
        style={style}
      />
    );
  }

  const hasValue = typeof value === "string" && value.length > 0;
  const flatText = StyleSheet.flatten(style);

  return (
    <FocusablePressable
      disableFocusScale
      focusRadius={focusRadius}
      hasTVPreferredFocus={hasTVPreferredFocus}
      accessibilityRole="button"
      accessibilityLabel={rest.accessibilityLabel || placeholder || "Metin gir"}
      containerStyle={[{ flex: 1, minWidth: 0, justifyContent: "center" }, containerStyle]}
      style={[
        {
          flex: 1,
          minWidth: 0,
          justifyContent: "center",
          paddingHorizontal: 4
        }
      ]}
      onPress={() => {
        setEditing(true);
        if (focusTimerRef.current) clearTimeout(focusTimerRef.current);
        focusTimerRef.current = setTimeout(() => {
          focusTimerRef.current = null;
          inputRef.current?.focus();
        }, 40);
      }}
    >
      <Text
        numberOfLines={1}
        style={[
          {
            color: hasValue ? flatText?.color || COLORS.text : placeholderTextColor,
            fontSize: flatText?.fontSize || 15,
            fontWeight: flatText?.fontWeight
          }
        ]}
      >
        {hasValue ? (rest.secureTextEntry ? "•".repeat(value.length) : value) : placeholder || ""}
      </Text>
    </FocusablePressable>
  );
});
