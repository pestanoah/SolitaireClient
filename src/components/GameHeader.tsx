import React from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { isDateSeed } from '../engine/deck';
import {
  borderRadius,
  colors,
  fontFamily,
  fontSize,
  fontWeight,
  letterSpacing,
  spacing,
  useGameTheme,
} from '../theme';
import { Icon } from './Icon';

interface GameHeaderProps {
  score: number;
  moves: number;
  elapsedSeconds: number;
  drawCount?: 1 | 3;
  canUndo: boolean;
  canHint?: boolean;
  canGiveUp?: boolean;
  canCheckWinnable?: boolean;
  isCheckingWinnable?: boolean;
  soundEnabled?: boolean;
  isLandscape?: boolean;
  seed?: string;
  dailyStreak?: number;
  points?: number;
  topInset?: number;
  onUndo: () => void;
  onHint?: () => void;
  onCheckWinnable?: () => void;
  onGiveUp?: () => void;
  onNewGame: () => void;
  onOpenStats: () => void;
  onOpenSettings: () => void;
  onOpenSeed?: () => void;
  onOpenDailyChallenge?: () => void;
  onOpenRewards?: () => void;
  onToggleDrawCount?: () => void;
  onToggleSound?: () => void;
}

export const GameHeader: React.FC<GameHeaderProps> = ({
  score,
  moves,
  elapsedSeconds,
  canUndo,
  canHint = true,
  canGiveUp = false,
  canCheckWinnable = true,
  isCheckingWinnable = false,
  isLandscape,
  seed,
  dailyStreak,
  points,
  topInset,
  onUndo,
  onHint,
  onCheckWinnable,
  onGiveUp,
  onNewGame,
  onOpenStats,
  onOpenSettings,
  onOpenSeed,
  onOpenDailyChallenge,
  onOpenRewards,
  onToggleDrawCount,
}) => {
  const { felt } = useGameTheme();
  const { width, height } = useWindowDimensions();
  const isLand = isLandscape !== undefined ? isLandscape : width > height;
  const isNarrow = width < 360;
  const minutes = Math.floor(elapsedSeconds / 60);
  const seconds = elapsedSeconds % 60;
  const timeFormatted = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

  // On devices with a top safe area inset (notches / Dynamic Island, typically 44-59px),
  // ensure the header row has comfortable clearance below the system status bar and
  // completely clears the top 0-108pt region where WebKit applies its compositor blur scrim.
  // When topInset is 0 (desktop, laptops, iPads, tablets), keep padding compact.
  const hasTopInset = Boolean(topInset && topInset > 20);
  const extraPadding = isLand ? spacing.xs : hasTopInset ? 48 : spacing.sm;
  const safePaddingTop: number | string =
    Platform.OS === 'web'
      ? `calc(env(safe-area-inset-top, ${topInset ?? 0}px) + ${extraPadding}px)`
      : (topInset ?? 0) + extraPadding;

  const handleOpenSettings = onOpenSettings || onToggleDrawCount || (() => {});

  if (isLand) {
    return (
      <View
        style={[
          styles.header,
          styles.headerLandscape,
          {
            paddingTop: safePaddingTop,
            backgroundColor: felt.background,
            borderBottomColor: colors.overlay.borderWhiteLight,
          } as any,
        ]}
      >
        <View style={styles.hudScrim} pointerEvents="none" />

        {/* Metrics Row (Landscape) */}
        <View style={styles.metricsGroupLandscape}>
          <View style={styles.compactMetric}>
            <Text style={[styles.compactMetricLabel, { color: felt.textMuted }]}>SCORE</Text>
            <Text style={styles.compactMetricValue}>{score}</Text>
          </View>

          <View style={styles.compactMetric}>
            <Text style={[styles.compactMetricLabel, { color: felt.textMuted }]}>MOVES</Text>
            <Text style={styles.compactMetricValue}>{moves}</Text>
          </View>

          <View style={styles.compactMetric}>
            <Text style={[styles.compactMetricLabel, { color: felt.textMuted }]}>TIME</Text>
            <Text style={styles.compactMetricValue}>{timeFormatted}</Text>
          </View>

          {seed && (onOpenDailyChallenge || onOpenSeed) && (
            <Pressable
              onPress={isDateSeed(seed) && onOpenDailyChallenge ? onOpenDailyChallenge : onOpenSeed}
              style={({ pressed }) => [styles.modeBadgeLandscape, pressed && styles.btnPressed]}
              accessibilityLabel={
                isDateSeed(seed)
                  ? `Daily challenge: #${seed}. Tap to view calendar.`
                  : `Seed: ${seed}. Tap to manage seed.`
              }
              accessibilityRole="button"
            >
              <Text style={[styles.modeValueLandscape, styles.seedMono, { color: felt.textMuted }]}>
                {isDateSeed(seed)
                  ? `Daily #${seed}`
                  : `#${seed.length > 7 ? `${seed.slice(0, 6)}…` : seed}`}
              </Text>
            </Pressable>
          )}
        </View>

        {/* Actions Row (Landscape) */}
        <View style={styles.actionsGroupLandscape}>
          <Pressable
            disabled={!canUndo}
            onPress={onUndo}
            style={({ pressed }) => [
              styles.actionBtnLandscape,
              !canUndo && styles.btnDisabled,
              pressed && canUndo && styles.btnPressed,
            ]}
            accessibilityLabel="Undo move"
            accessibilityRole="button"
          >
            <Icon name="undo" size={13} color={canUndo ? colors.white : colors.slate[400]} />
            <Text style={[styles.actionBtnTextLandscape, !canUndo && styles.btnTextDisabled]}>
              Undo
            </Text>
          </Pressable>

          {onHint && (
            <Pressable
              disabled={!canHint}
              onPress={onHint}
              style={({ pressed }) => [
                styles.actionBtnLandscape,
                !canHint && styles.btnDisabled,
                pressed && canHint && styles.btnPressed,
              ]}
              accessibilityLabel="Show hint"
              accessibilityRole="button"
            >
              <Icon
                name="lightbulb"
                size={13}
                color={canHint ? colors.hint.sourceBorder : colors.slate[400]}
              />
              <Text style={[styles.actionBtnTextLandscape, !canHint && styles.btnTextDisabled]}>
                Hint
              </Text>
            </Pressable>
          )}

          {onCheckWinnable && (
            <Pressable
              disabled={!canCheckWinnable || isCheckingWinnable}
              onPress={onCheckWinnable}
              style={({ pressed }) => [
                styles.actionBtnLandscape,
                (!canCheckWinnable || isCheckingWinnable) && styles.btnDisabled,
                pressed && canCheckWinnable && !isCheckingWinnable && styles.btnPressed,
              ]}
              accessibilityLabel={
                isCheckingWinnable ? 'Checking winnability' : 'Check if game is winnable'
              }
              accessibilityRole="button"
            >
              <Text
                style={[
                  styles.actionBtnTextLandscape,
                  (!canCheckWinnable || isCheckingWinnable) && styles.btnTextDisabled,
                ]}
                numberOfLines={1}
              >
                {isCheckingWinnable ? 'Checking…' : 'Check'}
              </Text>
            </Pressable>
          )}

          {canGiveUp && onGiveUp && (
            <Pressable
              onPress={onGiveUp}
              style={({ pressed }) => [
                styles.actionBtnLandscape,
                styles.destructiveBtnLandscape,
                pressed && styles.btnPressed,
              ]}
              accessibilityLabel="Give up game"
              accessibilityRole="button"
            >
              <Text style={styles.actionBtnTextLandscape}>Give Up</Text>
            </Pressable>
          )}

          {onOpenSeed && (
            <Pressable
              onPress={onOpenSeed}
              style={({ pressed }) => [styles.actionBtnLandscape, pressed && styles.btnPressed]}
              accessibilityLabel="Manage seed and sharing"
              accessibilityRole="button"
            >
              <Text style={styles.actionBtnTextLandscape}>Seed</Text>
            </Pressable>
          )}

          {onOpenDailyChallenge && (
            <Pressable
              onPress={onOpenDailyChallenge}
              style={({ pressed }) => [styles.actionBtnLandscape, pressed && styles.btnPressed]}
              accessibilityLabel="Open daily challenges"
              accessibilityRole="button"
            >
              <View style={[styles.dailyDotSmall, { backgroundColor: felt.accent }]} />
              <Text style={styles.actionBtnTextLandscape}>
                {dailyStreak && dailyStreak > 0 ? `Daily (${dailyStreak})` : 'Daily'}
              </Text>
            </Pressable>
          )}

          {onOpenRewards && (
            <Pressable
              onPress={onOpenRewards}
              style={({ pressed }) => [
                styles.actionBtnLandscape,
                styles.pointsBtnLandscape,
                {
                  backgroundColor: felt.banner,
                  borderColor: felt.bannerBorder,
                },
                pressed && styles.btnPressed,
              ]}
              accessibilityLabel={`Rewards shop: ${points ?? 0} points`}
              accessibilityRole="button"
            >
              <Icon name="toll" size={13} color={colors.hint.sourceBorder} />
              <Text style={styles.pointsBtnTextLandscape}>{points ?? 0}</Text>
            </Pressable>
          )}

          <Pressable
            onPress={onOpenStats}
            style={({ pressed }) => [styles.actionBtnLandscape, pressed && styles.btnPressed]}
            accessibilityLabel="View statistics"
            accessibilityRole="button"
          >
            <Icon name="bar_chart" size={14} color={colors.white} />
          </Pressable>

          <Pressable
            onPress={handleOpenSettings}
            style={({ pressed }) => [
              styles.actionBtnLandscape,
              styles.settingsBtnLandscape,
              pressed && styles.btnPressed,
            ]}
            accessibilityLabel="Open settings"
            accessibilityRole="button"
          >
            <Icon name="settings" size={14} color={colors.white} />
          </Pressable>

          <Pressable
            onPress={onNewGame}
            style={({ pressed }) => [
              styles.actionBtnLandscape,
              styles.newGameBtnLandscape,
              { backgroundColor: felt.surface },
              pressed && styles.btnPressed,
            ]}
            accessibilityLabel="Deal new game"
            accessibilityRole="button"
          >
            <Text style={[styles.actionBtnTextLandscape, styles.newGameText]}>New Game</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.header,
        {
          paddingTop: safePaddingTop,
          backgroundColor: felt.background,
          borderBottomColor: colors.overlay.borderWhiteLight,
        } as any,
      ]}
    >
      <View style={styles.hudScrim} pointerEvents="none" />

      {/* Compact Single-Row Top HUD Bar */}
      <View style={styles.headerRowPortrait}>
        {/* Left: Metrics separated by subtle vertical hairlines */}
        <View style={[styles.metricsGroupPortrait, isNarrow && styles.metricsGroupNarrow]}>
          <View style={styles.metricPortrait}>
            <Text style={[styles.metricLabelPortrait, { color: felt.textMuted }]}>SCORE</Text>
            <Text
              style={[
                styles.metricValuePortrait,
                isNarrow && styles.metricValueNarrow,
                { color: felt.accent },
              ]}
            >
              {score}
            </Text>
          </View>

          <View style={styles.metricDivider} />

          <View style={styles.metricPortrait}>
            <Text style={[styles.metricLabelPortrait, { color: felt.textMuted }]}>MOVES</Text>
            <Text style={[styles.metricValuePortrait, isNarrow && styles.metricValueNarrow]}>
              {moves}
            </Text>
          </View>

          <View style={styles.metricDivider} />

          <View style={styles.metricPortrait}>
            <Text style={[styles.metricLabelPortrait, { color: felt.textMuted }]}>TIME</Text>
            <Text style={[styles.metricValuePortrait, isNarrow && styles.metricValueNarrow]}>
              {timeFormatted}
            </Text>
          </View>
        </View>

        {/* Right: Borderless 44px Header Icon Actions */}
        <View style={styles.navGroupPortrait}>
          <Pressable
            onPress={onOpenStats}
            style={({ pressed }) => [
              styles.ghostIconBtn,
              pressed && styles.ghostIconPressed,
            ]}
            accessibilityLabel="View statistics"
            accessibilityRole="button"
          >
            <Icon name="bar_chart" size={22} color={colors.white} />
          </Pressable>

          <Pressable
            onPress={handleOpenSettings}
            style={({ pressed }) => [
              styles.ghostIconBtn,
              pressed && styles.ghostIconPressed,
            ]}
            accessibilityLabel="Open settings"
            accessibilityRole="button"
          >
            <Icon name="settings" size={22} color={colors.white} />
          </Pressable>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    position: (Platform.OS === 'web' ? 'sticky' : 'relative') as any,
    top: 0,
    zIndex: 100,
    backgroundColor: colors.felt.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.overlay.borderWhiteLight,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.sm,
    justifyContent: 'center',
  },
  hudScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlay.hudScrim,
  },
  headerRowPortrait: {
    width: '100%',
    maxWidth: 768,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: spacing.touchTarget,
  },
  metricsGroupPortrait: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
    flexShrink: 1,
  },
  metricsGroupNarrow: {
    gap: spacing.md,
  },
  metricDivider: {
    width: 1,
    height: 30,
    backgroundColor: colors.overlay.borderWhiteLight,
  },
  metricPortrait: {
    alignItems: 'flex-start',
  },
  metricLabelPortrait: {
    fontFamily: fontFamily.caption,
    color: colors.felt.textMuted,
    fontSize: fontSize.caption,
    fontWeight: fontWeight.semibold,
    letterSpacing: letterSpacing.wide,
    lineHeight: 13,
    marginBottom: 2,
    textTransform: 'uppercase',
  },
  metricValuePortrait: {
    fontFamily: fontFamily.mono,
    color: colors.white,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    fontVariant: ['tabular-nums'],
    lineHeight: 22,
  },
  metricValueNarrow: {
    fontSize: fontSize.md,
    lineHeight: 20,
  },
  navGroupPortrait: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 0,
  },
  ghostIconBtn: {
    minHeight: spacing.touchTarget,
    minWidth: spacing.touchTarget,
    borderRadius: borderRadius.md,
    backgroundColor: colors.transparent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostIconPressed: {
    backgroundColor: colors.overlay.whiteFillLight,
  },
  headerLandscape: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
    gap: spacing.xs,
  },
  metricsGroupLandscape: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  compactMetric: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  compactMetricLabel: {
    fontFamily: fontFamily.caption,
    color: colors.felt.textMuted,
    fontSize: fontSize.micro,
    fontWeight: fontWeight.semibold,
    letterSpacing: letterSpacing.wide,
  },
  compactMetricValue: {
    fontFamily: fontFamily.mono,
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    fontVariant: ['tabular-nums'],
  },
  modeBadgeLandscape: {
    backgroundColor: colors.overlay.whiteFillMedium,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.overlay.borderWhiteMedium,
  },
  modeValueLandscape: {
    fontFamily: fontFamily.label,
    color: colors.white,
    fontSize: fontSize.subtext,
    fontWeight: fontWeight.bold,
  },
  seedMono: {
    fontFamily: fontFamily.mono,
  },
  actionsGroupLandscape: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  actionBtnLandscape: {
    flexDirection: 'row',
    backgroundColor: colors.overlay.whiteFillMedium,
    paddingVertical: spacing.xs - 1,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.overlay.borderWhiteMedium,
    minHeight: 28,
    gap: 4,
  },
  actionBtnTextLandscape: {
    fontFamily: fontFamily.label,
    color: colors.white,
    fontSize: fontSize.subtext,
    fontWeight: fontWeight.bold,
    lineHeight: 14,
    textAlign: 'center',
  },
  destructiveBtnLandscape: {
    backgroundColor: colors.action.destructiveMuted,
    borderColor: colors.action.destructiveMutedBorder,
  },
  dailyDotSmall: {
    width: 6,
    height: 6,
    borderRadius: borderRadius.full,
  },
  settingsBtnLandscape: {
    paddingHorizontal: spacing.xs + 2,
    minWidth: 28,
  },
  newGameBtnLandscape: {
    backgroundColor: colors.felt.surface,
    borderColor: colors.action.successBorder,
  },
  pointsBtnLandscape: {
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
  },
  pointsBtnTextLandscape: {
    fontFamily: fontFamily.mono,
    color: colors.white,
    fontSize: fontSize.subtext,
    fontWeight: fontWeight.bold,
    lineHeight: 14,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  newGameText: {
    fontWeight: fontWeight.bold,
  },
  btnPressed: {
    opacity: 0.75,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  btnTextDisabled: {
    color: colors.slate[400],
  },
});
