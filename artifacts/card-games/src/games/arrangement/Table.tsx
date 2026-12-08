import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { AnimatedCardTile } from '@/src/games/AnimatedCardTile';
import { GameFeedback } from '@/src/games/GameFeedback';
import { GameTutorial } from '@/src/games/GameTutorial';
import type { Card } from '@/src/core/cards';
import {
  ARRANGEMENT_SPECS,
  arrangementReducer,
  evaluateFourCardHand,
  createArrangementGame,
  type ArrangementState,
  type PattiCategory,
} from './rules';
import { evaluateTeenPatti } from '@/src/core/teenpatti';
import {
  clearGameResume,
  DEFAULT_SETTINGS,
  loadGameResume,
  loadSettings,
  saveGameResume,
  updateGameStats,
  type AppSettings,
} from '@/src/storage';
import { SeoHeading } from '@/src/seo/SeoHeading';
import { SeoHead } from '@/src/seo/SeoHead';
import { SeoStructuredData } from '@/src/seo/SeoStructuredData';
import { createSeoMetadata } from '@/src/seo/metadata';

const GAME_NAMES: Record<string, string> = { '13-patti': '13 Patti', '17-patti': '17 Patti' };
const BOT_NAMES = ['You', 'Ravi', 'Meera', 'Aman'];

export function generateMetadata() {
  return createSeoMetadata('/patti/13-patti/table');
}

