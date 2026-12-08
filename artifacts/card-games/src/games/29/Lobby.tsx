import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { SeoHeading } from '@/src/seo/SeoHeading';
import { DEFAULT_SETTINGS, loadSettings, type AppSettings } from '@/src/storage';
import { SeoHead } from '@/src/seo/SeoHead';
import { SeoStructuredData } from '@/src/seo/SeoStructuredData';
import { createSeoMetadata } from '@/src/seo/metadata';

export function generateMetadata() {
  return createSeoMetadata('/trick/29/lobby');
}

export default function TwentyNineLobby() {
  const colors = useColors();
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    let mounted = true;
    void loadSettings().then((value) => {
      if (mounted) setSettings(value);
    });
    return () => { mounted = false; };
  }, []);

  const start = () => router.push({
    pathname: '/trick/[game]/table',
    params: {
      game: '29',
      seed: String(Date.now()),
      difficulty: settings.difficulty,
      double: String(settings.doubleRedouble29),
      lastTrick: String(settings.lastTrickPoint29),
    },
  } as never);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname="/trick/29/lobby" />
      <SeoStructuredData pathname="/trick/29/lobby" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Platform.OS === 'web' ? 34 : 20 }]} showsVerticalScrollIndicator={false}>
        <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
          <Text style={[styles.backText, { color: colors.foreground }]}>Back</Text>
        </Pressable>
        <View style={styles.titleBlock}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>FOUR PLAYERS · TWO TEAMS</Text>
          <SeoHeading style={[styles.title, { color: colors.foreground }]}>Twenty-Nine</SeoHeading>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>South and North team up against West and East. Play 8 tricks per deal.</Text>
        </View>
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.infoRow}>
            <View style={[styles.icon, { backgroundColor: colors.primary }]}><Feather name="cpu" size={16} color={colors.primaryForeground} /></View>
            <View style={styles.infoCopy}>
              <Text style={[styles.infoTitle, { color: colors.foreground }]}>Bot difficulty</Text>
              <Text style={[styles.infoSub, { color: colors.mutedForeground }]}>{settings.difficulty[0]!.toUpperCase() + settings.difficulty.slice(1)} · change in Settings</Text>
            </View>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.infoRow}>
            <View style={[styles.icon, { backgroundColor: colors.primary }]}><Feather name="layers" size={16} color={colors.primaryForeground} /></View>
            <View style={styles.infoCopy}>
              <Text style={[styles.infoTitle, { color: colors.foreground }]}>32-card deck</Text>
              <Text style={[styles.infoSub, { color: colors.mutedForeground }]}>7 through Ace · J, 9, A, and 10 score card points</Text>
            </View>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.infoRow}>
            <View style={[styles.icon, { backgroundColor: colors.primary }]}><Feather name="flag" size={16} color={colors.primaryForeground} /></View>
            <View style={styles.infoCopy}>
              <Text style={[styles.infoTitle, { color: colors.foreground }]}>Match score</Text>
              <Text style={[styles.infoSub, { color: colors.mutedForeground }]}>Contracts score game points · match ends at +6 or −6</Text>
            </View>
          </View>
        </View>
        <View style={[styles.houseRules, { borderColor: colors.border }]}>
          <Text style={[styles.houseTitle, { color: colors.foreground }]}>House rules from Settings</Text>
          <Text style={[styles.houseText, { color: colors.mutedForeground }]}>
            Double and redouble: {settings.doubleRedouble29 ? 'On' : 'Off'} · Last trick +1: {settings.lastTrickPoint29 ? 'On' : 'Off'}
          </Text>
        </View>
        <Pressable testID="start-29-game" accessibilityRole="button" accessibilityLabel="Start Twenty-Nine" onPress={start} style={({ pressed }) => [styles.start, { backgroundColor: colors.primary }, pressed && styles.pressed]}>
          <Text style={[styles.startText, { color: colors.primaryForeground }]}>Start game</Text>
          <Feather name="arrow-right" size={18} color={colors.primaryForeground} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/rules/29' as never)} style={styles.rulesLink}>
          <Feather name="book-open" size={15} color={colors.mutedForeground} />
          <Text style={[styles.rulesText, { color: colors.mutedForeground }]}>Read the rules</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 10, gap: 21 },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 9 },
  backText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  titleBlock: { gap: 7 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.6 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 30 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 19 },
  card: { borderWidth: 1, borderRadius: 17, padding: 13, gap: 12 },
  infoRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 11 },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  infoCopy: { flex: 1, gap: 4 },
  infoTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  infoSub: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 15 },
  divider: { height: 1 },
  houseRules: { borderWidth: 1, borderRadius: 14, padding: 13, gap: 5 },
  houseTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  houseText: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  start: { minHeight: 54, borderRadius: 15, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  startText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  rulesLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: -14 },
  rulesText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  pressed: { opacity: 0.82 },
});
