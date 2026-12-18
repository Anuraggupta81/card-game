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
  // Default palette: the 13 Patti build's theme (github.com/Anuraggupta81/13-Patti-Game, src/theme.ts).
  light: {
    text: '#FFFFFF',
    tint: '#F5A623',
    background: '#0E1512',
    foreground: '#FFFFFF',
    card: '#1B2A22',
    cardForeground: '#FFFFFF',
    primary: '#F5A623',
    primaryForeground: '#3B2300',
    secondary: '#223A2D',
    secondaryForeground: '#FFFFFF',
    muted: '#223A2D',
    mutedForeground: '#9AAFA3',
    accent: '#F5A623',
    accentForeground: '#3B2300',
    destructive: '#D32F2F',
    destructiveForeground: '#FFFFFF',
    border: '#2D4A3C',
    input: '#2D4A3C',
    felt: '#0E1512',
    feltLight: '#1B2A22',
    cream: '#FFFFFF',
    redSuit: '#D32F2F',
    gold: '#F5A623',
    success: '#4CAF50',
    shadow: '#000000',
    cardBackNavy: '#2B4C7E',
    /** Classic red card back: the default. Stands out on the dark table and is easy on the eyes. */
    cardBackRed: '#B71C1C',
  },

  radius: 18,
};

export default colors;
