/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    text: '#342215',
    tint: '#91400D',
    background: '#6EAA7A',
    foreground: '#342215',
    card: '#FFF8ED',
    cardForeground: '#342215',
    primary: '#442B12',
    primaryForeground: '#FFF8ED',
    secondary: '#E9A552',
    secondaryForeground: '#342215',
    muted: '#E8EFE3',
    mutedForeground: '#3A3325',
    accent: '#442B12',
    accentForeground: '#FFF8ED',
    destructive: '#8E271F',
    destructiveForeground: '#FFF8ED',
    border: '#304F37',
    input: '#304F37',
    felt: '#6EAA7A',
    feltLight: '#DCEBDD',
    cream: '#FFF8ED',
    redSuit: '#9B2826',
    gold: '#442B12',
    success: '#28552F',
    shadow: '#63300F',
    cardBackNavy: '#233A5B',
  },

  radius: 18,
};

export default colors;
