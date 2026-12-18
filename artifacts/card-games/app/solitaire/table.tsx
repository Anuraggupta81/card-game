import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useAudioPlayer } from 'expo-audio';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import { useColors } from '@/hooks/useColors';
import { SeoHeading } from '@/src/seo/SeoHeading';
import { SeoHead } from '@/src/seo/SeoHead';
import { SeoStructuredData } from '@/src/seo/SeoStructuredData';
import { createSeoMetadata } from '@/src/seo/metadata';
import { GameFeedback } from '@/src/games/GameFeedback';
import { GameTutorial } from '@/src/games/GameTutorial';
import {
  clearSolitaireResume,
  loadSettings,
  loadSolitaireResume,
  saveSolitaireResume,
  updateGameStats,
  type AppSettings,
} from '@/src/storage';
import { isRed, rankLabel, suitLabel, suitSymbol, type Card, type Suit } from '@/src/core/cards';
import {
  canPlaceOnFoundation,
  createSolitaireGame,
  legalMoves,
  solitaireReducer,
  type MoveDestination,
  type MoveSource,
  type SolitaireAction,
  type SolitaireMove,
  type SolitaireState,
} from '@/src/games/solitaire/rules';

type Selection = {
  source: MoveSource;
  count: number;
};
type Rect = { x: number; y: number; width: number; height: number };
// How far a dragged card moved from its resting place inside its column.
type DragOffset = { dx: number; dy: number; originTop: number };

function AudioCue({
  enabled,
  onReady,
}: {
  enabled: boolean;
  onReady: (play: () => void) => void;
}) {
  const player = useAudioPlayer(require('../../assets/audio/card-tap.wav'));
  useEffect(() => {
    player.volume = 0.3;
    onReady(() => {
      if (!enabled) return;
      void player.seekTo(0).then(() => player.play());
    });
  }, [enabled, onReady, player]);
  return null;
}

