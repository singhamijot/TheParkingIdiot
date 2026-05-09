import { CommonActions, useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";

import { supabase } from "@/lib/supabase";
import type { RootStackParamList } from "../navigation/types";

const BG = "#0A0A0A";
const ACCENT = "#FFE600";
const CARD = "#141414";
const BORDER = "#252525";
const MUTED = "#9A9A9A";
const RING_TRACK = "#252525";

function utcDateKeyFromIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 10);
}

/** Consecutive calendar days (UTC) with at least one report, anchored on today or yesterday. */
function computeReportingStreak(createdAts: string[]): number {
  const keys = new Set<string>();
  for (const iso of createdAts) {
    const k = utcDateKeyFromIso(iso);
    if (k) keys.add(k);
  }
  if (keys.size === 0) return 0;

  const sorted = [...keys].sort((a, b) => b.localeCompare(a));
  const mostRecent = sorted[0];
  const today = utcDateKeyFromIso(new Date().toISOString());
  const y = new Date();
  y.setUTCDate(y.getUTCDate() - 1);
  const yesterday = y.toISOString().slice(0, 10);

  if (mostRecent !== today && mostRecent !== yesterday) return 0;

  let streak = 0;
  const check = new Date(`${mostRecent}T12:00:00.000Z`);
  for (;;) {
    const key = check.toISOString().slice(0, 10);
    if (keys.has(key)) {
      streak++;
      check.setUTCDate(check.getUTCDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function CivicScoreRing({
  score,
  size = 176,
}: {
  score: number;
  size?: number;
}) {
  const stroke = 12;
  const r = (size - stroke) / 2;
  const cx = size / 2;
  const cy = size / 2;
  const circumference = 2 * Math.PI * r;
  const safeScore = Number.isFinite(score) ? Math.max(0, score) : 0;
  const cap = Math.max(100, Math.ceil(safeScore / 100) * 100);
  const pct = Math.min(1, cap === 0 ? 0 : safeScore / cap);
  const offset = circumference * (1 - pct);

  return (
    <View
      style={{
        width: size,
        height: size,
        position: "relative",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Svg width={size} height={size} style={StyleSheet.absoluteFillObject}>
        <Circle
          cx={cx}
          cy={cy}
          r={r}
          stroke={RING_TRACK}
          strokeWidth={stroke}
          fill="none"
        />
        <Circle
          cx={cx}
          cy={cy}
          r={r}
          stroke={ACCENT}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform={`rotate(-90, ${cx}, ${cy})`}
        />
      </Svg>
      <View style={styles.ringCenter} pointerEvents="none">
        <Text style={styles.ringScore}>{Math.round(safeScore)}</Text>
        <Text style={styles.ringLabel}>Civic score</Text>
      </View>
    </View>
  );
}

type ProfileNav = NativeStackNavigationProp<
  RootStackParamList,
  "ProfileScreen"
>;

export default function ProfileScreen() {
  const navigation = useNavigation<ProfileNav>();
  const [name, setName] = useState<string>("");
  const [civicScore, setCivicScore] = useState(0);
  const [reportsCount, setReportsCount] = useState(0);
  const [streakDays, setStreakDays] = useState(0);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setName("Guest");
        setCivicScore(0);
        setReportsCount(0);
        setStreakDays(0);
        return;
      }

      const emailName = user.email?.split("@")[0] ?? "Officer";

      const { data: profile, error: profileErr } = await supabase
        .from("users")
        .select("name, civic_score")
        .eq("id", user.id)
        .maybeSingle();

      if (profileErr) {
        console.warn("[Profile] users row:", profileErr);
      }

      const displayName =
        (profile?.name != null && String(profile.name).trim()) || emailName;
      setName(displayName);

      const raw = profile?.civic_score;
      const score =
        typeof raw === "number" ? raw : raw != null ? Number(raw) : 0;
      setCivicScore(Number.isNaN(score) ? 0 : score);

      const { count, error: countErr } = await supabase
        .from("reports")
        .select("*", { count: "exact", head: true })
        .eq("reporter_id", user.id);

      if (countErr) {
        console.warn("[Profile] reports count:", countErr);
        setReportsCount(0);
      } else {
        setReportsCount(count ?? 0);
      }

      const { data: datesRows, error: datesErr } = await supabase
        .from("reports")
        .select("created_at")
        .eq("reporter_id", user.id)
        .limit(2000);

      if (datesErr) {
        console.warn("[Profile] reports dates:", datesErr);
        setStreakDays(0);
      } else {
        const isos = (datesRows ?? [])
          .map((row) => String((row as { created_at?: string }).created_at ?? ""))
          .filter(Boolean);
        setStreakDays(computeReportingStreak(isos));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile]),
  );

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: "Splash" }],
        }),
      );
    } catch (e: unknown) {
      Alert.alert(
        "Sign out failed",
        e instanceof Error ? e.message : "Try again.",
      );
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={styles.backChevron}>‹</Text>
          <Text style={styles.backLabel}>Back</Text>
        </Pressable>

        <Text style={styles.screenTitle}>Profile</Text>

        {loading ? (
          <View style={styles.loadingBlock}>
            <ActivityIndicator color={ACCENT} size="large" />
          </View>
        ) : (
          <>
            <Text style={styles.name}>{name}</Text>

            <View style={styles.ringWrap}>
              <CivicScoreRing score={civicScore} />
            </View>

            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{reportsCount}</Text>
                <Text style={styles.statLabel}>Reports</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statValue}>{streakDays}</Text>
                <Text style={styles.statLabel}>Streak days</Text>
              </View>
            </View>
          </>
        )}

        <Pressable
          onPress={handleSignOut}
          disabled={signingOut}
          style={({ pressed }) => [
            styles.signOut,
            (pressed || signingOut) && styles.signOutPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
        >
          {signingOut ? (
            <ActivityIndicator color="#FF6B6B" />
          ) : (
            <Text style={styles.signOutText}>Sign Out</Text>
          )}
        </Pressable>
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
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 32,
  },
  back: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginBottom: 8,
    paddingVertical: 4,
  },
  backPressed: {
    opacity: 0.75,
  },
  backChevron: {
    color: ACCENT,
    fontSize: 28,
    fontWeight: "300",
    marginRight: 2,
  },
  backLabel: {
    color: ACCENT,
    fontSize: 17,
    fontWeight: "600",
  },
  screenTitle: {
    color: MUTED,
    fontSize: 14,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  loadingBlock: {
    paddingVertical: 48,
    alignItems: "center",
  },
  name: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: -0.4,
    marginBottom: 24,
  },
  ringWrap: {
    alignItems: "center",
    marginBottom: 28,
  },
  ringCenter: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
  },
  ringScore: {
    color: ACCENT,
    fontSize: 40,
    fontWeight: "800",
    letterSpacing: -1,
  },
  ringLabel: {
    color: MUTED,
    fontSize: 13,
    fontWeight: "600",
    marginTop: 2,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 28,
  },
  statCard: {
    flex: 1,
    backgroundColor: CARD,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: BORDER,
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  statValue: {
    color: ACCENT,
    fontSize: 32,
    fontWeight: "800",
    marginBottom: 4,
  },
  statLabel: {
    color: MUTED,
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
  signOut: {
    borderWidth: 2,
    borderColor: "#E74C3C",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
  },
  signOutPressed: {
    opacity: 0.85,
  },
  signOutText: {
    color: "#E74C3C",
    fontSize: 16,
    fontWeight: "800",
  },
});
