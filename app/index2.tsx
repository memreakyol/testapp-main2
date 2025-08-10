// app/index2.tsx
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';

export default function Index2() {
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Index2 — Smoke Test</Text>
      <TouchableOpacity
        style={styles.btn}
        onPress={() => router.push('/auth/phone')}
      >
        <Text style={styles.btnText}>Go to /auth/phone</Text>
      </TouchableOpacity>

      {/* Debug: bu yazıyı görüyorsan render oldu */}
      <Text style={styles.note}>If you can see this, router/render is OK.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFCC02' },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 16, color: '#2D2D2D' },
  btn: { backgroundColor: '#2D2D2D', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12 },
  btnText: { color: '#fff', fontWeight: '700' },
  note: { marginTop: 12, color: '#2D2D2D' },
});
