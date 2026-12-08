import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { isRed, rankLabel, suitSymbol, type Card } from '@/src/core/cards';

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
    : (
      <>
        <Text style={[small ? styles.cornerSmall : styles.corner, { color: isRed(card.suit) ? colors.redSuit : colors.foreground }]}>{rankLabel(card.rank)}</Text>
        <Text style={[small ? styles.suitSmall : styles.suit, { color: isRed(card.suit) ? colors.redSuit : colors.foreground }]}>{suitSymbol(card.suit)}</Text>
      </>
    );
  const style = [
    styles.card,
    small ? styles.cardSmall : null,
    {
      backgroundColor: hidden || !card ? colors.cardBackNavy : colors.cream,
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

function FeatherBack({ colors, small }: { colors: ReturnType<typeof useColors>; small: boolean }) {
  return (
    <View style={[styles.backMark, small ? styles.backMarkSmall : null, { borderColor: colors.cream }]}>
      <Text style={[small ? styles.backTextSmall : styles.backText, { color: colors.cream }]}>CG</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: 47, height: 66, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center', padding: 3, shadowColor: '#000', shadowOpacity: 0.14, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
  cardSmall: { width: 37, height: 52, borderRadius: 6 },
  selected: { borderWidth: 2, transform: [{ translateY: -5 }] },
  corner: { fontFamily: 'Inter_700Bold', fontSize: 14 },
  cornerSmall: { fontFamily: 'Inter_700Bold', fontSize: 11 },
  suit: { fontSize: 18, lineHeight: 20 },
  suitSmall: { fontSize: 14, lineHeight: 16 },
  backMark: { width: 28, height: 42, borderWidth: 1, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  backMarkSmall: { width: 23, height: 34 },
  backText: { fontFamily: 'Inter_700Bold', fontSize: 9 },
  backTextSmall: { fontFamily: 'Inter_700Bold', fontSize: 7 },
});
