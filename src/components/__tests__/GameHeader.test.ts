import React from 'react';
import * as RN from 'react-native';
import { GameHeader } from '../GameHeader';

jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width: 375, height: 667, scale: 2, fontScale: 1 });

function findByAccessibilityLabel(element: any, label: string): any {
  if (!element || typeof element !== 'object') return null;
  if (element.props?.accessibilityLabel === label) return element;
  const children = React.Children.toArray(element.props?.children);
  for (const child of children) {
    const found = findByAccessibilityLabel(child, label);
    if (found) return found;
  }
  return null;
}

function findTextContaining(element: any, match: string): any {
  if (element === null || element === undefined) return null;
  if ((typeof element === 'string' || typeof element === 'number') && String(element).includes(match)) {
    return element;
  }
  if (
    (typeof element.props?.children === 'string' || typeof element.props?.children === 'number') &&
    String(element.props.children).includes(match)
  ) {
    return element;
  }
  const children = React.Children.toArray(element.props?.children);
  for (const child of children) {
    const found = findTextContaining(child, match);
    if (found) return found;
  }
  return null;
}

describe('GameHeader Component', () => {
  const baseProps = {
    score: 100,
    moves: 12,
    elapsedSeconds: 65,
    drawCount: 1 as const,
    canUndo: true,
    canHint: true,
    canGiveUp: true,
    canCheckWinnable: true,
    isCheckingWinnable: false,
    soundEnabled: true,
    isLandscape: false,
    onUndo: jest.fn(),
    onHint: jest.fn(),
    onGiveUp: jest.fn(),
    onCheckWinnable: jest.fn(),
    onNewGame: jest.fn(),
    onOpenStats: jest.fn(),
    onOpenSettings: jest.fn(),
  };

  function renderHeader(props: any): any {
    const Component = (GameHeader as any).type || GameHeader;
    return Component(props);
  }

  describe('GameHeader Landscape Mode', () => {
    it('renders the Check button in landscape mode', () => {
      const onCheckWinnable = jest.fn();
      const tree = renderHeader({
        ...baseProps,
        isLandscape: true,
        onCheckWinnable,
      });

      const btn = findByAccessibilityLabel(tree, 'Check if game is winnable');
      expect(btn).not.toBeNull();
      expect(btn.props.disabled).toBe(false);

      const text = findTextContaining(btn, 'Check');
      expect(text).not.toBeNull();

      btn.props.onPress();
      expect(onCheckWinnable).toHaveBeenCalledTimes(1);
    });

    it('shows Checking… and disables the button when isCheckingWinnable is true in landscape', () => {
      const tree = renderHeader({
        ...baseProps,
        isLandscape: true,
        isCheckingWinnable: true,
      });

      const btn = findByAccessibilityLabel(tree, 'Checking winnability');
      expect(btn).not.toBeNull();
      expect(btn.props.disabled).toBe(true);

      const text = findTextContaining(btn, 'Checking…');
      expect(text).not.toBeNull();
    });

    it('disables the button when canCheckWinnable is false in landscape', () => {
      const tree = renderHeader({
        ...baseProps,
        isLandscape: true,
        canCheckWinnable: false,
      });

      const btn = findByAccessibilityLabel(tree, 'Check if game is winnable');
      expect(btn).not.toBeNull();
      expect(btn.props.disabled).toBe(true);
    });

    it('renders Daily button, streak count, date seed badge, and Rewards points badge in landscape', () => {
      const onOpenDailyChallenge = jest.fn();
      const onOpenRewards = jest.fn();
      const tree = renderHeader({
        ...baseProps,
        isLandscape: true,
        seed: '2026-10-22',
        dailyStreak: 4,
        points: 420,
        onOpenDailyChallenge,
        onOpenRewards,
      });

      const dailyBtn = findByAccessibilityLabel(tree, 'Open daily challenges');
      expect(dailyBtn).not.toBeNull();
      expect(findTextContaining(dailyBtn, 'Daily (4)')).not.toBeNull();
      dailyBtn.props.onPress();
      expect(onOpenDailyChallenge).toHaveBeenCalledTimes(1);

      const badge = findByAccessibilityLabel(tree, 'Daily challenge: #2026-10-22. Tap to view calendar.');
      expect(badge).not.toBeNull();
      badge.props.onPress();
      expect(onOpenDailyChallenge).toHaveBeenCalledTimes(2);

      const pointsBtn = findByAccessibilityLabel(tree, 'Rewards shop: 420 points');
      expect(pointsBtn).not.toBeNull();
      expect(findTextContaining(pointsBtn, '420')).not.toBeNull();
      pointsBtn.props.onPress();
      expect(onOpenRewards).toHaveBeenCalledTimes(1);
    });
  });

  describe('GameHeader Portrait Top HUD Bar', () => {
    it('renders score, moves, formatted time, and borderless stats & settings icon buttons', () => {
      const onOpenStats = jest.fn();
      const onOpenSettings = jest.fn();

      const tree = renderHeader({
        ...baseProps,
        drawCount: 3,
        onOpenStats,
        onOpenSettings,
      });

      expect(findTextContaining(tree, '100')).not.toBeNull();
      expect(findTextContaining(tree, '12')).not.toBeNull();
      expect(findTextContaining(tree, '01:05')).not.toBeNull();
      expect(findByAccessibilityLabel(tree, 'Draw mode: Draw 3. Tap to open settings.')).toBeNull();
      expect(findByAccessibilityLabel(tree, 'Felt Theme Shop')).toBeNull();
      expect(findByAccessibilityLabel(tree, 'Deal new game')).toBeNull();

      const statsBtn = findByAccessibilityLabel(tree, 'View statistics');
      expect(statsBtn).not.toBeNull();
      statsBtn.props.onPress();
      expect(onOpenStats).toHaveBeenCalledTimes(1);

      const settingsBtn = findByAccessibilityLabel(tree, 'Open settings');
      expect(settingsBtn).not.toBeNull();
      settingsBtn.props.onPress();
      expect(onOpenSettings).toHaveBeenCalledTimes(1);
    });
  });

  describe('Safe Area Inset and Layout Styling', () => {
    it('applies compact top safe area padding in portrait mode with topInset', () => {
      const tree = renderHeader({
        ...baseProps,
        isLandscape: false,
        topInset: 47,
      });

      const style = RN.StyleSheet.flatten(tree.props.style);
      expect(style).toBeDefined();
      expect(style.backgroundColor).toBeDefined();
      expect(style.borderBottomWidth).toBe(1);
      expect(style.paddingTop).toBe('calc(env(safe-area-inset-top, 47px) + 6px)');
    });

    it('applies compact top padding in portrait mode when topInset is zero or absent', () => {
      const tree = renderHeader({
        ...baseProps,
        isLandscape: false,
        topInset: 0,
      });

      const style = RN.StyleSheet.flatten(tree.props.style);
      expect(style).toBeDefined();
      expect(style.paddingTop).toBe('calc(env(safe-area-inset-top, 0px) + 6px)');
    });

    it('applies compact top safe area padding in landscape mode with topInset', () => {
      const tree = renderHeader({
        ...baseProps,
        isLandscape: true,
        topInset: 20,
      });

      const style = RN.StyleSheet.flatten(tree.props.style);
      expect(style).toBeDefined();
      expect(style.flexDirection).toBe('row');
      expect(style.paddingTop).toBe('calc(env(safe-area-inset-top, 20px) + 4px)');
    });
  });
});
