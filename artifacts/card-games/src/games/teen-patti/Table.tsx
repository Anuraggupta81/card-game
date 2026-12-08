import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { AnimatedCardTile } from '@/src/games/AnimatedCardTile';
import { GameFeedback } from '@/src/games/GameFeedback';
import { GameTutorial } from '@/src/games/GameTutorial';
import { chooseTeenPattiAction } from './bot';
import {
  createTeenPattiGame,
  legalTeenPattiActions,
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
  if (action.type === 'blind') return 'Blind · 1 point';
  if (action.type === 'chaal') return 'Seen · 2 points';
  if (action.type === 'pack') return 'Pack';
  if (action.type === 'show') return 'Show · pay points';
  if (action.type === 'side-show-request') return `Side show · ${state.players[action.target]!.name}`;
  if (action.type === 'side-show-response') return action.accept ? 'Accept side show' : 'Decline side show';
  return 'Next deal';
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

  const humanActions = legalTeenPattiActions(state, 0);
  const displayHand = state.status === 'round-complete' || state.status === 'complete';
  const isHumanSideShow = state.status === 'side-show' && state.currentPlayer === 0;
  const isHumanTurn = state.status === 'playing' && state.currentPlayer === 0;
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

        <View style={[styles.potCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
          <View style={styles.potCopy}>
            <Text style={[styles.miniLabel, { color: colors.mutedForeground }]}>POINTS POT</Text>
            <Text testID="teen-patti-pot" style={[styles.potValue, { color: colors.foreground }]}>{state.pot}</Text>
          </View>
          <View style={[styles.potIcon, { backgroundColor: colors.gold }]}>
            <Feather name="target" size={18} color={colors.primaryForeground} />
          </View>
        </View>

        <View style={styles.seats}>
          {state.players.map((player, index) => {
            const active = player.active;
            const current = (state.status === 'playing' || state.status === 'side-show') && state.currentPlayer === index;
            return (
              <View key={`${player.name}-${index}`} style={[styles.seat, { backgroundColor: colors.feltLight, borderColor: current ? colors.gold : colors.border, opacity: active ? 1 : 0.55 }]}>
                <View style={styles.seatTop}>
                  <View style={styles.seatNameWrap}>
                    <Text style={[styles.seatName, { color: colors.foreground }]}>{player.name}</Text>
                    {current && <View style={[styles.turnDot, { backgroundColor: colors.success }]} />}
                  </View>
                  <Text style={[styles.seatState, { color: player.seen ? colors.gold : colors.mutedForeground }]}>{active ? player.seen ? 'SEEN' : 'BLIND' : 'PACKED'}</Text>
                </View>
                <View style={styles.miniCards}>
                  {player.hand.map((card, cardIndex) => (
                    <AnimatedCardTile
                      key={`${index}-${cardIndex}`}
                      card={card}
                      hidden={index !== 0 && !displayHand}
                      small
                      testID={`teen-card-${index}-${cardIndex}`}
                    />
                  ))}
                </View>
                <Text style={[styles.paid, { color: colors.mutedForeground }]}>In pot: {player.paid} points · match {state.scores[index] ?? 0}</Text>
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
            {state.players[0]!.hand.map((card, index) => <AnimatedCardTile key={index} card={card} delay={index * 35} testID={`teen-human-card-${index}`} />)}
          </View>
        </View>

        <View style={[styles.messageCard, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
          <Text style={[styles.message, { color: colors.foreground }]}>{state.lastMessage}</Text>
          {isHumanTurn && <Text style={[styles.hint, { color: colors.mutedForeground }]}>Seen play costs twice the blind amount.</Text>}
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

        {isHumanTurn && (
          <View style={styles.actionGrid}>
            {humanActions.filter((action) => action.type !== 'next-round').map((action, index) => (
              <Pressable
                key={`${action.type}-${'target' in action ? action.target : index}`}
                testID={`teen-action-${action.type}-${'target' in action ? action.target : index}`}
                accessibilityRole="button"
                onPress={() => dispatch(action)}
                style={[styles.actionButton, { backgroundColor: action.type === 'pack' ? colors.feltLight : colors.gold, borderColor: colors.border }]}
              >
                <Text style={[styles.actionText, { color: action.type === 'pack' ? colors.foreground : colors.primaryForeground }]}>{actionLabel(action)}</Text>
              </Pressable>
            ))}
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
        <Text style={[styles.footer, { color: colors.mutedForeground }]}>Points only. No outside value is used.</Text>
      </ScrollView>
      <GameTutorial
        game="teen-patti"
        title="How to play Teen Patti"
        steps={[
          'Each player receives three cards and adds one point to the shared pot.',
          'On your turn, choose blind play, seen play, or pack. Seen play costs twice the blind point amount.',
          'A seen player may request a side show with the previous seen player. With two players left, request a final show.',
          'The highest active hand takes the points pot. A tied final show goes to the player who did not request it.',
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
  potCard: { minHeight: 77, borderRadius: 17, borderWidth: 1, padding: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  potCopy: { gap: 2 },
  miniLabel: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1 },
  potValue: { fontFamily: 'Inter_700Bold', fontSize: 26 },
  potIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  seats: { gap: 8 },
  seat: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 7 },
  seatTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  seatNameWrap: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  seatName: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  turnDot: { width: 6, height: 6, borderRadius: 4 },
  seatState: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 0.7 },
  miniCards: { flexDirection: 'row', gap: 5 },
  paid: { fontFamily: 'Inter_400Regular', fontSize: 9 },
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
