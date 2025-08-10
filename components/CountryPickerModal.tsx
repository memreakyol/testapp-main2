// components/CountryPickerModal.tsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Animated,
  Keyboard,
  StyleSheet,
  TextInput as RNTextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Country, getCountries } from "@/lib/countries";

type Props = {
  visible: boolean;
  onClose: () => void;
  onSelect: (c: Country) => void;
};

const CountryPickerModal: React.FC<Props> = ({ visible, onClose, onSelect }) => {
  const [q, setQ] = useState("");
  const [countries, setCountries] = useState<Country[]>([]);
  const [loading, setLoading] = useState(false);

  const inputRef = useRef<TextInput>(null);
  const slide = useRef(new Animated.Value(0)).current;

  // helper: blur any focused input (prevents iOS Done bar sticking)
  const blurAny = () => {
    try {
      // @ts-ignore - RN private API on iOS/Android
      const node = RNTextInput.State?.currentlyFocusedInput?.();
      if (node?.blur) node.blur();
    } catch {}
  };

  const safeClose = (after?: () => void) => {
    blurAny();
    Keyboard.dismiss();
    setTimeout(() => {
      after?.();
      onClose();
    }, 80);
  };

  // animate & focus
  useEffect(() => {
    Animated.timing(slide, {
      toValue: visible ? 1 : 0,
      duration: 240,
      useNativeDriver: true,
    }).start(() => {
      if (visible) setTimeout(() => inputRef.current?.focus(), 60);
      else setQ("");
    });
  }, [visible]);

  // load countries once when opened first time
  useEffect(() => {
    let alive = true;
    if (!visible || countries.length) return;
    (async () => {
      try {
        setLoading(true);
        const list = await getCountries();
        if (!alive) return;
        setCountries(list);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [visible, countries.length]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return countries;
    const norm = (v: string) => (v || "").toLowerCase().replace(/[^\da-z+ ]/g, "");
    return countries.filter((c) =>
      c.name.toLowerCase().includes(s) ||
      c.code.toLowerCase().includes(s) ||
      norm(c.phone_code).includes(norm(s))
    );
  }, [q, countries]);

  const translateY = slide.interpolate({ inputRange: [0, 1], outputRange: [40, 0] });
  const opacity = slide.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  const renderItem = ({ item }: { item: Country }) => (
    <Pressable
      onPress={() => safeClose(() => onSelect(item))}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? "#F4F4F5" : "#fff" },
      ]}
    >
      <Text style={styles.flag}>{item.flag ?? "🌍"}</Text>
      <View style={{ flex: 1 }}>
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.code}>{item.code}</Text>
      </View>
      <Text style={styles.dial}>{item.phone_code}</Text>
    </Pressable>
  );

  return (
    <Modal
      animationType="none"
      visible={visible}
      onRequestClose={() => safeClose()}
      onDismiss={() => { blurAny(); Keyboard.dismiss(); }}
      presentationStyle="overFullScreen"
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <SafeAreaView style={{ flex: 1, backgroundColor: "#fff" }}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Country / Region</Text>
            <TouchableOpacity onPress={() => safeClose()}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
          </View>

          {/* Search + List */}
          <Animated.View style={{ flex: 1, opacity, transform: [{ translateY }] }}>
            <View style={styles.searchRow}>
              <Text style={{ fontSize: 16, marginRight: 8 }}>🔎</Text>
              <TextInput
                ref={inputRef}
                value={q}
                onChangeText={setQ}
                placeholder="Search"
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                style={styles.searchInput}
              />
              {!!q && (
                <TouchableOpacity onPress={() => setQ("")}>
                  <Text style={{ fontSize: 16 }}>✖️</Text>
                </TouchableOpacity>
              )}
            </View>

            {loading ? (
              <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ color: "#6B7280" }}>Loading…</Text>
              </View>
            ) : (
              <FlatList
                data={filtered}
                keyExtractor={(it) => String(it.id)}
                renderItem={renderItem}
                ItemSeparatorComponent={() => <View style={styles.sep} />}
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 16 }}
              />
            )}
          </Animated.View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: { fontSize: 18, fontWeight: "700", color: "#111827" },
  cancel: { fontSize: 16, color: "#2563EB", fontWeight: "500" },

  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#F3F4F6",
  },
  searchInput: { flex: 1, fontSize: 16, color: "#111827" },

  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  flag: { fontSize: 22, marginRight: 10 },
  name: { fontSize: 16, fontWeight: "600", color: "#111827" },
  code: { fontSize: 12, color: "#6B7280" },
  dial: { fontSize: 14, fontWeight: "700", color: "#111827", marginLeft: 8 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: "#E5E7EB", marginLeft: 16 },
});

export default CountryPickerModal;
