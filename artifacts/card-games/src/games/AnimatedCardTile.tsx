import React from 'react';
import { Platform } from 'react-native';
import Animated, { FadeInDown, FadeOut } from 'react-native-reanimated';
import { CardTile } from './CardTile';

type CardTileProps = React.ComponentProps<typeof CardTile>;

export function AnimatedCardTile({ delay = 0, ...props }: CardTileProps & { delay?: number }) {
  return (
    <Animated.View
      entering={Platform.OS === 'android' ? FadeInDown.delay(delay).duration(180) : undefined}
      exiting={Platform.OS === 'android' ? FadeOut.duration(150) : undefined}
      style={{ alignSelf: 'flex-start' }}
    >
      <CardTile {...props} />
    </Animated.View>
  );
}
