import {
  type RouteProp,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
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
import type { CarRow, RootStackParamList } from "../navigation/types";

const BG = "#0A0A0A";
const ACCENT = "#FFE600";
const CARD_BG = "#141414";
const BORDER = "#252525";

const COLOUR_ID_TO_HEX: Record<string, string> = {
  red: "#E63946",
  blue: "#4A90D9",
  white: "#EEEEEE",
  black: "#111111",
  green: "#2D6A4F",
  orange: "#F4A261",
  silver: "#B5B5B5",
  gold: "#C9A84C",
};

const FALLBACK_DECOYS: CarRow[] = [
  {
    id: "decoy-fallback-1",
    plate: "__DECOY_1__",
    brand: "Honda",
    model: "Civic",
    colour: "blue",
  },
  {
    id: "decoy-fallback-2",
    plate: "__DECOY_2__",
    brand: "Ford",
    model: "F-150",
    colour: "silver",
  },
];

type VerifyRoute = RouteProp<RootStackParamList, "VerifyScreen">;
type VerifyNav = NativeStackNavigationProp<RootStackParamList, "VerifyScreen">;

function carKey(car: CarRow): string {
  if (car.id != null) return String(car.id);
  return String(car.plate ?? "");
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function colourHexFromCar(car: CarRow): string {
  const raw = car.colour ?? car.color ?? car.colour_hex ?? car.color_hex;
  if (typeof raw === "string") {
    const t = raw.trim();
    if (t.startsWith("#")) return t;
    const byId = COLOUR_ID_TO_HEX[t.toLowerCase()];
    if (byId) return byId;
  }
  return "#555555";
}

function brandModelLine(car: CarRow): string {
  const b = car.brand != null ? String(car.brand) : "";
  const m = car.model != null ? String(car.model) : "";
  return [b, m].filter(Boolean).join(" ") || "Unknown vehicle";
}

export default function VerifyScreen() {
  const navigation = useNavigation<VerifyNav>();
  const { params } = useRoute<VerifyRoute>();
  const { targetPlate, targetCar, isGhost } = params;

  const [options, setOptions] = useState<CarRow[]>([]);
  const [loading, setLoading] = useState(!isGhost);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [honeypotMode, setHoneypotMode] = useState(false);

  const targetKey = useMemo(
    () => (targetCar ? carKey(targetCar) : ""),
    [targetCar],
  );

  useEffect(() => {
    if (!isGhost) return;
    navigation.replace("OffenceScreen", {
      isGhost: true,
      targetPlate,
    });
  }, [isGhost, targetPlate, navigation]);

  useEffect(() => {
    if (isGhost || !targetCar) return;

    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const { data: pool, error } = await supabase
          .from("cars")
          .select("*")
          .neq("plate", targetPlate);

        if (error) throw error;

        let decoys = shuffle(pool ?? []).slice(0, 2);

        let i = 0;
        while (decoys.length < 2 && i < FALLBACK_DECOYS.length) {
          const fb = FALLBACK_DECOYS[i];
          const dup = decoys.some(
            (d) => carKey(d) === carKey(fb) || d.plate === targetPlate,
          );
          if (!dup) decoys = [...decoys, fb];
          i++;
        }

        const merged = shuffle([targetCar, ...decoys]);
        if (!cancelled) {
          setOptions(merged);
        }
      } catch {
        if (!cancelled) {
          setOptions(shuffle([targetCar, ...FALLBACK_DECOYS.slice(0, 2)]));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isGhost, targetCar, targetPlate]);

  const onSelectCar = useCallback(
    (car: CarRow) => {
      const key = carKey(car);
      if (honeypotMode) {
        setSelectedKey(key);
        return;
      }
      if (key === targetKey) {
        setSelectedKey(key);
        return;
      }
      setWrongAttempts((w) => {
        const next = w + 1;
        if (next >= 3) {
          setHoneypotMode(true);
          setSelectedKey(null);
        }
        return next;
      });
    },
    [honeypotMode, targetKey],
  );

  const canConfirm = honeypotMode
    ? selectedKey != null
    : selectedKey === targetKey && targetKey !== "";

  const handleConfirm = () => {
    if (!targetCar || !canConfirm) return;
    navigation.navigate("OffenceScreen", {
      targetCar,
      targetPlate,
      isGhost: false,
      isHoneypot: honeypotMode,
    });
  };

  if (isGhost) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <StatusBar style="light" />
        <View style={styles.loadingBox}>
          <ActivityIndicator color={ACCENT} />
        </View>
      </SafeAreaView>
    );
  }

  if (!targetCar) {
    return (
      <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
        <StatusBar style="light" />
        <View style={styles.loadingBox}>
          <Text style={styles.errorText}>Missing car data.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Pick the right car</Text>
        <Text style={styles.subtitle}>
          Plate {targetPlate} — tap the vehicle that matches this registration.
        </Text>

        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color={ACCENT} size="large" />
          </View>
        ) : (
          <View style={styles.cards}>
            {options.map((car) => {
              const key = carKey(car);
              const selected = selectedKey === key;
              const hex = colourHexFromCar(car);
              return (
                <Pressable
                  key={key}
                  onPress={() => onSelectCar(car)}
                  style={({ pressed }) => [
                    styles.card,
                    pressed && styles.cardPressed,
                    selected && styles.cardSelected,
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                >
                  <View
                    style={[
                      styles.swatch,
                      { backgroundColor: hex },
                      hex === "#EEEEEE" || hex === "#B5B5B5"
                        ? styles.swatchLightBorder
                        : null,
                    ]}
                  />
                  <View style={styles.cardBody}>
                    <Text style={styles.brandModel}>{brandModelLine(car)}</Text>
                  </View>
                  <View style={styles.radioOuter}>
                    {selected ? <View style={styles.radioInner} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {!honeypotMode ? (
          <Text style={styles.attempts}>
            Wrong picks: {wrongAttempts} / 3
          </Text>
        ) : null}

        <Pressable
          style={({ pressed }) => [
            styles.confirmBtn,
            (!canConfirm || loading) && styles.confirmDisabled,
            pressed && canConfirm && !loading && styles.confirmPressed,
          ]}
          onPress={handleConfirm}
          disabled={!canConfirm || loading}
          accessibilityRole="button"
          accessibilityLabel="Confirm selection"
        >
          <Text
            style={[
              styles.confirmText,
              (!canConfirm || loading) && styles.confirmTextDisabled,
            ]}
          >
            Confirm
          </Text>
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
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 32,
    paddingTop: 8,
  },
  loadingBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "800",
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  subtitle: {
    color: "#B0B0B0",
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 16,
  },
  cards: {
    gap: 12,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: CARD_BG,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    paddingVertical: 14,
    paddingHorizontal: 14,
    gap: 14,
  },
  cardPressed: {
    opacity: 0.92,
  },
  cardSelected: {
    borderColor: ACCENT,
    borderWidth: 2,
  },
  swatch: {
    width: 48,
    height: 36,
    borderRadius: 8,
  },
  swatchLightBorder: {
    borderWidth: 1,
    borderColor: "#666666",
  },
  cardBody: {
    flex: 1,
  },
  brandModel: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },
  radioOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: ACCENT,
    alignItems: "center",
    justifyContent: "center",
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: ACCENT,
  },
  attempts: {
    color: "#888888",
    fontSize: 13,
    marginTop: 16,
    marginBottom: 16,
  },
  confirmBtn: {
    marginTop: 8,
    backgroundColor: ACCENT,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  confirmDisabled: {
    opacity: 0.4,
  },
  confirmPressed: {
    opacity: 0.88,
  },
  confirmText: {
    color: BG,
    fontSize: 17,
    fontWeight: "700",
  },
  confirmTextDisabled: {
    color: BG,
  },
  errorText: {
    color: "#FF6B6B",
    fontSize: 16,
  },
});
