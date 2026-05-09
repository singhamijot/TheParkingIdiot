import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useCallback, useState } from "react";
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
const CARD_DARK = "#141414";
const MUTED = "#9A9A9A";

type TabKey = "home" | "shame" | "inbox" | "profile";

type DashboardNav = NativeStackNavigationProp<
  RootStackParamList,
  "DashboardScreen"
>;

const TABS: { key: TabKey; label: string; emoji: string }[] = [
  { key: "home", label: "Home", emoji: "🏠" },
  { key: "shame", label: "Shame", emoji: "😳" },
  { key: "inbox", label: "Inbox", emoji: "📬" },
  { key: "profile", label: "Profile", emoji: "👤" },
];

type DashboardData = {
  name: string;
  reportsCount: number;
  messagesCount: number;
  carBrand: string | null;
  carModel: string | null;
  carPlate: string | null;
};

function normalizePlate(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export default function DashboardScreen() {
  const navigation = useNavigation<DashboardNav>();
  const [activeTab, setActiveTab] = useState<TabKey>("home");
  const [data, setData] = useState<DashboardData | null>(null);

  const loadData = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setData({
          name: "Officer",
          reportsCount: 0,
          messagesCount: 0,
          carBrand: null,
          carModel: null,
          carPlate: null,
        });
        return;
      }

      const { data: profile } = await supabase
        .from("users")
        .select("name")
        .eq("id", user.id)
        .maybeSingle();

      const name =
        (profile?.name && String(profile.name).trim()) ||
        user.email?.split("@")[0] ||
        "Officer";

      const { data: cars } = await supabase
        .from("cars")
        .select("plate, brand, model")
        .eq("user_id", user.id)
        .limit(1);

      const car = cars?.[0] ?? null;

      const { count: reportsCount } = await supabase
        .from("reports")
        .select("*", { count: "exact", head: true })
        .eq("reporter_id", user.id);

      let messagesCount = 0;
      if (car?.plate) {
        const raw = String(car.plate);
        const plates = Array.from(new Set([raw, normalizePlate(raw)]));
        const { count } = await supabase
          .from("reports")
          .select("*", { count: "exact", head: true })
          .in("target_plate", plates);
        messagesCount = count ?? 0;
      }

      setData({
        name,
        reportsCount: reportsCount ?? 0,
        messagesCount,
        carBrand: car?.brand ? String(car.brand) : null,
        carModel: car?.model ? String(car.model) : null,
        carPlate: car?.plate ? String(car.plate) : null,
      });
    } catch {
      setData({
        name: "Officer",
        reportsCount: 0,
        messagesCount: 0,
        carBrand: null,
        carModel: null,
        carPlate: null,
      });
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.greeting}>Good day, officer</Text>

        {data === null ? (
          <View style={styles.namePlaceholder}>
            <ActivityIndicator color={ACCENT} size="small" />
          </View>
        ) : (
          <Text style={styles.name}>{data.name}</Text>
        )}

        <Pressable
          style={({ pressed }) => [
            styles.heroCard,
            pressed && styles.heroCardPressed,
          ]}
          onPress={() => navigation.navigate("EnterPlateScreen")}
          accessibilityRole="button"
          accessibilityLabel="Find the Parking Idiot"
        >
          <Text style={styles.heroEmoji} accessibilityRole="image">
            🚨
          </Text>
          <Text style={styles.heroTitle}>Find the Parking Idiot</Text>
          <Text style={styles.heroSubtitle}>
            Enter plate · Verify · Roast
          </Text>
        </Pressable>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{data?.reportsCount ?? "—"}</Text>
            <Text style={styles.statLabel}>Reports</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{data?.messagesCount ?? "—"}</Text>
            <Text style={styles.statLabel}>Messages</Text>
          </View>
        </View>

        {data === null ? null : data.carPlate ? (
          <View style={styles.myCarCard}>
            <Text style={styles.myCarTitle}>My Car</Text>
            <Text style={styles.myCarLine}>
              {[data.carBrand, data.carModel].filter(Boolean).join(" ") ||
                "—"}
            </Text>
            <Text style={styles.myCarPlate}>{data.carPlate}</Text>
          </View>
        ) : (
          <Pressable
            style={({ pressed }) => [
              styles.myCarCard,
              pressed && styles.myCarCardPressed,
            ]}
            onPress={() => navigation.navigate("CarReg")}
            accessibilityRole="button"
            accessibilityLabel="Register your car"
          >
            <Text style={styles.myCarTitle}>My Car</Text>
            <Text style={styles.myCarEmpty}>
              No car registered yet — tap to add one
            </Text>
            <Text style={styles.myCarCta}>Register Car →</Text>
          </Pressable>
        )}
      </ScrollView>

      <View style={styles.tabBar}>
        {TABS.map((t) => {
          const active = activeTab === t.key;
          return (
            <Pressable
              key={t.key}
              style={({ pressed }) => [
                styles.tabItem,
                pressed && styles.tabItemPressed,
              ]}
              onPress={() => {
                setActiveTab(t.key);
                if (t.key === "shame") {
                  navigation.navigate("WallOfShameScreen");
                }
                if (t.key === "inbox") {
                  navigation.navigate("InboxScreen");
                }
                if (t.key === "profile") {
                  navigation.navigate("ProfileScreen");
                }
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={t.label}
            >
              <Text style={styles.tabEmoji}>{t.emoji}</Text>
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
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
    paddingBottom: 16,
  },
  greeting: {
    color: MUTED,
    fontSize: 16,
    fontWeight: "500",
    marginBottom: 6,
  },
  name: {
    color: "#FFFFFF",
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -0.5,
    marginBottom: 24,
  },
  namePlaceholder: {
    height: 44,
    justifyContent: "center",
    marginBottom: 24,
  },
  heroCard: {
    backgroundColor: ACCENT,
    borderRadius: 20,
    paddingVertical: 28,
    paddingHorizontal: 22,
    marginBottom: 20,
    alignItems: "center",
  },
  heroCardPressed: {
    opacity: 0.92,
  },
  heroEmoji: {
    fontSize: 52,
    lineHeight: 58,
    marginBottom: 12,
  },
  heroTitle: {
    color: BG,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    color: BG,
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
    opacity: 0.85,
  },
  statsRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: CARD_DARK,
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 16,
    minHeight: 100,
    justifyContent: "center",
  },
  statValue: {
    color: ACCENT,
    fontSize: 32,
    fontWeight: "800",
    marginBottom: 4,
  },
  statLabel: {
    color: MUTED,
    fontSize: 14,
    fontWeight: "600",
  },
  myCarCard: {
    backgroundColor: CARD_DARK,
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 18,
    marginBottom: 8,
  },
  myCarCardPressed: {
    opacity: 0.88,
  },
  myCarTitle: {
    color: MUTED,
    fontSize: 13,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  myCarLine: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 6,
  },
  myCarPlate: {
    color: ACCENT,
    fontSize: 22,
    fontWeight: "800",
    letterSpacing: 3,
  },
  myCarEmpty: {
    color: MUTED,
    fontSize: 15,
    fontWeight: "500",
    marginBottom: 10,
  },
  myCarCta: {
    color: ACCENT,
    fontSize: 15,
    fontWeight: "700",
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: CARD_DARK,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#252525",
    paddingTop: 8,
    paddingBottom: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
  },
  tabItemPressed: {
    opacity: 0.85,
  },
  tabEmoji: {
    fontSize: 22,
    marginBottom: 4,
  },
  tabLabel: {
    color: MUTED,
    fontSize: 11,
    fontWeight: "600",
  },
  tabLabelActive: {
    color: ACCENT,
  },
});
