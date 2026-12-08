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
import { DEFAULT_SETTINGS, loadSettings, saveSettings, updateGameStats, type AppSettings } from '@/src/storage';
import { createSolitaireGame } from '@/src/games/solitaire/rules';
import { saveSolitaireResume } from '@/src/storage';

const ROUNDS = [1, 3, 5, 7];
const DIFFICULTIES: AppSettings['difficulty'][] = ['easy', 'medium', 'hard'];

export function generateMetadata() {
  return createSeoMetadata('/solitaire/lobby');
}

export default function SolitaireLobbyScreen() {
  const colors = useColors();
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  const update = (patch: Partial<AppSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    void saveSettings(next);
  };
  const startGame = async () => {
    const game = createSolitaireGame(Date.now(), settings.drawCount);
    await saveSolitaireResume(game);
    await updateGameStats('solitaire', { played: true });
    router.push('/solitaire/table' as never);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname="/solitaire/lobby" />
      <SeoStructuredData pathname="/solitaire/lobby" />
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: Platform.OS === 'web' ? 0 : 12, paddingBottom: Platform.OS === 'web' ? 34 : 16 }]} showsVerticalScrollIndicator={false}>
        <Pressable testID="lobby-back" accessibilityRole="button" accessibilityLabel="Back to games" onPress={() => router.back()} style={styles.back}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
          <Text style={[styles.backText, { color: colors.foreground }]}>Games</Text>
        </Pressable>
        <View style={[styles.hero, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
          <View style={[styles.heroIcon, { backgroundColor: colors.gold }]}>
            <Feather name="layers" size={28} color={colors.primaryForeground} />
          </View>
          <Text style={[styles.eyebrow, { color: colors.gold }]}>KLONDIKE</Text>
          <SeoHeading style={[styles.title, { color: colors.foreground }]}>Klondike Solitaire</SeoHeading>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>A little focus. A fresh deal. Play at your own pace.</Text>
          <View style={styles.metaRow}>
            <View style={styles.meta}><Feather name="user" size={14} color={colors.gold} /><Text style={[styles.metaText, { color: colors.foreground }]}>1 player</Text></View>
            <View style={[styles.metaDot, { backgroundColor: colors.mutedForeground }]} />
            <View style={styles.meta}><Feather name="wifi-off" size={14} color={colors.gold} /><Text style={[styles.metaText, { color: colors.foreground }]}>Offline</Text></View>
          </View>
        </View>

        <View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Draw style</Text>
          <Text style={[styles.sectionHint, { color: colors.mutedForeground }]}>Choose how many cards turn over at once.</Text>
          <View style={styles.optionRow}>
            {([1, 3] as const).map((count) => (
              <Pressable
                key={count}
                testID={`draw-${count}`}
                accessibilityRole="button"
                accessibilityLabel={`Draw ${count} cards at once`}
                accessibilityState={{ selected: settings.drawCount === count }}
                onPress={() => update({ drawCount: count })}
                style={[styles.drawOption, { borderColor: settings.drawCount === count ? colors.gold : colors.border, backgroundColor: settings.drawCount === count ? colors.feltLight : 'transparent' }]}
              >
                <View style={[styles.drawBadge, { backgroundColor: settings.drawCount === count ? colors.gold : colors.feltLight }]}>
                  <Text style={[styles.drawNumber, { color: settings.drawCount === count ? colors.primaryForeground : colors.mutedForeground }]}>{count}</Text>
                </View>
                <View style={styles.drawCopy}>
                  <Text style={[styles.drawTitle, { color: colors.foreground }]}>Draw {count}</Text>
                  <Text style={[styles.drawSub, { color: colors.mutedForeground }]}>{count === 1 ? 'Relaxed pace' : 'A sharper puzzle'}</Text>
                </View>
                {settings.drawCount === count && <Feather name="check-circle" size={18} color={colors.gold} />}
              </Pressable>
            ))}
          </View>
        </View>

        <View style={[styles.futureNote, { borderColor: colors.border }]}>
          <Feather name="sliders" size={16} color={colors.gold} />
          <Text style={[styles.futureText, { color: colors.mutedForeground }]}>
            Bot difficulty and round count are saved for the upcoming multiplayer games. Solitaire is a single-player puzzle.
          </Text>
        </View>
        <View style={styles.futureOptions}>
          <View style={styles.selectorBlock}>
            <Text style={[styles.selectorLabel, { color: colors.foreground }]}>Bot difficulty</Text>
            <View style={styles.segmentRow}>
              {DIFFICULTIES.map((level) => (
                <Pressable key={level} testID={`difficulty-${level}`} accessibilityRole="radio" accessibilityLabel={`${level} bot difficulty`} accessibilityState={{ selected: settings.difficulty === level }} onPress={() => update({ difficulty: level })} style={[styles.segment, { backgroundColor: settings.difficulty === level ? colors.gold : colors.feltLight }]}>
                  <Text style={[styles.segmentText, { color: settings.difficulty === level ? colors.primaryForeground : colors.mutedForeground }]}>{level}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={styles.selectorBlock}>
            <Text style={[styles.selectorLabel, { color: colors.foreground }]}>Rounds</Text>
            <View style={styles.segmentRow}>
              {ROUNDS.map((round) => (
                <Pressable key={round} testID={`rounds-${round}`} accessibilityRole="radio" accessibilityLabel={`${round} rounds`} accessibilityState={{ selected: settings.rounds === round }} onPress={() => update({ rounds: round })} style={[styles.segment, { backgroundColor: settings.rounds === round ? colors.gold : colors.feltLight }]}>
                  <Text style={[styles.segmentText, { color: settings.rounds === round ? colors.primaryForeground : colors.mutedForeground }]}>{round}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>

        <Pressable testID="start-solitaire" accessibilityRole="button" accessibilityLabel="Start a new Solitaire game" onPress={startGame} style={({ pressed }) => [styles.startButton, { backgroundColor: colors.gold }, pressed && styles.pressed]}>
          <Text style={[styles.startText, { color: colors.primaryForeground }]}>Start a new game</Text>
          <Feather name="arrow-up-right" size={18} color={colors.primaryForeground} />
        </Pressable>
        <Pressable testID="lobby-rules" accessibilityRole="button" accessibilityLabel="Read Solitaire rules" onPress={() => router.push('/rules/solitaire' as never)} style={styles.rulesLink} hitSlop={8}>
          <Feather name="book-open" size={15} color={colors.mutedForeground} />
          <Text style={[styles.rulesText, { color: colors.mutedForeground }]}>Read the rules</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, gap: 22 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  backText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  hero: { borderRadius: 22, borderWidth: 1, padding: 20, alignItems: 'flex-start' },
  heroIcon: { width: 56, height: 56, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginBottom: 18 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.8 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 32, marginTop: 5 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20, marginTop: 8, maxWidth: 290 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 17 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontFamily: 'Inter_500Medium', fontSize: 11 },
  metaDot: { width: 3, height: 3, borderRadius: 2 },
  sectionTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 17 },
  sectionHint: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 5 },
  optionRow: { gap: 10, marginTop: 14 },
  drawOption: { minHeight: 66, borderWidth: 1, borderRadius: 15, padding: 11, flexDirection: 'row', alignItems: 'center', gap: 12 },
  drawBadge: { width: 41, height: 41, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  drawNumber: { fontFamily: 'Inter_700Bold', fontSize: 18 },
  drawCopy: { flex: 1, gap: 3 },
  drawTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  drawSub: { fontFamily: 'Inter_400Regular', fontSize: 11 },
  futureNote: { borderWidth: 1, borderRadius: 14, padding: 13, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  futureText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 17 },
  futureOptions: { gap: 15, opacity: 0.9, marginTop: -9 },
  selectorBlock: { gap: 8 },
  selectorLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  segmentRow: { flexDirection: 'row', gap: 7 },
  segment: { minWidth: 59, minHeight: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 11 },
  segmentText: { fontFamily: 'Inter_600SemiBold', fontSize: 11, textTransform: 'capitalize' },
  startButton: { minHeight: 54, borderRadius: 16, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  startText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] },
  rulesLink: { alignSelf: 'center', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: -10 },
  rulesText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
});
