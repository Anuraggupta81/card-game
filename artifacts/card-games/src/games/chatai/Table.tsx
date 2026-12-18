import React, { useEffect, useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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

export default function ChataiTable() {
  const colors = useColors();
  const router = useRouter();
  const [state, setState] = useState<ChataiState>(() => createChataiGame(Date.now()));
  const [selected, setSelected] = useState<number | null>(null);

  // Bots play after a short pause so each move can be followed.
  useEffect(() => {
    if (state.status !== 'playing' || state.currentPlayer === 0) return;
    const timer = setTimeout(() => {
      const action = chooseChataiAction(state);
      if (action) setState((current) => chataiReducer(current, action));
    }, 700);
    return () => clearTimeout(timer);
  }, [state]);

  // Clear the score banner after a moment.
  useEffect(() => {
    if (!state.lastScore) return;
    const timer = setTimeout(() => setState((current) => ({ ...current, lastScore: null })), 2000);
    return () => clearTimeout(timer);
  }, [state.lastScore]);

  const isHumanTurn = state.status === 'playing' && state.currentPlayer === 0;
  const playCell = (row: number, col: number) => {
    if (!isHumanTurn || selected === null || state.board[row]![col] !== null) return;
    setState((current) => chataiReducer(current, { type: 'play', player: 0, cardIndex: selected, row, col }));
    setSelected(null);
  };
  const newGame = () => {
    setState(createChataiGame(Date.now()));
    setSelected(null);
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
          <Text style={[styles.turnText, { color: colors.primaryForeground }]}>{state.status === 'over' ? 'Game over' : isHumanTurn ? 'Your turn' : `${NAMES[state.currentPlayer]}'s turn`}</Text>
        </View>
      </View>

      <View style={styles.row}>
        {seat(1)}
        <View style={styles.matWrap}>
          {seat(2)}
          <View style={[styles.mat, { backgroundColor: '#0F2C20', borderColor: '#5A3A1E' }]}>
            {Array.from({ length: ROWS }).map((_, row) => (
              <View key={row} style={styles.matRow}>
                {Array.from({ length: COLS }).map((__, col) => {
                  const card = state.board[row]![col];
                  return (
                    <Pressable
                      key={col}
                      testID={`chatai-cell-${row}-${col}`}
                      accessibilityRole="button"
                      accessibilityLabel={card ? `${rankLabel(card.rank)} of ${suitLabel(card.suit)}` : 'Empty cell'}
                      onPress={() => playCell(row, col)}
                      style={[styles.cell, { borderColor: colors.border, backgroundColor: '#1D4D39' }, isHumanTurn && selected !== null && !card && styles.cellReady]}
                    >
                      {card ? <PlayingCard card={card} width={30} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
        {seat(3)}
      </View>

      {state.lastScore ? (
        <View style={[styles.banner, { backgroundColor: colors.gold }]} testID="chatai-banner">
          <Text style={[styles.bannerText, { color: colors.primaryForeground }]}>{state.lastScore.label} +{state.lastScore.points}</Text>
        </View>
      ) : null}

      <Text style={[styles.hint, { color: colors.mutedForeground }]}>{state.lastMessage}</Text>

      <View style={styles.handRow}>
        {state.hands[0]!.map((card, index) => (
          <PlayingCard
            key={`${card.suit}${card.rank}-${index}`}
            card={card}
            selected={selected === index}
            onPress={isHumanTurn ? () => setSelected(selected === index ? null : index) : undefined}
            testID={`chatai-hand-${index}`}
          />
        ))}
      </View>
      <Text style={[styles.hint, { color: colors.mutedForeground }]}>{isHumanTurn ? (selected === null ? 'Tap a card, then an empty cell.' : 'Now tap an empty cell on the mat.') : ''}</Text>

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
  safe: { flex: 1, padding: 12, gap: 8 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  iconText: { fontSize: 18, fontWeight: '700' },
  titleBox: { flex: 1 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 11, letterSpacing: 2 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 20 },
  turnPill: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  turnText: { fontFamily: 'Inter_700Bold', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  matWrap: { flex: 1, alignItems: 'center', gap: 6 },
  seat: { width: 86, alignItems: 'center', borderWidth: 2, borderRadius: 12, padding: 4 },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  seatName: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  seatScore: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  seatMeta: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  mat: { width: '100%', borderWidth: 6, borderRadius: 12, padding: 6, gap: 4 },
  matRow: { flexDirection: 'row', gap: 4 },
  cell: { flex: 1, aspectRatio: 0.72, borderWidth: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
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
