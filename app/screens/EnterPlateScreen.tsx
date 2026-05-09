import {
    BebasNeue_400Regular,
    useFonts,
} from "@expo-google-fonts/bebas-neue";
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
import type { CarRow, RootStackParamList } from "../navigation/types";

const BG = "#0A0A0A";
const ACCENT = "#FFE600";
const INPUT_BG = "#1C1C1C";
const INPUT_BORDER = "#252525";
const INFO_BLUE_BG = "#1A2D4A";
const INFO_BLUE_BORDER = "#2A4A7C";
const MUTED = "#9DB4D4";

const DEMO_PLATES = ["AB1234", "CD5678", "EF9012", "GH3456"] as const;

function normalizePlate(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function errorMessage(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (
    typeof e === "object" &&
    e !== null &&
    "message" in e &&
    (e as { message: unknown }).message != null
  ) {
    return String((e as { message: unknown }).message);
  }
  return "Something went wrong. Try again.";
}

type EnterPlateNav = NativeStackNavigationProp<
  RootStackParamList,
  "EnterPlateScreen"
>;

export default function EnterPlateScreen() {
  const navigation = useNavigation<EnterPlateNav>();
  const [fontsLoaded] = useFonts({ BebasNeue_400Regular });
  const [plate, setPlate] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    const normalized = normalizePlate(plate);
    if (!normalized) {
      Alert.alert("Enter a plate", "Type a licence plate before searching.");
      return;
    }

    setLoading(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.user) {
        const { data: ownCars, error: ownErr } = await supabase
          .from("cars")
          .select("plate")
          .eq("user_id", session.user.id);

        if (ownErr) {
          console.log(
            "[EnterPlate] Own cars query Supabase error:",
            ownErr,
          );
          throw ownErr;
        }

        const isOwnPlate = (ownCars ?? []).some(
          (row) => normalizePlate(String(row.plate ?? "")) === normalized,
        );

        if (isOwnPlate) {
          Alert.alert(
            "Cannot report",
            "You cannot report your own car.",
          );
          return;
        }
      }

      console.log("[EnterPlate] Searching plate:", plate.trim().toUpperCase());

      let carRow: Record<string, unknown> | null = null;
      try {
        const { data, error } = await supabase
          .from('cars')
          .select('*')
          .eq('plate', plate.trim().toUpperCase())
          .maybeSingle();

        console.log("[EnterPlate] Plate search result data:", data);

        if (error) {
          console.log("[EnterPlate] Plate search Supabase error:", error);
          throw error;
        }

        carRow = data;
      } catch (plateSearchErr: unknown) {
        console.log("[EnterPlate] Plate search threw:", plateSearchErr);
        Alert.alert("Search error", errorMessage(plateSearchErr));
        return;
      }

      if (carRow) {
        navigation.navigate("VerifyScreen", {
          targetPlate: normalized,
          targetCar: carRow as CarRow,
        });
      } else {
        navigation.navigate("VerifyScreen", {
          targetPlate: normalized,
          isGhost: true,
        });
      }
    } catch (e: unknown) {
      console.log("[EnterPlate] handleSearch error:", e);
      Alert.alert("Error", errorMessage(e));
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
      >
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            onPress={() => navigation.goBack()}
            disabled={loading}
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

          <Text style={styles.title}>{`Who's the Idiot?`}</Text>

          <View style={styles.plateWrap}>
            <TextInput
              style={[
                styles.plateInput,
                fontsLoaded && styles.plateInputBebas,
              ]}
              value={plate}
              onChangeText={(t) => setPlate(normalizePlate(t))}
              placeholder="PLATE"
              placeholderTextColor="#5C5C5C"
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
              textAlign="center"
              selectionColor={ACCENT}
            />
          </View>

          <View style={styles.infoCard}>
            <Text style={styles.infoIcon} accessibilityRole="image">
              💡
            </Text>
            <Text style={styles.infoText}>
              Tip: Plates are normalized to uppercase. Double-check digits vs
              letters (0 vs O) before you search — wrong plate, wrong roast.
            </Text>
          </View>

          <Text style={styles.chipsLabel}>Quick fill (demo)</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {DEMO_PLATES.map((p) => (
              <Pressable
                key={p}
                onPress={() => setPlate(p)}
                style={({ pressed }) => [
                  styles.chip,
                  pressed && styles.chipPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Use demo plate ${p}`}
              >
                <Text style={styles.chipText}>{p}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [
              styles.searchBtn,
              (pressed || loading) && styles.searchBtnPressed,
              loading && styles.searchBtnDisabled,
            ]}
            onPress={handleSearch}
            disabled={loading}
            accessibilityRole="button"
            accessibilityLabel="Search licence plate"
            accessibilityState={{ busy: loading }}
          >
            {loading ? (
              <ActivityIndicator color={BG} size="small" />
            ) : (
              <Text style={styles.searchText}>Search</Text>
            )}
          </Pressable>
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
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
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
    marginBottom: 28,
  },
  plateWrap: {
    alignItems: "center",
    marginBottom: 24,
  },
  plateInput: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: INPUT_BG,
    borderWidth: 1,
    borderColor: INPUT_BORDER,
    borderRadius: 16,
    paddingVertical: 22,
    paddingHorizontal: 16,
    fontSize: 44,
    fontWeight: "700",
    color: "#FFFFFF",
    letterSpacing: 5,
  },
  plateInputBebas: {
    fontFamily: "BebasNeue_400Regular",
    fontWeight: "400",
  },
  infoCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: INFO_BLUE_BG,
    borderWidth: 1,
    borderColor: INFO_BLUE_BORDER,
    borderRadius: 14,
    padding: 16,
    marginBottom: 24,
    gap: 12,
  },
  infoIcon: {
    fontSize: 20,
    lineHeight: 24,
  },
  infoText: {
    flex: 1,
    color: MUTED,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "500",
  },
  chipsLabel: {
    color: "#B0B0B0",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 10,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  chipsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingRight: 8,
    paddingBottom: 8,
  },
  chip: {
    backgroundColor: INPUT_BG,
    borderWidth: 1,
    borderColor: INPUT_BORDER,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 999,
  },
  chipPressed: {
    borderColor: ACCENT,
    backgroundColor: "rgba(255, 230, 0, 0.08)",
  },
  chipText: {
    color: ACCENT,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 1,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
  },
  searchBtn: {
    backgroundColor: ACCENT,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  searchBtnPressed: {
    opacity: 0.88,
  },
  searchBtnDisabled: {
    opacity: 0.75,
  },
  searchText: {
    color: BG,
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
});
