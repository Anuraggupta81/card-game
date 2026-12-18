import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { SeoHeading } from '@/src/seo/SeoHeading';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type AppSettings } from '@/src/storage';
import TwentyNineLobby from '@/src/games/29/Lobby';
import DehlaPakadLobby from '@/src/games/dehla-pakad/Lobby';
import { SeoHead } from '@/src/seo/SeoHead';
import { SeoStructuredData } from '@/src/seo/SeoStructuredData';
import { createSeoMetadata } from '@/src/seo/metadata';

const GAME_NAMES: Record<string, string> = {
  '7-8': '7–8',
  '3-2-5': '3–2–5',
  '29': 'Twenty-Nine',
  'dehla-pakad': 'Dehla Pakad',
};

export function generateStaticParams() {
  return Object.keys(GAME_NAMES).map((game) => ({ game }));
}

export function generateMetadata(_request: Request | undefined, params: Record<string, string | string[]>) {
  const value = params.game;
  const game = Array.isArray(value) ? value[0] : value;
  return createSeoMetadata(`/trick/${game ?? '7-8'}/lobby`);
}

export default function TrickLobby() {
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ game?: string }>();
  const game = params.game === '3-2-5' ? '3-2-5' : '7-8';
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  const pulling = game === '7-8' ? settings.pulling78 : settings.pulling325;
  const update = (patch: Partial<AppSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    void saveSettings(next);
  };
  const choice = (label: string, selected: boolean, onPress: () => void, testID: string) => (
    <Pressable
      key={label}
      testID={testID}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.choice, { borderColor: selected ? colors.gold : colors.border, backgroundColor: selected ? colors.feltLight : 'transparent' }]}
    >
      <Text style={[styles.choiceText, { color: selected ? colors.foreground : colors.mutedForeground }]}>{label}</Text>
      {selected && <Feather name="check" size={15} color={colors.gold} />}
    </Pressable>
  );
  if (params.game === '29') return <TwentyNineLobby />;
  if (params.game === 'dehla-pakad') return <DehlaPakadLobby />;
  const start = () => router.push({
    pathname: '/trick/[game]/table',
    params: {
      game,
      seed: String(Date.now()),
      difficulty: settings.difficulty,
      rounds: String(settings.rounds),
      pulling: String(pulling),
    },
  } as never);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname={`/trick/${game}/lobby`} />
      <SeoStructuredData pathname={`/trick/${game}/lobby`} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Platform.OS === 'web' ? 34 : 18 }]} showsVerticalScrollIndicator={false}>
        <Pressable testID="trick-lobby-back" accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
          <Text style={[styles.backText, { color: colors.foreground }]}>Back</Text>
        </Pressable>
        <View style={styles.titleBlock}>
          <Text style={[styles.eyebrow, { color: colors.gold }]}>OFFLINE TRICK TABLE</Text>
          <SeoHeading style={[styles.title, { color: colors.foreground }]}>{GAME_NAMES[game]}</SeoHeading>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            {game === '7-8' ? 'Two players · 15 tricks · targets 7 and 8' : 'Three players · 10 tricks · targets 3, 2, and 5'}
          </Text>
        </View>

        <View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Bot difficulty</Text>
          <View style={styles.choiceRow}>
            {(['easy', 'medium', 'hard'] as const).map((difficulty) =>
              choice(difficulty[0]!.toUpperCase() + difficulty.slice(1), settings.difficulty === difficulty, () => update({ difficulty }), `difficulty-${difficulty}`),
            )}
          </View>
        </View>

        <View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Match length</Text>
          <View style={[styles.stepper, { borderColor: colors.border, backgroundColor: colors.feltLight }]}>
            <Pressable testID="rounds-decrease" accessibilityRole="button" accessibilityLabel="Fewer deals" onPress={() => update({ rounds: Math.max(1, settings.rounds - 1) })} style={styles.stepButton}>
              <Feather name="minus" size={18} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.roundValue, { color: colors.foreground }]}>{settings.rounds} {settings.rounds === 1 ? 'deal' : 'deals'}</Text>
            <Pressable testID="rounds-increase" accessibilityRole="button" accessibilityLabel="More deals" onPress={() => update({ rounds: Math.min(10, settings.rounds + 1) })} style={styles.stepButton}>
              <Feather name="plus" size={18} color={colors.foreground} />
            </Pressable>
          </View>
        </View>

        <View style={[styles.settingsCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
          <View style={styles.infoRow}>
            <View style={[styles.icon, { backgroundColor: colors.gold }]}>
              <Feather name="refresh-cw" size={16} color={colors.primaryForeground} />
            </View>
            <View style={styles.infoCopy}>
              <Text style={[styles.infoTitle, { color: colors.foreground }]}>Pulling</Text>
              <Text style={[styles.infoSub, { color: colors.mutedForeground }]}>{pulling ? 'On · change it in Settings → House rules' : 'Off · change it in Settings → House rules'}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.deckNote, { borderColor: colors.border }]}>
          <Feather name="layers" size={17} color={colors.gold} />
          <Text style={[styles.noteText, { color: colors.mutedForeground }]}>30 cards: 8 through Ace in each suit, plus the Seven of Hearts and Seven of Spades. Both Sevens are trump.</Text>
        </View>
        <Pressable testID="start-trick-game" accessibilityRole="button" accessibilityLabel={`Start ${GAME_NAMES[game]}`} onPress={start} style={({ pressed }) => [styles.start, { backgroundColor: colors.gold }, pressed && styles.pressed]}>
          <Text style={[styles.startText, { color: colors.primaryForeground }]}>Start game</Text>
          <Feather name="arrow-right" size={18} color={colors.primaryForeground} />
        </Pressable>
        <Pressable testID="trick-lobby-rules" accessibilityRole="button" onPress={() => router.push(`/rules/${game}` as never)} style={styles.rulesLink}>
          <Feather name="book-open" size={15} color={colors.mutedForeground} />
          <Text style={[styles.rulesText, { color: colors.mutedForeground }]}>Read the rules</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 10, gap: 23 },
  back: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 9 },
  backText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  titleBlock: { gap: 7 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.8 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 30 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13 },
  settingsCard: { borderWidth: 1, borderRadius: 17, padding: 13, gap: 12 },
  infoRow: { minHeight: 45, flexDirection: 'row', alignItems: 'center', gap: 11 },
  icon: { width: 35, height: 35, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  infoCopy: { flex: 1, gap: 4 },
  infoTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  infoSub: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  divider: { height: 1 },
  deckNote: { borderWidth: 1, borderRadius: 14, padding: 13, flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  noteText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 17 },
  start: { minHeight: 54, borderRadius: 15, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  startText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  rulesLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: -17 },
  rulesText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  pressed: { opacity: 0.82 },
  sectionTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14, marginBottom: 10 },
  choiceRow: { flexDirection: 'row', gap: 8 },
  choice: { minHeight: 45, flex: 1, borderWidth: 1, borderRadius: 13, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  choiceText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  stepper: { minHeight: 56, borderWidth: 1, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 },
  stepButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  roundValue: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
});
