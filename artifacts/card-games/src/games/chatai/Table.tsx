import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { isRed, rankLabel, suitLabel, suitSymbol, type Card } from '@/src/core/cards';
import { SeoHead } from '@/src/seo/SeoHead';
import { createSeoMetadata } from '@/src/seo/metadata';
import { chataiReducer, COLS, createChataiGame, PLAYER_COUNT, ROWS, type ChataiState } from './rules';
import { chooseChataiAction } from './bot';

const PLAYER_IMAGES = [
  require('../../../assets/images/avatars/avatar-1.png'),
  require('../../../assets/images/avatars/avatar-2.png'),
  require('../../../assets/images/avatars/avatar-3.png'),
  require('../../../assets/images/avatars/avatar-4.png'),
];
const NAMES = ['You', 'Amber', 'Guest7013', 'Maverick'];
/** Seconds each player has for a turn before the best move is played for them. */
const TURN_SECONDS = 30;

export function generateMetadata() {
  return createSeoMetadata('/chatai/table');
}

function PlayingCard({ card, selected, onPress, width = 44, testID }: { card: Card; selected?: boolean; onPress?: () => void; width?: number; testID?: string }) {
  const height = Math.round(width * 1.4);
  const red = isRed(card.suit);
  const face = (
    <View style={[styles.card, { width, height }, selected && styles.cardSelected]}>
      <Text style={[styles.cardRank, { color: red ? '#D32F2F' : '#1A1A1A' }]}>{rankLabel(card.rank)}</Text>
      <Text style={[styles.cardSuit, { color: red ? '#D32F2F' : '#1A1A1A' }]}>{suitSymbol(card.suit)}</Text>
    </View>
  );
  if (!onPress) return face;
  return (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${rankLabel(card.rank)} of ${suitLabel(card.suit)}`}>
      {face}
    </Pressable>
  );
}

function HandCard({ card, selected, index, onTap, onDrop, testID }: { card: Card; selected: boolean; index: number; onTap: () => void; onDrop: (x: number, y: number, index: number) => void; testID: string }) {
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) + Math.abs(g.dy) > 7,
      onPanResponderMove: (_e, g) => pan.setValue({ x: g.dx, y: g.dy }),
      onPanResponderRelease: (_e, g) => {
        if (Math.abs(g.dx) + Math.abs(g.dy) <= 7) {
          onTap();
        } else {
          onDrop(g.moveX, g.moveY, index);
        }
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderTerminate: () => pan.setValue({ x: 0, y: 0 }),
    }),
  ).current;
  return (
    <Animated.View {...responder.panHandlers} style={{ transform: pan.getTranslateTransform(), zIndex: selected ? 2 : 1 }}>
      <PlayingCard card={card} selected={selected} onPress={onTap} testID={testID} />
    </Animated.View>
  );
}

export default function ChataiTable() {
  const colors = useColors();
  const router = useRouter();
  const [state, setState] = useState<ChataiState>(() => createChataiGame(Date.now()));
  const stateRef = useRef(state);
  stateRef.current = state;
  // One ref per mat cell, so a dropped card can be matched to the cell under it.
  const cellRefs = useRef<({ measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null)[]>([]);

  const dropOnCell = async (x: number, y: number, cardIndex: number) => {
    const current = stateRef.current;
    if (current.status !== 'playing' || current.currentPlayer !== 0) return;
    const rects = await Promise.all(Array.from({ length: ROWS * COLS }, (_, i) => new Promise<{ x: number; y: number; w: number; h: number } | null>((resolve) => {
      const ref = cellRefs.current[i];
      if (!ref) return resolve(null);
      ref.measureInWindow((left: number, top: number, w: number, h: number) => resolve({ x: left, y: top, w, h }));
    })));
    const hit = rects.findIndex((r) => r !== null && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
    if (hit < 0) return;
    const row = Math.floor(hit / COLS);
    const col = hit % COLS;
    if (current.board[row]![col] !== null) return;
    setState((latest) => chataiReducer(latest, { type: 'play', player: 0, cardIndex, row, col }));
  };

  // Bots play after a short pause so each move can be followed.
  useEffect(() => {
    if (state.status !== 'playing' || state.currentPlayer === 0 || state.pendingAdvance) return;
    const timer = setTimeout(() => {
      const action = chooseChataiAction(state);
      if (action) setState((current) => chataiReducer(current, action));
    }, 700);
    return () => clearTimeout(timer);
  }, [state]);

  // Each turn has 30 seconds. If you have not moved by then, the game plays the best move for you.
  const [seconds, setSeconds] = useState(TURN_SECONDS);
  useEffect(() => {
    if (state.status !== 'playing' || state.currentPlayer !== 0 || state.pendingAdvance) return;
    setSeconds(TURN_SECONDS);
    const tick = setInterval(() => setSeconds((value) => Math.max(0, value - 1)), 1000);
    const timeout = setTimeout(() => {
      const current = stateRef.current;
      const action = chooseChataiAction(current);
      if (action) setState((latest) => chataiReducer(latest, action));
    }, TURN_SECONDS * 1000);
    return () => {
      clearInterval(tick);
      clearTimeout(timeout);
    };
  }, [state.status, state.currentPlayer, state.actionCount]);

  // After a move, show its points for two seconds, then pass the turn.
  useEffect(() => {
    if (!state.pendingAdvance) return;
    const timer = setTimeout(() => setState((latest) => chataiReducer(latest, { type: 'advance' })), 2000);
    return () => clearTimeout(timer);
  }, [state.pendingAdvance, state.actionCount]);

  // Clear the score banner after a moment.
  useEffect(() => {
    if (!state.lastScore) return;
    const timer = setTimeout(() => setState((current) => ({ ...current, lastScore: null })), 2000);
    return () => clearTimeout(timer);
  }, [state.lastScore]);

  const isHumanTurn = state.status === 'playing' && state.currentPlayer === 0;
  const newGame = () => {
    setState(createChataiGame(Date.now()));
  };

  const seat = (player: number) => (
    <View key={player} testID={`chatai-seat-${player}`} style={[styles.seat, { borderColor: state.currentPlayer === player ? colors.gold : colors.border }]}>
      <Image source={PLAYER_IMAGES[player]} style={styles.avatar} accessibilityIgnoresInvertColors />
      <Text style={[styles.seatName, { color: colors.foreground }]} numberOfLines={1}>{NAMES[player]}</Text>
      <Text style={[styles.seatScore, { color: colors.gold }]}>Score {state.scores[player]}</Text>
      <Text style={[styles.seatMeta, { color: colors.mutedForeground }]}>{state.hands[player]!.length} cards</Text>
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname="/chatai/table" />
      <View style={styles.topBar}>
        <Pressable testID="chatai-back" accessibilityRole="button" accessibilityLabel="Leave table" onPress={() => router.replace('/' as never)} style={[styles.iconButton, { borderColor: colors.border, backgroundColor: colors.feltLight }]}>
          <Text style={[styles.iconText, { color: colors.foreground }]}>✕</Text>
        </Pressable>
        <View style={styles.titleBox}>
          <Text style={[styles.eyebrow, { color: colors.gold }]}>CHATAI</Text>
          <Text style={[styles.title, { color: colors.foreground }]}>Stock {state.stock.length}</Text>
        </View>
        <View style={[styles.turnPill, { backgroundColor: colors.gold }]}>
          <Text style={[styles.turnText, { color: colors.primaryForeground }]}>{state.status === 'over' ? 'Game over' : isHumanTurn ? `Your turn · ${seconds}s` : `${NAMES[state.currentPlayer]}'s turn`}</Text>
        </View>
      </View>

      <View style={styles.opponents}>
        {seat(1)}
        {seat(2)}
        {seat(3)}
      </View>
      <View style={styles.matWrap}>
          <View style={[styles.mat, { backgroundColor: '#0F2C20', borderColor: '#5A3A1E' }]}>
            {Array.from({ length: ROWS }).map((_, row) => (
              <View key={row} style={styles.matRow}>
                {Array.from({ length: COLS }).map((__, col) => {
                  const card = state.board[row]![col];
                  return (
                    <View
                      key={col}
                      ref={(element) => { cellRefs.current[row * COLS + col] = element as unknown as { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void } | null; }}
                      testID={`chatai-cell-${row}-${col}`}
                      accessibilityLabel={card ? `${rankLabel(card.rank)} of ${suitLabel(card.suit)}` : 'Empty cell'}
                      style={[styles.cell, { borderColor: colors.border, backgroundColor: '#1D4D39' }, isHumanTurn && !card && styles.cellReady]}
                    >
                      {card ? <PlayingCard card={card} width={26} /> : null}
                    </View>
                  );
                })}
              </View>
            ))}
          </View>
      </View>
      <View style={styles.humanSeat}>
        {seat(0)}
      </View>

      {state.lastScore ? (
        <View style={[styles.banner, { backgroundColor: colors.gold }]} testID="chatai-banner">
          <Text style={[styles.bannerText, { color: colors.primaryForeground }]}>{state.lastScore.label} +{state.lastScore.points}</Text>
        </View>
      ) : null}

      <Text style={[styles.hint, { color: colors.mutedForeground }]}>{state.lastMessage}</Text>

      <View style={styles.handRow}>
        {state.hands[0]!.map((card, index) => (
          <HandCard
            key={`${card.suit}${card.rank}-${index}`}
            card={card}
            index={index}
            selected={false}
            onTap={() => undefined}
            onDrop={(x, y, i) => void dropOnCell(x, y, i)}
            testID={`chatai-hand-${index}`}
          />
        ))}
      </View>
      <Text style={[styles.hint, { color: colors.mutedForeground }]}>{isHumanTurn ? 'Drag a card from your hand and drop it on an empty cell.' : ''}</Text>

      {state.status === 'over' && (
        <View style={styles.overlay}>
          <View style={[styles.sheet, { backgroundColor: colors.feltLight, borderColor: colors.border }]}>
            <Text style={[styles.title, { color: colors.foreground }]}>Game over</Text>
            {state.scores.map((score, player) => (
              <Text key={player} style={[styles.seatScore, { color: colors.foreground }]}>{NAMES[player]}: {score}</Text>
            ))}
            <Pressable testID="chatai-new-game" accessibilityRole="button" onPress={newGame} style={[styles.button, { backgroundColor: colors.gold }]}>
              <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>New game</Text>
            </Pressable>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, padding: 8, gap: 6 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  iconText: { fontSize: 18, fontWeight: '700' },
  titleBox: { flex: 1 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 2 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 20 },
  turnPill: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  turnText: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  opponents: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-start' },
  humanSeat: { alignItems: 'center' },
  matWrap: { alignItems: 'center' },
  seat: { width: 86, alignItems: 'center', borderWidth: 2, borderRadius: 12, padding: 4 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  seatName: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  seatScore: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  seatMeta: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  mat: { borderWidth: 6, borderRadius: 12, padding: 6, gap: 3 },
  matRow: { flexDirection: 'row', gap: 3 },
  cell: { width: 38, height: 50, borderWidth: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  cellReady: { borderColor: '#F5A623', borderWidth: 2 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 6, padding: 3, justifyContent: 'space-between', borderWidth: 1, borderColor: '#D8D8D8' },
  cardSelected: { borderColor: '#F5A623', borderWidth: 3 },
  cardRank: { fontSize: 12, fontWeight: '800' },
  cardSuit: { fontSize: 14, alignSelf: 'flex-end' },
  banner: { alignSelf: 'center', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 6 },
  bannerText: { fontFamily: 'Inter_800ExtraBold', fontSize: 16 },
  hint: { textAlign: 'center', fontFamily: 'Inter_400Regular', fontSize: 12 },
  handRow: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 6 },
  overlay: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 24 },
  sheet: { borderWidth: 1, borderRadius: 16, padding: 20, gap: 8 },
  button: { borderRadius: 999, paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  buttonText: { fontFamily: 'Inter_700Bold', fontSize: 15 },
});
