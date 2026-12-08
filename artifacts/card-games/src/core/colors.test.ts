import { describe, expect, it } from '@jest/globals';
import colors from '../../constants/colors';

function luminance(hex: string): number {
  const channels = hex.slice(1).match(/.{2}/g)!.map((channel) => parseInt(channel, 16) / 255);
  const linear = channels.map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

function contrast(a: string, b: string): number {
  const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('light palette contrast', () => {
  const palette = colors.light;

  it('keeps standard text at WCAG AA contrast on app surfaces', () => {
    [palette.felt, palette.feltLight, palette.card].forEach((surface) => {
      expect(contrast(palette.foreground, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(palette.mutedForeground, surface)).toBeGreaterThanOrEqual(4.5);
    });
  });

  it('keeps control text and state colors readable', () => {
    expect(contrast(palette.primaryForeground, palette.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palette.destructiveForeground, palette.destructive)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palette.primary, palette.felt)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palette.primary, palette.feltLight)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palette.gold, palette.felt)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(palette.gold, palette.feltLight)).toBeGreaterThanOrEqual(4.5);
  });

  it('keeps control boundaries visible against both orange surfaces', () => {
    expect(contrast(palette.border, palette.felt)).toBeGreaterThanOrEqual(3);
    expect(contrast(palette.border, palette.feltLight)).toBeGreaterThanOrEqual(3);
  });
});
