import { describe, expect, it } from '@jest/globals';
import colors from '@/constants/colors';
import { contrastRatio } from './contrast';

describe('light theme WCAG contrast', () => {
  const palette = colors.light;

  it('keeps normal text at AA contrast on app surfaces', () => {
    expect(contrastRatio(palette.foreground, palette.felt)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.foreground, palette.feltLight)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.mutedForeground, palette.felt)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.mutedForeground, palette.feltLight)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.cardForeground, palette.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.redSuit, palette.card)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps button, status, and control colors distinguishable', () => {
    expect(contrastRatio(palette.primaryForeground, palette.gold)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.gold, palette.felt)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.success, palette.feltLight)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.destructive, palette.feltLight)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(palette.border, palette.feltLight)).toBeGreaterThanOrEqual(3);
  });
});
