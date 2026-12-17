import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { AnimatedCardTile } from '@/src/games/AnimatedCardTile';
import { GameFeedback } from '@/src/games/GameFeedback';
import { GameTutorial } from '@/src/games/GameTutorial';
import { suitSymbol, type Suit } from '@/src/core/cards';
import { chooseTrickAction } from './bot';
import {
  createTrickGame,
  legalTrickCards,
  trickGameReducer,
  type TrickGameAction,
  type TrickGameId,
  type TrickGameState,
} from './rules';
import {
  clearGameResume,
  loadGameResume,
  saveGameResume,
  updateGameStats,
} from '@/src/storage';
import { SeoHeading } from '@/src/seo/SeoHeading';
import { SeoHead } from '@/src/seo/SeoHead';
import { SeoStructuredData } from '@/src/seo/SeoStructuredData';
import { createSeoMetadata } from '@/src/seo/metadata';

const GAME_NAMES: Record<TrickGameId, string> = { '7-8': '7–8', '3-2-5': '3–2–5' };
const SUITS: Suit[] = ['S', 'H', 'D', 'C'];

export function generateMetadata() {
  return createSeoMetadata('/trick/7-8/table');
}

export default function TrickTable() {
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ game?: string; seed?: string; difficulty?: string; rounds?: string; pulling?: string; resume?: string }>();
  const game: TrickGameId = params.game === '3-2-5' ? '3-2-5' : '7-8';
  const [state, setState] = useState(() => createTrickGame(
    game,
    Number(params.seed) || Date.now(),
    (['easy', 'medium', 'hard'].includes(params.difficulty ?? '') ? params.difficulty : 'medium') as TrickGameState['difficulty'],
    params.pulling !== 'false',
    Number(params.rounds) || 3,
  ));
  const [resumeLoaded, setResumeLoaded] = useState(false);
  const [resumeError, setResumeError] = useState(false);
  const statsRecorded = useRef(false);
  const dispatch = (action: TrickGameAction) => setState((current) => trickGameReducer(current, action));

  useEffect(() => {
    let mounted = true;
    const restore = async () => {
      try {
        if (params.resume === 'true') {
          const saved = await loadGameResume<TrickGameState>(game);
          if (mounted && saved && saved.stage !== 'match-complete') setState(saved);
          else if (saved) await clearGameResume(game);
        }
        if (mounted) setResumeLoaded(true);
      } catch {
        if (mounted) {
          setResumeError(true);
          setResumeLoaded(true);
        }
      }
    };
    void restore();
    return () => { mounted = false; };
  }, [game, params.resume]);

  useEffect(() => {
    if (!resumeLoaded || resumeError) return;
    if (state.stage === 'match-complete') {
      void clearGameResume(game);
    } else {
      void saveGameResume(game, state);
    }
  }, [game, resumeLoaded, resumeError, state]);

  useEffect(() => {
    if (resumeLoaded && state.stage === 'match-complete' && !statsRecorded.current) {
      statsRecorded.current = true;
      const won = state.matchScores[0]! > Math.max(0, ...state.matchScores.slice(1));
      void updateGameStats(game, { played: true, won, score: state.matchScores[0] ?? 0 });
    }
  }, [resumeLoaded, state.stage, state.matchScores, game]);

  useEffect(() => {
    if (!resumeLoaded || resumeError) return;
    if ((state.stage !== 'call-trump' && state.stage !== 'playing') || state.currentPlayer === 0) return;
    const timer = setTimeout(() => {
      const action = chooseTrickAction(state);
      if (action) dispatch(action);
    }, 650);
    return () => clearTimeout(timer);
  }, [resumeLoaded, resumeError, state]);

  if (!resumeLoaded) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, justifyContent: 'center', alignItems: 'center' }]}>
        <SeoHeading style={[styles.title, { color: colors.foreground }]}>{GAME_NAMES[game]}</SeoHeading>
        <Text style={[styles.statText, { color: colors.mutedForeground }]}>Loading saved game…</Text>
      </SafeAreaView>
    );
  }

  if (resumeError) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
        <SeoHeading style={[styles.title, { color: colors.foreground }]}>{GAME_NAMES[game]}</SeoHeading>
        <Text style={[styles.statText, { color: colors.mutedForeground }]}>Could not load saved game</Text>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/' as never)} style={styles.back}>
          <Text style={[styles.statText, { color: colors.foreground }]}>Back to games</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const isCalling = state.stage === 'call-trump' && state.currentPlayer === 0;
  const isPlaying = state.stage === 'playing' && state.currentPlayer === 0;
  const legalCards = isPlaying ? legalTrickCards(state, 0) : [];
  const isLegal = (card: { suit: Suit; rank: number }) =>
    legalCards.some((item) => item.suit === card.suit && item.rank === card.rank);

  const playerArea = (player: number) => {
    const active = (state.stage === 'call-trump' || state.stage === 'playing') && state.currentPlayer === player;
    return (
      <View key={player} style={[styles.playerCard, { backgroundColor: colors.feltLight, borderColor: active ? colors.gold : colors.border }]}>
        <View style={styles.playerTop}>
          <View style={styles.playerHeading}>
            <Text style={[styles.playerName, { color: colors.foreground }]}>{player === 0 ? 'You' : `Bot ${player}`}</Text>
            {active && <View style={[styles.activeDot, { backgroundColor: colors.success }]} />}
          </View>
          <Text style={[styles.target, { color: colors.gold }]}>Target {state.targets[player]}</Text>
          {state.dealer === player && <Text style={[styles.dealerLabel, { color: colors.mutedForeground }]}>DEALER</Text>}
        </View>
        <View style={styles.playerStats}>
          <Text style={[styles.statText, { color: colors.mutedForeground }]}>Tricks {state.tricksTaken[player]}</Text>
          <Text style={[styles.statText, { color: colors.mutedForeground }]}>Match {state.matchScores[player]}</Text>
          {state.trump && <Text style={[styles.trumpText, { color: colors.foreground }]}>{suitSymbol(state.trump)} trump</Text>}
        </View>
        {state.game === '7-8' ? (
          <View style={styles.tableStacks}>
            {state.stacks[player]!.map((stack, stackIndex) => (
              <View key={stackIndex} style={styles.stackColumn}>
                {[...stack.cards].reverse().map((card, displayIndex) => {
                  const isTop = displayIndex === 0;
                  const canPlay = player === 0 && isPlaying && isTop && stack.revealedTop && isLegal(card);
                  return (
                    <View key={`${card.suit}${card.rank}`} style={[styles.stackCard, { top: displayIndex * 13, zIndex: 5 - displayIndex }]}>
                      <AnimatedCardTile
                        card={card}
                        hidden={!isTop || !stack.revealedTop}
                        small
                        onPress={canPlay ? () => dispatch({ type: 'play-card', card, stackIndex }) : undefined}
                        testID={`trick-stack-${player}-${stackIndex}-${displayIndex}`}
                      />
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.handRow}>
            {(player === 0 ? state.hands[player]! : state.stage === 'deal-complete' || state.stage === 'match-complete' ? state.hands[player]! : []).map((card, index) => (
              <AnimatedCardTile
                key={`${card.suit}${card.rank}`}
                card={card}
                hidden={player !== 0 && state.stage !== 'deal-complete' && state.stage !== 'match-complete'}
                small
                onPress={player === 0 && isPlaying && isLegal(card) ? () => dispatch({ type: 'play-card', card }) : undefined}
                testID={`trick-hand-${player}-${index}`}
              />
            ))}
            {player !== 0 && state.stage !== 'deal-complete' && state.stage !== 'match-complete' &&
              Array.from({ length: state.hands[player]!.length }, (_, index) => <AnimatedCardTile key={index} hidden small delay={index * 15} />)}
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname={`/trick/${game}/table`} />
      <SeoStructuredData pathname={`/trick/${game}/table`} />
      <GameFeedback token={`${state.roundNumber}-${state.playedCards.length}-${state.stage}-${state.lastMessage}`} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Platform.OS === 'web' ? 34 : 18 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable testID="trick-table-back" accessibilityRole="button" accessibilityLabel="Back to games" onPress={() => router.replace('/' as never)} style={styles.back}>
            <Feather name="arrow-left" size={19} color={colors.foreground} />
          </Pressable>
          <View style={styles.headingCopy}>
            <Text style={[styles.eyebrow, { color: colors.gold }]}>POINTS TABLE</Text>
            <SeoHeading style={[styles.title, { color: colors.foreground }]}>{GAME_NAMES[game]}</SeoHeading>
          </View>
          <Text style={[styles.round, { color: colors.mutedForeground }]}>{state.roundNumber}/{state.roundLimit}</Text>
        </View>

        <View style={[styles.statusCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
          <View style={styles.statusCopy}>
            <Text style={[styles.statusTitle, { color: colors.foreground }]}>{state.stage === 'call-trump' ? 'Trump call' : state.stage === 'playing' ? `${state.tricksCompleted + 1} of ${game === '7-8' ? 15 : 10} tricks` : state.stage === 'deal-complete' ? 'Deal summary' : 'Match complete'}</Text>
            <Text style={[styles.statusSub, { color: colors.mutedForeground }]}>{state.lastMessage}</Text>
          </View>
          <View style={[styles.trumpBadge, { backgroundColor: colors.gold }]}>
            <Text style={[styles.trumpSymbol, { color: colors.primaryForeground }]}>{state.trump ? suitSymbol(state.trump) : '—'}</Text>
          </View>
        </View>

        {state.pulls.length > 0 && state.stage === 'call-trump' && (
          <View style={[styles.pullNote, { borderColor: colors.border }]}>
            <Feather name="refresh-cw" size={14} color={colors.gold} />
            <Text style={[styles.pullText, { color: colors.mutedForeground }]}>
              {state.pulls.map((pull) => `P${pull.from + 1} exchanged ${pull.count} unseen card${pull.count === 1 ? '' : 's'} with P${pull.to + 1}`).join(' · ')}
            </Text>
          </View>
        )}

        {state.game === '3-2-5' ? (
          <View style={styles.players}>{state.targets.map((_, player) => playerArea(player))}</View>
        ) : (
          <View style={styles.players}>{state.targets.map((_, player) => playerArea(player))}</View>
        )}

        {state.stage === 'call-trump' && (
          <View style={[styles.callCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{isCalling ? 'Your first five cards' : `Player ${state.caller + 1} is choosing trump`}</Text>
            {isCalling ? (
              <>
                <View style={styles.handRow}>
                  {state.callHands[0]!.map((card, index) => <AnimatedCardTile key={index} card={card} small delay={index * 30} testID={`trump-call-card-${index}`} />)}
                </View>
                <Text style={[styles.callHint, { color: colors.mutedForeground }]}>Choose a trump suit. Both Sevens count as trump.</Text>
                <View style={styles.suitButtons}>
                  {SUITS.map((suit) => (
                    <Pressable key={suit} testID={`call-trump-${suit}`} accessibilityRole="button" accessibilityLabel={`Call ${suitName(suit)} trump`} onPress={() => dispatch({ type: 'call-trump', suit })} style={[styles.suitButton, { backgroundColor: colors.gold }]}>
                      <Text style={[styles.suitButtonText, { color: colors.primaryForeground }]}>{suitSymbol(suit)} {suit}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : (
              <Text style={[styles.callHint, { color: colors.mutedForeground }]}>The caller sees five cards, then the rest of the deal is revealed for play.</Text>
            )}
          </View>
        )}

        {state.stage === 'playing' && (
          <>
            {state.trick.length > 0 && (
              <View style={[styles.currentTrick, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Cards played</Text>
                <View style={styles.trickCards}>
                  {state.trick.map((play, index) => (
                    <View key={`${play.player}-${index}`} style={styles.playedCard}>
                      <AnimatedCardTile card={play.card} small delay={index * 25} />
                      <Text style={[styles.playedBy, { color: colors.mutedForeground }]}>P{play.player + 1}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
            <Text style={[styles.legalHint, { color: colors.mutedForeground }]}>
              {isPlaying ? legalCards.length > 0 ? 'Tap a legal card to play.' : 'Waiting for your turn.' : `Player ${state.currentPlayer + 1} is thinking…`}
            </Text>
          </>
        )}

        {(state.stage === 'deal-complete' || state.stage === 'match-complete') && (
          <View style={[styles.summary, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{state.stage === 'match-complete' ? 'Final match scores' : 'Tricks over or under target'}</Text>
            {state.targets.map((target, player) => (
              <View key={player} style={[styles.scoreRow, { borderBottomColor: colors.border }]}>
                <Text style={[styles.scoreName, { color: colors.foreground }]}>{player === 0 ? 'You' : `Bot ${player}`} · target {target}</Text>
                <Text style={[styles.scoreValue, { color: colors.foreground }]}>{state.stage === 'match-complete' ? state.matchScores[player] : `${state.tricksTaken[player]} tricks (${state.roundScores![player]! >= 0 ? '+' : ''}${state.roundScores![player]})`}</Text>
              </View>
            ))}
            {state.stage === 'deal-complete' ? (
              <Pressable testID="trick-next-deal" accessibilityRole="button" onPress={() => dispatch({ type: 'next-deal' })} style={[styles.primaryButton, { backgroundColor: colors.gold }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Next deal</Text>
                <Feather name="arrow-right" size={17} color={colors.primaryForeground} />
              </Pressable>
            ) : (
              <Pressable testID="trick-finish" accessibilityRole="button" onPress={() => router.replace('/' as never)} style={[styles.primaryButton, { backgroundColor: colors.gold }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Back to games</Text>
                <Feather name="home" size={17} color={colors.primaryForeground} />
              </Pressable>
            )}
          </View>
        )}
        <Text style={[styles.footer, { color: colors.mutedForeground }]}>Offline play · points only</Text>
      </ScrollView>
      <GameTutorial
        game={game}
        title={`How to play ${GAME_NAMES[game]}`}
        steps={game === '7-8'
          ? [
              'The non-dealer calls trump after seeing five cards and leads the first trick. Each player has five hand cards and five two-card table stacks.',
              'Play from your hand or a face-up table card. A covered card turns face up after its top card is played.',
              'Follow suit when possible. The two Sevens always count as trump.',
              'Play 15 tricks. The dealer targets seven; the other player targets eight.',
            ]
          : [
              'The dealer-right player calls trump after seeing the first five cards. Three players share a 30-card deck.',
              'Follow suit whenever possible and play counter-clockwise.',
              'Targets are two for the dealer, five for the dealer-right player, and three for the dealer-left player.',
              'Play 10 tricks; targets and match points rotate with the dealer.',
            ]}
      />
    </SafeAreaView>
  );
}

function suitName(suit: Suit) {
  return ({ S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' })[suit];
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 14, paddingTop: 7, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  back: { width: 37, height: 42, alignItems: 'center', justifyContent: 'center' },
  headingCopy: { flex: 1, gap: 1 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.4 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 22 },
  round: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  statusCard: { minHeight: 66, borderWidth: 1, borderRadius: 14, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  statusCopy: { flex: 1, gap: 4 },
  statusTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  statusSub: { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 14 },
  trumpBadge: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  trumpSymbol: { fontFamily: 'Inter_700Bold', fontSize: 19 },
  players: { gap: 8 },
  playerCard: { borderWidth: 1, borderRadius: 13, padding: 8, gap: 7 },
  playerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  playerHeading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  playerName: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  activeDot: { width: 6, height: 6, borderRadius: 4 },
  target: { fontFamily: 'Inter_700Bold', fontSize: 9 },
  dealerLabel: { fontFamily: 'Inter_700Bold', fontSize: 7, letterSpacing: 0.6 },
  playerStats: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statText: { fontFamily: 'Inter_400Regular', fontSize: 9 },
  trumpText: { fontFamily: 'Inter_600SemiBold', fontSize: 9 },
  tableStacks: { minHeight: 86, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  stackColumn: { width: 39, height: 84, position: 'relative' },
  stackCard: { position: 'absolute', left: 0 },
  handRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 5 },
  pullNote: { borderWidth: 1, borderRadius: 11, padding: 8, flexDirection: 'row', alignItems: 'center', gap: 7 },
  pullText: { flex: 1, fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 13 },
  callCard: { borderWidth: 1, borderRadius: 14, padding: 11, gap: 10 },
  sectionTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  callHint: { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 14 },
  suitButtons: { flexDirection: 'row', gap: 7 },
  suitButton: { flex: 1, minHeight: 43, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  suitButtonText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  currentTrick: { borderWidth: 1, borderRadius: 13, padding: 10, gap: 9 },
  trickCards: { flexDirection: 'row', justifyContent: 'center', gap: 14 },
  playedCard: { alignItems: 'center', gap: 3 },
  playedBy: { fontFamily: 'Inter_500Medium', fontSize: 8 },
  legalHint: { textAlign: 'center', fontFamily: 'Inter_500Medium', fontSize: 10, paddingVertical: 2 },
  summary: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 9 },
  scoreRow: { minHeight: 31, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  scoreName: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 9 },
  scoreValue: { fontFamily: 'Inter_600SemiBold', fontSize: 9, textAlign: 'right' },
  primaryButton: { minHeight: 46, borderRadius: 12, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  primaryText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  footer: { textAlign: 'center', fontFamily: 'Inter_400Regular', fontSize: 9, paddingBottom: 4 },
});
