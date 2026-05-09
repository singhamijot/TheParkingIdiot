import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { supabase } from "@/lib/supabase";
import type { RootStackParamList } from "../navigation/types";

const BG = "#0A0A0A";
const ACCENT = "#FFE600";
const CARD = "#141414";
const BORDER = "#252525";
const MUTED = "#9A9A9A";

type ReportRow = {
  id: string;
  target_plate?: string | null;
  offence_type?: string | null;
  message?: string | null;
  created_at?: string | null;
  wall_visible?: boolean | null;
  expires_at?: string | null;
};

const OFFENCE_FILTERS: { id: string; label: string }[] = [
  { id: "all", label: "All" },
  { id: "blocked_driveway", label: "Blocked Driveway" },
  { id: "double_parking", label: "Double Parking" },
  { id: "fire_lane", label: "Fire Lane" },
  { id: "handicap_abuse", label: "Handicap Abuse" },
  { id: "blocking_traffic", label: "Blocking Traffic" },
  { id: "two_spaces", label: "Two Spaces" },
  { id: "no_parking_zone", label: "No Parking Zone" },
  { id: "blocking_pedestrians", label: "Blocking Pedestrians" },
];

const offenceLabel = (id: string | null | undefined) =>
  OFFENCE_FILTERS.find((o) => o.id === id)?.label ?? id ?? "Unknown";

type WallNav = NativeStackNavigationProp<
  RootStackParamList,
  "WallOfShameScreen"
>;

function mergeReportsById(
  a: ReportRow[] | null,
  b: ReportRow[] | null,
): ReportRow[] {
  const map = new Map<string, ReportRow>();
  for (const row of a ?? []) {
    if (row?.id) map.set(row.id, row);
  }
  for (const row of b ?? []) {
    if (row?.id) map.set(row.id, row);
  }
  return Array.from(map.values()).sort((x, y) => {
    const tx = x.created_at ? new Date(x.created_at).getTime() : 0;
    const ty = y.created_at ? new Date(y.created_at).getTime() : 0;
    return ty - tx;
  });
}

function formatTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

export default function WallOfShameScreen() {
  const navigation = useNavigation<WallNav>();
  const [filter, setFilter] = useState("all");
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const nowIso = new Date().toISOString();

      const [{ data: visibleRows, error: errVisible }, { data: expiredRows, error: errExpired }] =
        await Promise.all([
          supabase.from("reports").select("*").eq("wall_visible", true),
          supabase.from("reports").select("*").lt("expires_at", nowIso),
        ]);

      if (errVisible) throw errVisible;
      if (errExpired) throw errExpired;

      const merged = mergeReportsById(
        (visibleRows ?? []) as ReportRow[],
        (expiredRows ?? []) as ReportRow[],
      );
      setRows(merged);
    } catch (e: unknown) {
      setRows([]);
      setError(e instanceof Error ? e.message : "Could not load the wall.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const filtered = useMemo(() => {
    if (filter === "all") return rows;
    return rows.filter((r) => r.offence_type === filter);
  }, [rows, filter]);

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
        <Text style={styles.title}>Wall of Shame</Text>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterRow}
      >
        {OFFENCE_FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <Pressable
              key={f.id}
              onPress={() => setFilter(f.id)}
              style={({ pressed }) => [
                styles.filterChip,
                active && styles.filterChipActive,
                pressed && styles.filterChipPressed,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text
                style={[styles.filterText, active && styles.filterTextActive]}
              >
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={ACCENT} size="large" />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={styles.errorText}>{error}</Text>
          <Pressable onPress={fetchReports} style={styles.retry}>
            <Text style={styles.retryText}>Retry</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          {filtered.length === 0 ? (
            <Text style={styles.empty}>Nothing on the wall yet.</Text>
          ) : (
            filtered.map((r) => (
              <View key={r.id} style={styles.card}>
                <Text style={styles.plate}>{r.target_plate ?? "—"}</Text>
                <Text style={styles.offence}>
                  {offenceLabel(r.offence_type ?? undefined)}
                </Text>
                <Text style={styles.message}>{r.message ?? ""}</Text>
                <Text style={styles.time}>{formatTime(r.created_at)}</Text>
              </View>
            ))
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
    paddingBottom: 8,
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
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  filterChip: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: BORDER,
    backgroundColor: CARD,
  },
  filterChipActive: {
    borderColor: ACCENT,
    backgroundColor: "rgba(255, 230, 0, 0.12)",
  },
  filterChipPressed: {
    opacity: 0.9,
  },
  filterText: {
    color: MUTED,
    fontSize: 13,
    fontWeight: "600",
  },
  filterTextActive: {
    color: ACCENT,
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
  plate: {
    color: ACCENT,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 6,
  },
  offence: {
    color: "#E8E8E8",
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 10,
  },
  message: {
    color: "#CCCCCC",
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 10,
  },
  time: {
    color: MUTED,
    fontSize: 13,
    fontWeight: "500",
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
  },
});
