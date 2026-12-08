import React from 'react';
import { Platform, StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';

type SeoHeadingProps = {
  children: React.ReactNode;
  level?: 1 | 2;
  style?: StyleProp<TextStyle>;
};

export function SeoHeading({ children, level = 1, style }: SeoHeadingProps) {
  if (Platform.OS === 'web') {
    const tag = level === 1 ? 'h1' : 'h2';
    const webStyle = StyleSheet.flatten(style) as React.CSSProperties | undefined;
    return React.createElement(tag as unknown as React.ElementType, {
      children,
      role: 'heading',
      'aria-level': level,
      style: { margin: 0, ...webStyle },
    });
  }

  return (
    <Text accessibilityRole="header" style={style}>
      {children}
    </Text>
  );
}
