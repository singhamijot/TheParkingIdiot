import {
  type RouteProp,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import type {
  OffenceOption,
  RootStackParamList,
} from "../navigation/types";

const BG = "#0A0A0A";
const ACCENT = "#FFE600";
const CARD_BG = "#141414";
const BORDER = "#252525";

const OFFENCES: OffenceOption[] = [
  { id: "blocked_driveway", emoji: "🚧", label: "Blocked Driveway" },
  { id: "double_parking", emoji: "📍", label: "Double Parking" },
  { id: "fire_lane", emoji: "🚒", label: "Fire Lane" },
  { id: "handicap_abuse", emoji: "♿", label: "Handicap Abuse" },
  { id: "blocking_traffic", emoji: "🚦", label: "Blocking Traffic" },
  { id: "two_spaces", emoji: "↔️", label: "Taking Two Spaces" },
  { id: "no_parking_zone", emoji: "🚫", label: "No Parking Zone" },
  {
    id: "blocking_pedestrians",
    emoji: "🚶",
    label: "Blocking Pedestrians",
  },
];

type OffenceRoute = RouteProp<RootStackParamList, "OffenceScreen">;
type OffenceNav = NativeStackNavigationProp<
  RootStackParamList,
  "OffenceScreen"
>;

export default function OffenceScreen() {
  const navigation = useNavigation<OffenceNav>();
  const { params } = useRoute<OffenceRoute>();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const handleContinue = () => {
    const offence = OFFENCES.find((o) => o.id === selectedId);
    if (!offence) return;

    navigation.navigate("SendMessageScreen", {
      offence,
      targetCar: params.targetCar,
      targetPlate: params.targetPlate,
      isGhost: params.isGhost,
      isHoneypot: params.isHoneypot,
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <StatusBar style="light" />
      <View style={styles.flex}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={() => navigation.goBack()}
            style={({ pressed }) => [
              styles.backRow,
              pressed && styles.backPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Text style={styles.backChevron}>‹</Text>
            <Text style={styles.backLabel}>Back</Text>
          </Pressable>

          <Text style={styles.title}>What Did They Do?</Text>

          <View style={styles.grid}>
            {OFFENCES.map((item) => {
              const selected = selectedId === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setSelectedId(item.id)}
                  style={({ pressed }) => [
                    styles.card,
                    selected && styles.cardSelected,
                    pressed && styles.cardPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={item.label}
                >
                  <Text style={styles.emoji}>{item.emoji}</Text>
                  <Text style={styles.cardLabel}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [
              styles.continueBtn,
              !selectedId && styles.continueDisabled,
              pressed && selectedId && styles.continuePressed,
            ]}
            onPress={handleContinue}
            disabled={!selectedId}
            accessibilityRole="button"
            accessibilityLabel="Continue"
          >
            <Text
              style={[
                styles.continueText,
                !selectedId && styles.continueTextDisabled,
              ]}
            >
              Continue
            </Text>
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
  flex: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    marginBottom: 20,
    paddingVertical: 6,
    paddingRight: 12,
  },
  backPressed: {
    opacity: 0.75,
  },
  backChevron: {
    color: ACCENT,
    fontSize: 28,
    fontWeight: "300",
    marginRight: 2,
    marginTop: -2,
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
    letterSpacing: -0.4,
    marginBottom: 20,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  card: {
    width: "48%",
    backgroundColor: CARD_BG,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: BORDER,
    paddingVertical: 16,
    paddingHorizontal: 10,
    alignItems: "center",
    minHeight: 108,
    justifyContent: "center",
  },
  cardPressed: {
    opacity: 0.92,
  },
  cardSelected: {
    borderColor: ACCENT,
  },
  emoji: {
    fontSize: 32,
    marginBottom: 8,
  },
  cardLabel: {
    color: "#E8E8E8",
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 18,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
  },
  continueBtn: {
    backgroundColor: ACCENT,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  continueDisabled: {
    opacity: 0.4,
  },
  continuePressed: {
    opacity: 0.88,
  },
  continueText: {
    color: BG,
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  continueTextDisabled: {
    color: BG,
  },
});
