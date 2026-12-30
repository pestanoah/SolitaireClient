import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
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

export interface BottomBarProps {
  canUndo: boolean;
  canHint?: boolean;
  canCheckWinnable?: boolean;
  isCheckingWinnable?: boolean;
  canGiveUp?: boolean;
  bottomInset?: number;
  onUndo: () => void;
  onHint?: () => void;
  onCheckWinnable?: () => void;
  onGiveUp?: () => void;
}

export const BottomBar: React.FC<BottomBarProps> = ({
  canUndo,
  canHint = true,
  canCheckWinnable = true,
  isCheckingWinnable = false,
  canGiveUp = false,
  bottomInset,
  onUndo,
  onHint,
  onCheckWinnable,
  onGiveUp,
}) => {
  const { felt } = useGameTheme();
  const safePaddingBottom: number | string =
    Platform.OS === 'web'
      ? `max(${spacing.sm}px, env(safe-area-inset-bottom, ${bottomInset ?? 0}px))`
      : Math.max(spacing.sm, bottomInset ?? 0);

  return (
    <View
      style={[
        styles.bottomBar,
        {
          backgroundColor: felt.background,
          borderTopColor: colors.overlay.borderWhiteLight,
          paddingBottom: safePaddingBottom,
        } as any,
      ]}
    >
      <View style={styles.barScrim} pointerEvents="none" />

      <View style={styles.navRow}>
        <Pressable
          disabled={!canUndo}
          onPress={onUndo}
          style={({ pressed }) => [
            styles.actionBtn,
            !canUndo && styles.btnDisabled,
            pressed && canUndo && styles.btnPressed,
          ]}
          accessibilityLabel="Undo move"
          accessibilityRole="button"
        >
          <Icon name="undo" size={14} color={canUndo ? colors.white : colors.slate[400]} />
          <Text style={[styles.actionBtnText, !canUndo && styles.textDisabled]} numberOfLines={1}>
            Undo
          </Text>
        </Pressable>

        {onHint && (
          <Pressable
            disabled={!canHint}
            onPress={onHint}
            style={({ pressed }) => [
              styles.actionBtn,
              !canHint && styles.btnDisabled,
              pressed && canHint && styles.btnPressed,
            ]}
            accessibilityLabel="Show hint"
            accessibilityRole="button"
          >
            <Icon
              name="lightbulb"
              size={14}
              color={canHint ? colors.hint.sourceBorder : colors.slate[400]}
            />
            <Text style={[styles.actionBtnText, !canHint && styles.textDisabled]} numberOfLines={1}>
              Hint
            </Text>
          </Pressable>
        )}

        {onCheckWinnable && (
          <Pressable
            disabled={!canCheckWinnable || isCheckingWinnable}
            onPress={onCheckWinnable}
            style={({ pressed }) => [
              styles.actionBtn,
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
                styles.actionBtnText,
                (!canCheckWinnable || isCheckingWinnable) && styles.textDisabled,
              ]}
              numberOfLines={1}
            >
              {isCheckingWinnable ? 'Checking…' : 'Check'}
            </Text>
          </Pressable>
        )}

        {onGiveUp && (
          <Pressable
            disabled={!canGiveUp}
            onPress={onGiveUp}
            style={({ pressed }) => [
              styles.actionBtn,
              styles.destructiveBtn,
              !canGiveUp && styles.btnDisabled,
              pressed && canGiveUp && styles.destructivePressed,
            ]}
            accessibilityLabel="Give up game"
            accessibilityRole="button"
          >
            <Text style={styles.actionBtnText} numberOfLines={1}>
              Give Up
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bottomBar: {
    backgroundColor: colors.felt.background,
    borderTopWidth: 1,
    borderTopColor: colors.overlay.borderWhiteLight,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  barScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlay.hudScrim,
  },
  navRow: {
    width: '100%',
    maxWidth: 768,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.overlay.whiteFillMedium,
    borderWidth: 1,
    borderColor: colors.overlay.borderWhiteMedium,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
    gap: spacing.xs,
    minHeight: spacing.touchTarget,
  },
  destructiveBtn: {
    backgroundColor: colors.action.destructiveMuted,
    borderColor: colors.action.destructiveMutedBorder,
  },
  btnPressed: {
    backgroundColor: colors.overlay.whiteFillHover,
  },
  destructivePressed: {
    backgroundColor: colors.action.destructiveMutedPressed,
  },
  btnDisabled: {
    opacity: 0.4,
  },
  actionBtnText: {
    fontFamily: fontFamily.label,
    color: colors.white,
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    lineHeight: 16,
    textAlign: 'center',
  },
  textDisabled: {
    color: colors.slate[400],
  },
});
