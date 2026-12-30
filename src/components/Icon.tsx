import React from 'react';
import { Platform, Text } from 'react-native';

export type IconName =
  | 'bar_chart'
  | 'settings'
  | 'refresh'
  | 'undo'
  | 'lightbulb'
  | 'toll'
  | 'palette'
  | 'download'
  | 'upload'
  | 'close'
  | 'chevron_left'
  | 'chevron_right'
  | 'play_arrow';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
}

const SVG_PATHS: Record<IconName, string[]> = {
  bar_chart: ['M5 20V11h3v9H5Zm5.5 0V4h3v16h-3Zm5.5 0v-6h3v6h-3Z'],
  settings: [
    'M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.06-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.61-.22l-2.39.96a7.1 7.1 0 0 0-1.63-.94l-.36-2.54A.5.5 0 0 0 13.88 2h-3.76a.5.5 0 0 0-.5.42l-.36 2.54c-.58.24-1.13.56-1.63.94l-2.39-.96a.5.5 0 0 0-.61.22L2.71 8.48a.5.5 0 0 0 .12.64l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58a.5.5 0 0 0-.12.64l1.92 3.32c.13.22.4.31.61.22l2.39-.96c.5.38 1.05.7 1.63.94l.36 2.54c.04.24.25.42.5.42h3.76c.25 0 .46-.18.5-.42l.36-2.54c.58-.24 1.13-.56 1.63-.94l2.39.96c.22.09.48 0 .61-.22l1.92-3.32a.5.5 0 0 0-.12-.64l-2.03-1.58ZM12 15.5A3.5 3.5 0 1 1 12 8.5a3.5 3.5 0 0 1 0 7Z',
  ],
  refresh: [
    'M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35Z',
  ],
  undo: [
    'M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8Z',
  ],
  lightbulb: [
    'M9 21c0 .55.45 1 1 1h4c.55 0 1-.45 1-1v-1H9v1Zm3-19a7 7 0 0 0-4 12.74V17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-2.26A7 7 0 0 0 12 2Zm2.85 11.1-.85.6V16h-4v-2.3l-.85-.6A5 5 0 1 1 17 9a4.98 4.98 0 0 1-2.15 4.1Z',
  ],
  toll: [
    'M15 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm0 14a6 6 0 1 1 0-12 6 6 0 0 1 0 12ZM3 12a6 6 0 0 1 4-5.65V4.26a8 8 0 0 0 0 15.48v-2.09A6 6 0 0 1 3 12Z',
  ],
  palette: [
    'M12 3a9 9 0 0 0 0 18c.83 0 1.5-.67 1.5-1.5 0-.39-.15-.74-.39-1.01-.23-.26-.38-.61-.38-.99 0-.83.67-1.5 1.5-1.5H16c2.76 0 5-2.24 5-5 0-4.42-4.03-8-9-8Zm-5.5 9c-.83 0-1.5-.67-1.5-1.5S5.67 9 6.5 9 8 9.67 8 10.5 7.33 12 6.5 12Zm3-4C8.67 8 8 7.33 8 6.5S8.67 5 9.5 5s1.5.67 1.5 1.5S10.33 8 9.5 8Zm5 0c-.83 0-1.5-.67-1.5-1.5S13.67 5 14.5 5s1.5.67 1.5 1.5S15.33 8 14.5 8Zm3 4c-.83 0-1.5-.67-1.5-1.5S16.67 9 17.5 9s1.5.67 1.5 1.5-.67 1.5-1.5 1.5Z',
  ],
  download: [
    'M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3h-2v3H7v-3H5Z',
    'M11 3v9.17l-2.59-2.58L7 11l5 5 5-5-1.41-1.41L13 12.17V3h-2Z',
  ],
  upload: [
    'M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3h-2v3H7v-3H5Z',
    'M11 15V6.83l-2.59 2.58L7 8l5-5 5 5-1.41 1.41L13 6.83V15h-2Z',
  ],
  close: [
    'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12 19 6.41Z',
  ],
  chevron_left: [
    'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12l4.58-4.59Z',
  ],
  chevron_right: [
    'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6-6-6Z',
  ],
  play_arrow: [
    'M8 5v14l11-7L8 5Z',
  ],
};

const NATIVE_FALLBACK: Record<IconName, string> = {
  bar_chart: '▥',
  settings: '⚙',
  refresh: '↺',
  undo: '↩',
  lightbulb: '✦',
  toll: '◉',
  palette: '◈',
  download: '↓',
  upload: '↑',
  close: '✕',
  chevron_left: '‹',
  chevron_right: '›',
  play_arrow: '▶',
};

export const Icon: React.FC<IconProps> = React.memo(({ name, size = 18, color = '#ffffff' }) => {
  if (Platform.OS === 'web') {
    const paths = SVG_PATHS[name];
    return React.createElement(
      'svg',
      {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: color,
        'aria-hidden': true,
        style: { display: 'block', flexShrink: 0 },
      },
      paths.map((d, i) => React.createElement('path', { key: i, d }))
    );
  }

  return (
    <Text
      style={{
        color,
        fontSize: Math.round(size * 0.9),
        lineHeight: size,
        textAlign: 'center',
      }}
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      {NATIVE_FALLBACK[name]}
    </Text>
  );
});
