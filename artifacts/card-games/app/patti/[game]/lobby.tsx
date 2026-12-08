import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { SeoHeading } from '@/src/seo/SeoHeading';
import { SeoHead } from '@/src/seo/SeoHead';
import { SeoStructuredData } from '@/src/seo/SeoStructuredData';
import { createSeoMetadata } from '@/src/seo/metadata';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type AppSettings } from '@/src/storage';

const GAME_NAMES: Record<string, string> = {
  'teen-patti': 'Teen Patti',
  '13-patti': '13 Patti',
  '17-patti': '17 Patti',
};

export function generateStaticParams() {
  return Object.keys(GAME_NAMES).map((game) => ({ game }));
}

export function generateMetadata(_request: Request | undefined, params: Record<string, string | string[]>) {
  const game = params.game;
  const slug = Array.isArray(game) ? game[0] : game;
  return createSeoMetadata(`/patti/${slug ?? 'teen-patti'}/lobby`);
}

export default function PattiLobbyScreen() {
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ game?: string }>();
  const game = typeof params.game === 'string' && GAME_NAMES[params.game] ? params.game : 'teen-patti';
  const isTeenPatti = game === 'teen-patti';
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  const update = (patch: Partial<AppSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    void saveSettings(next);
  };
  const start = () => {
    const seed = Date.now();
    router.push({
      pathname: '/patti/[game]/table',
      params: {
        game,
        seed: String(seed),
        difficulty: settings.difficulty,
        rounds: String(settings.rounds),
        opponents: String(settings.teenPattiOpponents),
      },
    } as never);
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

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname={`/patti/${game}/lobby`} />
      <SeoStructuredData pathname={`/patti/${game}/lobby`} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Platform.OS === 'web' ? 34 : 18 }]} showsVerticalScrollIndicator={false}>
        <Pressable testID="patti-lobby-back" accessibilityRole="button" accessibilityLabel="Go back" onPress={() => router.back()} style={styles.back}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
          <Text style={[styles.backText, { color: colors.foreground }]}>Back</Text>
        </Pressable>
        <View style={styles.titleBlock}>
          <Text style={[styles.eyebrow, { color: colors.gold }]}>OFFLINE TABLE</Text>
          <SeoHeading style={[styles.title, { color: colors.foreground }]}>{GAME_NAMES[game]}</SeoHeading>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            {isTeenPatti ? 'Three-card hands · Points only' : 'Arrange your hand · Points only'}
          </Text>
        </View>

        {isTeenPatti && (
          <View>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Computer opponents</Text>
            <View style={styles.choiceRow}>
              {[2, 3, 4, 5].map((count) =>
                choice(String(count), settings.teenPattiOpponents === count, () => update({ teenPattiOpponents: count }), `opponents-${count}`),
              )}
            </View>
          </View>
        )}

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
            <Pressable
              testID="rounds-decrease"
              accessibilityRole="button"
              accessibilityLabel="Fewer rounds"
              onPress={() => update({ rounds: Math.max(1, settings.rounds - 1) })}
              style={styles.stepButton}
            >
              <Feather name="minus" size={18} color={colors.foreground} />
            </Pressable>
            <Text style={[styles.roundValue, { color: colors.foreground }]}>{settings.rounds} {settings.rounds === 1 ? 'round' : 'rounds'}</Text>
            <Pressable
              testID="rounds-increase"
              accessibilityRole="button"
              accessibilityLabel="More rounds"
              onPress={() => update({ rounds: Math.min(10, settings.rounds + 1) })}
              style={styles.stepButton}
            >
              <Feather name="plus" size={18} color={colors.foreground} />
            </Pressable>
          </View>
        </View>

        <View style={[styles.note, { borderColor: colors.border, backgroundColor: colors.feltLight }]}>
          <Feather name="wifi-off" size={16} color={colors.success} />
          <Text style={[styles.noteText, { color: colors.mutedForeground }]}>All play is offline. Scores use points only.</Text>
        </View>

        <Pressable
          testID="start-patti-game"
          accessibilityRole="button"
          accessibilityLabel={`Start ${GAME_NAMES[game]}`}
          onPress={start}
          style={({ pressed }) => [styles.startButton, { backgroundColor: colors.gold }, pressed && styles.pressed]}
        >
          <Text style={[styles.startText, { color: colors.primaryForeground }]}>Start game</Text>
          <Feather name="arrow-right" size={18} color={colors.primaryForeground} />
        </Pressable>
        <Pressable
          testID="patti-lobby-rules"
          accessibilityRole="button"
          onPress={() => router.push(`/rules/${game}` as never)}
          style={styles.rulesLink}
        >
          <Feather name="book-open" size={15} color={colors.mutedForeground} />
          <Text style={[styles.rulesText, { color: colors.mutedForeground }]}>Read the rules</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 10, gap: 24 },
  back: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 9 },
  backText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  titleBlock: { gap: 7 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.8 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 30 },
  subtitle: { fontFamily: 'Inter_400Regular', fontSize: 13 },
  sectionTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14, marginBottom: 10 },
  choiceRow: { flexDirection: 'row', gap: 8 },
  choice: { minHeight: 45, flex: 1, borderWidth: 1, borderRadius: 13, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  choiceText: { fontFamily: 'Inter_600SemiBold', fontSize: 11, textTransform: 'capitalize' },
  stepper: { minHeight: 56, borderWidth: 1, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 },
  stepButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  roundValue: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  note: { borderWidth: 1, borderRadius: 13, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 10 },
  noteText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 16 },
  startButton: { minHeight: 54, borderRadius: 15, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  startText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  rulesLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: -18 },
  rulesText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
  pressed: { opacity: 0.82 },
});
