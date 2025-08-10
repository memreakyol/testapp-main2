// app/auth/selectCountry.tsx — Modal sheet + auto-focus + cancel
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Modal, View, Text, TouchableOpacity, FlatList, ActivityIndicator,
  TextInput, StyleSheet, KeyboardAvoidingView, Platform, Pressable, Animated
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Country, getCountries } from "@/lib/countries";

export default function SelectCountryScreen() {
  const { returnTo = "/auth/phone" } = useLocalSearchParams<{ returnTo?: string }>();

  const [open, setOpen] = useState(true);
  const [countries, setCountries] = useState<Country[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const inputRef = useRef<TextInput>(null);

  // smooth açılış animasyonu
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(slide, { toValue: open ? 1 : 0, duration: 240, useNativeDriver: true }).start();
  }, [open]);

  // veri yükle + girişte odak
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setLoading(true);
        const list = await getCountries();
        if (!alive) return;
        setCountries(list);
      } finally {
        if (alive) {
          setLoading(false);
          // iOS’te klavye için küçük gecikme iyi sonuç veriyor
          setTimeout(() => inputRef.current?.focus(), 60);
        }
      }
    })();
    return () => { alive = false; };
  }, []);

  // filtre
  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return countries;
    const strip = (v: string) => v.toLowerCase().replace(/[^\d+a-z ]/g, "");
    return countries.filter(c =>
      c.name.toLowerCase().includes(s) ||
      c.code.toLowerCase().includes(s) ||
      strip(c.phone_code || "").includes(strip(s))
    );
  }, [countries, q]);

  const onCancel = () => {
    setOpen(false);
    router.back();
  };

  const onPick = (c: Country) => {
    setOpen(false);
    router.replace({
      pathname: String(returnTo),
      params: {
        preselect: c.code,
        preselect_code: c.phone_code,
        preselect_flag: c.flag ?? "🌍",
      },
    } as any);
  };

  const translateY = slide.interpolate({ inputRange: [0, 1], outputRange: [40, 0] });
  const opacity = slide.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  const Row = ({ item }: { item: Country }) => (
    <Pressable
      onPress={() => onPick(item)}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: pressed ? "#F4F4F5" : "#FFF" }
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
      visible={open}
      onRequestClose={onCancel}
      presentationStyle="pageSheet"
    >
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <SafeAreaView style={{ flex: 1, backgroundColor: "#FFF" }}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Country / Region</Text>
            <TouchableOpacity onPress={onCancel}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
          </View>

          {/* Search + List (animated container) */}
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
                <ActivityIndicator />
              </View>
            ) : (
              <FlatList
                data={filtered}
                keyExtractor={(it) => String(it.id)}
                renderItem={Row}
                ItemSeparatorComponent={() => <View style={styles.sep} />}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingBottom: 16 }}
              />
            )}
          </Animated.View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: 16, paddingTop: 6, paddingBottom: 10,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
  },
  title: { fontSize: 18, fontWeight: "700", color: "#111827" },
  cancel: { fontSize: 16, color: "#2563EB", fontWeight: "500" },

  searchRow: {
    flexDirection: "row", alignItems: "center", gap: 8,
    marginHorizontal: 16, marginBottom: 8, paddingHorizontal: 12, height: 44,
    borderRadius: 12, backgroundColor: "#F3F4F6",
  },
  searchInput: { flex: 1, fontSize: 16, color: "#111827" },

  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12 },
  flag: { fontSize: 22, marginRight: 10 },
  name: { fontSize: 16, fontWeight: "600", color: "#111827" },
  code: { fontSize: 12, color: "#6B7280" },
  dial: { fontSize: 14, fontWeight: "700", color: "#111827", marginLeft: 8 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: "#E5E7EB", marginLeft: 16 },
});
