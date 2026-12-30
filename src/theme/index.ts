import { colors } from './colors';
import { borderRadius, spacing } from './spacing';
import { fontFamily, fontSize, fontWeight, letterSpacing } from './typography';
import { shadows } from './shadows';
import { modalStyles } from './modal.styles';

export const theme = {
  colors,
  spacing,
  borderRadius,
  typography: {
    fontFamily,
    fontSize,
    fontWeight,
    letterSpacing,
  },
  shadows,
};

export { colors } from './colors';
export { spacing, borderRadius } from './spacing';
export { fontFamily, fontSize, fontWeight, letterSpacing } from './typography';
export { shadows } from './shadows';
export { modalStyles, MODAL_BOTTOM_BLEED } from './modal.styles';
export { GameThemeContext, GameThemeProvider, useGameTheme } from './ThemeContext';
