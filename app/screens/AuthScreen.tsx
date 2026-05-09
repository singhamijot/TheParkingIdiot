import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { supabase } from "@/lib/supabase";
import type { RootStackParamList } from "../navigation/types";

const BG = "#0A0A0A";
const ACCENT = "#FFE600";
const INPUT_BG = "#1C1C1C";
const INPUT_BORDER = "#252525";
const MUTED = "#8E8E8E";

type Tab = "signup" | "login";

type AuthNav = NativeStackNavigationProp<RootStackParamList, "AuthScreen">;

export default function AuthScreen() {
  const navigation = useNavigation<AuthNav>();
  const [tab, setTab] = useState<Tab>("signup");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submitLabel = tab === "signup" ? "Sign Up" : "Log In";

  const handleSubmit = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      Alert.alert("Missing fields", "Please enter your email and password.");
      return;
    }
    if (tab === "signup" && !fullName.trim()) {
      Alert.alert("Missing name", "Please enter your full name.");
      return;
    }

    setLoading(true);
    try {
      if (tab === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;

        const user = data.user;
        if (!user) {
          Alert.alert(
            "Check your email",
            "Confirm your email address if required, then sign in.",
          );
          return;
        }

        const { error: insertError } = await supabase.from("users").insert({
          id: user.id,
          name: fullName.trim(),
        });
        if (insertError) throw insertError;

        navigation.navigate("CarReg");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) throw error;

        navigation.navigate("DashboardScreen");
      }
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Something went wrong. Try again.";
      Alert.alert("Error", message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 0}
      >
        <View style={styles.inner}>
          <View style={styles.tabRow}>
            <Pressable
              style={styles.tab}
              onPress={() => setTab("signup")}
              disabled={loading}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === "signup" }}
            >
              <Text
                style={[
                  styles.tabText,
                  tab === "signup" && styles.tabTextActive,
                ]}
              >
                Sign Up
              </Text>
              {tab === "signup" ? <View style={styles.tabIndicator} /> : null}
            </Pressable>
            <Pressable
              style={styles.tab}
              onPress={() => setTab("login")}
              disabled={loading}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === "login" }}
            >
              <Text
                style={[
                  styles.tabText,
                  tab === "login" && styles.tabTextActive,
                ]}
              >
                Login
              </Text>
              {tab === "login" ? <View style={styles.tabIndicator} /> : null}
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {tab === "signup" ? (
              <View style={styles.field}>
                <Text style={styles.label}>Full Name</Text>
                <TextInput
                  style={styles.input}
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Your name"
                  placeholderTextColor={MUTED}
                  autoCapitalize="words"
                  autoCorrect={false}
                />
              </View>
            ) : null}

            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={MUTED}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={[styles.field, styles.fieldLast]}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={MUTED}
                secureTextEntry
              />
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              style={({ pressed }) => [
                styles.submitBtn,
                (pressed || loading) && styles.submitBtnPressed,
                loading && styles.submitBtnDisabled,
              ]}
              onPress={handleSubmit}
              disabled={loading}
              accessibilityState={{ busy: loading }}
            >
              {loading ? (
                <ActivityIndicator color={BG} size="small" />
              ) : (
                <Text style={styles.submitText}>{submitLabel}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: BG,
  },
  flex: {
    flex: 1,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
  },
  tabRow: {
    flexDirection: "row",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: INPUT_BORDER,
    marginBottom: 24,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 14,
  },
  tabText: {
    color: MUTED,
    fontSize: 16,
    fontWeight: "600",
  },
  tabTextActive: {
    color: ACCENT,
  },
  tabIndicator: {
    position: "absolute",
    bottom: 0,
    left: 24,
    right: 24,
    height: 3,
    backgroundColor: ACCENT,
    borderRadius: 2,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 16,
    flexGrow: 1,
  },
  field: {
    marginBottom: 18,
  },
  fieldLast: {
    marginBottom: 0,
  },
  label: {
    color: "#E8E8E8",
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 8,
  },
  input: {
    backgroundColor: INPUT_BG,
    borderWidth: 1,
    borderColor: INPUT_BORDER,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    color: "#FFFFFF",
  },
  footer: {
    paddingTop: 12,
    paddingBottom: 8,
  },
  submitBtn: {
    backgroundColor: ACCENT,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  submitBtnPressed: {
    opacity: 0.88,
  },
  submitBtnDisabled: {
    opacity: 0.75,
  },
  submitText: {
    color: BG,
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
});
