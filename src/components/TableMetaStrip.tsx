import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { isDateSeed } from '../engine/deck';
import {
  borderRadius,
  colors,
  fontFamily,
  fontSize,
  fontWeight,
  spacing,
  useGameTheme,
} from '../theme';
import { Icon } from './Icon';

export interface TableMetaStripProps {
  seed?: string;
  dailyStreak?: number;
  points?: number;
  maxWidth?: number;
  onOpenSeed?: () => void;
  onOpenDailyChallenge?: () => void;
  onOpenRewards?: () => void;
}

export const TableMetaStrip: React.FC<TableMetaStripProps> = ({
  seed,
  dailyStreak,
  points,
  maxWidth,
  onOpenSeed,
  onOpenDailyChallenge,
  onOpenRewards,
}) => {
  const { felt } = useGameTheme();
  const showSeed = Boolean(seed && (onOpenDailyChallenge || onOpenSeed));
  const showDaily = Boolean(onOpenDailyChallenge && (!seed || !isDateSeed(seed)));
  const showPoints = Boolean(onOpenRewards);

  if (!showSeed && !showDaily && !showPoints) {
    return null;
  }

  return (
    <View style={[styles.container, maxWidth ? { maxWidth } : undefined]}>
      <View style={styles.leftGroup}>
        {showSeed && seed && (
          <Pressable
            onPress={isDateSeed(seed) && onOpenDailyChallenge ? onOpenDailyChallenge : onOpenSeed}
            hitSlop={8}
            style={({ pressed }) => [styles.inlineAction, pressed && styles.pillPressed]}
            accessibilityLabel={
              isDateSeed(seed)
                ? `Daily challenge: #${seed}. Tap to view calendar.`
                : `Seed: ${seed}. Tap to manage seed.`
            }
            accessibilityRole="button"
          >
            {isDateSeed(seed) && (
              <View style={[styles.accentDot, { backgroundColor: felt.accent }]} />
            )}
            <Text style={[styles.seedText, { color: felt.textMuted }]}>
              {`#${seed.length > 10 ? `${seed.slice(0, 9)}…` : seed}`}
            </Text>
          </Pressable>
        )}

        {showSeed && showDaily && (
          <Text style={[styles.separatorDot, { color: felt.textMuted }]} accessible={false}>
            ·
          </Text>
        )}

        {showDaily && onOpenDailyChallenge && (
          <Pressable
            onPress={onOpenDailyChallenge}
            hitSlop={8}
            style={({ pressed }) => [styles.inlineAction, pressed && styles.pillPressed]}
            accessibilityLabel="Open daily challenges"
            accessibilityRole="button"
          >
            <View style={[styles.accentDot, { backgroundColor: felt.accent }]} />
            <Text style={styles.dailyText} numberOfLines={1}>
              {dailyStreak && dailyStreak > 0 ? `Daily (${dailyStreak})` : 'Daily'}
            </Text>
          </Pressable>
        )}
      </View>

      {showPoints && onOpenRewards && (
        <Pressable
          onPress={onOpenRewards}
          style={({ pressed }) => [
            styles.pointsPill,
            pressed && styles.pillPressed,
          ]}
          accessibilityLabel={`Rewards shop: ${points ?? 0} points`}
          accessibilityRole="button"
        >
          <Icon name="toll" size={14} color={colors.hint.sourceBorder} />
          <Text style={styles.pointsText} numberOfLines={1}>
            {points ?? 0}
          </Text>
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
    flexShrink: 1,
  },
  inlineAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    minHeight: 30,
    flexShrink: 0,
  },
  separatorDot: {
    fontFamily: fontFamily.body,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    opacity: 0.45,
    lineHeight: 16,
  },
  accentDot: {
    width: 8,
    height: 8,
    borderRadius: borderRadius.full,
  },
  seedText: {
    fontFamily: fontFamily.mono,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    fontVariant: ['tabular-nums'],
    lineHeight: 16,
  },
  dailyText: {
    fontFamily: fontFamily.label,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    color: colors.white,
    lineHeight: 16,
  },
  pointsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    backgroundColor: colors.overlay.slotDarkBg,
    borderWidth: 1,
    borderColor: colors.overlay.borderWhiteLight,
    minHeight: 30,
  },
  pointsText: {
    fontFamily: fontFamily.mono,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    color: colors.slate[100],
    fontVariant: ['tabular-nums'],
    lineHeight: 16,
  },
  pillPressed: {
    opacity: 0.75,
  },
});
