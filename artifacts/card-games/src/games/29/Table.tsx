import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { suitLabel, suitSymbol, type Card, type Suit } from '@/src/core/cards';
import { AnimatedCardTile } from '@/src/games/AnimatedCardTile';
import { GameFeedback } from '@/src/games/GameFeedback';
import { GameTutorial } from '@/src/games/GameTutorial';
import { sortHand, twentyNineRank } from '@/src/core/handOrder';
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
import { botHasPairDeclaration, chooseTwentyNineAction } from './bot';
import {
  createTwentyNineGame,
  legalMoves,
  teamOf,
  twentyNineReducer,
  TWENTY_NINE_SEATS,
  TWENTY_NINE_SUITS,
  type PartnershipDifficulty,
  type TwentyNineAction,
  type TwentyNineState,
} from './rules';

const GAME_KEY = '29';
const TEAM_NAMES = ['South + North', 'West + East'];
const SUIT_NAMES: Record<Suit, string> = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };
const sameCard = (left: Card, right: Card) => left.suit === right.suit && left.rank === right.rank;

function difficultyFrom(value?: string | string[]): PartnershipDifficulty {
  const normalized = Array.isArray(value) ? value[0] : value;
  return normalized === 'easy' || normalized === 'hard' ? normalized : 'medium';
}

export function generateMetadata() {
  return createSeoMetadata('/trick/29/table');
}

/** One portrait per seat, in seat order. */
const PLAYER_IMAGES = [
  require('../../../assets/images/avatars/avatar-1.png'),
  require('../../../assets/images/avatars/avatar-2.png'),
  require('../../../assets/images/avatars/avatar-3.png'),
  require('../../../assets/images/avatars/avatar-4.png'),
];

/**
 * The trump card, shown between the two score cards. Face down until trump is revealed, then
 * it shows the trump suit. Nothing is shown until a trump has been set.
 */
function TrumpCard({ suit, revealed }: { suit: Suit | null; revealed: boolean }) {
  const colors = useColors();
  if (suit === null) return null;
  const red = suit === 'H' || suit === 'D';
  return (
    <View style={styles.trumpCardWrap}>
      <Text style={[styles.trumpCardLabel, { color: colors.mutedForeground }]}>Trump</Text>
      {revealed ? (
        <View testID="29-trump-card" style={styles.trumpCardFace}>
          <Text style={[styles.trumpCardSuit, { color: red ? '#D32F2F' : '#1A1A1A' }]}>{suitSymbol(suit)}</Text>
        </View>
      ) : (
        <View testID="29-trump-card" style={[styles.trumpCardFace, { backgroundColor: colors.cardBackNavy, borderColor: colors.cream }]}>
          <Text style={[styles.trumpCardSuit, { color: colors.cream }]}>?</Text>
        </View>
      )}
    </View>
  );
}

/**
 * Scorekeeper 6, following the 29 rules: a Red 6 (hearts) tracks positive points and a Black 6
 * (spades) tracks negative points. The 6 has six pips; a face-down card covers the top pips and
 * slides up as points are won, so each point uncovers one pip (up to six).
 */
const SCORE_FACE_W = 40;
const SCORE_FACE_H = 56;
function ScoreCards({ score, teamLabel }: { score: number; teamLabel: string }) {
  const colors = useColors();
  const points = Math.min(6, Math.abs(score));
  const colour = score < 0 ? '#1A1A1A' : '#D32F2F';
  const suit = score < 0 ? 'S' : 'H';
  // The cover hides the top (6 - points) of the six pips; a zero score hides them all.
  const coverHeight = ((6 - points) / 6) * SCORE_FACE_H;
  return (
    <View style={styles.scoreCardsWrap} accessibilityLabel={`${teamLabel} game points ${score}`}>
      <View style={styles.scoreCardsStack}>
        <View testID="29-score-face" style={[styles.scoreFace, { borderColor: colour }]}>
          <Text style={[styles.scoreFaceRank, { color: colour }]}>6</Text>
          <View style={styles.scorePipGrid}>
            {Array.from({ length: 6 }, (_, pip) => (
              <View key={pip} style={[styles.scorePip, { backgroundColor: colour }]} />
            ))}
          </View>
          <Text style={[styles.scoreFaceSuit, { color: colour }]}>{suitSymbol(suit)}</Text>
        </View>
        <View
          testID="29-score-cover"
          style={[styles.scoreCover, { height: coverHeight, backgroundColor: colors.cardBackNavy, borderColor: colors.cream, display: coverHeight > 0 ? 'flex' : 'none' }]}
        />
      </View>
      <Text style={[styles.scoreCardsText, { color: colors.foreground }]}>{teamLabel} {score > 0 ? `+${score}` : score}</Text>
    </View>
  );
}

