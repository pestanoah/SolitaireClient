import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, getCardColor, Rank, Suit } from '../engine/types';
import {
  borderRadius,
  colors,
  fontFamily,
  fontSize,
  fontWeight,
  shadows,
  spacing,
  useGameTheme,
} from '../theme';

interface CardViewProps {
  card: Card;
  width: number;
  height: number;
  isDragging?: boolean;
  isSelected?: boolean;
  isHintSource?: boolean;
  isHintTarget?: boolean;
  /** Render rank + suit side-by-side in the top strip for buried face-up tableau cards. */
  compactHeader?: boolean;
}

const SUIT_SYMBOLS: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

const RANK_LABELS: Record<Rank, string> = {
  1: 'A',
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
};

export const CardView: React.FC<CardViewProps> = React.memo(
  ({
    card,
    width,
    height,
    isDragging,
    isSelected,
    isHintSource,
    isHintTarget,
    compactHeader = false,
  }) => {
    const { cardBack, cardFace } = useGameTheme();

    if (!card.faceUp) {
      return (
        <View
          style={[
            styles.cardBase,
            styles.cardBack,
            {
              width,
              height,
              backgroundColor: cardBack.backBg,
              borderColor: cardBack.backBorder,
            },
            isHintSource && styles.hintSource,
            isHintTarget && styles.hintTarget,
            isDragging && styles.dragging,
          ]}
        >
          <View
            style={[
              styles.cardBackInner,
              {
                backgroundColor: cardBack.backInnerBg,
                borderColor: cardBack.backPatternBg,
              },
            ]}
          >
            <View style={[styles.cardBackPattern, { backgroundColor: cardBack.backPatternBg }]}>
              <Text style={[styles.cardBackEmblem, { color: cardBack.backEmblem }]}>
                {cardBack.emblemSymbol}
              </Text>
            </View>
          </View>
        </View>
      );
    }

    const color = getCardColor(card.suit);
    const textColor =
      cardFace.suitColors?.[card.suit] ??
      (color === 'red' ? cardFace.redSuit : cardFace.blackSuit);
    const suitSymbol = SUIT_SYMBOLS[card.suit];
    const rankLabel = RANK_LABELS[card.rank];
    const isTen = card.rank === 10;
    const rankScale = isTen ? 0.29 : 0.33;
    const rankFontSize = Math.max(isTen ? 11 : 12, Math.floor(width * rankScale));
    const smallSuitSize = Math.max(9, Math.floor(width * 0.19));
    const centerSymbolSize = Math.max(14, Math.floor(width * 0.33));
    const rankLineHeight = Math.round(rankFontSize * 1.02);
    const suitLineHeight = Math.round(smallSuitSize * 1.02);

    if (compactHeader) {
      return (
        <View
          style={[
            styles.cardBase,
            styles.cardFront,
            {
              width,
              height,
              backgroundColor: cardFace.frontBg,
              borderColor: cardFace.border,
            },
            isSelected && styles.selected,
            isHintSource && styles.hintSource,
            isHintTarget && styles.hintTarget,
            isDragging && styles.dragging,
          ]}
        >
          <View style={styles.compactHeaderRow}>
            <Text
              style={[
                styles.rankText,
                {
                  color: textColor,
                  fontSize: rankFontSize,
                  lineHeight: rankLineHeight,
                  letterSpacing: isTen ? -0.8 : 0,
                },
              ]}
            >
              {rankLabel}
            </Text>
            <Text
              style={[
                styles.smallSuit,
                { color: textColor, fontSize: smallSuitSize, lineHeight: suitLineHeight },
              ]}
            >
              {suitSymbol}
            </Text>
          </View>
        </View>
      );
    }

    return (
      <View
        style={[
          styles.cardBase,
          styles.cardFront,
          {
            width,
            height,
            backgroundColor: cardFace.frontBg,
            borderColor: cardFace.border,
          },
          isSelected && styles.selected,
          isHintSource && styles.hintSource,
          isHintTarget && styles.hintTarget,
          isDragging && styles.dragging,
        ]}
      >
        {/* Top-left corner */}
        <View style={styles.cornerTopLeft}>
          <Text
            style={[
              styles.rankText,
              {
                color: textColor,
                fontSize: rankFontSize,
                lineHeight: rankLineHeight,
                letterSpacing: isTen ? -0.8 : 0,
              },
            ]}
          >
            {rankLabel}
          </Text>
          <Text
            style={[
              styles.smallSuit,
              { color: textColor, fontSize: smallSuitSize, lineHeight: suitLineHeight },
            ]}
          >
            {suitSymbol}
          </Text>
        </View>

        {/* Center motif (hidden on very short cards to prevent visual overlap) */}
        {height >= 55 && (
          <View style={styles.centerContainer}>
            <Text style={[styles.centerSymbol, { color: textColor, fontSize: centerSymbolSize }]}>
              {suitSymbol}
            </Text>
          </View>
        )}

        {/* Bottom-right corner (inverted) */}
        <View style={styles.cornerBottomRight}>
          <Text
            style={[
              styles.rankText,
              {
                color: textColor,
                fontSize: rankFontSize,
                lineHeight: rankLineHeight,
                letterSpacing: isTen ? -0.8 : 0,
              },
            ]}
          >
            {rankLabel}
          </Text>
          <Text
            style={[
              styles.smallSuit,
              { color: textColor, fontSize: smallSuitSize, lineHeight: suitLineHeight },
            ]}
          >
            {suitSymbol}
          </Text>
        </View>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  cardBase: {
    borderRadius: borderRadius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.card.border,
    touchAction: 'none',
    userSelect: 'none',
    ...shadows.card,
  } as any,
  cardFront: {
    backgroundColor: colors.card.frontBg,
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
  },
  cardBack: {
    backgroundColor: colors.card.backBg,
    borderColor: colors.card.backBorder,
    padding: 3,
  },
  cardBackInner: {
    flex: 1,
    borderRadius: borderRadius.xs,
    borderWidth: 1,
    borderColor: colors.card.backPatternBg,
    backgroundColor: colors.card.backInnerBg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardBackPattern: {
    width: '78%',
    height: '78%',
    borderWidth: 1,
    borderColor: colors.overlay.borderWhiteLight,
    borderRadius: borderRadius.xs,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.card.backPatternBg,
  },
  cardBackEmblem: {
    color: colors.card.backEmblem,
    fontSize: fontSize.body,
    opacity: 0.85,
  },
  compactHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 3,
  },
  cornerTopLeft: {
    alignItems: 'flex-start',
    alignSelf: 'flex-start',
    gap: 0,
  },
  cornerBottomRight: {
    alignItems: 'flex-start',
    alignSelf: 'flex-end',
    transform: [{ rotate: '180deg' }],
    gap: 0,
  },
  rankText: {
    fontFamily: fontFamily.label,
    fontWeight: fontWeight.bold,
    textAlign: 'left',
  },
  smallSuit: {
    fontFamily: fontFamily.caption,
    textAlign: 'left',
    fontWeight: fontWeight.semibold,
  },
  centerContainer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    justifyContent: 'center',
    alignItems: 'center',
    pointerEvents: 'none',
  },
  centerSymbol: {
    fontFamily: fontFamily.heading,
    opacity: 0.92,
  },
  selected: {
    borderColor: colors.card.selectedBorder,
    borderWidth: 2,
    ...shadows.cardSelected,
  },
  hintSource: {
    borderColor: colors.hint.sourceBorder,
    borderWidth: 2,
    ...shadows.cardHintSource,
  },
  hintTarget: {
    borderColor: colors.hint.targetBorder,
    borderWidth: 2,
    ...shadows.cardHintTarget,
  },
  dragging: {
    opacity: 0.9,
    ...shadows.cardDragging,
  },
});