export default function ArrangementTable() {
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ game?: string; seed?: string; difficulty?: string; rounds?: string; resume?: string }>();
  const game = params.game === '17-patti' ? '17-patti' : '13-patti';
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [state, setState] = useState<ArrangementState | null>(null);
  const [selectedCard, setSelectedCard] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(60);
  const [resumeError, setResumeError] = useState(false);
  const statsRecorded = useRef(false);
  const dispatch = (action: Parameters<typeof arrangementReducer>[1]) =>
    setState((current) => current ? arrangementReducer(current, action) : current);

  useEffect(() => {
    let mounted = true;
    const prepare = async () => {
      try {
        const loaded = await loadSettings();
        const saved = params.resume === 'true'
          ? await loadGameResume<{ state: ArrangementState; seconds: number }>(game)
          : null;
        if (!mounted) return;
        setSettings(loaded);
        if (saved?.state && saved.state.status !== 'complete') {
          setState(saved.state);
          setSeconds(saved.seconds ?? loaded.arrangementSeconds);
          return;
        }
        if (saved) await clearGameResume(game);
        const difficulty = ['easy', 'medium', 'hard'].includes(params.difficulty ?? '')
          ? params.difficulty as ArrangementState['difficulty']
          : loaded.difficulty;
        setSeconds(loaded.arrangementSeconds);
        setState(createArrangementGame(
          game,
          Number(params.seed) || Date.now(),
          difficulty,
          Number(params.rounds) || loaded.rounds,
          loaded.pattiCategoryOrder as PattiCategory[],
          loaded.sweepBonus,
          { a23Low: loaded.a23Low },
        ));
      } catch {
        if (mounted) setResumeError(true);
      }
    };
    void prepare();
    return () => { mounted = false; };
  }, [game, params.difficulty, params.rounds, params.seed, params.resume]);

  useEffect(() => {
    if (!state || resumeError) return;
    if (state.status === 'complete') {
      void clearGameResume(game);
    } else {
      void saveGameResume(game, { state, seconds });
    }
  }, [game, resumeError, seconds, state]);

  useEffect(() => {
    if (state?.status !== 'arranging') return;
    const timer = setTimeout(() => {
      if (seconds <= 1) {
        dispatch({ type: 'timeout' });
        setSeconds(settings.arrangementSeconds);
      } else {
        setSeconds((remaining) => remaining - 1);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [seconds, state?.status]);

  useEffect(() => {
    if (state?.round) setSeconds(settings.arrangementSeconds);
  }, [state?.round, settings.arrangementSeconds]);

  useEffect(() => {
    if (state?.status === 'complete' && !statsRecorded.current) {
      statsRecorded.current = true;
      void updateGameStats(game, {
        played: true,
        won: state.scores[0]! > Math.max(0, ...state.scores.slice(1)),
        score: state.scores[0] ?? 0,
      });
    }
  }, [state?.status, state?.scores, game]);

  const spec = ARRANGEMENT_SPECS[game];
  const humanCards = state?.handsByPlayer[0] ?? [];
  const chooseCard = (index: number) => {
    if (selectedCard === null) setSelectedCard(index);
    else if (selectedCard === index) setSelectedCard(null);
    else {
      dispatch({ type: 'swap', first: selectedCard, second: index });
      setSelectedCard(null);
    }
  };

  const nameFor = (index: number) => BOT_NAMES[index] ?? `Bot ${index}`;
  const groupLabel = (index: number) => `Hand ${index + 1}${spec.handSizes[index] === 4 ? ' · four cards' : ''}`;

  if (resumeError) {
    return (
      <SafeAreaView style={[styles.safe, styles.loading, { backgroundColor: colors.felt }]}>
        <SeoHeading style={[styles.title, { color: colors.foreground }]}>{GAME_NAMES[game]}</SeoHeading>
        <Text style={[styles.loadingText, { color: colors.foreground }]}>Could not load saved game. Return Home and start a new game.</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to games" onPress={() => router.replace('/' as never)} style={styles.back}>
          <Text style={[styles.loadingText, { color: colors.foreground }]}>Back to games</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!state) {
    return (
      <SafeAreaView style={[styles.safe, styles.loading, { backgroundColor: colors.felt }]}>
        <SeoHeading style={[styles.title, { color: colors.foreground }]}>{GAME_NAMES[game]}</SeoHeading>
        <Text style={[styles.loadingText, { color: colors.foreground }]}>Preparing your deal…</Text>
      </SafeAreaView>
    );
  }

  const isArranging = state.status === 'arranging';
  const isRevealing = state.status === 'revealing';
  const activeIndex = state.revealIndex;
  const groupStrength = (cards: readonly Card[]) => {
    const category = cards.length === 4
      ? evaluateFourCardHand(cards, state.categoryOrder).category
      : evaluateTeenPatti(cards, state.teenPattiRules).category;
    return category.replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname={`/patti/${game}/table`} />
      <SeoStructuredData pathname={`/patti/${game}/table`} />
      <GameFeedback token={`${state.round}-${state.status}-${state.revealIndex}-${state.handsByPlayer[0]!.map((card) => `${card.suit}${card.rank}`).join(',')}`} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Platform.OS === 'web' ? 34 : 18 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <Pressable testID="arrangement-table-back" accessibilityRole="button" accessibilityLabel="Back to games" onPress={() => router.replace('/' as never)} style={styles.back}>
            <Feather name="arrow-left" size={19} color={colors.foreground} />
          </Pressable>
          <View style={styles.headingCopy}>
            <Text style={[styles.eyebrow, { color: colors.gold }]}>POINTS TABLE</Text>
            <SeoHeading style={[styles.title, { color: colors.foreground }]}>{GAME_NAMES[game]}</SeoHeading>
          </View>
          <Text style={[styles.roundLabel, { color: colors.mutedForeground }]}>{state.round}/{state.roundLimit}</Text>
        </View>

        <View style={[styles.statusCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
          <View style={styles.statusCopy}>
            <Text style={[styles.statusTitle, { color: colors.foreground }]}>{isArranging ? 'Arrange your hand' : isRevealing ? groupLabel(activeIndex) : state.status === 'complete' ? 'Match complete' : 'Deal summary'}</Text>
            <Text style={[styles.statusSub, { color: colors.mutedForeground }]}>
              {isArranging ? `Swap any two cards · ${seconds}s remaining` : isRevealing ? 'Hands are revealed one position at a time.' : 'Round points and match totals'}
            </Text>
          </View>
          <View style={[styles.timer, { backgroundColor: colors.gold }]}>
            <Text style={[styles.timerText, { color: colors.primaryForeground }]}>{isArranging ? seconds : isRevealing ? `${activeIndex + 1}/${spec.handSizes.length}` : '✓'}</Text>
          </View>
        </View>

        {isArranging ? (
          <View style={styles.layoutGroups}>
            {spec.handSizes.map((size, groupIndex) => {
              const start = spec.handSizes.slice(0, groupIndex).reduce((sum, count) => sum + count, 0);
              return (
                <View key={groupIndex} style={[styles.group, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
                  <View style={styles.groupHeading}>
                    <Text style={[styles.groupTitle, { color: colors.foreground }]}>{groupLabel(groupIndex)}</Text>
                    <Text style={[styles.groupNote, { color: colors.mutedForeground }]}>{size} cards · {groupStrength(humanCards.slice(start, start + size))}</Text>
                  </View>
                  <View style={styles.cardsRow}>
                    {humanCards.slice(start, start + size).map((card, cardIndex) => {
                      const index = start + cardIndex;
                      return (
                        <AnimatedCardTile
                          key={index}
                          card={card}
                          selected={selectedCard === index}
                          onPress={() => chooseCard(index)}
                          testID={`arrange-card-${index}`}
                        />
                      );
                    })}
                  </View>
                </View>
              );
            })}
            <View style={[styles.group, styles.discardGroup, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
              <View style={styles.groupHeading}>
                <Text style={[styles.groupTitle, { color: colors.foreground }]}>Discard</Text>
                <Text style={[styles.groupNote, { color: colors.mutedForeground }]}>1 card</Text>
              </View>
              <View style={styles.cardsRow}>
                <AnimatedCardTile
                  card={humanCards[spec.cardCount - 1]}
                  selected={selectedCard === spec.cardCount - 1}
                  onPress={() => chooseCard(spec.cardCount - 1)}
                  testID="arrange-discard"
                />
              </View>
            </View>
          </View>
        ) : isRevealing ? (
          <View style={styles.revealPlayers}>
            {state.layouts.map((layout, playerIndex) => (
              <View key={playerIndex} style={[styles.revealSeat, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
                <View style={styles.groupHeading}>
                  <Text style={[styles.groupTitle, { color: colors.foreground }]}>{nameFor(playerIndex)}</Text>
                  <Text style={[styles.groupNote, { color: colors.mutedForeground }]}>Match: {state.scores[playerIndex] ?? 0}</Text>
                </View>
                <View style={styles.cardsRow}>
                  {layout.hands[activeIndex]!.map((card, cardIndex) => <AnimatedCardTile key={cardIndex} card={card} small delay={cardIndex * 25} />)}
                </View>
              </View>
            ))}
            <Pressable testID="reveal-next-hand" accessibilityRole="button" onPress={() => dispatch({ type: 'reveal-next' })} style={[styles.primaryButton, { backgroundColor: colors.gold }]}>
              <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>{activeIndex + 1 === spec.handSizes.length ? 'Finish reveal' : 'Reveal next hand'}</Text>
              <Feather name="arrow-right" size={17} color={colors.primaryForeground} />
            </Pressable>
          </View>
        ) : (
          <View style={[styles.summary, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
            <Text style={[styles.groupTitle, { color: colors.foreground }]}>{state.status === 'complete' ? 'Match complete' : 'Deal complete'}</Text>
            {state.layouts.map((_, playerIndex) => (
              <View key={playerIndex} style={[styles.scoreRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.scoreName, { color: colors.foreground }]}>{nameFor(playerIndex)}</Text>
                <Text style={[styles.scoreText, { color: colors.foreground }]}>{state.roundScores?.[playerIndex] ?? 0} this deal · {state.scores[playerIndex] ?? 0} total</Text>
              </View>
            ))}
            {state.status === 'round-complete' ? (
              <Pressable testID="arrangement-next-round" accessibilityRole="button" onPress={() => dispatch({ type: 'next-round' })} style={[styles.primaryButton, { backgroundColor: colors.gold }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>{state.round >= state.roundLimit ? 'Finish match' : 'Next deal'}</Text>
                <Feather name="arrow-right" size={17} color={colors.primaryForeground} />
              </Pressable>
            ) : (
              <Pressable testID="arrangement-finish" accessibilityRole="button" onPress={() => router.replace('/' as never)} style={[styles.primaryButton, { backgroundColor: colors.gold }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Back to games</Text>
                <Feather name="home" size={17} color={colors.primaryForeground} />
              </Pressable>
            )}
          </View>
        )}

        {isArranging && (
          <View style={styles.actionRow}>
            <Pressable testID="arrangement-suggest" accessibilityRole="button" onPress={() => dispatch({ type: 'suggest' })} style={[styles.secondaryButton, { borderColor: colors.border }]}>
              <Feather name="zap" size={15} color={colors.gold} />
              <Text style={[styles.secondaryText, { color: colors.foreground }]}>Suggest</Text>
            </Pressable>
            <Pressable testID="arrangement-submit" accessibilityRole="button" onPress={() => dispatch({ type: 'submit' })} style={[styles.primaryButton, styles.submitButton, { backgroundColor: colors.gold }]}>
              <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Submit hand</Text>
              <Feather name="check" size={16} color={colors.primaryForeground} />
            </Pressable>
          </View>
        )}

        <Text style={[styles.footer, { color: colors.mutedForeground }]}>Tied hands each earn a point. A sweep adds {settings.sweepBonus} bonus points.</Text>
      </ScrollView>
      <GameTutorial
        game={game}
        title={`How to play ${GAME_NAMES[game]}`}
        steps={game === '13-patti'
          ? [
              'Arrange 13 cards into four three-card hands and one discard.',
              'Tap two cards to swap them. Use Suggest for a valid high-scoring arrangement.',
              'Hands reveal from position one through four against three computer opponents.',
              'Each strongest position earns one point; a sweep earns the configured bonus.',
            ]
          : [
              'Arrange 17 cards into four three-card hands, one four-card hand, and one discard.',
              'Tap two cards to swap them. Use Suggest to fill the layout before the timer ends.',
              'Each of the five positions is revealed in order against two computer opponents.',
              'Each strongest position earns one point; a sweep earns the configured bonus.',
            ]}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  loading: { alignItems: 'center', justifyContent: 'center' },
  loadingText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  content: { paddingHorizontal: 15, paddingTop: 8, gap: 13 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  back: { width: 38, height: 42, alignItems: 'center', justifyContent: 'center' },
  headingCopy: { flex: 1, gap: 2 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.4 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 23 },
  roundLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  statusCard: { minHeight: 67, borderRadius: 15, borderWidth: 1, padding: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  statusCopy: { flex: 1, gap: 4 },
  statusTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  statusSub: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  timer: { minWidth: 39, height: 37, paddingHorizontal: 6, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  timerText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  layoutGroups: { gap: 9 },
  group: { minHeight: 91, borderWidth: 1, borderRadius: 14, padding: 9, gap: 8 },
  discardGroup: { minHeight: 83 },
  groupHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  groupTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  groupNote: { fontFamily: 'Inter_400Regular', fontSize: 9 },
  cardsRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 7 },
  actionRow: { flexDirection: 'row', gap: 9 },
  secondaryButton: { minHeight: 48, borderWidth: 1, borderRadius: 13, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  secondaryText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  primaryButton: { minHeight: 48, borderRadius: 13, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  submitButton: { flex: 1 },
  primaryText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  revealPlayers: { gap: 9 },
  revealSeat: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 9 },
  summary: { borderWidth: 1, borderRadius: 15, padding: 13, gap: 10 },
  scoreRow: { minHeight: 33, borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  scoreName: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  scoreText: { fontFamily: 'Inter_400Regular', fontSize: 9, textAlign: 'right' },
  footer: { textAlign: 'center', fontFamily: 'Inter_400Regular', fontSize: 9, paddingBottom: 5 },
});
