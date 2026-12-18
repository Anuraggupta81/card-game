import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { suitLabel, suitSymbol, type Card } from '@/src/core/cards';
import { AnimatedCardTile } from '@/src/games/AnimatedCardTile';
import { sortHand } from '@/src/core/handOrder';
import { GameFeedback } from '@/src/games/GameFeedback';
import { GameTutorial } from '@/src/games/GameTutorial';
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
import { chooseDehlaPakadAction } from './bot';
import {
  createDehlaPakadGame,
  dehlaPakadReducer,
  isTen,
  legalMoves,
  type DehlaPakadAction,
  type DehlaPakadState,
} from './rules';
import { teamOf, TWENTY_NINE_SEATS, type PartnershipDifficulty } from '../29/rules';

const GAME_KEY = 'dehla-pakad';
const TEAM_NAMES = ['South + North', 'West + East'];
const sameCard = (left: Card, right: Card) => left.suit === right.suit && left.rank === right.rank;

function difficultyFrom(value?: string | string[]): PartnershipDifficulty {
  const normalized = Array.isArray(value) ? value[0] : value;
  return normalized === 'easy' || normalized === 'hard' ? normalized : 'medium';
}

function valueOf(value?: string | string[]): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export function generateMetadata() {
  return createSeoMetadata('/trick/dehla-pakad/table');
}

