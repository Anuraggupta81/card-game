import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { Card } from '@/src/core/cards';
import { rankLabel, suitLabel, suitSymbol, isRed } from '@/src/core/cards';
import { GameFeedback } from '@/src/games/GameFeedback';
import {
  ARRANGEMENT_SPECS,
  arrangementReducer,
  compareArrangementHands,
  createArrangementGame,
  evaluateFourCardHand,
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

// Palette and shapes copied from the 13 Patti build (github.com/Anuraggupta81/13-Patti-Game, src/theme.ts).
const C = {
  bg: '#0E1512',
  surface: '#1B2A22',
  surfaceAlt: '#223A2D',
  tableGreen: '#14392A',
  border: '#2D4A3C',
  text: '#FFFFFF',
  textMuted: '#9AAFA3',
  accent: '#F5A623',
  accentText: '#3B2300',
  gold: '#E0A526',
  gain: '#4CAF50',
  cardFace: '#FFFFFF',
  cardBack: '#B71C1C',
  spareBg: '#3D2F16',
  spareText: '#F2C879',
  lockedBg: '#3D2F16',
};

const GAME_NAMES: Record<string, string> = { '13-patti': '13 Patti', '17-patti': '17 Patti' };
const BOT_NAMES = ['You', 'Ravi', 'Meera', 'Aman', 'Kabir'];

export function generateMetadata() {
  return createSeoMetadata('/patti/13-patti/table');
}

/** Label for a hand's category, e.g. "Pure sequence". */
function categoryLabel(category: PattiCategory): string {
  return category.replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function strengthLabel(cards: readonly Card[], state: ArrangementState): string {
  const category = cards.length === 4
    ? evaluateFourCardHand(cards, state.categoryOrder).category
    : evaluateTeenPatti(cards, state.teenPattiRules).category;
  return categoryLabel(category as PattiCategory);
}

/** Playing card in the table style: white face, suit colour, card back when hidden. */
function PlayingCard({ card, faceDown, selected, width = 60, onPress, testID }: {
  card?: Card;
  faceDown?: boolean;
  selected?: boolean;
  width?: number;
  onPress?: () => void;
  testID?: string;
}) {
  const height = Math.round(width * 1.4);
  const body = faceDown || !card ? (
    <View style={[styles.card, styles.cardBack, { width, height }]} />
  ) : (
    <View style={[styles.card, { width, height }, selected && styles.cardSelected]}>
      <Text style={[styles.cardRank, { color: isRed(card.suit) ? '#D32F2F' : '#1A1A1A' }]}>{rankLabel(card.rank)}</Text>
      <Text style={[styles.cardSuit, { color: isRed(card.suit) ? '#D32F2F' : '#1A1A1A' }]}>{suitSymbol(card.suit)}</Text>
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={card && !faceDown ? `${rankLabel(card.rank)} of ${suitSymbol(card.suit)}` : 'Card'}>
      {body}
    </Pressable>
  );
}

export default function ArrangementTable() {
  const router = useRouter();
  const params = useLocalSearchParams<{ game?: string; seed?: string; difficulty?: string; rounds?: string; resume?: string }>();
  const game = params.game === '17-patti' ? '17-patti' : '13-patti';
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [state, setState] = useState<ArrangementState | null>(null);
  const [selectedCard, setSelectedCard] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(60);
  const [paused, setPaused] = useState(false);
  const [resumeError, setResumeError] = useState(false);
  const undoStack = useRef<Card[][]>([]);
  const [undoCount, setUndoCount] = useState(0);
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

  // Arrange countdown. Time up locks in the suggested arrangement.
  useEffect(() => {
    if (state?.status !== 'arranging' || paused || settings.arrangementSeconds === 0) return;
    const timer = setTimeout(() => {
      if (seconds <= 1) {
        undoStack.current = [];
        setUndoCount(0);
        dispatch({ type: 'timeout' });
        setSeconds(settings.arrangementSeconds);
      } else {
        setSeconds((remaining) => remaining - 1);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [seconds, state?.status, paused, settings.arrangementSeconds]);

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

  if (resumeError) {
    return (
      <SafeAreaView style={[styles.safe, styles.centre]}>
        <Text style={styles.loadingTitle}>{GAME_NAMES[game]}</Text>
        <Text style={styles.loadingText}>Could not load saved game. Return Home and start a new game.</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to games" onPress={() => router.replace('/' as never)} style={styles.fullButton}>
          <Text style={styles.primaryText}>Back to games</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!state) {
    return (
      <SafeAreaView style={[styles.safe, styles.centre]}>
        <Text style={styles.loadingTitle}>{GAME_NAMES[game]}</Text>
        <Text style={styles.loadingText}>Preparing your deal…</Text>
      </SafeAreaView>
    );
  }

  const spec = ARRANGEMENT_SPECS[game];
  const humanCards = state.handsByPlayer[0] ?? [];
  const isArranging = state.status === 'arranging';
  const isRevealing = state.status === 'revealing';
  const shownHand = state.revealIndex;
  // Reveal strongest first, using the player's own ordering of groups. Each round shows the
  // group in that position for every player, so the first round is the best hand.
  const revealOrder = state.layouts[0]
    ? state.layouts[0].hands
        .map((_, position) => position)
        .sort((a, b) => compareArrangementHands(state.layouts[0]!.hands[b]!, state.layouts[0]!.hands[a]!, state.categoryOrder, state.teenPattiRules))
    : [];
  const roundHand = revealOrder[shownHand] ?? shownHand;
  const scoredCount = spec.handSizes.reduce((sum, size) => sum + size, 0);
  const discardStart = scoredCount;

  // Hands are laid out in order by spec.handSizes; the remaining cards are discards (spare for 13 Patti).
  const groups: Card[][] = [];
  let cursor = 0;
  spec.handSizes.forEach((size) => {
    groups.push(humanCards.slice(cursor, cursor + size));
    cursor += size;
  });

  // Show the strongest group at the top and work down, so the first group is always the best one.
  // Card positions still use each group's original index, so swaps are unaffected.
  const ordered = groups
    .map((hand, h) => ({ hand, h }))
    .sort((a, b) => compareArrangementHands(b.hand, a.hand, state.categoryOrder, state.teenPattiRules));

  /** Record the arrangement before a change so Undo can restore it. */
  const remember = () => {
    undoStack.current.push([...humanCards]);
    setUndoCount(undoStack.current.length);
  };
  const swapCards = (index: number) => {
    if (selectedCard === null) {
      setSelectedCard(index);
      return;
    }
    if (selectedCard === index) {
      setSelectedCard(null);
      return;
    }
    remember();
    dispatch({ type: 'swap', first: selectedCard, second: index });
    setSelectedCard(null);
  };
  const onSuggest = () => {
    remember();
    setSelectedCard(null);
    dispatch({ type: 'suggest' });
  };
  const onUndo = () => {
    const previous = undoStack.current.pop();
    setUndoCount(undoStack.current.length);
    if (!previous) return;
    setSelectedCard(null);
    dispatch({ type: 'restore', cards: previous });
  };
  const onShowCards = () => {
    undoStack.current = [];
    setUndoCount(0);
    setSelectedCard(null);
    dispatch({ type: 'submit' });
  };
  const onNextRevealed = () => dispatch({ type: 'reveal-next' });
  const onNextRound = () => {
    undoStack.current = [];
    setUndoCount(0);
    setSeconds(settings.arrangementSeconds);
    dispatch({ type: 'next-round' });
  };

  /** Winners of the hand at position `h`, across all players (ties share the point). */
  const handWinners = (h: number): number[] => {
    const hands = state.layouts.map((layout) => layout.hands[h]!);
    const top = hands.reduce((best, hand, index) =>
      compareArrangementHands(hand, hands[best]!, state.categoryOrder, state.teenPattiRules) > 0 ? index : best, 0);
    return hands.flatMap((hand, index) =>
      compareArrangementHands(hand, hands[top]!, state.categoryOrder, state.teenPattiRules) === 0 ? [index] : []);
  };

  const scoreboard = state.scores;
  const roundRecap = state.roundScores ?? Array(spec.playerCount).fill(0);
  const statusText = paused
    ? 'Paused. Tap the timer to continue.'
    : selectedCard !== null
      ? `Selected: ${rankLabel(humanCards[selectedCard]!.rank)} of ${suitLabel(humanCards[selectedCard]!.suit)}. Tap another card to swap.`
      : 'Tap a card, then tap another card to swap them';

  const winnersNow = isRevealing ? handWinners(roundHand) : [];
  const canUndo = isArranging && undoCount > 0;

  return (
    <SafeAreaView style={[styles.safe, { paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname={`/patti/${game}/table`} />
      <SeoStructuredData pathname={`/patti/${game}/table`} />
      <GameFeedback token={`${state.round}-${state.status}-${state.revealIndex}-${humanCards.map((card) => `${card.suit}${card.rank}`).join(',')}`} />

      {/* Top bar: close, round, help, timer */}
      <View style={styles.topBar}>
        <Pressable testID="arrangement-table-back" accessibilityRole="button" accessibilityLabel="Leave table" onPress={() => router.replace('/' as never)} style={styles.iconButton}>
          <Text style={styles.iconText}>✕</Text>
        </Pressable>
        <View style={styles.roundBox}>
          <Text style={styles.roundLabel}>ROUND</Text>
          <Text style={styles.roundValue}>{state.round} / {state.roundLimit}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Help" onPress={() => router.push(`/rules/${game}` as never)} style={styles.iconButton}>
          <Text style={styles.iconText}>?</Text>
        </Pressable>
        {isArranging && settings.arrangementSeconds > 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel={paused ? 'Resume timer' : 'Pause timer'} onPress={() => setPaused((value) => !value)} style={styles.timerPill}>
            <Text style={styles.timerText}>{paused ? '▶ Paused' : `⏱ ${seconds}s`}</Text>
          </Pressable>
        ) : (
          <View style={styles.timerPlaceholder} />
        )}
      </View>

      {/* Scoreboard */}
      <View style={styles.scoreboard}>
        {scoreboard.map((score, index) => (
          <View key={index} style={styles.scoreSeat}>
            <View style={[styles.avatar, index === 0 && styles.avatarYou]}>
              <Text style={styles.avatarText}>{(BOT_NAMES[index] ?? 'B').charAt(0)}</Text>
            </View>
            <Text style={styles.scoreName} numberOfLines={1}>{BOT_NAMES[index] ?? `Bot ${index}`}</Text>
            <Text style={styles.scoreValue}>{score}</Text>
          </View>
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {isArranging ? (
          <>
            <Text style={styles.hint} accessibilityLiveRegion="polite">{statusText}</Text>
            {ordered.map(({ hand, h }, position) => (
              <View key={h} style={styles.handRow}>
                <View style={styles.handInfo}>
                  <Text style={styles.handTitle}>Hand {position + 1}</Text>
                  <View style={styles.tag}>
                    <Text style={styles.tagText}>{strengthLabel(hand, state)}</Text>
                  </View>
                </View>
                <View style={styles.handCards}>
                  {hand.map((card, k) => {
                    const index = groupStart(spec.handSizes, h) + k;
                    return (
                      <PlayingCard
                        key={index}
                        card={card}
                        width={60}
                        selected={selectedCard === index}
                        onPress={() => swapCards(index)}
                        testID={`arrangement-card-${index}`}
                      />
                    );
                  })}
                </View>
              </View>
            ))}
            {humanCards.slice(discardStart).map((card, k) => {
              const index = discardStart + k;
              return (
                <View key={index} style={[styles.handRow, styles.spareRow]}>
                  <View style={styles.handInfo}>
                    <Text style={styles.handTitle}>{humanCards.length - scoredCount > 1 ? `Discard ${k + 1}` : 'Spare'}</Text>
                    <Text style={styles.spareSub}>Not used in scoring</Text>
                  </View>
                  <PlayingCard
                    card={card}
                    width={60}
                    selected={selectedCard === index}
                    onPress={() => swapCards(index)}
                    testID={`arrangement-card-${index}`}
                  />
                </View>
              );
            })}
          </>
        ) : isRevealing ? (
          <View>
            <View style={styles.progressRow}>
              {spec.handSizes.map((_, i) => (
                <View key={i} style={[styles.progressBar, i <= shownHand && styles.progressFilled]} />
              ))}
            </View>
            <Text style={styles.handHeader}>Hand {shownHand + 1} of {spec.handSizes.length}</Text>
            {state.layouts.map((layout, seat) => {
              const hand = layout.hands[roundHand]!;
              const isWinner = winnersNow.includes(seat);
              return (
                <View key={seat} style={[styles.revealRow, isWinner && styles.revealWinner]}>
                  <View style={[styles.avatar, seat === 0 && styles.avatarYou]}>
                    <Text style={styles.avatarText}>{(BOT_NAMES[seat] ?? 'B').charAt(0)}</Text>
                  </View>
                  <View style={styles.revealInfo}>
                    <Text style={styles.revealName}>{BOT_NAMES[seat] ?? `Bot ${seat}`}</Text>
                    <Text style={styles.revealCat}>{strengthLabel(hand, state)}</Text>
                  </View>
                  <View style={styles.revealCards}>
                    {hand.map((card, k) => <PlayingCard key={k} card={card} width={42} />)}
                  </View>
                  <Text style={styles.revealPlus}>{isWinner ? '+1' : ''}</Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>

      {/* Bottom actions */}
      {isArranging ? (
        <View style={styles.bottomBar}>
          <Pressable testID="arrangement-suggest" accessibilityRole="button" onPress={onSuggest} style={styles.secondaryButton}>
            <Text style={styles.secondaryText}>✨ Suggest</Text>
          </Pressable>
          <Pressable testID="arrangement-undo" accessibilityRole="button" accessibilityState={{ disabled: !canUndo }} disabled={!canUndo} onPress={onUndo} style={[styles.secondaryButton, !canUndo && styles.disabled]}>
            <Text style={styles.secondaryText}>↶ Undo</Text>
          </Pressable>
          <Pressable testID="arrangement-show" accessibilityRole="button" onPress={onShowCards} style={styles.primaryButton}>
            <Text style={styles.primaryText}>Show cards</Text>
          </Pressable>
        </View>
      ) : isRevealing ? (
        <View style={styles.bottomBarSingle}>
          <Pressable testID="arrangement-next-hand" accessibilityRole="button" onPress={onNextRevealed} style={styles.fullButton}>
            <Text style={styles.primaryText}>{shownHand + 1 >= spec.handSizes.length ? 'See round result' : 'Next hand'}</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Round result */}
      {state.status === 'round-complete' || state.status === 'complete' ? (
        <View style={styles.sheetWrap}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{state.status === 'complete' ? 'Match complete' : `Round ${state.round} done`}</Text>
            {state.scores.map((score, seat) => (
              <View key={seat} style={styles.resultRow}>
                <Text style={styles.resultName}>{BOT_NAMES[seat] ?? `Bot ${seat}`}</Text>
                <Text style={styles.resultGain}>+{roundRecap[seat] ?? 0}</Text>
                <Text style={styles.resultTotal}>{score}</Text>
              </View>
            ))}
            {state.status === 'complete' ? (
              <Pressable testID="arrangement-finish" accessibilityRole="button" onPress={() => router.replace('/' as never)} style={styles.fullButton}>
                <Text style={styles.primaryText}>Back to games</Text>
              </Pressable>
            ) : (
              <Pressable testID="arrangement-next-round" accessibilityRole="button" onPress={onNextRound} style={styles.fullButton}>
                <Text style={styles.primaryText}>{state.round >= state.roundLimit ? 'See final result' : `Deal round ${state.round + 1}`}</Text>
              </Pressable>
            )}
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

function groupStart(handSizes: number[], index: number): number {
  return handSizes.slice(0, index).reduce((sum, size) => sum + size, 0);
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  centre: { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  loadingTitle: { color: C.text, fontSize: 22, fontWeight: '800' },
  loadingText: { color: C.textMuted, textAlign: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingTop: 8, gap: 10 },
  iconButton: { width: 48, height: 48, borderRadius: 24, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border },
  iconText: { color: C.text, fontSize: 18, fontWeight: '700' },
  roundBox: { flex: 1 },
  roundLabel: { color: C.accent, fontWeight: '800', letterSpacing: 2, fontSize: 14 },
  roundValue: { color: C.text, fontWeight: '800', fontSize: 22 },
  timerPill: { backgroundColor: C.lockedBg, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  timerText: { color: C.gold, fontWeight: '800', fontSize: 16 },
  timerPlaceholder: { width: 4 },
  scoreboard: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: C.tableGreen, borderRadius: 16, marginHorizontal: 16, marginTop: 12, paddingVertical: 10, borderWidth: 1, borderColor: C.border },
  scoreSeat: { alignItems: 'center', width: 76 },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.surfaceAlt, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border },
  avatarYou: { borderColor: C.accent, borderWidth: 2 },
  avatarText: { color: C.text, fontWeight: '800' },
  scoreName: { color: C.text, fontSize: 14, marginTop: 4 },
  scoreValue: { color: C.accent, fontWeight: '800', fontSize: 16, marginTop: 2 },
  body: { padding: 16, paddingBottom: 24 },
  hint: { color: C.textMuted, textAlign: 'center', marginBottom: 12 },
  handRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 16, padding: 12, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  handInfo: { flex: 1 },
  handTitle: { color: C.text, fontWeight: '800', fontSize: 16 },
  tag: { alignSelf: 'flex-start', backgroundColor: C.surfaceAlt, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, marginTop: 6 },
  tagText: { color: C.text, fontSize: 14, fontWeight: '600' },
  handCards: { flexDirection: 'row', gap: 6 },
  spareRow: { backgroundColor: C.spareBg, borderColor: '#5A4520' },
  spareSub: { color: C.spareText, marginTop: 4 },
  card: { backgroundColor: C.cardFace, borderRadius: 8, padding: 5, justifyContent: 'space-between', borderWidth: 1, borderColor: '#D8D8D8' },
  cardBack: { backgroundColor: C.cardBack, borderColor: '#E57373' },
  cardSelected: { borderColor: C.accent, borderWidth: 3 },
  cardRank: { fontSize: 16, fontWeight: '800' },
  cardSuit: { fontSize: 22, alignSelf: 'flex-end' },
  progressRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  progressBar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: C.surfaceAlt },
  progressFilled: { backgroundColor: C.accent },
  handHeader: { color: C.text, fontWeight: '800', fontSize: 20, textAlign: 'center', marginBottom: 12 },
  revealRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 16, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: C.border },
  revealWinner: { borderColor: C.accent, backgroundColor: C.lockedBg },
  revealInfo: { flex: 1, marginLeft: 10 },
  revealName: { color: C.text, fontWeight: '700' },
  revealCat: { color: C.textMuted, fontSize: 14, marginTop: 2 },
  revealCards: { flexDirection: 'row', gap: 4 },
  revealPlus: { color: C.gain, fontWeight: '800', fontSize: 16, width: 34, textAlign: 'right' },
  bottomBar: { flexDirection: 'row', gap: 10, padding: 16, borderTopWidth: 1, borderTopColor: C.border },
  bottomBarSingle: { padding: 16, borderTopWidth: 1, borderTopColor: C.border },
  primaryButton: { flex: 1, backgroundColor: C.accent, borderRadius: 999, paddingVertical: 15, alignItems: 'center' },
  fullButton: { alignSelf: 'stretch', backgroundColor: C.accent, borderRadius: 999, paddingVertical: 16, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: C.accentText, fontWeight: '800', fontSize: 16 },
  secondaryButton: { flex: 1, backgroundColor: C.surfaceAlt, borderRadius: 999, paddingVertical: 15, alignItems: 'center' },
  secondaryText: { color: C.text, fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.4 },
  sheetWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: C.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 32, gap: 6 },
  sheetTitle: { color: C.text, fontSize: 22, fontWeight: '800', marginBottom: 12 },
  resultRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  resultName: { color: C.text, fontWeight: '700', flex: 1 },
  resultGain: { color: C.gain, fontWeight: '800', marginRight: 16 },
  resultTotal: { color: C.accent, fontWeight: '800', fontSize: 16 },
});
