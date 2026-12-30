import { Platform } from 'react-native';

const displayFont = Platform.select<string | undefined>({
  web: '"Alata", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  default: undefined,
});

const bodyFont = Platform.select<string | undefined>({
  web: '"Instrument Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  default: undefined,
});

const monoFont = Platform.select<string | undefined>({
  web: '"Spline Sans Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

export const fontFamily = {
  display: displayFont,
  title: displayFont,
  heading: displayFont,
  body: bodyFont,
  label: bodyFont,
  caption: bodyFont,
  mono: monoFont,
} as const;

export const fontSize = {
  tiny: 8,
  micro: 9,
  caption: 10,
  subtext: 11,
  sm: 12,
  body: 14,
  base: 15,
  md: 16,
  lg: 20,
  xl: 22,
  title: 28,
  display: 50,
} as const;

export const fontWeight = {
  light: '300',
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  heavy: '800',
  black: '900',
} as const;

export const letterSpacing = {
  tight: -0.5,
  normal: 0,
  wide: 0.5,
} as const;