function formatTime(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function CardFace({
  card,
  faceUp = true,
  width,
  height,
  backColor,
  selected = false,
  colors,
}: {
  card?: Card;
  faceUp?: boolean;
  width: number;
  height: number;
  backColor: string;
  selected?: boolean;
  colors: ReturnType<typeof useColors>;
}) {
  if (!card || !faceUp) {
    return (
      <View
        style={[
          styles.card,
          styles.cardBack,
          {
            width,
            height,
            backgroundColor: backColor,
            borderColor: colors.cream,
          },
          selected && { borderColor: colors.gold, borderWidth: 2 },
        ]}
      >
        <View style={[styles.backInner, { borderColor: colors.cream }]} />
      </View>
    );
  }
  const color = isRed(card.suit) ? colors.redSuit : '#1A1A1A';
  return (
    <View
      style={[
        styles.card,
        {
          width,
          height,
          backgroundColor: colors.cream,
          borderColor: selected ? colors.gold : colors.cream,
          borderWidth: selected ? 2 : 1,
        },
      ]}
    >
      <Text numberOfLines={1} style={[styles.cardRank, { color }]}>{rankLabel(card.rank)}</Text>
      <Text style={[styles.cardSuit, { color }]}>{suitSymbol(card.suit)}</Text>
      <Text style={[styles.cardCenterSuit, { color }]}>{suitSymbol(card.suit)}</Text>
    </View>
  );
}

function DraggableCard({
  card,
  width,
  height,
  backColor,
  selected,
  colors,
  style,
  zIndex = 2,
  testID,
  onTap,
  onDoubleTap,
  onDrop,
}: {
  card: Card;
  width: number;
  height: number;
  backColor: string;
  selected: boolean;
  colors: ReturnType<typeof useColors>;
  style?: ViewStyle;
  zIndex?: number;
  testID: string;
  onTap: () => void;
  onDoubleTap?: () => void;
  onDrop: (x: number, y: number, offset: DragOffset) => void;
}) {
  const reduceMotion = useReducedMotion();
  const pan = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const lastTapAt = useRef(0);
  const responder = useMemo(
    () =>
      PanResponder.create({
        // Claim the press on touch/mouse down (capture phase), so the card owns the gesture
        // even when the pointer leaves the card on the first move. Short presses become taps.
        onStartShouldSetPanResponderCapture: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_event, gesture) => pan.setValue({ x: gesture.dx, y: gesture.dy }),
        onPanResponderRelease: (_event, gesture) => {
          if (Math.abs(gesture.dx) + Math.abs(gesture.dy) <= 7) {
            pan.setValue({ x: 0, y: 0 });
            const now = Date.now();
            if (onDoubleTap && now - lastTapAt.current < 350) {
              // Second tap in quick succession: send the card to its best legal place.
              lastTapAt.current = 0;
              onDoubleTap();
            } else {
              lastTapAt.current = now;
              onTap();
            }
            return;
          }
          onDrop(gesture.moveX, gesture.moveY, {
            dx: gesture.dx,
            dy: gesture.dy,
            originTop: typeof style?.top === 'number' ? style.top : 0,
          });
          if (reduceMotion) {
            pan.setValue({ x: 0, y: 0 });
          } else {
            Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: true, speed: 24, bounciness: 3 }).start();
          }
        },
        onPanResponderTerminate: () => {
          if (reduceMotion) {
            pan.setValue({ x: 0, y: 0 });
          } else {
            Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: true }).start();
          }
        },
      }),
    [onDrop, onTap, onDoubleTap, pan, reduceMotion],
  );
  return (
    <Animated.View
      {...responder.panHandlers}
      style={[style, { width, height, transform: pan.getTranslateTransform(), zIndex }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Move ${rankLabel(card.rank)} of ${suitLabel(card.suit)}`}
        accessibilityState={{ selected }}
        testID={testID}
        onPress={onTap}
        hitSlop={4}
      >
        <CardFace card={card} width={width} height={height} backColor={backColor} selected={selected} colors={colors} />
      </Pressable>
    </Animated.View>
  );
}

export default function SolitaireTableScreen() {
  const colors = useColors();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const { width: screenWidth } = useWindowDimensions();
  const [state, setState] = useState<SolitaireState | null>(null);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [playCardCue, setPlayCardCue] = useState<() => void>(() => () => undefined);
  const [showWin, setShowWin] = useState(false);
  const winRecorded = useRef(false);
  const lastSavedMove = useRef(-1);
  const [hintText, setHintText] = useState('');
  const columnRefs = useRef<Array<React.ComponentRef<typeof View> | null>>(Array(7).fill(null));
  const foundationRefs = useRef<Array<React.ComponentRef<typeof View> | null>>(Array(4).fill(null));
  const suits: Suit[] = ['S', 'H', 'D', 'C'];
  const cardWidth = Math.max(38, Math.min(51, Math.floor((screenWidth - 30 - 24) / 7)));
  const cardHeight = 69;
  const feltBack =
    settings?.cardBack === 'navy'
      ? colors.cardBackNavy
      : settings?.cardBack === 'red'
        ? colors.cardBackRed
        : colors.feltLight;

  const dispatch = useCallback((action: SolitaireAction) => {
    setState((current) => (current ? solitaireReducer(current, action) : current));
  }, []);
  const registerAudioCue = useCallback(
    (play: () => void) => setPlayCardCue(() => play),
    [],
  );
  const playCue = useCallback(() => playCardCue(), [playCardCue]);

  useEffect(() => {
    let active = true;
    Promise.all([loadSettings(), loadSolitaireResume()]).then(([loadedSettings, saved]) => {
      if (!active) return;
      setSettings(loadedSettings);
      setState(
        saved?.status === 'playing'
          ? saved
          : createSolitaireGame(Date.now(), loadedSettings.drawCount),
      );
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!state || state.status !== 'playing') return;
    const timer = setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => clearInterval(timer);
  }, [dispatch, state?.status]);

  useEffect(() => {
    if (!state || state.status !== 'playing') return;
    if (lastSavedMove.current !== state.moves || state.elapsedSeconds % 10 === 0) {
      lastSavedMove.current = state.moves;
      void saveSolitaireResume(state);
    }
  }, [state?.elapsedSeconds, state?.moves, state?.score, state?.status]);

  useEffect(() => {
    if (!state || state.status !== 'playing') return;
    const allVisible =
      state.stock.length === 0 &&
      state.tableau.every((column) => column.every((card) => card.faceUp));
    if (allVisible) dispatch({ type: 'auto-complete' });
  }, [dispatch, state?.moves, state?.status, state?.stock.length]);

  useEffect(() => {
    if (state?.status !== 'won' || winRecorded.current) return;
    winRecorded.current = true;
    setShowWin(true);
    void clearSolitaireResume();
    void updateGameStats('solitaire', { played: true, won: true, score: state.score });
  }, [state?.score, state?.status]);

  const move = useCallback(
    (nextMove: SolitaireMove) => {
      playCue();
      dispatch({ type: 'move', move: nextMove });
      setSelection(null);
      setHintText('');
    },
    [dispatch, playCue],
  );

  const tryFoundation = useCallback(
    (source: MoveSource, card: Card) => {
      if (!state || !canPlaceOnFoundation(card, state.foundations[card.suit])) return false;
      move({ source, destination: 'foundation', count: 1 });
      return true;
    },
    [move, state],
  );

  const chooseWaste = useCallback(() => {
    if (!state) return;
    const card = state.waste[state.waste.length - 1];
    if (!card) return;
    if (!tryFoundation('waste', card)) setSelection({ source: 'waste', count: 1 });
  }, [state, tryFoundation]);

  const chooseTableau = useCallback(
    (columnIndex: number, cardIndex: number) => {
      if (!state) return;
      const column = state.tableau[columnIndex]!;
      const card = column[cardIndex]!;
      if (!card.faceUp) return;
      if (cardIndex === column.length - 1 && tryFoundation({ column: columnIndex }, card)) return;
      setSelection({ source: { column: columnIndex }, count: column.length - cardIndex });
    },
    [state, tryFoundation],
  );

  // Double-tap: move the card (or run) to the foundation if legal, otherwise to the first legal column.
  const autoPlace = useCallback(
    (source: MoveSource, count: number) => {
      if (!state) return;
      const candidates = legalMoves(state).flatMap((action) =>
        action.type === 'move' && action.move.count === count &&
        JSON.stringify(action.move.source) === JSON.stringify(source)
          ? [action.move]
          : [],
      );
      const best = candidates.find((candidate) => candidate.destination === 'foundation') ?? candidates[0];
      if (!best) {
        setHintText('No legal place for that card yet.');
        return;
      }
      move(best);
    },
    [move, state],
  );

  const tapColumn = (columnIndex: number) => {
    if (!selection) return;
    move({
      source: selection.source,
      destination: { column: columnIndex },
      count: selection.count,
    });
  };

  const tapFoundation = (suit: Suit) => {
    if (!state) return;
    if (!selection) {
      if (state.foundations[suit].length > 0) {
        setSelection({ source: { foundation: suit }, count: 1 });
      }
      return;
    }
    if (selection.source !== 'waste' && 'foundation' in selection.source) return;
    let sourceCard: Card | undefined;
    if (selection.source === 'waste') {
      sourceCard = state.waste[state.waste.length - 1];
    } else {
      const sourceColumn = state.tableau[selection.source.column]!;
      sourceCard = sourceColumn[sourceColumn.length - 1];
    }
    if (!sourceCard || sourceCard.suit !== suit || selection.count !== 1) return;
    move({ source: selection.source, destination: 'foundation', count: 1 });
  };

  const checkDrop = useCallback(
    async (source: MoveSource, count: number, x: number, y: number, offset: DragOffset | null) => {
      if (!state) return;
      const zones: Array<{ rect: Rect | null; destination: MoveDestination }> = [];
      const measurements = await Promise.all([
        ...columnRefs.current.map(
          (ref) =>
            new Promise<Rect | null>((resolve) => {
              if (!ref) return resolve(null);
              ref.measureInWindow((left, top, width, height) => resolve({ x: left, y: top, width, height }));
            }),
        ),
        ...foundationRefs.current.map(
          (ref) =>
            new Promise<Rect | null>((resolve) => {
              if (!ref) return resolve(null);
              ref.measureInWindow((left, top, width, height) => resolve({ x: left, y: top, width, height }));
            }),
        ),
      ]);
      measurements.slice(0, 7).forEach((rect, index) => zones.push({ rect, destination: { column: index } }));
      measurements.slice(7).forEach((rect, index) => zones.push({ rect, destination: 'foundation' }));
      // Where the dragged card currently sits on screen: its column's top-left, moved by the drag.
      const sourceRect = typeof source === 'object' && 'column' in source ? measurements[source.column] ?? null : null;
      const draggedRect: Rect | null =
        offset && sourceRect
          ? {
              x: sourceRect.x + offset.dx,
              y: sourceRect.y + offset.originTop + offset.dy,
              width: sourceRect.width,
              height: cardHeight,
            }
          : null;
      const containsPoint = ({ rect }: { rect: Rect | null }) =>
        Boolean(rect && x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height);
      // Prefer the zone under the pointer. Otherwise use the zone the dragged card overlaps most.
      const overlapArea = ({ rect }: { rect: Rect | null }) => {
        if (!rect || !draggedRect) return 0;
        const width = Math.min(rect.x + rect.width, draggedRect.x + draggedRect.width) - Math.max(rect.x, draggedRect.x);
        const height = Math.min(rect.y + rect.height, draggedRect.y + draggedRect.height) - Math.max(rect.y, draggedRect.y);
        return width > 0 && height > 0 ? width * height : 0;
      };
      let target = zones.find(containsPoint);
      if (!target) {
        const best = zones.reduce<{ zone: (typeof zones)[number] | undefined; area: number }>(
          (current, zone) => {
            const area = overlapArea(zone);
            return area > current.area ? { zone, area } : current;
          },
          { zone: undefined, area: 0 },
        );
        target = best.zone;
      }
      if (!target) return;

      if (target.destination === 'foundation') {
        const card =
          source === 'waste'
            ? state.waste[state.waste.length - 1]
            : 'foundation' in source
              ? state.foundations[source.foundation][state.foundations[source.foundation].length - 1]
              : state.tableau[source.column]?.[state.tableau[source.column]!.length - 1];
        if (!card) return;
        const foundationIndex = zones.indexOf(target) - 7;
        if (card.suit !== suits[foundationIndex]) return;
        move({ source, destination: target.destination, count: 1 });
      } else {
        move({ source, destination: target.destination, count });
      }
    },
    [move, state, suits],
  );

  const drawOrRedeal = () => {
    playCue();
    dispatch({ type: 'draw' });
    setSelection(null);
    setHintText('');
  };

  const useHint = () => {
    dispatch({ type: 'hint' });
    if (state) setHintText(solitaireReducer(state, { type: 'hint' }).hint?.message ?? '');
  };

  const undo = () => {
    dispatch({ type: 'undo' });
    setSelection(null);
    setHintText('');
  };

  const newGame = () => {
    Alert.alert('Start a new game?', 'Your current deal will be replaced.', [
      { text: 'Keep playing', style: 'cancel' },
      {
        text: 'New game',
        onPress: () => {
          if (!settings) return;
          void updateGameStats('solitaire', { score: state?.score ?? 0 });
          const fresh = createSolitaireGame(Date.now(), settings.drawCount);
          setState(fresh);
          lastSavedMove.current = fresh.moves;
          void saveSolitaireResume(fresh);
          setSelection(null);
          setHintText('');
          winRecorded.current = false;
          setShowWin(false);
          void updateGameStats('solitaire', { played: true });
        },
      },
    ]);
  };

  const openRules = () => router.push('/rules/solitaire' as never);
  const totalFoundationCards = state
    ? Object.values(state.foundations).reduce((total, pile) => total + pile.length, 0)
    : 0;

  if (!state || !settings) {
    return (
      <SafeAreaView style={[styles.loading, { backgroundColor: colors.felt }]}>
        <SeoHead pathname="/solitaire/table" />
        <SeoStructuredData pathname="/solitaire/table" />
        <SeoHeading style={[styles.loadingTitle, { color: colors.foreground }]}>Klondike Solitaire</SeoHeading>
        <Feather name="layers" size={26} color={colors.gold} />
        <Text style={[styles.loadingText, { color: colors.foreground }]}>Dealing your cards…</Text>
      </SafeAreaView>
    );
  }

  const tableauHeight = (column: SolitaireState['tableau'][number]) =>
    Math.max(
      cardHeight,
      column.reduce((height, card) => height + (card.faceUp ? 22 : 14), cardHeight - 22),
    );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.felt, paddingTop: Platform.OS === 'web' ? 67 : 0 }]}>
      <SeoHead pathname="/solitaire/table" />
      <SeoStructuredData pathname="/solitaire/table" />
      <GameFeedback sound={false} token={`${state.moves}-${state.score}-${state.stock.length}`} />
      <View style={[styles.screen, { paddingTop: Platform.OS === 'web' ? 0 : 8, paddingBottom: Platform.OS === 'web' ? 34 : 5 }]}>
        {Platform.OS === 'android' && (
          <AudioCue enabled={settings.soundEnabled} onReady={registerAudioCue} />
        )}
        <View style={styles.header}>
          <Pressable testID="table-home" accessibilityRole="button" accessibilityLabel="Back to games" onPress={() => router.replace('/' as never)} style={styles.headerButton}>
            <Feather name="arrow-left" size={20} color={colors.foreground} />
          </Pressable>
          <View style={styles.headerCenter}>
            <SeoHeading style={[styles.headerTitle, { color: colors.foreground }]}>Klondike Solitaire</SeoHeading>
            <Text style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>KLONDIKE · DRAW {state.drawCount}</Text>
          </View>
          <Pressable testID="table-new-game" accessibilityRole="button" accessibilityLabel="Start a new game" onPress={newGame} style={styles.headerButton}>
            <Feather name="rotate-ccw" size={18} color={colors.foreground} />
          </Pressable>
        </View>

        <View style={[styles.scoreBar, { borderColor: colors.border }]}>
          <View style={styles.metric}>
            <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>SCORE</Text>
            <Text testID="score-value" style={[styles.metricValue, { color: colors.foreground }]}>{state.score}</Text>
          </View>
          <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />
          <View style={styles.metric}>
            <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>MOVES</Text>
            <Text testID="moves-value" style={[styles.metricValue, { color: colors.foreground }]}>{state.moves}</Text>
          </View>
          <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />
          <View style={styles.metric}>
            <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>TIME</Text>
            <Text testID="timer-value" style={[styles.metricValue, { color: colors.foreground }]}>{formatTime(state.elapsedSeconds)}</Text>
          </View>
        </View>

        <View style={styles.pilesRow}>
          <View style={styles.stockWaste}>
            <Pressable testID="stock-pile" accessibilityRole="button" accessibilityLabel={state.stock.length ? `Draw ${state.drawCount} cards` : 'Redeal stock cards'} onPress={drawOrRedeal} hitSlop={4}>
              <CardFace faceUp={false} width={cardWidth} height={cardHeight} backColor={feltBack} colors={colors} />
              {state.stock.length === 0 && <Feather name="rotate-cw" size={20} color={colors.mutedForeground} style={styles.stockCount} />}
            </Pressable>
            <View style={styles.wasteSlot}>
              {state.waste.length > 0 ? (
                <DraggableCard
                  card={state.waste[state.waste.length - 1]!}
                  width={cardWidth}
                  height={cardHeight}
                  backColor={feltBack}
                  selected={selection?.source === 'waste'}
                  colors={colors}
                  testID="waste-card"
                  onTap={chooseWaste}
                  onDoubleTap={() => autoPlace('waste', 1)}
                  onDrop={(x, y, offset) => void checkDrop('waste', 1, x, y, offset)}
                />
              ) : <View style={[styles.emptySlot, { width: cardWidth, height: cardHeight, borderColor: colors.border }]} />}
              <Text style={[styles.pileCount, { color: colors.mutedForeground }]}>{state.waste.length}</Text>
            </View>
          </View>
          <View style={styles.foundationRow}>
            {suits.map((suit, index) => {
              const top = state.foundations[suit][state.foundations[suit].length - 1];
              const pileColor = isRed(suit) ? colors.redSuit : colors.foreground;
              return (
                <Pressable
                  key={suit}
                  ref={(element) => { foundationRefs.current[index] = element; }}
                  testID={`foundation-${suit}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${suit === 'S' ? 'Spades' : suit === 'H' ? 'Hearts' : suit === 'D' ? 'Diamonds' : 'Clubs'} foundation${top ? `, ${rankLabel(top.rank)} on top` : ', empty'}`}
                  accessibilityState={{ selected: selection !== null && selection.count === 1 && top?.suit === suit }}
                  onPress={() => tapFoundation(suit)}
                  style={[styles.foundationSlot, { width: cardWidth, height: cardHeight }]}
                  hitSlop={4}
                >
                  {top ? (
                    <CardFace card={top} width={cardWidth} height={cardHeight} backColor={feltBack} colors={colors} selected={selection !== null && selection.count === 1 && top.suit === suit} />
                  ) : (
                    <View style={[styles.emptySlot, { width: cardWidth, height: cardHeight, borderColor: colors.border }]}>
                      <Text style={[styles.foundationSuit, { color: pileColor }]}>{suitSymbol(suit)}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={styles.progressLine}>
          <View accessibilityRole="progressbar" accessibilityLabel="Foundation progress" accessibilityValue={{ min: 0, max: 52, now: totalFoundationCards }} style={[styles.progressTrack, { backgroundColor: colors.feltLight }]}>
            <View style={[styles.progressFill, { backgroundColor: colors.gold, width: `${(totalFoundationCards / 52) * 100}%` }]} />
          </View>
          <Text style={[styles.progressText, { color: colors.mutedForeground }]}>{totalFoundationCards} / 52</Text>
        </View>

        <ScrollView
          style={styles.boardScroll}
          contentContainerStyle={[styles.tableau, { gap: 4 }]}
          showsVerticalScrollIndicator={false}
          testID="tableau-board"
        >
          {state.tableau.map((column, columnIndex) => {
            const runHeight = tableauHeight(column);
            return (
                <View
                key={columnIndex}
                ref={(element) => { columnRefs.current[columnIndex] = element; }}
                testID={`tableau-column-${columnIndex}`}
                  accessibilityLabel={`Tableau column ${columnIndex + 1}, ${column.length} cards`}
                style={[styles.column, { width: cardWidth, height: runHeight }]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Move selected cards to column ${columnIndex + 1}`}
                  testID={`column-target-${columnIndex}`}
                  onPress={() => tapColumn(columnIndex)}
                  style={[styles.columnTarget, { width: cardWidth, height: runHeight, borderColor: colors.border }]}
                  hitSlop={4}
                >
                  {column.length === 0 && <Text style={[styles.emptyKing, { color: colors.gold }]}>K</Text>}
                </Pressable>
                {column.map((card, cardIndex) => {
                  const top = column.slice(0, cardIndex).reduce((height, prior) => height + (prior.faceUp ? 22 : 14), 0);
                  const isSelected =
                    Boolean(selection) &&
                    selection?.source !== 'waste' &&
                    'column' in selection!.source &&
                    selection!.source.column === columnIndex &&
                    cardIndex >= column.length - selection!.count;
                  if (!card.faceUp) {
                    return (
                      <View key={`${card.suit}-${card.rank}-${cardIndex}`} style={[styles.fixedCard, { top, zIndex: cardIndex + 1 }]}>
                        <CardFace card={card} faceUp={false} width={cardWidth} height={cardHeight} backColor={feltBack} colors={colors} />
                      </View>
                    );
                  }
                  return (
                    <DraggableCard
                      key={`${card.suit}-${card.rank}-${cardIndex}`}
                      card={card}
                      width={cardWidth}
                      height={cardHeight}
                      backColor={feltBack}
                      selected={Boolean(isSelected)}
                      colors={colors}
                      testID={`tableau-card-${columnIndex}-${cardIndex}`}
                      style={{ position: 'absolute', top, left: 0 }}
                      zIndex={cardIndex + 1}
                      onTap={() => chooseTableau(columnIndex, cardIndex)}
                      onDoubleTap={() => autoPlace({ column: columnIndex }, column.length - cardIndex)}
                      onDrop={(x, y, offset) => void checkDrop({ column: columnIndex }, column.length - cardIndex, x, y, offset)}
                    />
                  );
                })}
              </View>
            );
          })}
        </ScrollView>

        <View style={styles.actionRow}>
          <ToolButton testID="undo-move" icon="corner-up-left" label="Undo" disabled={state.history.length === 0} onPress={undo} colors={colors} />
          <ToolButton testID="show-hint" icon="help-circle" label="Hint" onPress={useHint} colors={colors} />
          <ToolButton testID="auto-finish" icon="fast-forward" label="Finish" onPress={() => dispatch({ type: 'auto-complete' })} colors={colors} />
          <ToolButton testID="show-rules" icon="book-open" label="Rules" onPress={openRules} colors={colors} />
        </View>
        <View style={styles.feedbackLine} accessibilityLiveRegion="polite">
          <Text numberOfLines={1} style={[styles.feedbackText, { color: colors.mutedForeground }]}>{hintText || 'Tap a card to move it, or drag it to a new place.'}</Text>
        </View>
      </View>

      <Modal visible={showWin} transparent animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={() => setShowWin(false)}>
        <View style={[styles.modalShade, { backgroundColor: colors.shadow }]}>
          <View accessibilityViewIsModal accessibilityRole="summary" style={[styles.winCard, { backgroundColor: colors.feltLight, borderColor: colors.gold }]}>
            <View style={[styles.winIcon, { backgroundColor: colors.gold }]}><Feather name="award" size={28} color={colors.primaryForeground} /></View>
            <Text style={[styles.winEyebrow, { color: colors.gold }]}>WELL PLAYED</Text>
            <Text style={[styles.winTitle, { color: colors.foreground }]}>All in place.</Text>
            <Text style={[styles.winSubtitle, { color: colors.mutedForeground }]}>
              {state.moves} moves · {formatTime(state.elapsedSeconds)} · {state.score} points
            </Text>
            <Pressable testID="win-new-game" accessibilityRole="button" accessibilityLabel="Play again" onPress={() => { setShowWin(false); newGame(); }} style={[styles.winButton, { backgroundColor: colors.gold }]}>
              <Text style={[styles.winButtonText, { color: colors.primaryForeground }]}>Play again</Text>
            </Pressable>
            <Pressable testID="win-home" accessibilityRole="button" accessibilityLabel="Back to games" onPress={() => router.replace('/' as never)} style={styles.winHome}>
              <Text style={[styles.winHomeText, { color: colors.mutedForeground }]}>Back to games</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <GameTutorial
        game="solitaire"
        title="How to play Solitaire"
        steps={[
          'Build four foundations from Ace to King, using one suit in each pile.',
          'On the tableau, stack cards downward in alternating red and black colors. Move only a King into an empty column.',
          'Draw one or three cards from stock. When it is empty, redeal the waste as many times as needed.',
          'Tap a card to move it to the best legal spot, or drag it. Use Hint, Undo, and Auto-complete as needed.',
        ]}
      />
    </SafeAreaView>
  );
}

