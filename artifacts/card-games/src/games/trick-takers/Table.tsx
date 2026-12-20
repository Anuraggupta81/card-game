import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { AnimatedCardTile } from '@/src/games/AnimatedCardTile';
import { GameFeedback } from '@/src/games/GameFeedback';
import { GameTutorial } from '@/src/games/GameTutorial';
import { sortHand } from '@/src/core/handOrder';
import { suitLabel, suitSymbol, type Suit } from '@/src/core/cards';
import { chooseTrickAction } from './bot';
import {
  createTrickGame,
  effectiveSuit,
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

/** How long a finished trick stays on the table. */
const TRICK_HOLD_MS = 1200;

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
  // A finished trick stays on the table briefly before the next turn starts.
  const [heldTrick, setHeldTrick] = useState<TrickGameState['trick'] | null>(null);
  const seenTricks = useRef(0);
  useEffect(() => {
    if (state.tricksCompleted === seenTricks.current) return;
    seenTricks.current = state.tricksCompleted;
    if (!state.lastTrick || state.lastTrick.length === 0) return;
    setHeldTrick(state.lastTrick);
    const timer = setTimeout(() => setHeldTrick(null), TRICK_HOLD_MS);
    return () => clearTimeout(timer);
  }, [state.tricksCompleted, state.lastTrick]);
  // Explains why a tapped card cannot be played. Cleared on the next change of state.
  const [cardHint, setCardHint] = useState('');
  useEffect(() => { setCardHint(''); }, [state]);
  // Trump is revealed only when the player is allowed to cut (no card of the led suit).
  const [trumpOpen, setTrumpOpen] = useState(false);
  // Once revealed, trump stays open for the rest of the deal. It closes when the next deal starts.
  useEffect(() => { setTrumpOpen(false); }, [state.roundNumber]);
  // An opponent who cuts with trump (plays a trump on a suit they cannot follow) opens trump for everyone.
  useEffect(() => {
    const check = (plays: TrickGameState['trick']) => {
      const led = plays[0]?.card;
      if (!led) return false;
      const ledSuit = effectiveSuit(led, state.trump, false);
      return plays.some((play) => play.player !== 0 && ledSuit !== state.trump && effectiveSuit(play.card, state.trump, false) === state.trump);
    };
    if (check(state.trick) || check(state.lastTrick ?? [])) setTrumpOpen(true);
  }, [state.trick, state.lastTrick, state.trump]);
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
    if (heldTrick !== null) return;
    const timer = setTimeout(() => {
      const action = chooseTrickAction(state);
      if (action) dispatch(action);
    }, 650);
    return () => clearTimeout(timer);
  }, [resumeLoaded, resumeError, state, heldTrick]);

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
  const shownTrick = heldTrick ?? state.trick;
  const isPlaying = state.stage === 'playing' && state.currentPlayer === 0 && heldTrick === null;
  // True while a bot is due to act, so a slow turn is visibly in progress rather than frozen.
  const botBusy = (state.stage === 'call-trump' || state.stage === 'playing') && state.currentPlayer !== 0 && heldTrick === null;
  // Trump stays hidden during the deal and is shown once it has ended.
  const trumpRevealed = trumpOpen || state.stage === 'deal-complete' || state.stage === 'match-complete';
  const ledCard = state.trick[0]?.card;
  const ledSuitNow = ledCard ? effectiveSuit(ledCard, state.trump, false) : null;
  const holdsLedSuit = ledSuitNow !== null && state.hands[0]!.some((card) => effectiveSuit(card, state.trump, false) === ledSuitNow);
  const canCutWithTrump = isPlaying && ledSuitNow !== null && !holdsLedSuit;
  const onTrumpPress = () => {
    if (canCutWithTrump) {
      setTrumpOpen(true);
      setCardHint('Trump revealed. You have no card of the suit led, so you may play a trump.');
    } else if (!isPlaying || ledSuitNow === null) {
      setCardHint('Trump is revealed only when you cannot follow the suit led.');
    } else {
      setCardHint(`Trump is locked. You still hold a ${suitName(ledSuitNow)} card, so you must follow suit.`);
    }
  };
  const legalCards = isPlaying ? legalTrickCards(state, 0) : [];
  /** Tapping a card that cannot be played now explains why. */
  const notPlayable = (card: { suit: Suit; rank: number }) => {
    if (state.stage !== 'playing') return undefined;
    if (!isPlaying) return () => setCardHint('Wait for your turn.');
    if (isLegal(card)) return undefined;
    const led = state.trick[0]?.card;
    if (!led) return undefined;
    return () => setCardHint(`You must follow ${suitName(effectiveSuit(led, state.trump, false))}. Play a card of that suit, or a trump if you have none.`);
  };
  const isLegal = (card: { suit: Suit; rank: number }) =>
    legalCards.some((item) => item.suit === card.suit && item.rank === card.rank);

  const playerArea = (player: number) => {
    const active = (state.stage === 'call-trump' || state.stage === 'playing') && state.currentPlayer === player;
    // Only your own cards are shown during play. Bots' cards are revealed when the deal ends.
    const showFaces = player === 0 || state.stage === 'deal-complete' || state.stage === 'match-complete';
    return (
      <View key={player} style={[styles.handRowCard, { backgroundColor: colors.feltLight, borderColor: active ? colors.gold : colors.border }]}>
        <View style={styles.rowHeading}>
          <Text style={[styles.rowName, { color: colors.foreground }]}>{player === 0 ? 'You' : `Bot ${player}`}{state.dealer === player ? '  · Dealer' : ''}</Text>
          <Text style={[styles.rowMeta, { color: colors.mutedForeground }]}>Tricks {state.tricksTaken[player]} · Target {state.targets[player]}</Text>
        </View>
        <View style={styles.handRow}>
          {sortHand(player === 0 ? state.hands[player]! : state.stage === 'deal-complete' || state.stage === 'match-complete' ? state.hands[player]! : []).map((card, index) => (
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
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname={`/trick/${game}/table`} />
      <SeoStructuredData pathname={`/trick/${game}/table`} />
      <GameFeedback token={`${state.roundNumber}-${state.playedCards.length}-${state.stage}-${state.lastMessage}`} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Platform.OS === 'web' ? 34 : 18 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.topBar}>
          <Pressable testID="trick-table-back" accessibilityRole="button" accessibilityLabel="Leave table" onPress={() => router.replace('/' as never)} style={[styles.iconButton, { borderColor: colors.border, backgroundColor: colors.feltLight }]}>
            <Text style={[styles.iconText, { color: colors.foreground }]}>✕</Text>
          </Pressable>
          <View style={styles.roundBox}>
            <Text style={[styles.roundLabel, { color: colors.gold }]}>ROUND</Text>
            <SeoHeading style={[styles.roundValue, { color: colors.foreground }]}>{state.roundNumber} / {state.roundLimit}</SeoHeading>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Help" onPress={() => router.push(`/rules/${game}` as never)} style={[styles.iconButton, { borderColor: colors.border, backgroundColor: colors.feltLight }]}>
            <Text style={[styles.iconText, { color: colors.foreground }]}>?</Text>
          </Pressable>
          <View style={styles.trumpBox}>
            <Text style={[styles.trumpLabel, { color: colors.mutedForeground }]}>TRUMP</Text>
            <Pressable
              testID="trick-trump"
              accessibilityRole="button"
              accessibilityLabel={trumpRevealed && state.trump ? `Trump ${suitName(state.trump)}` : 'Trump hidden. Tap to reveal when you cannot follow suit.'}
              accessibilityState={{ disabled: !canCutWithTrump && !trumpRevealed }}
              onPress={onTrumpPress}
              style={[styles.trumpPill, { backgroundColor: canCutWithTrump || trumpRevealed ? colors.gold : colors.feltLight, opacity: canCutWithTrump || trumpRevealed ? 1 : 0.6 }]}
            >
              <Text style={[styles.trumpSymbol, { color: canCutWithTrump || trumpRevealed ? colors.primaryForeground : colors.foreground }]}>{trumpRevealed && state.trump ? suitLabel(state.trump) : '?'}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.tableArea}>
          <View style={[styles.felt, { backgroundColor: colors.feltLight, borderColor: '#3B1B17' }]}>
            <Text style={[styles.feltLabel, { color: colors.gold }]}>{state.stage === 'playing' ? `Trick ${state.tricksCompleted + 1}` : 'Cards played'}</Text>
            <View style={styles.centreCards}>
              {shownTrick.length === 0 ? (
                <Text style={[styles.feltHint, { color: colors.mutedForeground }]}>Cards played appear here</Text>
              ) : shownTrick.map((play, index) => (
                <View key={`${play.player}-${index}`} style={styles.playedCard}>
                  <AnimatedCardTile card={play.card} small delay={index * 25} />
                  <Text style={[styles.playedBy, { color: colors.mutedForeground }]}>{play.player === 0 ? 'You' : `Bot ${play.player}`}</Text>
                </View>
              ))}
            </View>
          </View>
          {state.targets.map((_, player) => {
            const position = seatPosition(player, state.targets.length);
            const active = (state.stage === 'call-trump' || state.stage === 'playing') && state.currentPlayer === player;
            return (
              <View key={player} testID={`trick-seat-${player}`} style={[styles.seatWrap, position]}>
                <View style={[styles.avatar, { borderColor: active ? colors.gold : colors.border, backgroundColor: colors.feltLight }]}>
                  <Text style={[styles.avatarText, { color: colors.foreground }]}>{player === 0 ? 'Y' : `B${player}`}</Text>
                </View>
                <View style={[styles.plate, { backgroundColor: colors.feltLight }]}>
                  <Text style={[styles.scoreName, { color: colors.foreground }]} numberOfLines={1}>{player === 0 ? 'You' : `Bot ${player}`}{state.dealer === player ? ' · D' : ''}</Text>
                  <Text style={[styles.scoreValue, { color: colors.gold }]}>{state.matchScores[player]} pts · {state.tricksTaken[player]}/{state.targets[player]}</Text>
                </View>
              </View>
            );
          })}
        </View>

        {cardHint !== '' && (
          <Text testID="trick-card-hint" accessibilityLiveRegion="polite" style={[styles.cardHint, { color: colors.gold, borderColor: colors.gold }]}>{cardHint}</Text>
        )}
        <Text style={[styles.hintLine, { color: colors.mutedForeground }]} accessibilityLiveRegion="polite">
          {state.stage === 'call-trump' ? 'Trump call' : state.stage === 'playing' ? `Trick ${state.tricksCompleted + 1} of ${game === '7-8' ? 15 : 10}` : state.stage === 'deal-complete' ? 'Deal summary' : 'Match complete'} · {state.lastMessage}
        </Text>
        {botBusy && (
          <Text testID="trick-bot-status" accessibilityLiveRegion="polite" style={[styles.hintLine, { color: colors.gold }]}>
            {`Bot ${state.currentPlayer} is ${state.stage === 'call-trump' ? 'choosing trump' : 'playing a card'}…`}
          </Text>
        )}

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
                <Text style={[styles.callHint, { color: colors.mutedForeground }]}>Choose a trump suit. Trump ranks Ace down to 8.</Text>
                <View style={styles.suitButtons}>
                  {SUITS.map((suit) => (
                    <Pressable key={suit} testID={`call-trump-${suit}`} accessibilityRole="button" accessibilityLabel={`Call ${suitName(suit)} trump`} onPress={() => dispatch({ type: 'call-trump', suit })} style={[styles.suitButton, { backgroundColor: colors.gold }]}>
                      <Text style={[styles.suitButtonText, { color: colors.primaryForeground }]}>{suitLabel(suit)}</Text>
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
              <Pressable testID="trick-next-deal" accessibilityRole="button" onPress={() => dispatch({ type: 'next-deal' })} style={[styles.fullButton, { backgroundColor: colors.gold }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Next deal</Text>
              </Pressable>
            ) : (
              <Pressable testID="trick-finish" accessibilityRole="button" onPress={() => router.replace('/' as never)} style={[styles.fullButton, { backgroundColor: colors.gold }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Back to games</Text>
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
              'The non-dealer calls trump after seeing five cards and leads the first trick. Each player holds all 15 cards in one hand.',
              'Play from your hand or a face-up table card. A covered card turns face up after its top card is played.',
              'Follow the suit led when you can. Trump is hidden until the deal ends, and you may play a trump only when you have no card of the suit led.',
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

/** Human sits at the bottom of the oval; opponents sit along the top edge. */
function seatPosition(player: number, count: number): { left: `${number}%`; top: `${number}%` } {
  if (player === 0) return { left: '50%', top: '84%' };
  const opponents = count - 1;
  const i = player - 1;
  if (opponents === 1) return { left: '50%', top: '4%' };
  return { left: `${20 + (60 * i) / (opponents - 1)}%`, top: '6%' };
}

const styles = StyleSheet.create({
  tableArea: { height: 300, width: '100%', position: 'relative' },
  felt: { position: 'absolute', left: '4%', right: '4%', top: '18%', bottom: '18%', borderRadius: 999, borderWidth: 10, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 12 },
  feltLabel: { fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 1.2 },
  feltHint: { fontFamily: 'Inter_400Regular', fontSize: 11, textAlign: 'center' },
  centreCards: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  playedCard: { alignItems: 'center', gap: 2 },
  playedBy: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  seatWrap: { position: 'absolute', width: 104, alignItems: 'center', transform: [{ translateX: -52 }, { translateY: -40 }], gap: 2 },
  avatar: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  plate: { minWidth: 96, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, alignItems: 'center' },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 0, paddingTop: 4 },
  iconButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  iconText: { fontSize: 18, fontWeight: '700' },
  roundBox: { flex: 1 },
  roundLabel: { fontFamily: 'Inter_700Bold', fontSize: 12, letterSpacing: 2 },
  roundValue: { fontFamily: 'Inter_700Bold', fontSize: 22 },
  trumpBox: { alignItems: 'center', gap: 2 },
  trumpLabel: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.2 },
  trumpPill: { minWidth: 48, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  scoreboard: { flexDirection: 'row', justifyContent: 'space-around', borderRadius: 16, borderWidth: 1, paddingVertical: 10 },
  scoreSeat: { alignItems: 'center', width: 84 },
  avatarText: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  scoreName: { fontFamily: 'Inter_600SemiBold', fontSize: 12, marginTop: 4 },
  scoreValue: { fontFamily: 'Inter_700Bold', fontSize: 16, marginTop: 2 },
  hintLine: { textAlign: 'center', fontFamily: 'Inter_500Medium', fontSize: 12 },
  handRowCard: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  rowHeading: { gap: 2 },
  rowName: { fontFamily: 'Inter_700Bold', fontSize: 15 },
  rowMeta: { fontFamily: 'Inter_400Regular', fontSize: 12 },
  fullButton: { alignSelf: 'stretch', borderRadius: 999, paddingVertical: 16, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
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
  stackPair: { flexDirection: 'row', gap: 3 },
  stackCard: {},
  cardHint: { textAlign: 'center', fontFamily: 'Inter_600SemiBold', fontSize: 12, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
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
  legalHint: { textAlign: 'center', fontFamily: 'Inter_500Medium', fontSize: 10, paddingVertical: 2 },
  summary: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 9 },
  scoreRow: { minHeight: 31, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  primaryButton: { minHeight: 46, borderRadius: 12, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  primaryText: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  footer: { textAlign: 'center', fontFamily: 'Inter_400Regular', fontSize: 9, paddingBottom: 4 },
});
