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

describe('GameHeader Winnable Button', () => {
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

  describe('GameHeader Landscape Winnable Button', () => {
    it('renders the Winnable? button in landscape mode', () => {
      const onCheckWinnable = jest.fn();
      const tree = renderHeader({
        ...baseProps,
        isLandscape: true,
        onCheckWinnable,
      });

      const btn = findByAccessibilityLabel(tree, 'Check if game is winnable');
      expect(btn).not.toBeNull();
      expect(btn.props.disabled).toBe(false);

      const text = findTextContaining(btn, 'Winnable?');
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
  });

  describe('GameHeader Portrait Top Bar', () => {
    it('renders score, moves, formatted time, new game, stats, and settings buttons in portrait', () => {
      const onNewGame = jest.fn();
      const onOpenStats = jest.fn();
      const onOpenSettings = jest.fn();

      const tree = renderHeader({
        ...baseProps,
        onNewGame,
        onOpenStats,
        onOpenSettings,
      });

      expect(findTextContaining(tree, '100')).not.toBeNull();
      expect(findTextContaining(tree, '12')).not.toBeNull();
      expect(findTextContaining(tree, '01:05')).not.toBeNull();

      const newGameBtn = findByAccessibilityLabel(tree, 'Deal new game');
      expect(newGameBtn).not.toBeNull();
      newGameBtn.props.onPress();
      expect(onNewGame).toHaveBeenCalledTimes(1);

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

  it('renders Daily button and triggers onOpenDailyChallenge', () => {
    const onOpenDailyChallenge = jest.fn();
    const tree = renderHeader({
      ...baseProps,
      onOpenDailyChallenge,
    });

    const btn = findByAccessibilityLabel(tree, 'Open daily challenges');
    expect(btn).not.toBeNull();
    expect(findTextContaining(btn, 'Daily')).not.toBeNull();

    btn.props.onPress();
    expect(onOpenDailyChallenge).toHaveBeenCalledTimes(1);
  });

  it('displays streak count when dailyStreak is positive', () => {
    const tree = renderHeader({
      ...baseProps,
      onOpenDailyChallenge: jest.fn(),
      dailyStreak: 4,
    });

    const btn = findByAccessibilityLabel(tree, 'Open daily challenges');
    expect(btn).not.toBeNull();
    expect(findTextContaining(btn, 'Daily (4)')).not.toBeNull();
  });

  it('tapping Daily challenge seed badge opens daily challenge modal', () => {
    const onOpenDailyChallenge = jest.fn();
    const tree = renderHeader({
      ...baseProps,
      seed: '2026-10-22',
      onOpenDailyChallenge,
    });

    const badge = findByAccessibilityLabel(tree, 'Daily challenge: #2026-10-22. Tap to view calendar.');
    expect(badge).not.toBeNull();
    badge.props.onPress();
    expect(onOpenDailyChallenge).toHaveBeenCalledTimes(1);
  });

  it('renders Rewards shop points badge in portrait and landscape and calls onOpenRewards', () => {
    const onOpenRewards = jest.fn();
    const portraitTree = renderHeader({
      ...baseProps,
      isLandscape: false,
      points: 420,
      onOpenRewards,
    });

    const portraitBtn = findByAccessibilityLabel(portraitTree, 'Rewards shop: 420 points');
    expect(portraitBtn).not.toBeNull();
    expect(findTextContaining(portraitBtn, '420')).not.toBeNull();
    portraitBtn.props.onPress();
    expect(onOpenRewards).toHaveBeenCalledTimes(1);

    const landscapeTree = renderHeader({
      ...baseProps,
      isLandscape: true,
      points: 420,
      onOpenRewards,
    });
    const landscapeBtn = findByAccessibilityLabel(landscapeTree, 'Rewards shop: 420 points');
    expect(landscapeBtn).not.toBeNull();
    landscapeBtn.props.onPress();
    expect(onOpenRewards).toHaveBeenCalledTimes(2);
  });

  describe('Safe Area Inset and Layout Styling', () => {
    it('applies top safe area padding in portrait mode with topInset', () => {
      const tree = renderHeader({
        ...baseProps,
        isLandscape: false,
        topInset: 47,
      });

      const style = RN.StyleSheet.flatten(tree.props.style);
      expect(style).toBeDefined();
      expect(style.backgroundColor).toBeDefined();
      expect(style.borderBottomWidth).toBe(1);
      expect(style.paddingTop).toBe('calc(env(safe-area-inset-top, 47px) + 48px)');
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

    it('splits context badges into a secondary row on narrow portrait screens (< 540px) to prevent clipping', () => {
      jest
        .spyOn(RN, 'useWindowDimensions')
        .mockReturnValue({ width: 430, height: 932, scale: 2, fontScale: 1 });

      const tree = renderHeader({
        ...baseProps,
        isLandscape: false,
        seed: '10576',
        dailyStreak: 4,
        points: 1250,
        onOpenSeed: jest.fn(),
        onOpenDailyChallenge: jest.fn(),
        onOpenRewards: jest.fn(),
      });

      const rows = React.Children.toArray(tree.props.children).filter(Boolean);
      expect(rows).toHaveLength(2);
      // Top row has core system actions (Stats, Settings, New Game)
      expect(findByAccessibilityLabel(rows[0], 'Deal new game')).not.toBeNull();
      expect(findByAccessibilityLabel(rows[0], 'Open settings')).not.toBeNull();
      expect(findByAccessibilityLabel(rows[0], 'View statistics')).not.toBeNull();
      // Secondary row holds context badges (Seed, Daily, Rewards points)
      expect(findByAccessibilityLabel(rows[1], 'Seed: 10576. Tap to manage seed.')).not.toBeNull();
      expect(findByAccessibilityLabel(rows[1], 'Open daily challenges')).not.toBeNull();
      expect(findByAccessibilityLabel(rows[1], 'Rewards shop: 1250 points')).not.toBeNull();
    });

    it('keeps all portrait controls on a single row on wide portrait screens (>= 540px)', () => {
      jest
        .spyOn(RN, 'useWindowDimensions')
        .mockReturnValue({ width: 600, height: 900, scale: 2, fontScale: 1 });

      const tree = renderHeader({
        ...baseProps,
        isLandscape: false,
        seed: '10576',
        dailyStreak: 4,
        points: 1250,
        onOpenSeed: jest.fn(),
        onOpenDailyChallenge: jest.fn(),
        onOpenRewards: jest.fn(),
      });

      const rows = React.Children.toArray(tree.props.children).filter(Boolean);
      expect(rows).toHaveLength(1);
      expect(findByAccessibilityLabel(rows[0], 'Deal new game')).not.toBeNull();
      expect(findByAccessibilityLabel(rows[0], 'Seed: 10576. Tap to manage seed.')).not.toBeNull();
      expect(findByAccessibilityLabel(rows[0], 'Rewards shop: 1250 points')).not.toBeNull();

      // Restore default mock dimensions for any subsequent tests
      jest
        .spyOn(RN, 'useWindowDimensions')
        .mockReturnValue({ width: 375, height: 667, scale: 2, fontScale: 1 });
    });
  });
});
