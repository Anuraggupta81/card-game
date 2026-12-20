import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { AnimatedCardTile } from '@/src/games/AnimatedCardTile';
import { GameFeedback } from '@/src/games/GameFeedback';
import { sortHand } from '@/src/core/handOrder';
import { GameTutorial } from '@/src/games/GameTutorial';
import { chooseTeenPattiAction } from './bot';
import {
  blindCost,
  blindDoubleCost,
  createTeenPattiGame,
  legalTeenPattiActions,
  seenCost,
  teenPattiReducer,
  type TeenPattiAction,
  type TeenPattiState,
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

const actionText = (action: TeenPattiAction, state: TeenPattiState) => {
  if (action.type === 'blind') return `Blind · ${blindCost(state.stake, state.lastWasSeen)} tokens`;
  if (action.type === 'blind-double') return `Blind · double to ${blindDoubleCost(state.stake, state.lastWasSeen)} tokens`;
  if (action.type === 'chaal') {
    // While blind, this is the button that reveals your cards and pays the seen amount.
    const revealing = !state.players[0]?.seen;
    return `${revealing ? 'See cards' : 'Seen'} · ${seenCost(state.stake)} tokens`;
  }
  if (action.type === 'pack') return 'Pack (fold)';
  if (action.type === 'view') return 'View cards';
  if (action.type === 'show') return 'Show · pay tokens';
  if (action.type === 'side-show-request') return `Side show · ${state.players[action.target]!.name}`;
  if (action.type === 'side-show-response') return action.accept ? 'Accept side show' : 'Decline side show';
  return 'Next deal';
};

/** Seconds a player has to decide before the game packs them automatically. */
export const TURN_SECONDS = 30;

const AVATAR_COLORS = ['#2F6B9A', '#7A3B8C', '#2E7D4F', '#B5651D', '#8C2F39'];

// Position of each player around the oval: the human sits at the bottom, opponents along the top.
const seatPosition = (index: number, count: number): { left: string; top: string } => {
  if (index === 0) return { left: '50%', top: '80%' };
  const opponents = count - 1;
  const i = index - 1;
  if (opponents === 1) return { left: '50%', top: '4%' };
  const left = 20 + (60 * i) / (opponents - 1);
  const edge = i === 0 || i === opponents - 1;
  return { left: `${left}%`, top: edge ? '30%' : '6%' };
};

export function generateMetadata() {
  return createSeoMetadata('/patti/teen-patti/table');
}

export default function TeenPattiTable() {
  const colors = useColors();
  const router = useRouter();
  const params = useLocalSearchParams<{ seed?: string; opponents?: string; difficulty?: string; rounds?: string; resume?: string }>();
  const [state, setState] = useState(() => createTeenPattiGame(
    Number(params.seed) || Date.now(),
    Number(params.opponents) || 2,
    (['easy', 'medium', 'hard'].includes(params.difficulty ?? '') ? params.difficulty : 'medium') as TeenPattiState['difficulty'],
    Number(params.rounds) || 3,
  ));
  const [resumeLoaded, setResumeLoaded] = useState(false);
  const [resumeError, setResumeError] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(TURN_SECONDS);
  // Chaal amount: false = previous stake (blind match), true = double (seeing cards).
  const [doubled, setDoubled] = useState(false);
  const statsRecorded = useRef(false);
  const dispatch = (action: TeenPattiAction) => setState((current) => teenPattiReducer(current, action));

  useEffect(() => {
    let mounted = true;
    const restore = async () => {
      try {
        if (params.resume === 'true') {
          const saved = await loadGameResume<TeenPattiState>('teen-patti');
          if (mounted && saved && saved.status !== 'complete') setState(saved);
          else if (saved) await clearGameResume('teen-patti');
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
    if (state.status === 'complete') {
      void clearGameResume('teen-patti');
    } else {
      void saveGameResume('teen-patti', state);
    }
  }, [resumeLoaded, resumeError, state]);

  useEffect(() => {
    if (resumeLoaded && state.status === 'complete' && !statsRecorded.current) {
      statsRecorded.current = true;
      void updateGameStats('teen-patti', {
        played: true,
        won: state.scores[0]! > Math.max(0, ...state.scores.slice(1)),
        score: state.scores[0] ?? 0,
      });
    }
  }, [resumeLoaded, state.status, state.scores]);

  useEffect(() => {
    if (!resumeLoaded || resumeError) return;
    const isBotTurn = state.status === 'playing' && state.currentPlayer !== 0;
    const isBotSideShow = state.status === 'side-show' && state.currentPlayer !== 0;
    if (!isBotTurn && !isBotSideShow) return;
    const timer = setTimeout(() => {
      const action = chooseTeenPattiAction(state);
      if (action) dispatch(action);
    }, 650);
    return () => clearTimeout(timer);
  }, [resumeLoaded, resumeError, state]);

  // The human has TURN_SECONDS to act. If they do not, the game packs them, so their cards stay hidden.
  useEffect(() => {
    if (!resumeLoaded || resumeError) return;
    const humanDecides = state.currentPlayer === 0 && (state.status === 'playing' || state.status === 'side-show');
    if (!humanDecides) return;
    setSecondsLeft(TURN_SECONDS);
    const tick = setInterval(() => setSecondsLeft((seconds) => Math.max(0, seconds - 1)), 1000);
    const timeout = setTimeout(() => {
      dispatch(state.status === 'side-show' ? { type: 'side-show-response', accept: false } : { type: 'pack' });
    }, TURN_SECONDS * 1000);
    return () => {
      clearInterval(tick);
      clearTimeout(timeout);
    };
  }, [resumeLoaded, resumeError, state.status, state.currentPlayer, state.actionCount]);

  useEffect(() => {
    setDoubled(false);
  }, [state.actionCount, state.currentPlayer]);

  if (!resumeLoaded) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, justifyContent: 'center', alignItems: 'center' }]}>
        <SeoHeading style={[styles.title, { color: colors.foreground }]}>Teen Patti</SeoHeading>
        <Text style={[styles.roundLabel, { color: colors.mutedForeground }]}>Loading saved game…</Text>
      </SafeAreaView>
    );
  }

  if (resumeError) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
        <SeoHeading style={[styles.title, { color: colors.foreground }]}>Teen Patti</SeoHeading>
        <Text style={[styles.roundLabel, { color: colors.mutedForeground }]}>Could not load saved game</Text>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/' as never)} style={styles.back}>
          <Text style={[styles.roundLabel, { color: colors.foreground }]}>Back to games</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const displayHand = state.status === 'round-complete' || state.status === 'complete';
  const winnerIndex = state.roundScores ? state.roundScores.indexOf(Math.max(...state.roundScores)) : -1;
  const humanActions = legalTeenPattiActions(state, 0);
  // A blind player must not see their own cards until they have played seen (or the deal is over).
  const handHidden = !state.players[0]!.seen && !displayHand;
  const isHumanSideShow = state.status === 'side-show' && state.currentPlayer === 0;
  const isHumanTurn = state.status === 'playing' && state.currentPlayer === 0;
  // Blind players can match the stake (blind) or double it (chaal, which reveals the hand).
  // Seen players only have chaal, at the doubled amount.
  const canMatch = humanActions.some((action) => action.type === 'blind');
  const canChaal = humanActions.some((action) => action.type === 'chaal');
  const canDouble = canMatch && humanActions.some((action) => action.type === 'blind-double');
  const chaalRowShown = isHumanTurn && (canMatch || canChaal);
  const chaalAmount = !canMatch
    ? seenCost(state.stake)
    : doubled
      ? blindDoubleCost(state.stake, state.lastWasSeen)
      : blindCost(state.stake, state.lastWasSeen);
  const actionLabel = (action: TeenPattiAction) => actionText(action, state);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname="/patti/teen-patti/table" />
      <SeoStructuredData pathname="/patti/teen-patti/table" />
      <GameFeedback token={`${state.roundNumber}-${state.actionCount}-${state.status}-${state.lastMessage}`} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: Platform.OS === 'web' ? 34 : 18 }]} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <Pressable testID="teen-table-back" accessibilityRole="button" accessibilityLabel="Back to games" onPress={() => router.replace('/' as never)} style={styles.back}>
            <Feather name="arrow-left" size={19} color={colors.foreground} />
          </Pressable>
          <View style={styles.headingCopy}>
            <Text style={[styles.eyebrow, { color: colors.gold }]}>POINTS TABLE</Text>
            <SeoHeading style={[styles.title, { color: colors.foreground }]}>Teen Patti</SeoHeading>
          </View>
          <Text style={[styles.roundLabel, { color: colors.mutedForeground }]}>{state.roundNumber}/{state.roundLimit}</Text>
        </View>

        <View style={styles.tableArea}>
          <View style={styles.felt}>
            <View style={styles.feltInner}>
              <Text style={styles.potLabel}>POT</Text>
              <Text testID="teen-patti-pot" style={styles.potValue}>{state.pot}</Text>
              <Text style={styles.potSub}>tokens</Text>
            </View>
          </View>
          {state.players.map((player, index) => {
            const current = (state.status === 'playing' || state.status === 'side-show') && state.currentPlayer === index;
            const isWinner = displayHand && index === winnerIndex;
            const seatState = !player.active ? 'PACKED' : player.seen ? 'SEEN' : 'BLIND';
            const position = seatPosition(index, state.players.length);
            return (
              <View
                key={`${player.name}-${index}`}
                testID={`teen-seat-${index}`}
                style={[styles.seatWrap, position, { opacity: player.active ? 1 : 0.5 }]}
              >
                <View style={[styles.badge, { backgroundColor: isWinner ? colors.gold : 'rgba(20,8,8,0.85)' }]}>
                  <Text style={[styles.badgeText, { color: isWinner ? colors.primaryForeground : '#F6E7C1' }]}>
                    {isWinner ? 'WINNER' : seatState}
                  </Text>
                </View>
                <View style={[styles.avatar, { borderColor: current ? colors.gold : '#F3F3F3', backgroundColor: AVATAR_COLORS[index % AVATAR_COLORS.length] }]}>
                  <Text style={styles.avatarText}>{player.name.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={styles.plate}>
                  <Text numberOfLines={1} style={styles.plateName}>{index === 0 ? 'You' : player.name}</Text>
                  <Text style={styles.plateValue}>{state.scores[index] ?? 0} tokens</Text>
                </View>
                {index !== 0 && (
                  <View style={styles.seatCards}>
                    {player.hand.map((card, cardIndex) => (
                      <AnimatedCardTile
                        key={`${index}-${cardIndex}`}
                        card={card}
                        hidden={!displayHand || player.packed}
                        small
                        testID={`teen-card-${index}-${cardIndex}`}
                      />
                    ))}
                  </View>
                )}
                {current && <View style={[styles.turnDot, { backgroundColor: colors.success }]} />}
              </View>
            );
          })}
        </View>

        <View style={[styles.handCard, { borderColor: colors.border }]}>
          <View style={styles.handTitleRow}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Your hand</Text>
            <Text style={[styles.seatState, { color: colors.mutedForeground }]}>{state.players[0]!.seen ? 'SEEN' : 'BLIND'}</Text>
          </View>
          <View style={styles.hand}>
            {sortHand(state.players[0]!.hand).map((card, index) => (
              <AnimatedCardTile key={index} card={card} hidden={handHidden} delay={index * 35} testID={`teen-human-card-${index}`} />
            ))}
          </View>
          {handHidden && (
            <Text testID="teen-blind-hint" style={[styles.hint, { color: colors.mutedForeground }]}>Playing blind: your cards stay hidden until you play seen.</Text>
          )}
        </View>

        <View style={[styles.messageCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
          <Text style={[styles.message, { color: colors.foreground }]}>{state.lastMessage}</Text>
          {(isHumanTurn || isHumanSideShow) && (
            <Text testID="teen-timer" style={[styles.hint, { color: secondsLeft <= 10 ? colors.destructive : colors.mutedForeground }]}>
              {secondsLeft}s to decide. No action means you pack automatically.
            </Text>
          )}
          {isHumanTurn && <Text style={[styles.hint, { color: colors.mutedForeground }]}>Blind matches the stake ({blindCost(state.stake)} tokens). Seen doubles it ({seenCost(state.stake)} tokens). Max stake 6,000; max 40,000 per deal.</Text>}
        </View>

        {isHumanSideShow && (
          <View style={styles.actionRow}>
            {([{ type: 'side-show-response', accept: true }, { type: 'side-show-response', accept: false }] as const).map((action) => (
              <Pressable key={String(action.accept)} testID={`side-show-${action.accept ? 'accept' : 'decline'}`} accessibilityRole="button" onPress={() => dispatch(action)} style={[styles.actionButton, { backgroundColor: action.accept ? colors.gold : colors.feltLight, borderColor: colors.border }]}>
                <Text style={[styles.actionText, { color: action.accept ? colors.primaryForeground : colors.foreground }]}>{actionLabel(action)}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {isHumanTurn && (chaalRowShown ? (
          <>
          <View style={styles.chaalRow}>
            <Pressable
              testID="teen-chaal-minus"
              accessibilityRole="button"
              accessibilityLabel="Use previous stake"
              disabled={!canDouble || !doubled}
              onPress={() => setDoubled(false)}
              style={[styles.stepButton, { borderColor: colors.border, backgroundColor: colors.feltLight, opacity: canDouble && doubled ? 1 : 0.35 }]}
            >
              <Text style={[styles.stepText, { color: colors.foreground }]}>−</Text>
            </Pressable>
            <Pressable
              testID="teen-chaal"
              accessibilityRole="button"
              onPress={() => dispatch(!canMatch ? { type: 'chaal' } : doubled ? { type: 'blind-double' } : { type: 'blind' })}
              style={[styles.chaalButton, { backgroundColor: colors.gold, borderColor: colors.border }]}
            >
              <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Chaal · {chaalAmount} tokens</Text>
            </Pressable>
            <Pressable
              testID="teen-chaal-plus"
              accessibilityRole="button"
              accessibilityLabel="Double the stake"
              disabled={!canDouble || doubled}
              onPress={() => setDoubled(true)}
              style={[styles.stepButton, { borderColor: colors.border, backgroundColor: colors.feltLight, opacity: canDouble && !doubled ? 1 : 0.35 }]}
            >
              <Text style={[styles.stepText, { color: colors.foreground }]}>+</Text>
            </Pressable>
          </View>
          </>
        ) : null)}

        {isHumanTurn && humanActions.some((action) => action.type === 'view') && (
          <View style={styles.actionGrid}>
            <Pressable testID="teen-view-cards" accessibilityRole="button" onPress={() => dispatch({ type: 'view' })} style={[styles.actionButton, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
              <Text style={[styles.actionText, { color: colors.foreground }]}>View cards · no bet</Text>
            </Pressable>
          </View>
        )}

        {isHumanTurn && humanActions.some((action) => action.type === 'pack') && (
          <View style={styles.actionGrid}>
            <Pressable testID="teen-action-pack" accessibilityRole="button" onPress={() => dispatch({ type: 'pack' })} style={[styles.actionButton, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
              <Text style={[styles.actionText, { color: colors.foreground }]}>Pack</Text>
            </Pressable>
          </View>
        )}

        {(state.status === 'round-complete' || state.status === 'complete') && (
          <View style={[styles.summary, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{state.status === 'complete' ? 'Match complete' : 'Deal summary'}</Text>
            <Text style={[styles.message, { color: colors.foreground }]}>{state.lastMessage}</Text>
            {state.players.map((player, index) => (
              <View key={player.name} style={styles.scoreRow}>
                <Text style={[styles.scoreName, { color: colors.foreground }]}>{player.name}</Text>
                <Text style={[styles.scoreValue, { color: colors.foreground }]}>{state.roundScores?.[index] ?? 0} this deal · {state.scores[index] ?? 0} total</Text>
              </View>
            ))}
            {state.status === 'round-complete' ? (
              <Pressable testID="teen-next-deal" accessibilityRole="button" onPress={() => dispatch({ type: 'next-round' })} style={[styles.primaryButton, { backgroundColor: colors.gold }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Next deal</Text>
                <Feather name="arrow-right" size={17} color={colors.primaryForeground} />
              </Pressable>
            ) : (
              <Pressable testID="teen-finish" accessibilityRole="button" onPress={() => router.replace('/' as never)} style={[styles.primaryButton, { backgroundColor: colors.gold }]}>
                <Text style={[styles.primaryText, { color: colors.primaryForeground }]}>Back to games</Text>
                <Feather name="home" size={17} color={colors.primaryForeground} />
              </Pressable>
            )}
          </View>
        )}
        <Text style={[styles.footer, { color: colors.mutedForeground }]}>Stakes are in tokens. Boot is 50 tokens per player.</Text>
      </ScrollView>
      <GameTutorial
        game="teen-patti"
        title="How to play Teen Patti"
        steps={[
          'Each player receives three cards and adds the 50-token boot to the shared pot.',
          'On your turn, choose blind (match the previous stake) or seen (double it). Packing leaves the pot.',
          'A seen player may request a side show with the previous seen player. With two players left, request a final show.',
          'The highest active hand takes the token pot. A tied final show goes to the player who did not request it.',
        ]}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 8, gap: 15 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  back: { width: 38, height: 42, alignItems: 'center', justifyContent: 'center' },
  headingCopy: { flex: 1, gap: 2 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.4 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 23 },
  roundLabel: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  tableArea: { height: 360, width: '100%', position: 'relative' },
  felt: { position: 'absolute', left: '4%', right: '4%', top: '14%', bottom: '14%', borderRadius: 999, backgroundColor: '#9B1C22', borderWidth: 10, borderColor: '#3B1B17', alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12, elevation: 6 },
  feltInner: { alignItems: 'center', gap: 2 },
  potLabel: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.4, color: '#F6D98B' },
  potValue: { fontFamily: 'Inter_700Bold', fontSize: 28, color: '#FFF8ED' },
  potSub: { fontFamily: 'Inter_400Regular', fontSize: 10, color: '#F6D98B' },
  seatWrap: { position: 'absolute', width: 104, alignItems: 'center', transform: [{ translateX: -52 }, { translateY: -48 }], gap: 2 },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10, marginBottom: -4, zIndex: 2 },
  badgeText: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.8 },
  avatar: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  avatarText: { fontFamily: 'Inter_700Bold', fontSize: 18, color: '#FFFFFF' },
  plate: { minWidth: 92, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: 'rgba(20,8,8,0.85)', alignItems: 'center', marginTop: -6 },
  plateName: { fontFamily: 'Inter_600SemiBold', fontSize: 11, color: '#F6D98B', maxWidth: 88 },
  plateValue: { fontFamily: 'Inter_700Bold', fontSize: 10, color: '#FFFFFF' },
  seatCards: { flexDirection: 'row', gap: 3, marginTop: 2 },
  seatState: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.7 },
  chaalRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepText: { fontFamily: 'Inter_700Bold', fontSize: 26, lineHeight: 30 },
  stepButton: { width: 52, height: 52, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  seeCardsButton: { minHeight: 40, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  chaalButton: { flex: 1, minHeight: 52, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  turnDot: { position: 'absolute', top: 0, right: 10, width: 9, height: 9, borderRadius: 5, borderWidth: 1, borderColor: '#FFFFFF' },
  handCard: { borderWidth: 1, borderRadius: 15, padding: 12, gap: 9 },
  handTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 14 },
  hand: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  messageCard: { borderWidth: 1, borderRadius: 13, padding: 11, gap: 4 },
  message: { fontFamily: 'Inter_500Medium', fontSize: 11, lineHeight: 16 },
  hint: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionRow: { flexDirection: 'row', gap: 8 },
  actionButton: { minHeight: 45, borderRadius: 12, borderWidth: 1, paddingHorizontal: 11, justifyContent: 'center', alignItems: 'center', flexGrow: 1, flexBasis: '46%' },
  actionText: { fontFamily: 'Inter_600SemiBold', fontSize: 10, textAlign: 'center' },
  summary: { borderWidth: 1, borderRadius: 16, padding: 13, gap: 10 },
  scoreRow: { minHeight: 30, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  scoreName: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  scoreValue: { fontFamily: 'Inter_400Regular', fontSize: 10, textAlign: 'right' },
  primaryButton: { minHeight: 46, borderRadius: 12, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  primaryText: { fontFamily: 'Inter_700Bold', fontSize: 12 },
  footer: { textAlign: 'center', fontFamily: 'Inter_400Regular', fontSize: 9, paddingBottom: 5 },
});
