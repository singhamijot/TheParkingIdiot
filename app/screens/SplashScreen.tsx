import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef } from "react";
import {
    Animated,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type { RootStackParamList } from "../navigation/types";

const BG = "#0A0A0A";
const ACCENT = "#FFE600";

type SplashNav = NativeStackNavigationProp<RootStackParamList, "Splash">;

export default function SplashScreen() {
  const navigation = useNavigation<SplashNav>();
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.12,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <StatusBar style="light" />
      <View style={styles.container}>
        <View style={styles.hero}>
          <Animated.View
            style={[styles.emojiWrap, { transform: [{ scale: pulse }] }]}
          >
            <Text style={styles.emoji} accessibilityRole="image">
              🚨
            </Text>
          </Animated.View>
          <Text style={styles.title}>The Parking Idiot</Text>
          <Text style={styles.tagline}>Spot it. Verify it. Roast it.</Text>
        </View>

        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed && styles.primaryBtnPressed,
            ]}
            onPress={() => navigation.navigate("AuthScreen")}
          >
            <Text style={styles.primaryBtnText}>Create Account</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.ghostBtn,
              pressed && styles.ghostBtnPressed,
            ]}
            onPress={() => navigation.navigate("DashboardScreen")}
          >
            <Text style={styles.ghostBtnText}>Try Demo</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: BG,
  },
  container: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: "space-between",
    paddingBottom: 8,
  },
  hero: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 24,
  },
  emojiWrap: {
    marginBottom: 28,
  },
  emoji: {
    fontSize: 96,
    lineHeight: 108,
    textAlign: "center",
  },
  title: {
    color: "#FFFFFF",
    fontSize: 34,
    fontWeight: "800",
    textAlign: "center",
    letterSpacing: -0.5,
    marginBottom: 14,
  },
  tagline: {
    color: ACCENT,
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
    letterSpacing: 0.3,
    opacity: 0.95,
  },
  actions: {
    gap: 14,
    paddingBottom: 12,
  },
  primaryBtn: {
    backgroundColor: ACCENT,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnPressed: {
    opacity: 0.88,
  },
  primaryBtnText: {
    color: BG,
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  ghostBtn: {
    borderWidth: 2,
    borderColor: ACCENT,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "transparent",
  },
  ghostBtnPressed: {
    backgroundColor: "rgba(255, 230, 0, 0.12)",
  },
  ghostBtnText: {
    color: ACCENT,
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
});
