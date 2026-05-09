import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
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

const CAR_COLOURS: { id: string; hex: string; ringContrastBorder?: string }[] =
  [
    { id: "red", hex: "#E63946" },
    { id: "blue", hex: "#4A90D9" },
    { id: "white", hex: "#EEEEEE", ringContrastBorder: "#555555" },
    { id: "black", hex: "#111111", ringContrastBorder: "#333333" },
    { id: "green", hex: "#2D6A4F" },
    { id: "orange", hex: "#F4A261" },
    { id: "silver", hex: "#B5B5B5", ringContrastBorder: "#666666" },
    { id: "gold", hex: "#C9A84C" },
  ];

const BRANDS = [
  "Toyota",
  "Honda",
  "Ford",
  "Chevrolet",
  "BMW",
  "Mercedes",
  "Nissan",
  "Hyundai",
  "Kia",
  "Mazda",
] as const;

type CarRegNav = NativeStackNavigationProp<RootStackParamList, "CarReg">;

function uppercasePlate(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export default function CarRegScreen() {
  const navigation = useNavigation<CarRegNav>();
  const [selectedColourId, setSelectedColourId] = useState<string | null>(null);
  const [brand, setBrand] = useState<string | null>(null);
  const [model, setModel] = useState("");
  const [plate, setPlate] = useState("");
  const [brandPickerOpen, setBrandPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!selectedColourId) {
      Alert.alert("Missing colour", "Please pick a colour for your car.");
      return;
    }
    if (!brand) {
      Alert.alert("Missing brand", "Please select your car brand.");
      return;
    }
    if (!model.trim()) {
      Alert.alert("Missing model", "Please enter your car model (e.g. Civic).");
      return;
    }
    if (!plate) {
      Alert.alert("Missing plate", "Please enter your licence plate number.");
      return;
    }

    setSaving(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        Alert.alert("Not signed in", "Please sign in before saving your car.");
        return;
      }

      const { error } = await supabase.from("cars").insert({
        user_id: session.user.id,
        plate,
        brand,
        model: model.trim(),
        colour: selectedColourId,
      });

      if (error) throw error;

      navigation.navigate("DashboardScreen");
    } catch (e: unknown) {
      const message =
        e instanceof Error ? e.message : "Something went wrong. Try again.";
      Alert.alert("Error saving car", message);
    } finally {
      setSaving(false);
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
          <Text style={styles.sectionLabel}>Car colour</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.colourRow}
          >
            {CAR_COLOURS.map((c) => {
              const selected = selectedColourId === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => setSelectedColourId(c.id)}
                  style={styles.swatchHit}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${c.id} car colour`}
                >
                  <View
                    style={[
                      styles.swatchRing,
                      selected && styles.swatchRingSelected,
                    ]}
                  >
                    <View
                      style={[
                        styles.swatchFill,
                        { backgroundColor: c.hex },
                        !selected && c.ringContrastBorder
                          ? {
                              borderWidth: 1,
                              borderColor: c.ringContrastBorder,
                            }
                          : null,
                      ]}
                    />
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.field}>
            <Text style={styles.label}>Car brand</Text>
            <Pressable
              onPress={() => setBrandPickerOpen(true)}
              style={({ pressed }) => [
                styles.dropdownField,
                pressed && styles.dropdownFieldPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Select car brand"
            >
              <Text
                style={[
                  styles.dropdownText,
                  !brand && styles.dropdownPlaceholder,
                ]}
              >
                {brand ?? "Choose a brand"}
              </Text>
              <Text style={styles.dropdownChevron}>▼</Text>
            </Pressable>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Model</Text>
            <TextInput
              style={styles.input}
              value={model}
              onChangeText={setModel}
              placeholder="e.g. Civic"
              placeholderTextColor={MUTED}
              autoCorrect={false}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>Licence plate</Text>
            <TextInput
              style={[styles.input, styles.plateInput]}
              value={plate}
              onChangeText={(t) => setPlate(uppercasePlate(t))}
              placeholder="ABC 1234"
              placeholderTextColor={MUTED}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={12}
            />
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [
              styles.saveBtn,
              (pressed || saving) && styles.saveBtnPressed,
              saving && styles.saveBtnDisabled,
            ]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={BG} size="small" />
            ) : (
              <Text style={styles.saveText}>Save</Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={brandPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setBrandPickerOpen(false)}
      >
        <View style={styles.modalRoot}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setBrandPickerOpen(false)}
            accessibilityLabel="Close brand picker"
          />
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Car brand</Text>
            <ScrollView
              style={styles.modalList}
              keyboardShouldPersistTaps="handled"
            >
              {BRANDS.map((b) => (
                <Pressable
                  key={b}
                  onPress={() => {
                    setBrand(b);
                    setBrandPickerOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.modalRow,
                    brand === b && styles.modalRowActive,
                    pressed && styles.modalRowPressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.modalRowText,
                      brand === b && styles.modalRowTextActive,
                    ]}
                  >
                    {b}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const SWATCH = 40;
const RING_PADDING = 3;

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
    paddingTop: 8,
    paddingBottom: 16,
  },
  sectionLabel: {
    color: "#E8E8E8",
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 12,
  },
  colourRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 8,
    paddingRight: 8,
  },
  swatchHit: {
    paddingVertical: 4,
  },
  swatchRing: {
    width: SWATCH + RING_PADDING * 2,
    height: SWATCH + RING_PADDING * 2,
    borderRadius: (SWATCH + RING_PADDING * 2) / 2,
    padding: RING_PADDING,
    alignItems: "center",
    justifyContent: "center",
  },
  swatchRingSelected: {
    borderWidth: 3,
    borderColor: ACCENT,
  },
  swatchFill: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
  },
  field: {
    marginTop: 20,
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
  plateInput: {
    fontSize: 28,
    fontWeight: "700",
    letterSpacing: 4,
    paddingVertical: 16,
  },
  dropdownField: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: INPUT_BG,
    borderWidth: 1,
    borderColor: INPUT_BORDER,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  dropdownFieldPressed: {
    opacity: 0.92,
  },
  dropdownText: {
    fontSize: 16,
    color: "#FFFFFF",
    flex: 1,
  },
  dropdownPlaceholder: {
    color: MUTED,
  },
  dropdownChevron: {
    color: MUTED,
    fontSize: 12,
    marginLeft: 8,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
  },
  saveBtn: {
    backgroundColor: ACCENT,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnPressed: {
    opacity: 0.88,
  },
  saveBtnDisabled: {
    opacity: 0.75,
  },
  saveText: {
    color: BG,
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  modalRoot: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  modalSheet: {
    backgroundColor: INPUT_BG,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: INPUT_BORDER,
    maxHeight: "55%",
    overflow: "hidden",
    zIndex: 1,
    elevation: 8,
  },
  modalTitle: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: INPUT_BORDER,
  },
  modalList: {
    maxHeight: 320,
  },
  modalRow: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: INPUT_BORDER,
  },
  modalRowPressed: {
    backgroundColor: "rgba(255, 230, 0, 0.08)",
  },
  modalRowActive: {
    backgroundColor: "rgba(255, 230, 0, 0.12)",
  },
  modalRowText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "500",
  },
  modalRowTextActive: {
    color: ACCENT,
    fontWeight: "700",
  },
});
