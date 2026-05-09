import {
  type RouteProp,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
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
import type { RootStackParamList } from "../navigation/types";

const BG = "#0A0A0A";
const ACCENT = "#FFE600";
const CARD_BG = "#141414";
const BORDER = "#252525";
const INPUT_BG = "#1C1C1C";
const MUTED = "#8E8E8E";

const PRESET_MESSAGES: { id: string; text: string }[] = [
  {
    id: "p1",
    text: "Certified parking hall-of-shame material right here.",
  },
  {
    id: "p2",
    text: "Did they get their licence from a cereal box?",
  },
  {
    id: "p3",
    text: "Bold strategy—let's see if it pays off for everyone behind you.",
  },
  {
    id: "p4",
    text: "Main character energy, zero spatial awareness.",
  },
  {
    id: "p5",
    text: "This spot called; it wants its dignity back.",
  },
  {
    id: "p6",
    text: "GPS said 'parking' but they heard 'performance art'.",
  },
  {
    id: "p7",
    text: "If inconsistency were fuel, they'd be a hybrid by now.",
  },
  {
    id: "p8",
    text: "Somewhere a driving instructor is softly weeping.",
  },
];

type SendRoute = RouteProp<RootStackParamList, "SendMessageScreen">;
type SendNav = NativeStackNavigationProp<
  RootStackParamList,
  "SendMessageScreen"
>;

function targetCarId(car: Record<string, unknown> | undefined): string | null {
  if (!car || car.id == null) return null;
  return String(car.id);
}

export default function SendMessageScreen() {
  const navigation = useNavigation<SendNav>();
  const { params } = useRoute<SendRoute>();
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(
    null,
  );
  const [customMessage, setCustomMessage] = useState("");
  const [sending, setSending] = useState(false);

  const trimmedCustom = customMessage.trim();
  const presetText =
    PRESET_MESSAGES.find((p) => p.id === selectedPresetId)?.text ?? "";
  const messageToSend = trimmedCustom || presetText;
  const canSend = messageToSend.length > 0 && !sending;

  const handleSend = async () => {
    if (!messageToSend) {
      Alert.alert(
        "Pick or write something",
        "Choose a preset roast or type your own message.",
      );
      return;
    }

    const plate = params.targetPlate?.trim();
    if (!plate) {
      Alert.alert("Missing plate", "Cannot submit without a target plate.");
      return;
    }

    setSending(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      const reporterId =
        user?.id ?? "00000000-0000-0000-0000-000000000001";

      const payload = {
        reporter_id: reporterId,
        target_plate: plate,
        target_car_id: params.isGhost
          ? null
          : targetCarId(params.targetCar),
        offence_type: params.offence.id,
        message: messageToSend,
        is_ghost: params.isGhost ?? false,
        is_honeypot: params.isHoneypot ?? false,
        resolved: false,
        wall_visible: false,
        expires_at: new Date(
          Date.now() + 2 * 60 * 60 * 1000,
        ).toISOString(),
      };

      const { data: inserted, error } = await supabase
        .from("reports")
        .insert(payload)
        .select("id")
        .single();

      if (error) throw error;

      navigation.navigate("SuccessScreen", {
        isGhost: params.isGhost,
        isHoneypot: params.isHoneypot,
        reportId: inserted?.id ?? undefined,
      });
    } catch (e: unknown) {
      const msg =
        e instanceof Error ? e.message : "Could not send. Try again.";
      Alert.alert("Error", msg);
    } finally {
      setSending(false);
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
          <Text style={styles.title}>Drop the roast</Text>
          <Text style={styles.subtitle}>
            {params.offence.emoji} {params.offence.label}
            {params.targetPlate ? ` · ${params.targetPlate}` : ""}
          </Text>

          <View style={styles.grid}>
            {PRESET_MESSAGES.map((item) => {
              const selected = selectedPresetId === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setSelectedPresetId(item.id)}
                  style={({ pressed }) => [
                    styles.card,
                    selected && styles.cardSelected,
                    pressed && styles.cardPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <Text style={styles.cardText}>{item.text}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.customLabel}>Or write your own</Text>
          <TextInput
            style={styles.input}
            value={customMessage}
            onChangeText={setCustomMessage}
            placeholder="Your sharpest line…"
            placeholderTextColor={MUTED}
            multiline
            maxLength={500}
          />
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [
              styles.sendBtn,
              (!canSend || sending) && styles.sendDisabled,
              pressed && canSend && !sending && styles.sendPressed,
            ]}
            onPress={handleSend}
            disabled={!canSend}
            accessibilityRole="button"
            accessibilityLabel="Send report"
            accessibilityState={{ busy: sending }}
          >
            {sending ? (
              <ActivityIndicator color={BG} />
            ) : (
              <Text
                style={[
                  styles.sendText,
                  !canSend && styles.sendTextDisabled,
                ]}
              >
                Send
              </Text>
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
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.3,
    marginBottom: 8,
  },
  subtitle: {
    color: "#B0B0B0",
    fontSize: 15,
    marginBottom: 20,
    lineHeight: 22,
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
    padding: 12,
    minHeight: 120,
    justifyContent: "center",
  },
  cardPressed: {
    opacity: 0.92,
  },
  cardSelected: {
    borderColor: ACCENT,
  },
  cardText: {
    color: "#E8E8E8",
    fontSize: 13,
    fontWeight: "600",
    lineHeight: 18,
  },
  customLabel: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
    marginTop: 8,
    marginBottom: 8,
  },
  input: {
    backgroundColor: INPUT_BG,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: "#FFFFFF",
    minHeight: 88,
    textAlignVertical: "top",
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: BORDER,
  },
  sendBtn: {
    backgroundColor: ACCENT,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  sendDisabled: {
    opacity: 0.4,
  },
  sendPressed: {
    opacity: 0.88,
  },
  sendText: {
    color: BG,
    fontSize: 17,
    fontWeight: "700",
  },
  sendTextDisabled: {
    color: BG,
  },
});