export function generateMetadata() {
  return createSeoMetadata('/solitaire/table');
}

function ToolButton({
  testID,
  icon,
  label,
  disabled = false,
  onPress,
  colors,
}: {
  testID: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  disabled?: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.toolButton, disabled && styles.disabled, pressed && styles.pressed]}
    >
      <Feather name={icon} size={18} color={disabled ? colors.border : colors.gold} />
      <Text style={[styles.toolLabel, { color: disabled ? colors.mutedForeground : colors.foreground }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingTitle: { fontFamily: 'Inter_700Bold', fontSize: 24 },
  loadingText: { fontFamily: 'Inter_500Medium', fontSize: 13 },
  screen: { flex: 1, paddingHorizontal: 12, gap: 9 },
  header: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerCenter: { alignItems: 'center', gap: 3 },
  headerTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 16 },
  headerSubtitle: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1.2 },
  scoreBar: { borderTopWidth: 1, borderBottomWidth: 1, minHeight: 47, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  metric: { flex: 1, alignItems: 'center', gap: 2 },
  metricLabel: { fontFamily: 'Inter_700Bold', fontSize: 8, letterSpacing: 1.1 },
  metricValue: { fontFamily: 'Inter_600SemiBold', fontSize: 13, fontVariant: ['tabular-nums'] },
  metricDivider: { width: 1, height: 22 },
  pilesRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: 2 },
  stockWaste: { flexDirection: 'row', gap: 8, minWidth: '32%' },
  foundationRow: { flexDirection: 'row', gap: 3 },
  foundationSlot: { alignItems: 'center', justifyContent: 'center' },
  wasteSlot: { position: 'relative' },
  emptySlot: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  foundationSuit: { fontFamily: 'Inter_600SemiBold', fontSize: 24 },
  stockCount: { position: 'absolute', alignSelf: 'center', top: 20, fontSize: 24 },
  pileCount: { fontFamily: 'Inter_500Medium', fontSize: 9, textAlign: 'center', marginTop: 4 },
  card: { borderRadius: 7, borderWidth: 1, overflow: 'hidden' },
  cardBack: { padding: 4 },
  backInner: { flex: 1, borderWidth: 1, borderRadius: 4, borderStyle: 'solid', opacity: 0.45 },
  cardRank: { position: 'absolute', left: 4, top: 3, fontFamily: 'Inter_700Bold', fontSize: 13, lineHeight: 15 },
  cardSuit: { position: 'absolute', left: 4, top: 17, fontSize: 10, lineHeight: 11 },
  cardCenterSuit: { alignSelf: 'center', marginTop: 22, fontSize: 19 },
  progressLine: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 1 },
  progressTrack: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: 3, borderRadius: 2 },
  progressText: { fontFamily: 'Inter_500Medium', fontSize: 9, width: 30, textAlign: 'right' },
  boardScroll: { flex: 1 },
  tableau: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', paddingBottom: 14 },
  column: { position: 'relative' },
  columnTarget: { position: 'absolute', left: 0, top: 0, borderWidth: 1, borderStyle: 'dashed', borderRadius: 7, alignItems: 'center', paddingTop: 5 },
  emptyKing: { fontFamily: 'Inter_700Bold', fontSize: 17 },
  fixedCard: { position: 'absolute', left: 0 },
  actionRow: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingTop: 5 },
  toolButton: { alignItems: 'center', justifyContent: 'center', minWidth: 62, minHeight: 48, gap: 3 },
  toolLabel: { fontFamily: 'Inter_500Medium', fontSize: 9 },
  disabled: { opacity: 0.4 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.97 }] },
  feedbackLine: { minHeight: 19, alignItems: 'center', justifyContent: 'center', paddingBottom: 2 },
  feedbackText: { fontFamily: 'Inter_400Regular', fontSize: 9 },
  modalShade: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  winCard: { width: '100%', borderWidth: 1, borderRadius: 24, padding: 24, alignItems: 'center' },
  winIcon: { width: 58, height: 58, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  winEyebrow: { fontFamily: 'Inter_700Bold', fontSize: 10, letterSpacing: 1.8 },
  winTitle: { fontFamily: 'Inter_700Bold', fontSize: 28, marginTop: 7 },
  winSubtitle: { fontFamily: 'Inter_400Regular', fontSize: 12, marginTop: 8 },
  winButton: { width: '100%', minHeight: 50, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 22 },
  winButtonText: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  winHome: { padding: 13, marginTop: 3, minHeight: 44, justifyContent: 'center' },
  winHomeText: { fontFamily: 'Inter_500Medium', fontSize: 12 },
});
