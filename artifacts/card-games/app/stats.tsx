import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { SeoHeading } from '@/src/seo/SeoHeading';
import { SeoHead } from '@/src/seo/SeoHead';
import { SeoStructuredData } from '@/src/seo/SeoStructuredData';
import { createSeoMetadata } from '@/src/seo/metadata';
import { loadStats, type GameStats } from '@/src/storage';

const TITLES: Record<string, string> = {
  solitaire: 'Solitaire',
  'teen-patti': 'Teen Patti',
  '13-patti': '13 Patti',
  '17-patti': '17 Patti',
  '7-8': '7–8',
  '3-2-5': '3–2–5',
  '29': '29',
  'dehla-pakad': 'Dehla Pakad',
};

export function generateMetadata() {
  return createSeoMetadata('/stats');
}

export default function StatsScreen() {
  const colors = useColors();
  const router = useRouter();
  const [stats, setStats] = useState<Record<string, GameStats>>({});

  useEffect(() => {
    loadStats().then(setStats);
  }, []);

  const played = Object.values(stats).reduce((sum, item) => sum + item.played, 0);
  const won = Object.values(stats).reduce((sum, item) => sum + item.won, 0);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname="/stats" />
      <SeoStructuredData pathname="/stats" />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: Platform.OS === 'web' ? 0 : 12, paddingBottom: Platform.OS === 'web' ? 34 : 16 }]}>
        <Pressable testID="stats-back" accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
          <Text style={[styles.backText, { color: colors.foreground }]}>Back</Text>
        </Pressable>
        <View>
          <Text style={[styles.eyebrow, { color: colors.gold }]}>YOUR TABLE</Text>
          <SeoHeading style={[styles.title, { color: colors.foreground }]}>Game Stats</SeoHeading>
        </View>
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
            <Feather name="play" size={16} color={colors.gold} />
            <Text style={[styles.summaryValue, { color: colors.foreground }]}>{played}</Text>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>Games played</Text>
          </View>
          <View style={[styles.summaryCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
            <Feather name="award" size={16} color={colors.gold} />
            <Text style={[styles.summaryValue, { color: colors.foreground }]}>{won}</Text>
            <Text style={[styles.summaryLabel, { color: colors.mutedForeground }]}>Games won</Text>
          </View>
        </View>
        <View style={[styles.list, { borderColor: colors.border }]}>
          {Object.keys(TITLES).map((game) => {
            const item = stats[game] ?? { played: 0, won: 0, bestScore: 0 };
            const winRate = item.played > 0 ? Math.round((item.won / item.played) * 100) : 0;
            return (
              <View key={game} style={[styles.statRow, { borderBottomColor: colors.border }]}>
                <View style={styles.statCopy}>
                  <Text style={[styles.gameName, { color: colors.foreground }]}>{TITLES[game]}</Text>
                  <Text style={[styles.gameSub, { color: colors.mutedForeground }]}>
                    {item.won} won · {winRate}% win rate
                  </Text>
                  <Text style={[styles.gameSub, { color: colors.mutedForeground }]}>
                    Best score {item.bestScore} · best streak {item.bestStreak ?? 0}
                  </Text>
                </View>
                <Text style={[styles.playedValue, { color: colors.foreground }]}>{item.played}</Text>
              </View>
            );
          })}
        </View>
        <Text style={[styles.note, { color: colors.mutedForeground }]}>Stats stay on this device and are never uploaded.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 22 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  backText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.8, marginBottom: 5 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 30 },
  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryCard: { flex: 1, minHeight: 117, borderWidth: 1, borderRadius: 17, padding: 14, justifyContent: 'space-between' },
  summaryValue: { fontFamily: 'Inter_700Bold', fontSize: 29 },
  summaryLabel: { fontFamily: 'Inter_500Medium', fontSize: 11 },
  list: { borderTopWidth: 1 },
  statRow: { minHeight: 70, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 5 },
  statCopy: { gap: 3 },
  gameName: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  gameSub: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  playedValue: { fontFamily: 'Inter_700Bold', fontSize: 17, marginRight: 5 },
  note: { textAlign: 'center', fontFamily: 'Inter_400Regular', fontSize: 11 },
});