/** Pause before a bot acts. Bids and passes get a full second so each one is visible; card play is quicker. */
const BID_PAUSE_MS = 1000;
const PLAY_PAUSE_MS = 500;

export default function TwentyNineTable() {
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{
    seed?: string;
    difficulty?: string;
    double?: string;
    lastTrick?: string;
    resume?: string;
  }>();
  const [state, setState] = useState<TwentyNineState>(() =>
    createInitialState(params.seed, params.difficulty, params.double, params.lastTrick),
  );
  const [resumeLoaded, setResumeLoaded] = useState(false);
  const [resumeError, setResumeError] = useState(false);
  const [selectedContract, setSelectedContract] = useState(16);
  const statsRecorded = useRef(false);
  const dispatch = (action: TwentyNineAction) => setState((current) => twentyNineReducer(current, action));

  useEffect(() => {
    let mounted = true;
    const restore = async () => {
      try {
        if (params.resume === 'true') {
          const saved = await loadGameResume<TwentyNineState>(GAME_KEY);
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
    const won = state.matchWinner === 0;
    void updateGameStats(GAME_KEY, { played: true, won, score: Math.max(0, state.teamScores[0]) });
  }, [resumeLoaded, state.stage, state.matchWinner, state.teamScores]);

  useEffect(() => {
    if (!resumeLoaded || state.stage !== 'playing' || state.pairDeclared) return;
    const pair = [1, 2, 3].map((player) => botHasPairDeclaration(state, player)).find(Boolean);
    if (!pair) return;
    const timer = setTimeout(() => dispatch(pair), 350);
    return () => clearTimeout(timer);
  }, [resumeLoaded, state]);

  // After each bid or pass, pause so the latest bet is seen before the next player acts.
  const [bidHold, setBidHold] = useState(false);
  const bidCount = (state.bidLog ?? []).length;
  useEffect(() => {
    if (!resumeLoaded || bidCount === 0) return;
    setBidHold(true);
    const timer = setTimeout(() => setBidHold(false), 1000);
    return () => clearTimeout(timer);
  }, [resumeLoaded, bidCount]);

  useEffect(() => {
    if (!resumeLoaded || state.currentPlayer === 0 || bidHold) return;
    if (!['auction', 'choose-trump', 'double', 'redouble', 'playing'].includes(state.stage)) return;
    const timer = setTimeout(() => {
      const action = chooseTwentyNineAction(state);
      if (action) dispatch(action);
    }, state.stage === 'playing' ? PLAY_PAUSE_MS : state.stage === 'auction' ? 0 : BID_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [resumeLoaded, state, bidHold]);

  const minimumContract = state.highestBid === null ? 16 : state.highestBid + 1;
  // Each new deal starts the contract picker at 16 again; a higher bid lifts it to the minimum.
  useEffect(() => {
    setSelectedContract(minimumContract);
  }, [state.dealNumber, minimumContract]);

  const humanMoves = useMemo(() => legalMoves(state, 0), [state]);
  const playable = (card: Card) =>
    humanMoves.some((move) => move.type === 'play-card' && sameCard(move.card, card));
  const playToken = `${state.playedCards.length}-${state.dealNumber}-${state.stage}`;

  if (!resumeLoaded) {
    return (
      <SafeAreaView style={[styles.safe, styles.center, { backgroundColor: colors.felt }]}>
        <SeoHeading style={[styles.title, { color: colors.foreground }]}>Twenty-Nine</SeoHeading>
        <Text style={[styles.loading, { color: colors.mutedForeground }]}>Loading saved game…</Text>
      </SafeAreaView>
    );
  }

  if (resumeError) {
    return (
      <SafeAreaView style={[styles.safe, styles.center, { backgroundColor: colors.felt }]}>
        <SeoHeading style={[styles.title, { color: colors.foreground }]}>Twenty-Nine</SeoHeading>
        <Text style={[styles.loading, { color: colors.foreground }]}>Could not load the saved game.</Text>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/' as never)} style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
          <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Back to games</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const humanTurn = state.currentPlayer === 0;
  const showPrivateTrump = state.bidder === 0 || state.trumpRevealed;
  const isActive = (player: number) =>
    state.currentPlayer === player && !['deal-complete', 'match-complete'].includes(state.stage);
  const playerPanel = (player: number) => {
    const team = teamOf(player);
    const role = player === 0 ? 'You' : player === 2 ? 'Partner' : 'Opponent';
    return (
      <View
        key={player}
        accessible
        accessibilityLabel={`${TWENTY_NINE_SEATS[player]}, ${role}, ${state.hands[player]!.length} cards, ${state.tricksTaken[player]} tricks`}
        style={[
          styles.seat,
          { backgroundColor: colors.feltLight, borderColor: isActive(player) ? colors.primary : colors.border },
          isActive(player) && styles.seatActive,
        ]}
      >
        <View style={styles.seatHeading}>
          <View style={styles.seatNameLine}>
            <Image source={PLAYER_IMAGES[player % PLAYER_IMAGES.length]} style={styles.seatAvatar} accessibilityIgnoresInvertColors />
            <Text style={[styles.seatName, { color: colors.foreground }]}>{TWENTY_NINE_SEATS[player]}</Text>
            {isActive(player) && <View style={[styles.activeDot, { backgroundColor: colors.success }]} />}
          </View>
          <Text style={[styles.seatRole, { color: team === 0 ? colors.primary : colors.mutedForeground }]}>
            {role} · Team {team + 1}
          </Text>
        </View>
        <Text style={[styles.seatMeta, { color: colors.mutedForeground }]}>
          {state.tricksTaken[player]} tricks · {state.hands[player]!.length} cards
          {state.bidder === player ? ` · ${state.highestBid}-point contract` : ''}
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname="/trick/29/table" />
      <SeoStructuredData pathname="/trick/29/table" />
      <GameFeedback token={playToken} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Platform.OS === 'web' ? 34 : 20 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Pressable testID="29-table-back" accessibilityRole="button" accessibilityLabel="Back to games" onPress={() => router.replace('/' as never)} style={styles.back}>
            <Feather name="arrow-left" size={20} color={colors.foreground} />
          </Pressable>
          <View style={styles.headerCopy}>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>OFFLINE PARTNERSHIP GAME</Text>
            <SeoHeading style={[styles.title, { color: colors.foreground }]}>Twenty-Nine</SeoHeading>
          </View>
          <Text style={[styles.dealNumber, { color: colors.mutedForeground }]}>Deal {state.dealNumber}</Text>
        </View>

        <View style={styles.cornerRow}>
          <ScoreCards score={state.teamScores[1]} teamLabel="Their" />
          <TrumpCard suit={state.trump} revealed={state.trumpRevealed} />
          <ScoreCards score={state.teamScores[0]} teamLabel="Our" />
        </View>
        <Text testID="29-contract-line" style={[styles.contractLine, { color: colors.foreground }]}>
          {state.bidder === null ? 'No bid yet' : state.trump === null ? `Highest bid: ${TWENTY_NINE_SEATS[state.bidder]} - ${state.highestBid}` : `Trump set by ${TWENTY_NINE_SEATS[state.bidder]} - ${state.highestBid}`}
        </Text>

        <View style={styles.seatTop}>{playerPanel(2)}</View>
        <View style={styles.tableRow}>
          <View style={styles.sideSeat}>{playerPanel(1)}</View>
          <View style={[styles.centerTable, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
            <Text style={[styles.centerTitle, { color: colors.foreground }]}>
              {state.stage === 'auction'
                ? 'Choose a contract'
                : state.stage === 'playing'
                  ? `${state.tricksCompleted + 1} of 8`
                  : state.stage === 'choose-trump'
                    ? 'Choose trump'
                    : state.stage === 'deal-complete'
                      ? 'Deal result'
                      : state.stage === 'match-complete'
                        ? 'Match complete'
                        : 'Contract'}
            </Text>
            {state.stage === 'auction' && (
              <View testID="29-bid-log" style={styles.bidLog}>
                <Text style={[styles.bidLogTitle, { color: colors.foreground }]}>Bidding from 16</Text>
                {(state.bidLog ?? []).length === 0 ? (
                  <Text style={[styles.bidLogLine, { color: colors.mutedForeground }]}>No bids yet</Text>
                ) : (
                  (state.bidLog ?? []).map((entry, index) => (
                    <Text key={index} style={[styles.bidLogLine, { color: colors.foreground }]}>{entry}</Text>
                  ))
                )}
              </View>
            )}
            <Text testID="29-last-action" accessibilityLiveRegion="polite" style={[styles.centerSub, styles.lastAction, { color: state.stage === 'auction' || state.stage === 'choose-trump' ? colors.gold : colors.mutedForeground }]}>{state.lastMessage}</Text>
            {(state.stage === 'deal-complete' || state.stage === 'match-complete') && (
              <Text testID="29-deal-points" style={[styles.centerSub, styles.lastAction, { color: colors.gold }]}>
                {(() => {
                  const bidTeam = state.bidder === null ? 0 : state.bidder % 2;
                  const made = state.teamCardPoints[bidTeam] >= (state.highestBid ?? 0);
                  const winner = made ? bidTeam : 1 - bidTeam;
                  const points = state.multiplier;
                  return `Team 1: ${state.teamCardPoints[0]} card points · Team 2: ${state.teamCardPoints[1]} card points. Contract ${made ? 'made' : 'missed'}: Team ${winner + 1} scores ${points} game point${points > 1 ? 's' : ''}.`;
                })()}
              </Text>
            )}
            <View style={styles.trickArea}>
              {state.trick.length === 0 ? (
                <Text style={[styles.emptyTrick, { color: colors.mutedForeground }]}>Trick cards appear here</Text>
              ) : state.trick.map((play, index) => (
                <View key={`${play.player}-${index}`} style={styles.playedCard}>
                  <AnimatedCardTile card={play.card} delay={index * 35} />
                  <Text style={[styles.playedLabel, { color: colors.mutedForeground }]}>{TWENTY_NINE_SEATS[play.player]}</Text>
                </View>
              ))}
            </View>
            <View style={styles.trumpRow}>
              <Feather name="eye" size={14} color={colors.primary} />
              <Text style={[styles.trumpText, { color: colors.foreground }]}>
                {showPrivateTrump && state.trump
                  ? `${SUIT_NAMES[state.trump]}${state.trumpRevealed ? ' · revealed' : ' · your private trump'}`
                  : 'Trump is hidden'}
              </Text>
            </View>
            {state.bidder !== null && (
              <Text style={[styles.contractText, { color: colors.mutedForeground }]}>
                {TWENTY_NINE_SEATS[state.bidder]} · {state.highestBid}-point contract · ×{state.multiplier}
              </Text>
            )}
          </View>
          <View style={styles.sideSeat}>{playerPanel(3)}</View>
        </View>
        <View style={styles.seatBottom}>{playerPanel(0)}</View>

        {(state.stage === 'auction' || state.stage === 'choose-trump') && (
          <View style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Your cards</Text>
            <View style={styles.handRow}>
              {sortHand(state.hands[0]!, twentyNineRank(state.trump)).map((card, index) => (
                <AnimatedCardTile
                  key={`${card.suit}${card.rank}`}
                  card={card}
                  delay={index * 20}
                  testID={`29-bid-hand-${card.suit}-${card.rank}`}
                />
              ))}
            </View>
          </View>
        )}

        {state.stage === 'auction' && humanTurn && !bidHold && (
          <View style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Choose your contract</Text>
            <Text style={[styles.instruction, { color: colors.mutedForeground }]}>
              {state.highestBid === null || state.bidder === null ? 'Call from 16 to 28 points, or pass.' : `${TWENTY_NINE_SEATS[state.bidder]} has the highest contract at ${state.highestBid}. Choose higher or pass.`}
            </Text>
            <View style={styles.contractSelector}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Lower contract"
                disabled={selectedContract <= minimumContract}
                onPress={() => setSelectedContract((value) => Math.max(minimumContract, value - 1))}
                style={[styles.stepButton, { backgroundColor: colors.muted }, selectedContract <= minimumContract && styles.disabled]}
              >
                <Feather name="minus" size={18} color={colors.foreground} />
              </Pressable>
              <Text accessibilityLiveRegion="polite" style={[styles.contractNumber, { color: colors.foreground }]}>{selectedContract}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Raise contract"
                disabled={selectedContract >= 28}
                onPress={() => setSelectedContract((value) => Math.min(28, value + 1))}
                style={[styles.stepButton, { backgroundColor: colors.muted }, selectedContract >= 28 && styles.disabled]}
              >
                <Feather name="plus" size={18} color={colors.foreground} />
              </Pressable>
            </View>
            <View style={styles.actionRow}>
              <Pressable testID="29-pass" accessibilityRole="button" onPress={() => dispatch({ type: 'pass' })} style={[styles.secondaryButton, { borderColor: colors.border }]}>
                <Text style={[styles.secondaryText, { color: colors.foreground }]}>Pass</Text>
              </Pressable>
              <Pressable testID="29-contract" accessibilityRole="button" onPress={() => dispatch({ type: 'bid', amount: selectedContract })} style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Call {selectedContract}</Text>
              </Pressable>
            </View>
          </View>
        )}

        {state.stage === 'choose-trump' && state.bidder === 0 && (
          <View style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Choose your private trump</Text>
            <View style={styles.suitButtons}>
              {TWENTY_NINE_SUITS.map((suit) => (
                <Pressable
                  key={suit}
                  testID={`29-trump-${suit}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Choose ${SUIT_NAMES[suit]} as trump`}
                  onPress={() => dispatch({ type: 'choose-trump', suit })}
                  style={[styles.suitButton, { backgroundColor: colors.primary }]}
                >
                  <Text style={[styles.suitSymbol, { color: colors.primaryForeground }]}>{suitSymbol(suit)}</Text>
                  <Text style={[styles.suitName, { color: colors.primaryForeground }]}>{SUIT_NAMES[suit]}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {(state.stage === 'double' || state.stage === 'redouble') && humanTurn && (
          <View style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              {state.stage === 'double' ? 'Double the contract?' : 'Redouble the contract?'}
            </Text>
            <Text style={[styles.instruction, { color: colors.mutedForeground }]}>
              {state.stage === 'double' ? 'A double makes the deal worth two game points.' : 'A redouble makes the deal worth four game points.'}
            </Text>
            <View style={styles.actionRow}>
              <Pressable accessibilityRole="button" onPress={() => dispatch({ type: 'continue' })} style={[styles.secondaryButton, { borderColor: colors.border }]}>
                <Text style={[styles.secondaryText, { color: colors.foreground }]}>Continue</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => dispatch({ type: state.stage === 'double' ? 'double' : 'redouble' })} style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>{state.stage === 'double' ? 'Double' : 'Redouble'}</Text>
              </Pressable>
            </View>
          </View>
        )}

        {state.stage === 'playing' && (
          <View style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.actionHeader}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Your hand · South</Text>
                <Text style={[styles.instruction, { color: colors.mutedForeground }]}>
                  {humanTurn ? 'Follow suit when possible. Tap a card to play.' : `${TWENTY_NINE_SEATS[state.currentPlayer]} is playing.`}
                </Text>
              </View>
              {humanTurn && humanMoves.some((move) => move.type === 'reveal-trump') && (
                <Pressable
                  testID="29-reveal-trump"
                  accessibilityRole="button"
                  onPress={() => dispatch({ type: 'reveal-trump' })}
                  style={[styles.revealButton, { backgroundColor: colors.secondary }]}
                >
                  <Text style={[styles.revealText, { color: colors.foreground }]}>Reveal trump</Text>
                </Pressable>
              )}
            </View>
            <View style={styles.handRow}>
              {sortHand(state.hands[0]!, twentyNineRank(state.trump)).map((card, index) => (
                <AnimatedCardTile
                  key={`${card.suit}${card.rank}`}
                  card={card}
                  delay={index * 20}
                  onPress={humanTurn && playable(card) ? () => dispatch({ type: 'play-card', card }) : undefined}
                  testID={`29-hand-${card.suit}-${card.rank}`}
                />
              ))}
            </View>
            {humanMoves.some((move) => move.type === 'declare-pair' && move.player === 0) && (
              <Pressable
                testID="29-declare-pair"
                accessibilityRole="button"
                onPress={() => dispatch({ type: 'declare-pair', player: 0 })}
                style={[styles.secondaryButton, { borderColor: colors.primary }]}
              >
                <Text style={[styles.secondaryText, { color: colors.primary }]}>Declare Pair · K + Q of trump</Text>
              </Pressable>
            )}
          </View>
        )}

        {(state.stage === 'deal-complete' || state.stage === 'match-complete') && (
          <View style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              {state.stage === 'match-complete' ? `Team ${state.matchWinner! + 1} wins the match` : 'Deal result'}
            </Text>
            <Text style={[styles.instruction, { color: colors.mutedForeground }]}>{state.lastMessage}</Text>
            <View style={styles.resultGrid}>
              {[0, 1].map((team) => (
                <View key={team} style={[styles.resultTile, { backgroundColor: colors.feltLight }]}>
                  <Text style={[styles.resultTitle, { color: colors.foreground }]}>Team {team + 1}</Text>
                  <Text style={[styles.resultText, { color: colors.mutedForeground }]}>
                    {state.teamCardPoints[team as 0 | 1]} card points · {state.teamScores[team as 0 | 1]} game points
                  </Text>
                </View>
              ))}
            </View>
            {state.stage === 'deal-complete' ? (
              <Pressable testID="29-next-deal" accessibilityRole="button" onPress={() => dispatch({ type: 'next-deal' })} style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Next deal</Text>
                <Feather name="arrow-right" size={17} color={colors.primaryForeground} />
              </Pressable>
            ) : (
              <Pressable testID="29-finish" accessibilityRole="button" onPress={() => router.replace('/' as never)} style={[styles.primaryButton, { backgroundColor: colors.primary }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Back to games</Text>
                <Feather name="home" size={17} color={colors.primaryForeground} />
              </Pressable>
            )}
          </View>
        )}

        <Pressable accessibilityRole="button" onPress={() => router.push('/rules/29' as never)} style={styles.rulesLink}>
          <Feather name="book-open" size={15} color={colors.mutedForeground} />
          <Text style={[styles.rulesText, { color: colors.mutedForeground }]}>Read the rules</Text>
        </Pressable>
        <Text style={[styles.footer, { color: colors.mutedForeground }]}>Offline play · points only</Text>
      </ScrollView>
      <GameTutorial
        game={GAME_KEY}
        title="How to play 29"
        steps={[
          'You sit South with North. East and West are the opposing team.',
          'Choose a contract from 16 to 28 points. Your trump suit stays private until someone cannot follow suit.',
          'Follow suit when you can. The first void player can reveal trump; the contract caller must reveal if they are first.',
          'Collect card points, declare Pair after a post-reveal trick win, and reach +6 or −6 game points.',
        ]}
      />
    </SafeAreaView>
  );
}

function createInitialState(
  seedValue?: string | string[],
  difficultyValue?: string | string[],
  doubleValue?: string | string[],
  lastTrickValue?: string | string[],
): TwentyNineState {
  const seed = Number(Array.isArray(seedValue) ? seedValue[0] : seedValue) || Date.now();
  const double = Array.isArray(doubleValue) ? doubleValue[0] : doubleValue;
  const lastTrick = Array.isArray(lastTrickValue) ? lastTrickValue[0] : lastTrickValue;
  return createTwentyNineGame(seed, difficultyFrom(difficultyValue), {
    doubleRedoubleEnabled: double === 'true',
    lastTrickPointEnabled: lastTrick === 'true',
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
  dealNumber: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  scoreCardsWrap: { alignItems: 'center', gap: 2 },
  scoreCardsStack: { width: 62, height: 70 },
  scoreFace: { position: 'absolute', left: 0, top: 0, width: 40, height: 56, borderRadius: 6, borderWidth: 1.5, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  scorePipGrid: { flexDirection: 'row', flexWrap: 'wrap', width: 24, justifyContent: 'space-between', rowGap: 3 },
  scorePip: { width: 9, height: 9, borderRadius: 5 },
  scoreFaceRank: { fontFamily: 'Inter_700Bold', fontSize: 18, lineHeight: 20 },
  scoreFaceSuit: { fontFamily: 'Inter_700Bold', fontSize: 14, lineHeight: 16 },
  scoreCover: { position: 'absolute', left: 0, top: 0, width: 40, borderRadius: 6, borderWidth: 1, overflow: 'hidden' },
  scoreCardsText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  contractLine: { textAlign: 'center', fontFamily: 'Inter_700Bold', fontSize: 13 },
  cornerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 4 },
  cornerLeft: { gap: 2 },
  cornerRight: { gap: 2, alignItems: 'flex-end' },
  cornerText: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  seatTop: { alignItems: 'center' },
  seatBottom: { alignItems: 'center' },
  tableRow: { flexDirection: 'row', alignItems: 'stretch', gap: 5 },
  sideSeat: { width: 77, justifyContent: 'center' },
  seat: { width: '100%', borderWidth: 1, borderRadius: 12, padding: 7, gap: 5 },
  seatActive: { borderWidth: 2 },
  seatHeading: { gap: 2 },
  seatNameLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  seatName: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  seatAvatar: { width: 26, height: 26, borderRadius: 13, borderWidth: 1, borderColor: '#2D4A3C' },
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
  trumpText: { fontFamily: 'Inter_600SemiBold', fontSize: 9, textTransform: 'capitalize' },
  contractText: { fontFamily: 'Inter_400Regular', fontSize: 8, textAlign: 'center' },
  actionCard: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 10 },
  sectionTitle: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  instruction: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 17 },
  contractSelector: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 20 },
  stepButton: { minWidth: 48, minHeight: 48, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  contractNumber: { minWidth: 42, textAlign: 'center', fontFamily: 'Inter_700Bold', fontSize: 26 },
  disabled: { opacity: 0.45 },
  actionRow: { flexDirection: 'row', gap: 9 },
  secondaryButton: { minHeight: 48, flex: 1, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9 },
  secondaryText: { fontFamily: 'Inter_600SemiBold', fontSize: 12, textAlign: 'center' },
  primaryButton: { minHeight: 48, flex: 1, borderRadius: 12, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  primaryText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  suitButtons: { flexDirection: 'row', gap: 6 },
  suitButton: { minHeight: 57, flex: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 2 },
  suitSymbol: { fontSize: 19 },
  suitName: { fontFamily: 'Inter_600SemiBold', fontSize: 8, textTransform: 'capitalize' },
  actionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  revealButton: { minHeight: 44, borderRadius: 11, justifyContent: 'center', paddingHorizontal: 11 },
  revealText: { fontFamily: 'Inter_700Bold', fontSize: 10 },
  handRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 4 },
  bidLog: { alignItems: 'center', gap: 2 },
  bidLogTitle: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  bidLogLine: { fontFamily: 'Inter_400Regular', fontSize: 12 },
  lastAction: { fontFamily: 'Inter_700Bold', fontSize: 15, textAlign: 'center' },
  trumpCardWrap: { alignItems: 'center', gap: 3 },
  trumpCardLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  trumpCardFace: { width: 40, height: 56, borderRadius: 7, borderWidth: 1, borderColor: '#D0D0D0', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', gap: 2 },
  trumpCardSuit: { fontFamily: 'Inter_700Bold', fontSize: 22 },
  trumpCardName: { fontFamily: 'Inter_400Regular', fontSize: 9, color: '#555555' },
  resultGrid: { flexDirection: 'row', gap: 8 },
  resultTile: { flex: 1, borderRadius: 12, padding: 10, gap: 5 },
  resultTitle: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  resultText: { fontFamily: 'Inter_400Regular', fontSize: 9, lineHeight: 14 },
  rulesLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  rulesText: { fontFamily: 'Inter_500Medium', fontSize: 11 },
  footer: { textAlign: 'center', fontFamily: 'Inter_400Regular', fontSize: 9, paddingBottom: 3 },
});
