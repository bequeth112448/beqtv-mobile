import React from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { recordAppError } from "../errorLog";
import { COLORS, RADII } from "../theme";
import { FocusablePressable } from "./FocusablePressable";

type ErrorBoundaryState = {
  hasError: boolean;
  message: string;
};

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: ""
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Beklenmeyen bir hata oluştu."
    };
  }

  componentDidCatch(error: Error) {
    recordAppError("app", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.root}>
          <Text style={styles.title}>Bir sorun oluştu</Text>
          <Text style={styles.message}>{this.state.message}</Text>
          <FocusablePressable
            hasTVPreferredFocus={Platform.isTV}
            onPress={() => this.setState({ hasError: false, message: "" })}
            style={styles.button}
          >
            <Text style={styles.buttonText}>Tekrar Dene</Text>
          </FocusablePressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    padding: 24
  },
  title: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800"
  },
  message: {
    color: COLORS.textSecondary,
    fontSize: 12,
    textAlign: "center",
    marginTop: 8,
    marginBottom: 18
  },
  button: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: RADII.md,
    backgroundColor: COLORS.accent
  },
  buttonText: {
    color: COLORS.background,
    fontSize: 13,
    fontWeight: "800"
  }
});
