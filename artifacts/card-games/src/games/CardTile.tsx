import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { isRed, rankLabel, suitSymbol, type Card } from '@/src/core/cards';

/**
 * Pip positions for each number card, as [x, y] in a unit square. Standard deck layout
 * (see memory card-deck-reference): columns at 0.25 / 0.5 / 0.75, rows spread down the card.
 */
const L = 0.25;
const C = 0.5;
const R = 0.75;
const SIDE_4 = [[L, 0], [R, 0], [L, 1], [R, 1]] as const;
const SIDE_6 = [[L, 0], [R, 0], [L, 0.5], [R, 0.5], [L, 1], [R, 1]] as const;
const SIDE_8 = [[L, 0], [R, 0], [L, 1 / 3], [R, 1 / 3], [L, 2 / 3], [R, 2 / 3], [L, 1], [R, 1]] as const;
const PIPS: Record<number, readonly (readonly [number, number])[]> = {
  2: [[C, 0], [C, 1]],
  3: [[C, 0], [C, 0.5], [C, 1]],
  4: SIDE_4,
  5: [...SIDE_4, [C, 0.5]],
  6: SIDE_6,
  7: [...SIDE_6, [C, 0.25]],
  8: [...SIDE_6, [C, 0.25], [C, 0.75]],
  9: [...SIDE_8, [C, 0.5]],
  10: [...SIDE_8, [C, 1 / 6], [C, 5 / 6]],
};

export function CardTile({
  card,
  hidden = false,
  selected = false,
  small = false,
  onPress,
  testID,
}: {
  card?: Card;
  hidden?: boolean;
  selected?: boolean;
  small?: boolean;
  onPress?: () => void;
  testID?: string;
}) {
  const colors = useColors();
  const content = hidden || !card
    ? <FeatherBack colors={colors} small={small} />
    : <CardFace card={card} small={small} />;
  const style = [
    styles.card,
    small ? styles.cardSmall : null,
    {
      backgroundColor: hidden || !card ? colors.cardBackRed : colors.cream,
      borderColor: selected ? colors.gold : colors.border,
    },
    selected ? styles.selected : null,
  ];
  return onPress ? (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={hidden || !card ? 'Face-down card' : `${rankLabel(card.rank)} ${suitSymbol(card.suit)}`} onPress={onPress} style={style}>
      {content}
    </Pressable>
  ) : (
    <View testID={testID} style={style}>{content}</View>
  );
}

/** Card face: corner index at top left and bottom right (inverted), with the standard pips. */
function CardFace({ card, small }: { card: Card; small: boolean }) {
  const colour = isRed(card.suit) ? '#D32F2F' : '#1A1A1A';
  const sym = suitSymbol(card.suit);
  const rank = rankLabel(card.rank);
  const cornerRank = small ? styles.cornerSmall : styles.corner;
  const cornerSuit = small ? styles.suitSmall : styles.suit;
  const pips = PIPS[card.rank];
  const area = small ? styles.pipAreaSmall : styles.pipArea;
  const pipSize = small ? 8 : 11;
  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={styles.cornerTL}>
        <Text style={[cornerRank, { color: colour }]}>{rank}</Text>
        <Text style={[cornerSuit, { color: colour }]}>{sym}</Text>
      </View>
      <View style={[styles.cornerBR, { transform: [{ rotate: '180deg' }] }]}>
        <Text style={[cornerRank, { color: colour }]}>{rank}</Text>
        <Text style={[cornerSuit, { color: colour }]}>{sym}</Text>
      </View>
      <View style={styles.faceCentre}>
        {pips ? (
          <View style={area}>
            {pips.map(([x, y], index) => (
              <Text
                key={index}
                style={[
                  styles.pip,
                  {
                    color: colour,
                    fontSize: pipSize,
                    left: x * (small ? 16 : 22) - pipSize / 2,
                    top: y * (small ? 24 : 32) - pipSize / 2,
                    transform: [{ rotate: y > 0.5 ? '180deg' : '0deg' }],
                  },
                ]}
              >
                {sym}
              </Text>
            ))}
          </View>
        ) : (
          <Text style={[small ? styles.centreSmall : styles.centre, { color: colour }]}>
            {card.rank === 14 ? sym : card.rank >= 11 ? `${rank}` : sym}
          </Text>
        )}
      </View>
    </View>
  );
}

function FeatherBack({ colors, small }: { colors: ReturnType<typeof useColors>; small: boolean }) {
  return (
    <View style={[styles.backMark, small ? styles.backMarkSmall : null, { borderColor: colors.cream }]}>
      <Text style={[small ? styles.backTextSmall : styles.backText, { color: colors.cream }]}>CG</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: 47, height: 66, borderWidth: 1, borderRadius: 8, padding: 3, shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
  cardSmall: { width: 37, height: 52, borderRadius: 6 },
  selected: { borderWidth: 2, transform: [{ translateY: -5 }] },
  cornerTL: { position: 'absolute', top: 1, left: 2, alignItems: 'center' },
  cornerBR: { position: 'absolute', bottom: 1, right: 2, alignItems: 'center' },
  corner: { fontFamily: 'Inter_700Bold', fontSize: 16, lineHeight: 17 },
  cornerSmall: { fontFamily: 'Inter_700Bold', fontSize: 12, lineHeight: 13 },
  suit: { fontSize: 14, lineHeight: 15 },
  suitSmall: { fontSize: 11, lineHeight: 12 },
  faceCentre: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  pipArea: { width: 22, height: 32 },
  pipAreaSmall: { width: 16, height: 24 },
  pip: { position: 'absolute', fontFamily: 'Inter_400Regular', lineHeight: 12 },
  centre: { fontFamily: 'Inter_700Bold', fontSize: 26, lineHeight: 30 },
  centreSmall: { fontFamily: 'Inter_700Bold', fontSize: 20, lineHeight: 24 },
  backMark: { width: 28, height: 42, borderWidth: 1, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  backMarkSmall: { width: 23, height: 34 },
  backText: { fontFamily: 'Inter_700Bold', fontSize: 9 },
  backTextSmall: { fontFamily: 'Inter_700Bold', fontSize: 7 },
});
