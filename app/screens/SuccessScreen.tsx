import {
  type RouteProp,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { supabase, updateCivicScore } from "@/lib/supabase";
import type { RootStackParamList } from "../navigation/types";

const BG = "#0A0A0A";
const ACCENT = "#FFE600";
const GREEN = "#22C55E";
const BLUE = "#3B82F6";
const CARD = "#141414";
const BORDER = "#252525";

type SuccessRoute = RouteProp<RootStackParamList, "SuccessScreen">;
type SuccessNav = NativeStackNavigationProp<
  RootStackParamList,
  "SuccessScreen"
>;

type DisplayMode = "normal" | "ghost" | "honeypot";
type FakeDeliveryStatus = "sending" | "delivered" | "read";

const HONEYPOT_DELIVERED_MS = 2000;
const HONEYPOT_READ_MS = 4000;

export default function SuccessScreen() {
  const navigation = useNavigation<SuccessNav>();
  const { params } = useRoute<SuccessRoute>();
  const isGhost = params?.isGhost === true;
  const isHoneypot = params?.isHoneypot === true;
  const reportId = params?.reportId ?? null;

  const mode: DisplayMode = useMemo(() => {
    if (isHoneypot) return "honeypot";
    if (isGhost) return "ghost";
    return "normal";
  }, [isGhost, isHoneypot]);

  const [fakeStatus, setFakeStatus] = useState<FakeDeliveryStatus>("sending");
  const [resolving, setResolving] = useState(false);
  const [resolved, setResolved] = useState(false);

  const handleDidMove = async () => {
    if (!reportId || resolved || resolving) return;
    setResolving(true);
    try {
      const { error } = await supabase
        .from("reports")
        .update({ resolved: true })
        .eq("id", reportId)
        .eq("resolved", false);

      if (error) throw error;

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        await updateCivicScore(user.id, 10);
      }

      setResolved(true);
    } catch (e: unknown) {
      Alert.alert(
        "Error",
        e instanceof Error ? e.message : "Could not update. Try again.",
      );
    } finally {
      setResolving(false);
    }
  };

  useEffect(() => {
    if (mode !== "honeypot") return;

    setFakeStatus("sending");
    const t1 = setTimeout(() => {
      setFakeStatus("delivered");
    }, HONEYPOT_DELIVERED_MS);
    const t2 = setTimeout(() => {
      setFakeStatus("read");
    }, HONEYPOT_READ_MS);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [mode]);

  const goDashboard = () => {
    navigation.navigate("DashboardScreen");
  };

  const goReportAnother = () => {
    navigation.navigate("EnterPlateScreen");
  };

  const ringColor = mode === "ghost" ? BLUE : GREEN;
  const ringEmoji =
    mode === "ghost" ? "👻" : mode === "honeypot" ? "✅" : "✅";

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.ringOuter, { borderColor: ringColor }]}>
          <Text style={styles.ringEmoji} accessibilityRole="image">
            {ringEmoji}
          </Text>
        </View>

        {mode === "normal" ? (
          <>
            <Text style={styles.title}>Message Sent</Text>
            <View style={styles.scoreCard}>
              <Text style={styles.scoreValue}>+15</Text>
              <Text style={styles.scoreLabel}>Civic Score</Text>
            </View>
            <Pressable
              style={({ pressed }) => [
                styles.didMoveBtn,
                resolved && styles.didMoveDone,
                pressed && !resolved && !resolving && styles.didMovePressed,
              ]}
              onPress={handleDidMove}
              disabled={resolved || resolving || !reportId}
              accessibilityRole="button"
              accessibilityLabel="Did they move"
            >
              {resolving ? (
                <ActivityIndicator color={GREEN} size="small" />
              ) : resolved ? (
                <Text style={styles.didMoveDoneText}>They Moved — +10 pts</Text>
              ) : (
                <Text style={styles.didMoveText}>Did They Move</Text>
              )}
            </Pressable>
          </>
        ) : null}

        {mode === "ghost" ? (
          <>
            <Text style={styles.title}>Message Queued</Text>
            <Text style={styles.body}>
              Nothing went live yet. As soon as this plate is tied to a
              registered car, your roast will deliver automatically.
            </Text>
          </>
        ) : null}

        {mode === "honeypot" ? (
          <>
            <Text style={styles.titleMuted}>All clear</Text>
            <Text style={styles.honeypotHint}>
              Nothing was posted — this was a safety check.
            </Text>
            <View style={styles.fakeCard}>
              <Text style={styles.fakeLabel}>Message status</Text>
              <Text style={styles.fakeStatus}>
                {fakeStatus === "sending"
                  ? "Sending…"
                  : fakeStatus === "delivered"
                    ? "Delivered"
                    : "Read"}
              </Text>
            </View>
          </>
        ) : null}

        <View style={styles.spacer} />

        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              pressed && styles.primaryPressed,
            ]}
            onPress={goDashboard}
            accessibilityRole="button"
            accessibilityLabel="Back to Dashboard"
          >
            <Text style={styles.primaryBtnText}>Back to Dashboard</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.secondaryBtn,
              pressed && styles.secondaryPressed,
            ]}
            onPress={goReportAnother}
            accessibilityRole="button"
            accessibilityLabel="Report another"
          >
            <Text style={styles.secondaryBtnText}>Report Another</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: BG,
  },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 28,
    paddingTop: 32,
    paddingBottom: 24,
    alignItems: "center",
  },
  ringOuter: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 4,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 28,
    backgroundColor: BG,
  },
  ringEmoji: {
    fontSize: 44,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 20,
    letterSpacing: -0.3,
  },
  titleMuted: {
    color: "#E5E5E5",
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 10,
  },
  body: {
    color: "#B0B0B0",
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
    marginBottom: 28,
    maxWidth: 340,
  },
  honeypotHint: {
    color: "#888888",
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 20,
    maxWidth: 320,
  },
  scoreCard: {
    width: "100%",
    maxWidth: 320,
    backgroundColor: CARD,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    paddingVertical: 22,
    paddingHorizontal: 20,
    alignItems: "center",
    marginBottom: 24,
  },
  scoreValue: {
    color: GREEN,
    fontSize: 36,
    fontWeight: "800",
    marginBottom: 4,
  },
  scoreLabel: {
    color: "#CCCCCC",
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  didMoveBtn: {
    width: "100%",
    maxWidth: 320,
    borderWidth: 2,
    borderColor: ACCENT,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 8,
  },
  didMovePressed: {
    opacity: 0.85,
    backgroundColor: "rgba(255, 230, 0, 0.08)",
  },
  didMoveDone: {
    borderColor: GREEN,
    backgroundColor: "rgba(34, 197, 94, 0.08)",
  },
  didMoveText: {
    color: ACCENT,
    fontSize: 16,
    fontWeight: "700",
  },
  didMoveDoneText: {
    color: GREEN,
    fontSize: 16,
    fontWeight: "700",
  },
  fakeCard: {
    width: "100%",
    maxWidth: 320,
    backgroundColor: CARD,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: GREEN,
    paddingVertical: 20,
    paddingHorizontal: 18,
    marginBottom: 12,
  },
  fakeLabel: {
    color: "#888888",
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  fakeStatus: {
    color: GREEN,
    fontSize: 22,
    fontWeight: "800",
  },
  spacer: {
    flexGrow: 1,
    minHeight: 24,
  },
  actions: {
    width: "100%",
    maxWidth: 320,
    paddingTop: 8,
    gap: 12,
  },
  primaryBtn: {
    backgroundColor: ACCENT,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  primaryPressed: {
    opacity: 0.9,
  },
  primaryBtnText: {
    color: BG,
    fontSize: 17,
    fontWeight: "700",
  },
  secondaryBtn: {
    borderWidth: 2,
    borderColor: ACCENT,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    backgroundColor: "transparent",
  },
  secondaryPressed: {
    backgroundColor: "rgba(255, 230, 0, 0.08)",
  },
  secondaryBtnText: {
    color: ACCENT,
    fontSize: 17,
    fontWeight: "700",
  },
});