export default function DehlaPakadTable() {
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{
    seed?: string;
    difficulty?: string;
    kotTarget?: string;
    twoTens?: string;
    resume?: string;
  }>();
  const [state, setState] = useState<DehlaPakadState>(() =>
    createInitialState(params.seed, params.difficulty, params.kotTarget, params.twoTens),
  );
  const [resumeLoaded, setResumeLoaded] = useState(false);
  const [resumeError, setResumeError] = useState(false);
  const statsRecorded = useRef(false);
  const dispatch = (action: DehlaPakadAction) => setState((current) => dehlaPakadReducer(current, action));

  useEffect(() => {
    let mounted = true;
    const restore = async () => {
      try {
        if (params.resume === 'true') {
          const saved = await loadGameResume<DehlaPakadState>(GAME_KEY);
          if (mounted && saved && saved.stage !== 'match-complete') setState(saved);
          else if (saved) await clearGameResume(GAME_KEY);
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
  }, [params.resume]);

  useEffect(() => {
    if (!resumeLoaded || resumeError) return;
    if (state.stage === 'match-complete') void clearGameResume(GAME_KEY);
    else void saveGameResume(GAME_KEY, state);
  }, [resumeLoaded, resumeError, state]);

  useEffect(() => {
    if (!resumeLoaded || state.stage !== 'match-complete' || statsRecorded.current) return;
    statsRecorded.current = true;
    void updateGameStats(GAME_KEY, {
      played: true,
      won: state.matchWinner === 0,
      score: state.kotsByTeam[0],
    });
  }, [resumeLoaded, state.stage, state.matchWinner, state.kotsByTeam]);

  useEffect(() => {
    if (!resumeLoaded || state.stage !== 'playing' || state.currentPlayer === 0) return;
    const timer = setTimeout(() => {
      const action = chooseDehlaPakadAction(state);
      if (action) dispatch(action);
    }, 560);
    return () => clearTimeout(timer);
  }, [resumeLoaded, state]);

  const humanMoves = useMemo(() => legalMoves(state, 0), [state]);
  const canPlay = (card: Card) =>
    humanMoves.some((move) => move.type === 'play-card' && sameCard(move.card, card));
  const playToken = `${state.playedCards.length}-${state.handNumber}-${state.stage}`;
  const humanTurn = state.currentPlayer === 0;

  if (!resumeLoaded) {
    return (
      <SafeAreaView style={[styles.safe, styles.center, { backgroundColor: colors.felt }]}>
        <SeoHeading style={[styles.title, { color: colors.foreground }]}>Dehla Pakad</SeoHeading>
        <Text style={[styles.loading, { color: colors.mutedForeground }]}>Loading saved game…</Text>
      </SafeAreaView>
    );
  }
  if (resumeError) {
    return (
      <SafeAreaView style={[styles.safe, styles.center, { backgroundColor: colors.felt }]}>
        <SeoHeading style={[styles.title, { color: colors.foreground }]}>Dehla Pakad</SeoHeading>
        <Text style={[styles.loading, { color: colors.foreground }]}>Could not load the saved game.</Text>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/' as never)} style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
          <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Back to games</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const isActive = (player: number) => state.stage === 'playing' && state.currentPlayer === player;
  const playerPanel = (player: number) => (
    <View
      key={player}
      accessible
      accessibilityLabel={`${TWENTY_NINE_SEATS[player]}, Team ${teamOf(player) + 1}, ${state.tricksTaken[player]} tricks, ${state.hands[player]!.length} cards`}
      style={[
        styles.seat,
        { backgroundColor: colors.feltLight, borderColor: isActive(player) ? colors.primary : colors.border },
        isActive(player) && styles.seatActive,
      ]}
    >
      <View style={styles.seatHeading}>
        <View style={styles.seatNameLine}>
          <Text style={[styles.seatName, { color: colors.foreground }]}>{TWENTY_NINE_SEATS[player]}</Text>
          {isActive(player) && <View style={[styles.activeDot, { backgroundColor: colors.success }]} />}
        </View>
        <Text style={[styles.seatRole, { color: teamOf(player) === 0 ? colors.primary : colors.mutedForeground }]}>
          {player === 0 ? 'You' : player === 2 ? 'Partner' : 'Opponent'} · Team {teamOf(player) + 1}
        </Text>
      </View>
      <Text style={[styles.seatMeta, { color: colors.mutedForeground }]}>
        {state.tricksTaken[player]} tricks · {state.hands[player]!.length} cards
      </Text>
    </View>
  );

  const pendingPileTens = state.centerPile.filter((play) => isTen(play.card)).length;
  const playerWithPendingCapture =
    state.centerPile.length > 0 && state.lastPileWinner !== null
      ? TWENTY_NINE_SEATS[state.lastPileWinner]
      : null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname="/trick/dehla-pakad/table" />
      <SeoStructuredData pathname="/trick/dehla-pakad/table" />
      <GameFeedback token={playToken} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Platform.OS === 'web' ? 34 : 20 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable testID="dehla-table-back" accessibilityRole="button" accessibilityLabel="Back to games" onPress={() => router.replace('/' as never)} style={styles.back}>
            <Feather name="arrow-left" size={20} color={colors.foreground} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>OFFLINE PARTNERSHIP GAME</Text>
            <SeoHeading style={[styles.title, { color: colors.foreground }]}>Dehla Pakad</SeoHeading>
          </View>
          <Text style={[styles.handNumber, { color: colors.mutedForeground }]}>Hand {state.handNumber}</Text>
        </View>

        <View style={[styles.scoreCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.scoreTeams}>
            {[0, 1].map((team) => (
              <View key={team} style={styles.teamScore}>
                <Text style={[styles.teamLabel, { color: colors.mutedForeground }]}>Team {team + 1}</Text>
                <Text style={[styles.teamMembers, { color: colors.foreground }]}>{TEAM_NAMES[team]}</Text>
                <Text style={[styles.kotValue, { color: team === 0 ? colors.primary : colors.foreground }]}>
                  {state.kotsByTeam[team as 0 | 1]} / {state.kotTarget} Kots
                </Text>
                <Text style={[styles.teamPoints, { color: colors.mutedForeground }]}>
                  {state.handWinsByTeam[team as 0 | 1]} hands · {state.capturedTensByTeam[team as 0 | 1]} tens
                </Text>
              </View>
            ))}
          </View>
          <View style={styles.kotTrack} accessibilityLabel={`Kot score: Team 1 ${state.kotsByTeam[0]} of ${state.kotTarget}, Team 2 ${state.kotsByTeam[1]} of ${state.kotTarget}`}>
            {[0, 1].map((team) => (
              <View key={team} style={styles.trackTeam}>
                {Array.from({ length: state.kotTarget }, (_, index) => (
                  <View
                    key={index}
                    style={[
                      styles.trackKot,
                      { backgroundColor: index < state.kotsByTeam[team as 0 | 1] ? colors.primary : colors.muted },
                    ]}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>

        <View style={styles.seatTop}>{playerPanel(2)}</View>
        <View style={styles.tableRow}>
          <View style={styles.sideSeat}>{playerPanel(1)}</View>
          <View style={[styles.centerTable, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
            <Text style={[styles.centerTitle, { color: colors.foreground }]}>
              {state.stage === 'playing'
                ? `${state.tricksPlayed + 1} of 13 tricks`
                : state.stage === 'hand-complete'
                  ? 'Hand summary'
                  : 'Match complete'}
            </Text>
            <Text style={[styles.centerSub, { color: colors.mutedForeground }]}>{state.lastMessage}</Text>
            <View style={styles.trickArea}>
              {state.trick.length === 0 ? (
                <Text style={[styles.emptyTrick, { color: colors.mutedForeground }]}>Trick cards appear here</Text>
              ) : state.trick.map((play, index) => (
                <View key={`${play.player}-${index}`} style={styles.playedCard}>
                  <AnimatedCardTile card={play.card} small delay={index * 35} />
                  <Text style={[styles.playedLabel, { color: colors.mutedForeground }]}>{TWENTY_NINE_SEATS[play.player]}</Text>
                </View>
              ))}
            </View>
            <View style={styles.trumpRow}>
              <Feather name="flag" size={14} color={colors.primary} />
              <Text style={[styles.trumpText, { color: colors.foreground }]}>
                {state.trump ? `${suitLabel(state.trump)} trump` : 'No trump yet'}
              </Text>
            </View>
            <Text style={[styles.centerSub, { color: colors.mutedForeground }]}>
              {state.dealPhase === 'first-five' ? 'First five cards · 5 tricks' : 'Full hand · 13 tricks'}
            </Text>
          </View>
          <View style={styles.sideSeat}>{playerPanel(3)}</View>
        </View>
        <View style={styles.seatBottom}>{playerPanel(0)}</View>

        <View style={[styles.pileCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.pileCopy}>
            <Text style={[styles.pileTitle, { color: colors.foreground }]}>Centre pile</Text>
            <Text style={[styles.pileSub, { color: colors.mutedForeground }]}>
              {state.centerPile.length} cards · {pendingPileTens} ten{pendingPileTens === 1 ? '' : 's'} waiting
            </Text>
          </View>
          <View style={styles.pileStack} accessibilityLabel={`${state.centerPile.length} face-down cards in the centre pile`}>
            {state.centerPile.slice(-3).map((play, index) => (
              <AnimatedCardTile
                key={`${play.card.suit}${play.card.rank}`}
                hidden
                small
                delay={index * 25}
              />
            ))}
          </View>
          {playerWithPendingCapture ? (
            <View style={[styles.captureMarker, { backgroundColor: colors.secondary }]}>
              <Feather name="repeat" size={13} color={colors.foreground} />
              <Text style={[styles.captureText, { color: colors.foreground }]}>
                1 more trick to collect · {playerWithPendingCapture}
              </Text>
            </View>
          ) : (
            <Text style={[styles.pileSub, { color: colors.mutedForeground }]}>Play to start the centre pile.</Text>
          )}
        </View>

        {state.stage === 'playing' && (
          <View style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.actionHeader}>
              <View style={styles.actionCopy}>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Your hand · South</Text>
                <Text style={[styles.instruction, { color: colors.mutedForeground }]}>
                  {humanTurn ? 'Follow suit when you can. Tap a card to play.' : `${TWENTY_NINE_SEATS[state.currentPlayer]} is playing.`}
                </Text>
              </View>
              <Text style={[styles.cardCount, { color: colors.primary }]}>
                {state.hands[0]!.length} cards
              </Text>
            </View>
            <View style={styles.handRow}>
              {sortHand(state.hands[0]!).map((card, index) => (
                <AnimatedCardTile
                  key={`${card.suit}${card.rank}`}
                  card={card}
                  small
                  delay={index * 18}
                  onPress={humanTurn && canPlay(card) ? () => dispatch({ type: 'play-card', card }) : undefined}
                  testID={`dehla-hand-${card.suit}-${card.rank}`}
                />
              ))}
            </View>
          </View>
        )}

        {(state.stage === 'hand-complete' || state.stage === 'match-complete') && (
          <View style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              {state.stage === 'match-complete'
                ? `Team ${state.matchWinner! + 1} wins the match`
                : state.handWinner === null
                  ? 'No team won this hand'
                  : `Team ${state.handWinner + 1} wins the hand`}
            </Text>
            <Text style={[styles.instruction, { color: colors.mutedForeground }]}>{state.lastMessage}</Text>
            <View style={styles.resultGrid}>
              {[0, 1].map((team) => (
                <View key={team} style={[styles.resultTile, { backgroundColor: colors.feltLight }]}>
                  <Text style={[styles.resultTitle, { color: colors.foreground }]}>Team {team + 1}</Text>
                  <Text style={[styles.resultText, { color: colors.mutedForeground }]}>
                    {state.capturedTensByTeam[team as 0 | 1]} tens · {state.kotsByTeam[team as 0 | 1]} Kots
                    {state.kotsAwardedThisHand > 0 && state.handWinner === team ? ' · Kot this hand' : ''}
                  </Text>
                </View>
              ))}
            </View>
            {state.stage === 'hand-complete' ? (
              <Pressable testID="dehla-next-hand" accessibilityRole="button" onPress={() => dispatch({ type: 'next-hand' })} style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Next hand</Text>
                <Feather name="arrow-right" size={17} color={colors.primaryForeground} />
              </Pressable>
            ) : (
              <Pressable testID="dehla-finish" accessibilityRole="button" onPress={() => router.replace('/' as never)} style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Back to games</Text>
                <Feather name="home" size={17} color={colors.primaryForeground} />
              </Pressable>
            )}
          </View>
        )}

        <Pressable accessibilityRole="button" onPress={() => router.push('/rules/dehla-pakad' as never)} style={styles.rulesLink}>
          <Feather name="book-open" size={15} color={colors.mutedForeground} />
          <Text style={[styles.rulesText, { color: colors.mutedForeground }]}>Read the rules</Text>
        </Pressable>
        <Text style={[styles.footer, { color: colors.mutedForeground }]}>Offline play · points only</Text>
      </ScrollView>
      <GameTutorial
        game={GAME_KEY}
        title="How to play Dehla Pakad"
        steps={[
          'You sit South with North. Your team plays against East and West.',
          'Follow suit when possible. The first player who cannot follow sets trump with the suit they play.',
          'Tricks stay in the centre until the same player wins two tricks in a row. The last trick takes any remaining cards.',
          'Capture the tens: three tens win the hand; four tens or seven hands in a row earn a Kot.',
        ]}
      />
    </SafeAreaView>
  );
}

function createInitialState(
  seedValue?: string | string[],
  difficultyValue?: string | string[],
  targetValue?: string | string[],
  houseRuleValue?: string | string[],
): DehlaPakadState {
  const seed = Number(valueOf(seedValue)) || Date.now();
  const kotTarget = Number(valueOf(targetValue)) || 3;
  return createDehlaPakadGame(seed, difficultyFrom(difficultyValue), {
    kotTarget,
    twoTensWithLastTrick: valueOf(houseRuleValue) === 'true',
  });
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  loading: { fontFamily: 'Inter_600SemiBold', fontSize: 16, textAlign: 'center' },
  content: { paddingHorizontal: 14, paddingTop: 7, gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerCopy: { flex: 1, gap: 1 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.2 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 22 },
  handNumber: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  scoreCard: { borderWidth: 1, borderRadius: 17, padding: 12, gap: 9 },
  scoreTeams: { flexDirection: 'row', gap: 10 },
  teamScore: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 3 },
  teamLabel: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 0.7 },
  teamMembers: { fontFamily: 'Inter_500Medium', fontSize: 10 },
  kotValue: { fontFamily: 'Inter_700Bold', fontSize: 18, lineHeight: 24 },
  teamPoints: { fontFamily: 'Inter_400Regular', fontSize: 9, textAlign: 'center' },
  kotTrack: { flexDirection: 'row', gap: 10 },
  trackTeam: { flex: 1, flexDirection: 'row', gap: 3 },
  trackKot: { flex: 1, height: 5, borderRadius: 3 },
  seatTop: { alignItems: 'center' },
  seatBottom: { alignItems: 'center' },
  tableRow: { flexDirection: 'row', alignItems: 'stretch', gap: 5 },
  sideSeat: { width: 77, justifyContent: 'center' },
  seat: { width: '100%', borderWidth: 1, borderRadius: 12, padding: 7, gap: 5 },
  seatActive: { borderWidth: 2 },
  seatHeading: { gap: 2 },
  seatNameLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  seatName: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  activeDot: { width: 7, height: 7, borderRadius: 4 },
  seatRole: { fontFamily: 'Inter_500Medium', fontSize: 8 },
  seatMeta: { fontFamily: 'Inter_400Regular', fontSize: 8, lineHeight: 12 },
  centerTable: { flex: 1, minHeight: 188, borderWidth: 1, borderRadius: 15, padding: 9, alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  centerTitle: { fontFamily: 'Inter_700Bold', fontSize: 12, textAlign: 'center' },
  centerSub: { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 13, textAlign: 'center' },
  trickArea: { minHeight: 64, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 5 },
  emptyTrick: { fontFamily: 'Inter_400Regular', fontSize: 9, textAlign: 'center' },
  playedCard: { alignItems: 'center', gap: 2 },
  playedLabel: { fontFamily: 'Inter_500Medium', fontSize: 7 },
  trumpRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  trumpText: { fontFamily: 'Inter_600SemiBold', fontSize: 9 },
  pileCard: { borderWidth: 1, borderRadius: 14, padding: 11, gap: 8 },
  pileCopy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pileTitle: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  pileSub: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  pileStack: { minHeight: 52, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5 },
  captureMarker: { minHeight: 36, borderRadius: 11, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 7 },
  captureText: { flex: 1, fontFamily: 'Inter_700Bold', fontSize: 10 },
  actionCard: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 10 },
  actionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  actionCopy: { flex: 1, gap: 4 },
  sectionTitle: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  instruction: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17 },
  cardCount: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  handRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 },
  resultGrid: { flexDirection: 'row', gap: 8 },
  resultTile: { flex: 1, borderRadius: 12, padding: 10, gap: 5 },
  resultTitle: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  resultText: { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 14 },
  primaryButton: { minHeight: 48, borderRadius: 12, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  primaryText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  rulesLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  rulesText: { fontFamily: 'Inter_500Medium', fontSize: 11 },
  footer: { textAlign: 'center', fontFamily: 'Inter_400Regular', fontSize: 9, paddingBottom: 3 },
});
