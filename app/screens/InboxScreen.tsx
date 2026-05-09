import { useFocusEffect, useNavigation } from "@react-navigation/native";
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
import { SafeAreaView } from "react-native-safe-area-context";

import { supabase, updateCivicScore } from "@/lib/supabase";
import type { RootStackParamList } from "../navigation/types";

const BG = "#0A0A0A";
const ACCENT = "#FFE600";
const CARD = "#141414";
const BORDER = "#252525";
const MUTED = "#9A9A9A";
const GREEN = "#2ECC71";
const RED = "#E74C3C";

const ORANGE = "#F39C12";

const OFFENCE_LABELS: { id: string; label: string }[] = [
  { id: "blocked_driveway", label: "Blocked Driveway" },
  { id: "double_parking", label: "Double Parking" },
  { id: "fire_lane", label: "Fire Lane" },
  { id: "handicap_abuse", label: "Handicap Abuse" },
  { id: "blocking_traffic", label: "Blocking Traffic" },
  { id: "two_spaces", label: "Taking Two Spaces" },
  { id: "no_parking_zone", label: "No Parking Zone" },
  { id: "blocking_pedestrians", label: "Blocking Pedestrians" },
];

function normalizePlate(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function offenceLabel(id: string | null | undefined) {
  return OFFENCE_LABELS.find((o) => o.id === id)?.label ?? id ?? "Unknown";
}

type ReportRow = {
  id: string;
  target_plate?: string | null;
  offence_type?: string | null;
  message?: string | null;
  created_at?: string | null;
  resolved?: boolean | null;
  disputed?: boolean | null;
  reporter_id?: string | null;
};

type InboxNav = NativeStackNavigationProp<RootStackParamList, "InboxScreen">;

export default function InboxScreen() {
  const navigation = useNavigation<InboxNav>();
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  const fetchInbox = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setRows([]);
        setError("Sign in to see reports about your car.");
        return;
      }

      const { data: cars, error: carsErr } = await supabase
        .from("cars")
        .select("plate")
        .eq("user_id", user.id);

      if (carsErr) throw carsErr;

      const plateVariants = new Set<string>();
      for (const row of cars ?? []) {
        const raw = String(row.plate ?? "").trim();
        if (!raw) continue;
        plateVariants.add(raw);
        const n = normalizePlate(raw);
        if (n) plateVariants.add(n);
      }

      const plateList = Array.from(plateVariants);
      if (plateList.length === 0) {
        setRows([]);
        return;
      }

      const { data: reports, error: repErr } = await supabase
        .from("reports")
        .select("*")
        .in("target_plate", plateList)
        .order("created_at", { ascending: false });

      if (repErr) throw repErr;
      setRows((reports ?? []) as ReportRow[]);
    } catch (e: unknown) {
      setRows([]);
      setError(e instanceof Error ? e.message : "Could not load inbox.");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchInbox();
    }, [fetchInbox]),
  );

  const handleMovedIt = async (report: ReportRow) => {
    if (report.resolved || actingId) return;
    setActingId(report.id);
    try {
      const { data, error: updErr } = await supabase
        .from("reports")
        .update({ resolved: true })
        .eq("id", report.id)
        .eq("resolved", false)
        .select("id")
        .maybeSingle();

      if (updErr) throw updErr;

      if (data && report.reporter_id) {
        try {
          await updateCivicScore(report.reporter_id, 10);
        } catch (scoreErr) {
          console.warn("[Inbox] civic score update failed:", scoreErr);
          Alert.alert(
            "Partial update",
            "Marked as resolved, but could not update the reporter's civic score.",
          );
        }
      }

      setRows((prev) =>
        prev.map((r) =>
          r.id === report.id ? { ...r, resolved: true } : r,
        ),
      );
    } catch (e: unknown) {
      Alert.alert(
        "Error",
        e instanceof Error ? e.message : "Could not update report.",
      );
    } finally {
      setActingId(null);
    }
  };

  const handleDispute = (report: ReportRow) => {
    if (report.resolved || report.disputed || actingId) return;
    Alert.alert(
      "Dispute this report?",
      "This marks the report as incorrect. Use this if the plate was misread or the car had already moved.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Dispute",
          style: "destructive",
          onPress: async () => {
            setActingId(report.id);
            try {
              const { error } = await supabase
                .from("reports")
                .update({ disputed: true })
                .eq("id", report.id);
              if (error) throw error;
              setRows((prev) =>
                prev.map((r) =>
                  r.id === report.id ? { ...r, disputed: true } : r,
                ),
              );
            } catch (e: unknown) {
              Alert.alert(
                "Error",
                e instanceof Error ? e.message : "Could not dispute report.",
              );
            } finally {
              setActingId(null);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={styles.backChevron}>‹</Text>
          <Text style={styles.backLabel}>Back</Text>
        </Pressable>
        <Text style={styles.title}>Inbox</Text>
        <Text style={styles.subtitle}>Reports about your plate</Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={ACCENT} size="large" />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={fetchInbox} style={styles.retry}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {rows.length === 0 ? (
            <Text style={styles.empty}>
              No reports yet. When someone messages your registered plate, it
              shows up here.
            </Text>
          ) : (
            rows.map((r) => {
              const busy = actingId === r.id;
              const resolved = Boolean(r.resolved);
              const disputed = Boolean(r.disputed);
              const locked = resolved || disputed;
              return (
                <View key={r.id} style={styles.card}>
                  {resolved ? (
                    <Text style={styles.resolvedBadge}>Resolved</Text>
                  ) : null}
                  {disputed ? (
                    <Text style={styles.disputedBadge}>Disputed</Text>
                  ) : null}
                  <Text style={styles.offence}>
                    {offenceLabel(r.offence_type ?? undefined)}
                  </Text>
                  <Text style={styles.message}>{r.message ?? ""}</Text>
                  <View style={styles.actions}>
                    <Pressable
                      onPress={() => handleMovedIt(r)}
                      disabled={locked || busy}
                      style={({ pressed }) => [
                        styles.btnGreen,
                        (locked || busy) && styles.btnDisabled,
                        pressed && !locked && !busy && styles.btnPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="I've moved it"
                    >
                      {busy ? (
                        <ActivityIndicator color="#042" size="small" />
                      ) : (
                        <Text style={styles.btnGreenText}>
                          {"I've Moved It"}
                        </Text>
                      )}
                    </Pressable>
                    <Pressable
                      onPress={() => handleDispute(r)}
                      disabled={locked || busy}
                      style={({ pressed }) => [
                        styles.btnRed,
                        (locked || busy) && styles.btnDisabled,
                        pressed && !locked && !busy && styles.btnPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Dispute"
                    >
                      {busy ? (
                        <ActivityIndicator color={RED} size="small" />
                      ) : (
                        <Text style={styles.btnRedText}>Dispute</Text>
                      )}
                    </Pressable>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: BG,
  },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 12,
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
  title: {
    color: "#FFFFFF",
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  subtitle: {
    color: MUTED,
    fontSize: 14,
    fontWeight: "600",
    marginTop: 4,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 12,
  },
  card: {
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 16,
    marginBottom: 4,
  },
  resolvedBadge: {
    alignSelf: "flex-start",
    color: GREEN,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  disputedBadge: {
    alignSelf: "flex-start",
    color: ORANGE,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  offence: {
    color: ACCENT,
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 10,
  },
  message: {
    color: "#E8E8E8",
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 14,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
  },
  btnGreen: {
    flex: 1,
    backgroundColor: GREEN,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
  },
  btnGreenText: {
    color: "#042",
    fontSize: 15,
    fontWeight: "800",
  },
  btnRed: {
    flex: 1,
    backgroundColor: "transparent",
    borderRadius: 12,
    borderWidth: 2,
    borderColor: RED,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  btnRedText: {
    color: RED,
    fontSize: 15,
    fontWeight: "800",
  },
  btnDisabled: {
    opacity: 0.45,
  },
  btnPressed: {
    opacity: 0.88,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  errorText: {
    color: "#FF6B6B",
    fontSize: 15,
    textAlign: "center",
    marginBottom: 12,
  },
  retry: {
    borderWidth: 1,
    borderColor: ACCENT,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 12,
  },
  retryText: {
    color: ACCENT,
    fontWeight: "700",
  },
  empty: {
    color: MUTED,
    fontSize: 16,
    textAlign: "center",
    marginTop: 32,
    lineHeight: 22,
  },
});
