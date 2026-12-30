import React from 'react';
import { StatsModal } from '../StatsModal';
import { SettingsModal } from '../SettingsModal';
import { ConfirmModal } from '../ConfirmModal';
import { GameOverModal } from '../GameOverModal';
import { WinModal } from '../WinModal';
import { SeedModal } from '../SeedModal';
import { DailyChallengeModal } from '../DailyChallengeModal';
import { RewardsModal } from '../RewardsModal';
import { colors, modalStyles, MODAL_BOTTOM_BLEED, spacing } from '../../theme';
import { Icon } from '../Icon';
import { getDailyChallengeSeed } from '../../engine/deck';
import { awardPoints, DEFAULT_REWARDS_STATE, redeemReward } from '../../engine/rewards';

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
  if (!element) return null;
  if (typeof element === 'string' && element.includes(match)) return element;
  if (typeof element.props?.children === 'string' && element.props.children.includes(match)) {
    return element;
  }
  const children = React.Children.toArray(element.props?.children);
  for (const child of children) {
    const found = findTextContaining(child, match);
    if (found) return found;
  }
  return null;
}

function findIconByName(element: any, name: string): any {
  if (!element || typeof element !== 'object') return null;
  if (element.type === Icon && element.props?.name === name) return element;
  const children = React.Children.toArray(element.props?.children);
  for (const child of children) {
    const found = findIconByName(child, name);
    if (found) return found;
  }
  return null;
}

function flattenStyle(style: any): Record<string, any> {
  if (!style) return {};
  if (Array.isArray(style)) {
    return Object.assign({}, ...style.map(flattenStyle));
  }
  return typeof style === 'object' ? style : {};
}

describe('Modal Backdrop Dismissal', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(React, 'useEffect').mockImplementation(() => {});
    (jest.spyOn(React, 'useMemo') as any).mockImplementation((fn: any) => fn());
    (jest.spyOn(React, 'useState') as any).mockImplementation((init: any) => [
      typeof init === 'function' ? init() : init,
      jest.fn(),
    ]);
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });
  describe('StatsModal', () => {
    test('renders backdrop pressable that triggers onClose when clicked', () => {
      const onClose = jest.fn();
      const stats = {
        gamesPlayed: 10,
        gamesWon: 5,
        highScore: 500,
        bestTimeSeconds: 120,
      };

      const element: any = StatsModal({ visible: true, stats, onClose });
      expect(element).not.toBeNull();
      expect(element.props.onRequestClose).toBe(onClose);

      const backdropView = element.props.children;
      const [backdropPressable]: any[] = React.Children.toArray(backdropView.props.children);

      expect(backdropPressable.props.style).toEqual(modalStyles.backdropPressable);
      expect(typeof backdropPressable.props.onPress).toBe('function');

      backdropPressable.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('renders Reset Stats and Close buttons, and Close button triggers onClose', () => {
      const onClose = jest.fn();
      const onResetStats = jest.fn();
      const stats = {
        gamesPlayed: 10,
        gamesWon: 5,
        highScore: 500,
        bestTimeSeconds: 120,
      };

      const element: any = StatsModal({ visible: true, stats, onClose, onResetStats });
      const resetBtn = findByAccessibilityLabel(element, 'Reset statistics');
      expect(resetBtn).not.toBeNull();
      expect(findTextContaining(resetBtn, 'Reset Stats')).not.toBeNull();

      const closeBtn = findByAccessibilityLabel(element, 'Close statistics');
      expect(closeBtn).not.toBeNull();
      expect(findTextContaining(closeBtn, 'Close')).not.toBeNull();

      closeBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('clicking Reset Stats opens confirmation modal', () => {
      const setConfirmState = jest.fn();
      (jest.spyOn(React, 'useState') as any).mockImplementationOnce(() => [false, setConfirmState]);

      const element: any = StatsModal({
        visible: true,
        stats: { gamesPlayed: 3, gamesWon: 1, highScore: 250, bestTimeSeconds: 90 },
        onClose: jest.fn(),
        onResetStats: jest.fn(),
      });

      const resetBtn = findByAccessibilityLabel(element, 'Reset statistics');
      resetBtn.props.onPress();
      expect(setConfirmState).toHaveBeenCalledWith(true);
    });

    test('renders confirmation modal when confirm state is active', () => {
      (jest.spyOn(React, 'useState') as any).mockImplementationOnce(() => [true, jest.fn()]);

      const element: any = StatsModal({
        visible: true,
        stats: { gamesPlayed: 3, gamesWon: 1, highScore: 250, bestTimeSeconds: 90 },
        onClose: jest.fn(),
        onResetStats: jest.fn(),
      });

      const backdropView = element.props.children;
      const children: any[] = React.Children.toArray(backdropView.props.children);
      const confirmModal = children[2];
      expect(confirmModal).toBeDefined();
      expect(confirmModal.props.visible).toBe(true);
      expect(confirmModal.props.title).toBe('Reset Statistics?');
      expect(confirmModal.props.message).toBe(
        'Are you sure you want to reset all statistics? This action cannot be undone.'
      );
      expect(confirmModal.props.confirmLabel).toBe('Reset');
      expect(confirmModal.props.isDestructive).toBe(true);
    });

    test('canceling confirmation modal dismisses confirmation without resetting', () => {
      const setConfirmState = jest.fn();
      (jest.spyOn(React, 'useState') as any).mockImplementationOnce(() => [true, setConfirmState]);
      const onResetStats = jest.fn();

      const element: any = StatsModal({
        visible: true,
        stats: { gamesPlayed: 3, gamesWon: 1, highScore: 250, bestTimeSeconds: 90 },
        onClose: jest.fn(),
        onResetStats,
      });

      const backdropView = element.props.children;
      const children: any[] = React.Children.toArray(backdropView.props.children);
      const confirmModal = children[2];
      expect(confirmModal).toBeDefined();

      confirmModal.props.onCancel();
      expect(setConfirmState).toHaveBeenCalledWith(false);
      expect(onResetStats).not.toHaveBeenCalled();
    });

    test('confirming confirmation modal triggers onResetStats and closes confirmation', () => {
      const setConfirmState = jest.fn();
      (jest.spyOn(React, 'useState') as any).mockImplementationOnce(() => [true, setConfirmState]);
      const onResetStats = jest.fn();

      const element: any = StatsModal({
        visible: true,
        stats: { gamesPlayed: 3, gamesWon: 1, highScore: 250, bestTimeSeconds: 90 },
        onClose: jest.fn(),
        onResetStats,
      });

      const backdropView = element.props.children;
      const children: any[] = React.Children.toArray(backdropView.props.children);
      const confirmModal = children[2];
      expect(confirmModal).toBeDefined();

      confirmModal.props.onConfirm();
      expect(setConfirmState).toHaveBeenCalledWith(false);
      expect(onResetStats).toHaveBeenCalledTimes(1);
    });

    test('supports onReset alias when onResetStats is not provided', () => {
      const setConfirmState = jest.fn();
      (jest.spyOn(React, 'useState') as any).mockImplementationOnce(() => [true, setConfirmState]);
      const onReset = jest.fn();

      const element: any = StatsModal({
        visible: true,
        stats: { gamesPlayed: 3, gamesWon: 1, highScore: 250, bestTimeSeconds: 90 },
        onClose: jest.fn(),
        onReset,
      });

      const backdropView = element.props.children;
      const children: any[] = React.Children.toArray(backdropView.props.children);
      const confirmModal = children[2];

      confirmModal.props.onConfirm();
      expect(setConfirmState).toHaveBeenCalledWith(false);
      expect(onReset).toHaveBeenCalledTimes(1);
    });

    test('renders daily challenge streak and calendar navigation button when provided', () => {
      const onOpenDailyModal = jest.fn();
      const onClose = jest.fn();
      const element: any = StatsModal({
        visible: true,
        stats: { gamesPlayed: 5, gamesWon: 3, highScore: 400, bestTimeSeconds: 100 },
        dailyStreak: 3,
        longestDailyStreak: 5,
        onClose,
        onOpenDailyModal,
      });

      expect(findTextContaining(element, 'Daily Streak')).not.toBeNull();
      expect(findTextContaining(element, 'Best Streak')).not.toBeNull();

      const calendarBtn = findByAccessibilityLabel(element, 'View daily challenges calendar and streak');
      expect(calendarBtn).not.toBeNull();
      calendarBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onOpenDailyModal).toHaveBeenCalledTimes(1);
    });
  });

  describe('SettingsModal', () => {
    test('renders backdrop pressable that triggers onClose when clicked', () => {
      const onClose = jest.fn();
      const settings = {
        drawCount: 1 as const,
        autoMoveOnTap: true,
        soundEnabled: true,
        rightHanded: false,
      };

      const element: any = SettingsModal({
        visible: true,
        settings,
        onClose,
        onChangeDrawCount: jest.fn(),
        onToggleSound: jest.fn(),
        onToggleAutoMove: jest.fn(),
        onToggleRightHanded: jest.fn(),
      });

      expect(element).not.toBeNull();
      expect(element.props.onRequestClose).toBe(onClose);

      const backdropView = element.props.children;
      const [backdropPressable]: any[] = React.Children.toArray(backdropView.props.children);

      expect(backdropPressable.props.style).toEqual(modalStyles.backdropPressable);
      expect(typeof backdropPressable.props.onPress).toBe('function');

      backdropPressable.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('renders Daily Challenge and Custom Seed buttons and handles clicks', () => {
      const onClose = jest.fn();
      const onOpenSeedModal = jest.fn();
      const onPlayDailyChallenge = jest.fn();
      const settings = {
        drawCount: 1 as const,
        autoMoveOnTap: true,
        soundEnabled: true,
        rightHanded: false,
      };

      const element: any = SettingsModal({
        visible: true,
        settings,
        onClose,
        onChangeDrawCount: jest.fn(),
        onToggleSound: jest.fn(),
        onToggleAutoMove: jest.fn(),
        onToggleRightHanded: jest.fn(),
        onOpenSeedModal,
        onPlayDailyChallenge,
        currentSeed: '2026-10-09',
      });

      const dailyBtn = findByAccessibilityLabel(element, "Play today's daily challenge");
      expect(dailyBtn).toBeDefined();
      dailyBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onPlayDailyChallenge).toHaveBeenCalledTimes(1);

      const customSeedBtn = findByAccessibilityLabel(element, 'Manage seed and challenge');
      expect(customSeedBtn).toBeDefined();
      customSeedBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(2);
      expect(onOpenSeedModal).toHaveBeenCalledTimes(1);
    });

    test('renders Calendar button in SettingsModal and triggers onOpenDailyModal', () => {
      const onClose = jest.fn();
      const onOpenDailyModal = jest.fn();
      const settings = {
        drawCount: 1 as const,
        autoMoveOnTap: true,
        soundEnabled: true,
        rightHanded: false,
      };

      const element: any = SettingsModal({
        visible: true,
        settings,
        onClose,
        onChangeDrawCount: jest.fn(),
        onToggleSound: jest.fn(),
        onToggleAutoMove: jest.fn(),
        onToggleRightHanded: jest.fn(),
        onOpenDailyModal,
        dailyStreak: 5,
      });

      const calBtn = findByAccessibilityLabel(element, 'View daily challenges calendar and history');
      expect(calBtn).not.toBeNull();
      calBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onOpenDailyModal).toHaveBeenCalledTimes(1);
    });

    test('renders Winnable Deals Only toggle and triggers callback', () => {
      const onToggleWinningDeals = jest.fn();
      const settings = {
        drawCount: 1 as const,
        autoMoveOnTap: true,
        soundEnabled: true,
        rightHanded: false,
        winningDealsOnly: true,
      };

      const element: any = SettingsModal({
        visible: true,
        settings,
        onClose: jest.fn(),
        onChangeDrawCount: jest.fn(),
        onToggleSound: jest.fn(),
        onToggleAutoMove: jest.fn(),
        onToggleRightHanded: jest.fn(),
        onToggleWinningDeals,
      });

      const winnableSwitch = findByAccessibilityLabel(element, 'Toggle winnable deals only');
      expect(winnableSwitch).not.toBeNull();
      winnableSwitch.props.onValueChange(false);
      expect(onToggleWinningDeals).toHaveBeenCalledWith(false);
    });

    test('renders Export Save and Import Save buttons and displays save status feedback', () => {
      const onExportSave = jest.fn();
      const onImportSave = jest.fn();
      const settings = {
        drawCount: 1 as const,
        autoMoveOnTap: true,
        soundEnabled: true,
        rightHanded: false,
      };

      const element: any = SettingsModal({
        visible: true,
        settings,
        saveStatus: { type: 'success', message: 'Exported solitaire-save-2026-12-29.json' },
        onClose: jest.fn(),
        onChangeDrawCount: jest.fn(),
        onToggleSound: jest.fn(),
        onToggleAutoMove: jest.fn(),
        onToggleRightHanded: jest.fn(),
        onExportSave,
        onImportSave,
      });

      const exportBtn = findByAccessibilityLabel(element, 'Export save data');
      expect(exportBtn).not.toBeNull();
      exportBtn.props.onPress();
      expect(onExportSave).toHaveBeenCalledTimes(1);

      const importBtn = findByAccessibilityLabel(element, 'Import save data');
      expect(importBtn).not.toBeNull();
      importBtn.props.onPress();
      expect(onImportSave).toHaveBeenCalledTimes(1);

      expect(findTextContaining(element, 'Exported solitaire-save-2026-12-29.json')).not.toBeNull();
      expect(findTextContaining(exportBtn, 'Export')).not.toBeNull();
      expect(findTextContaining(importBtn, 'Import')).not.toBeNull();
      expect(findIconByName(exportBtn, 'download')).not.toBeNull();
      expect(findIconByName(importBtn, 'upload')).not.toBeNull();
      expect(flattenStyle(exportBtn.props.style)).toMatchObject({
        flex: 1,
        backgroundColor: colors.slate[900],
        borderColor: colors.slate[700],
      });
      expect(flattenStyle(importBtn.props.style)).toMatchObject({
        flex: 1,
        backgroundColor: colors.slate[900],
        borderColor: colors.slate[700],
      });
    });

    test('renders New Game as a calm secondary button with refresh icon and keeps Done as primary blue CTA', () => {
      const onClose = jest.fn();
      const onNewGame = jest.fn();
      const element: any = SettingsModal({
        visible: true,
        settings: {
          drawCount: 1,
          autoMoveOnTap: true,
          soundEnabled: true,
          rightHanded: false,
        },
        onClose,
        onNewGame,
        onChangeDrawCount: jest.fn(),
        onToggleSound: jest.fn(),
        onToggleAutoMove: jest.fn(),
        onToggleRightHanded: jest.fn(),
      });

      const newGameBtn = findByAccessibilityLabel(element, 'Deal new game');
      expect(newGameBtn).not.toBeNull();
      expect(findIconByName(newGameBtn, 'refresh')).not.toBeNull();
      expect(findTextContaining(newGameBtn, 'New Game')).not.toBeNull();

      const newGameStyle = flattenStyle(newGameBtn.props.style);
      expect(newGameStyle.backgroundColor).toBe('rgba(255, 255, 255, 0.08)');
      expect(newGameStyle.backgroundColor).not.toBe(colors.felt.surface);
      expect(newGameStyle.borderColor).toBe(colors.overlay.borderWhiteLight);

      const doneBtn = findByAccessibilityLabel(element, 'Done');
      expect(doneBtn).not.toBeNull();
      expect(flattenStyle(doneBtn.props.style).backgroundColor).toBe(colors.action.primary);

      newGameBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onNewGame).toHaveBeenCalledTimes(1);
    });

    test('renders Draw 1 and Draw 3 without Turn 1/Turn 3 sublabels and highlights only active draw count', () => {
      const element: any = SettingsModal({
        visible: true,
        settings: {
          drawCount: 3,
          autoMoveOnTap: true,
          soundEnabled: true,
          rightHanded: false,
        },
        onClose: jest.fn(),
        onChangeDrawCount: jest.fn(),
        onToggleSound: jest.fn(),
        onToggleAutoMove: jest.fn(),
        onToggleRightHanded: jest.fn(),
      });

      const draw1Btn = findByAccessibilityLabel(element, 'Draw 1 card');
      const draw3Btn = findByAccessibilityLabel(element, 'Draw 3 cards');
      expect(draw1Btn).not.toBeNull();
      expect(draw3Btn).not.toBeNull();
      expect(findTextContaining(draw1Btn, 'Draw 1')).not.toBeNull();
      expect(findTextContaining(draw3Btn, 'Draw 3')).not.toBeNull();
      expect(findTextContaining(element, 'Turn 1')).toBeNull();
      expect(findTextContaining(element, 'Turn 3')).toBeNull();

      expect(flattenStyle(draw1Btn.props.style)).toMatchObject({
        flex: 1,
        backgroundColor: colors.slate[900],
        borderColor: colors.slate[700],
      });
      expect(flattenStyle(draw3Btn.props.style)).toMatchObject({
        flex: 1,
        backgroundColor: 'rgba(52, 211, 153, 0.16)',
        borderColor: colors.felt.accent,
      });
    });

    test('unifies Daily, Calendar, and Seed into equal dark columns and highlights Daily only when active', () => {
      const baseProps = {
        visible: true,
        settings: {
          drawCount: 1 as const,
          autoMoveOnTap: true,
          soundEnabled: true,
          rightHanded: false,
        },
        onClose: jest.fn(),
        onChangeDrawCount: jest.fn(),
        onToggleSound: jest.fn(),
        onToggleAutoMove: jest.fn(),
        onToggleRightHanded: jest.fn(),
        onPlayDailyChallenge: jest.fn(),
        onOpenDailyModal: jest.fn(),
        onOpenSeedModal: jest.fn(),
      };

      const dailyElement: any = SettingsModal({
        ...baseProps,
        currentSeed: getDailyChallengeSeed(),
      });

      const dailyBtn = findByAccessibilityLabel(dailyElement, "Play today's daily challenge");
      const calBtn = findByAccessibilityLabel(
        dailyElement,
        'View daily challenges calendar and history'
      );
      const seedBtn = findByAccessibilityLabel(dailyElement, 'Manage seed and challenge');

      expect(findTextContaining(dailyBtn, 'Daily')).not.toBeNull();
      expect(findTextContaining(dailyBtn, 'Daily Challenge')).toBeNull();
      expect(findTextContaining(calBtn, 'Calendar')).not.toBeNull();
      expect(findTextContaining(seedBtn, 'Seed')).not.toBeNull();
      expect(findTextContaining(seedBtn, 'Custom Seed')).toBeNull();

      expect(flattenStyle(dailyBtn.props.style)).toMatchObject({
        flex: 1,
        backgroundColor: 'rgba(52, 211, 153, 0.16)',
        borderColor: colors.felt.accent,
      });
      expect(flattenStyle(calBtn.props.style)).toMatchObject({
        flex: 1,
        backgroundColor: colors.slate[900],
        borderColor: colors.slate[700],
      });
      expect(flattenStyle(seedBtn.props.style)).toMatchObject({
        flex: 1,
        backgroundColor: colors.slate[900],
        borderColor: colors.slate[700],
      });

      const regularElement: any = SettingsModal({
        ...baseProps,
        currentSeed: 'abc12345',
      });
      const inactiveDailyBtn = findByAccessibilityLabel(
        regularElement,
        "Play today's daily challenge"
      );
      expect(flattenStyle(inactiveDailyBtn.props.style)).toMatchObject({
        flex: 1,
        backgroundColor: colors.slate[900],
        borderColor: colors.slate[700],
      });
    });

    test('renders Themes & Rewards Shop with vector palette icon and coin points pill without emoji', () => {
      const onClose = jest.fn();
      const onOpenRewardsModal = jest.fn();
      const element: any = SettingsModal({
        visible: true,
        settings: {
          drawCount: 1,
          autoMoveOnTap: true,
          soundEnabled: true,
          rightHanded: false,
        },
        points: 3650,
        onClose,
        onOpenRewardsModal,
        onChangeDrawCount: jest.fn(),
        onToggleSound: jest.fn(),
        onToggleAutoMove: jest.fn(),
        onToggleRightHanded: jest.fn(),
      });

      const rewardsBtn = findByAccessibilityLabel(element, 'Open themes and rewards shop');
      expect(rewardsBtn).not.toBeNull();
      expect(findIconByName(rewardsBtn, 'palette')).not.toBeNull();
      expect(findIconByName(rewardsBtn, 'toll')).not.toBeNull();
      expect(findTextContaining(rewardsBtn, 'Themes & Rewards Shop')).not.toBeNull();
      expect(findTextContaining(rewardsBtn, '🪙')).toBeNull();

      // Numeric points child rendered cleanly inside pill
      const jsonTree = JSON.stringify(rewardsBtn);
      expect(jsonTree).toContain('3650');

      rewardsBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onOpenRewardsModal).toHaveBeenCalledTimes(1);
    });

    test('preserves all four toggle rows with accessibility labels', () => {
      const element: any = SettingsModal({
        visible: true,
        settings: {
          drawCount: 1,
          autoMoveOnTap: true,
          soundEnabled: true,
          rightHanded: false,
          winningDealsOnly: true,
        },
        onClose: jest.fn(),
        onChangeDrawCount: jest.fn(),
        onToggleSound: jest.fn(),
        onToggleAutoMove: jest.fn(),
        onToggleRightHanded: jest.fn(),
        onToggleWinningDeals: jest.fn(),
      });

      expect(findByAccessibilityLabel(element, 'Toggle sound effects')).not.toBeNull();
      expect(findByAccessibilityLabel(element, 'Toggle tap to move')).not.toBeNull();
      expect(findByAccessibilityLabel(element, 'Toggle right-handed mode')).not.toBeNull();
      expect(findByAccessibilityLabel(element, 'Toggle winnable deals only')).not.toBeNull();
    });
  });

  describe('ConfirmModal', () => {
    test('renders backdrop pressable that triggers onCancel when clicked off', () => {
      const onConfirm = jest.fn();
      const onCancel = jest.fn();

      const element: any = ConfirmModal({
        visible: true,
        title: 'Confirm Action',
        message: 'Are you sure?',
        onConfirm,
        onCancel,
      });

      expect(element).not.toBeNull();
      expect(element.props.onRequestClose).toBe(onCancel);

      const backdropView = element.props.children;
      const [backdropPressable]: any[] = React.Children.toArray(backdropView.props.children);

      expect(backdropPressable.props.style).toEqual(modalStyles.backdropPressable);
      expect(typeof backdropPressable.props.onPress).toBe('function');

      backdropPressable.props.onPress();
      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(onConfirm).not.toHaveBeenCalled();
    });

    test('returns null when visible is false', () => {
      const element = ConfirmModal({
        visible: false,
        title: 'Hidden',
        message: 'Hidden message',
        onConfirm: jest.fn(),
        onCancel: jest.fn(),
      });

      expect(element).toBeNull();
    });
  });

  describe('GameOverModal', () => {
    test('renders backdrop pressable that triggers onClose when onClose is provided', () => {
      const onNewGame = jest.fn();
      const onClose = jest.fn();

      const element: any = GameOverModal({
        visible: true,
        score: 100,
        moves: 20,
        elapsedSeconds: 60,
        onNewGame,
        onClose,
      });

      expect(element).not.toBeNull();
      expect(element.props.onRequestClose).toBe(onClose);

      const backdropView = element.props.children;
      const children: any[] = React.Children.toArray(backdropView.props.children);
      const backdropPressable = children[0];

      expect(backdropPressable.props.style).toEqual(modalStyles.backdropPressable);
      expect(typeof backdropPressable.props.onPress).toBe('function');

      backdropPressable.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('does not render backdrop pressable when onClose is not provided', () => {
      const onNewGame = jest.fn();

      const element: any = GameOverModal({
        visible: true,
        score: 100,
        moves: 20,
        elapsedSeconds: 60,
        onNewGame,
      });

      expect(element).not.toBeNull();
      const backdropView = element.props.children;
      const children = React.Children.toArray(backdropView.props.children);
      // Only the card is rendered when onClose is undefined
      expect(children.length).toBe(1);
    });

    test('returns null when visible is false', () => {
      const element = GameOverModal({
        visible: false,
        score: 0,
        moves: 0,
        elapsedSeconds: 0,
        onNewGame: jest.fn(),
      });

      expect(element).toBeNull();
    });

    test('renders "No more moves available to advance the game." subtitle and Review Board button', () => {
      const onClose = jest.fn();
      const element: any = GameOverModal({
        visible: true,
        score: 150,
        moves: 25,
        elapsedSeconds: 90,
        reason: 'no_moves',
        onNewGame: jest.fn(),
        onClose,
      });

      const backdropView = element.props.children;
      const children: any[] = React.Children.toArray(backdropView.props.children);
      const card = children[1];
      const cardChildren: any[] = React.Children.toArray(card.props.children);

      // subtitle is the 3rd child (icon, title, subtitle)
      const subtitle = cardChildren[2];
      expect(subtitle.props.children).toBe('No more moves available to advance the game.');

      // Review Board button is the last child when onClose is provided
      const reviewBoardBtn = cardChildren[cardChildren.length - 1];
      expect(reviewBoardBtn.props.accessibilityLabel).toBe('Review board');
      reviewBoardBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('renders "Replay Draw" button and triggers onReplayDraw when clicked', () => {
      const onReplayDraw = jest.fn();
      const onNewGame = jest.fn();

      const element: any = GameOverModal({
        visible: true,
        score: 120,
        moves: 18,
        elapsedSeconds: 75,
        onReplayDraw,
        onNewGame,
      });

      const backdropView = element.props.children;
      const card = React.Children.toArray(backdropView.props.children)[0] as any;
      const cardChildren: any[] = React.Children.toArray(card.props.children);

      // buttonContainer is the 5th child (index 4)
      const buttonContainer = cardChildren[4];
      const buttonRow = React.Children.toArray(buttonContainer.props.children)[0] as any;
      const buttons = React.Children.toArray(buttonRow.props.children);

      const replayBtn = buttons[0] as any;
      expect(replayBtn.props.accessibilityLabel).toBe('Replay draw');
      replayBtn.props.onPress();
      expect(onReplayDraw).toHaveBeenCalledTimes(1);

      const newGameBtn = buttons[1] as any;
      expect(newGameBtn.props.accessibilityLabel).toBe('New game');
      newGameBtn.props.onPress();
      expect(onNewGame).toHaveBeenCalledTimes(1);
    });

    test('supports onReplay alias and renders Undo Move when canUndo is true', () => {
      const onReplay = jest.fn();
      const onUndo = jest.fn();
      const onNewGame = jest.fn();

      const element: any = GameOverModal({
        visible: true,
        score: 120,
        moves: 18,
        elapsedSeconds: 75,
        canUndo: true,
        onUndo,
        onReplay,
        onNewGame,
      });

      const backdropView = element.props.children;
      const card = React.Children.toArray(backdropView.props.children)[0] as any;
      const cardChildren: any[] = React.Children.toArray(card.props.children);

      const buttonContainer = cardChildren[4];
      const containerChildren = React.Children.toArray(buttonContainer.props.children);

      // Replay button in buttonRow
      const buttonRow = containerChildren[0] as any;
      const rowButtons = React.Children.toArray(buttonRow.props.children);
      const replayBtn = rowButtons[0] as any;
      expect(replayBtn.props.accessibilityLabel).toBe('Replay draw');
      replayBtn.props.onPress();
      expect(onReplay).toHaveBeenCalledTimes(1);

      // Undo button is the second child in buttonContainer
      const undoBtn = containerChildren[1] as any;
      expect(undoBtn.props.accessibilityLabel).toBe('Undo move');
      undoBtn.props.onPress();
      expect(onUndo).toHaveBeenCalledTimes(1);
    });
  });

  describe('WinModal', () => {
    test('renders backdrop pressable that triggers onClose when onClose is provided', () => {
      const onNewGame = jest.fn();
      const onClose = jest.fn();

      const element: any = WinModal({
        visible: true,
        score: 500,
        moves: 50,
        elapsedSeconds: 180,
        onNewGame,
        onClose,
      });

      expect(element).not.toBeNull();
      expect(element.props.onRequestClose).toBe(onClose);

      const backdropView = element.props.children;
      const children: any[] = React.Children.toArray(backdropView.props.children);
      const backdropPressable = children[0];

      expect(backdropPressable.props.style).toEqual(modalStyles.backdropPressable);
      expect(typeof backdropPressable.props.onPress).toBe('function');

      backdropPressable.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('does not render backdrop pressable when onClose is not provided', () => {
      const onNewGame = jest.fn();

      const element: any = WinModal({
        visible: true,
        score: 500,
        moves: 50,
        elapsedSeconds: 180,
        onNewGame,
      });

      expect(element).not.toBeNull();
      const backdropView = element.props.children;
      const children = React.Children.toArray(backdropView.props.children);
      // Only the card is rendered when onClose is undefined
      expect(children.length).toBe(1);
    });

    test('returns null when visible is false', () => {
      const element = WinModal({
        visible: false,
        score: 0,
        moves: 0,
        elapsedSeconds: 0,
        onNewGame: jest.fn(),
      });

      expect(element).toBeNull();
    });

    test('renders Share Deck button and seed badge when seed and onShare are provided', () => {
      const onShare = jest.fn();
      const element: any = WinModal({
        visible: true,
        score: 300,
        moves: 30,
        elapsedSeconds: 120,
        seed: 'lucky-deck',
        onNewGame: jest.fn(),
        onShare,
      });

      expect(element).not.toBeNull();
      const backdropView = element.props.children;
      const card = React.Children.toArray(backdropView.props.children)[0] as any;
      const cardChildren = React.Children.toArray(card.props.children);

      // Verify seed text is present
      const seedBadge = cardChildren.find((c: any) =>
        c?.props?.children?.props?.children?.toString().includes('lucky-deck')
      );
      expect(seedBadge).toBeDefined();

      // Find share button
      const actionsRow = cardChildren.find((c: any) =>
        React.Children.toArray(c?.props?.children).some(
          (b: any) => b?.props?.accessibilityLabel === 'Share deck'
        )
      ) as any;
      expect(actionsRow).toBeDefined();
      const shareBtn = React.Children.toArray(actionsRow.props.children).find(
        (b: any) => b?.props?.accessibilityLabel === 'Share deck'
      ) as any;
      expect(shareBtn).toBeDefined();
      shareBtn.props.onPress();
      expect(onShare).toHaveBeenCalledTimes(1);
      expect(onShare).toHaveBeenCalledWith({ score: 300, elapsedSeconds: 120 });
    });

    test('renders Daily Challenge badge when seed is a date', () => {
      const element: any = WinModal({
        visible: true,
        score: 300,
        moves: 30,
        elapsedSeconds: 120,
        seed: '2026-10-09',
        onNewGame: jest.fn(),
      });

      const seedBadge = findTextContaining(element, 'Daily Challenge: #2026-10-09');
      expect(seedBadge).not.toBeNull();
    });

    test('renders "Replay Seed" and "New Game" buttons and triggers respective callbacks', () => {
      const onReplaySeed = jest.fn();
      const onNewGame = jest.fn();

      const element: any = WinModal({
        visible: true,
        score: 650,
        moves: 42,
        elapsedSeconds: 95,
        seed: 'speedrun-123',
        onReplaySeed,
        onNewGame,
      });

      expect(element).not.toBeNull();
      const backdropView = element.props.children;
      const card = React.Children.toArray(backdropView.props.children)[0] as any;
      const cardChildren = React.Children.toArray(card.props.children);

      // buttonContainer is the 6th child (after icon, title, subtitle, statsContainer, seedBadge)
      const buttonContainer = cardChildren[5] as any;
      const buttonRow = React.Children.toArray(buttonContainer.props.children)[0] as any;
      const rowButtons = React.Children.toArray(buttonRow.props.children);

      // Replay Seed button
      const replayBtn = rowButtons[0] as any;
      expect(replayBtn.props.accessibilityLabel).toBe('Replay seed');
      expect(findTextContaining(replayBtn, 'Replay Seed')).not.toBeNull();
      replayBtn.props.onPress();
      expect(onReplaySeed).toHaveBeenCalledTimes(1);

      // New Game button
      const newGameBtn = rowButtons[1] as any;
      expect(newGameBtn.props.accessibilityLabel).toBe('New game');
      expect(findTextContaining(newGameBtn, 'New Game')).not.toBeNull();
      newGameBtn.props.onPress();
      expect(onNewGame).toHaveBeenCalledTimes(1);
    });

    test('supports onReplayDraw and onReplay aliases on WinModal', () => {
      const onReplayDraw = jest.fn();
      const onNewGame = jest.fn();

      const elementDraw: any = WinModal({
        visible: true,
        score: 500,
        moves: 35,
        elapsedSeconds: 110,
        seed: 'seed-456',
        onReplayDraw,
        onNewGame,
      });

      const replayBtnDraw = findByAccessibilityLabel(elementDraw, 'Replay seed');
      expect(replayBtnDraw).not.toBeNull();
      replayBtnDraw.props.onPress();
      expect(onReplayDraw).toHaveBeenCalledTimes(1);

      const onReplay = jest.fn();
      const elementReplay: any = WinModal({
        visible: true,
        score: 500,
        moves: 35,
        elapsedSeconds: 110,
        seed: 'seed-789',
        onReplay,
        onNewGame,
      });

      const replayBtnGeneric = findByAccessibilityLabel(elementReplay, 'Replay seed');
      expect(replayBtnGeneric).not.toBeNull();
      replayBtnGeneric.props.onPress();
      expect(onReplay).toHaveBeenCalledTimes(1);
    });

    test('renders Review Board button when onClose is provided', () => {
      const onClose = jest.fn();
      const element: any = WinModal({
        visible: true,
        score: 700,
        moves: 40,
        elapsedSeconds: 85,
        onNewGame: jest.fn(),
        onClose,
      });

      const reviewBoardBtn = findByAccessibilityLabel(element, 'Review board');
      expect(reviewBoardBtn).not.toBeNull();
      expect(findTextContaining(reviewBoardBtn, 'Review Board')).not.toBeNull();
      reviewBoardBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('renders streak badge and calendar button when seed is a daily challenge', () => {
      const onOpenDailyModal = jest.fn();
      const onClose = jest.fn();
      const element: any = WinModal({
        visible: true,
        score: 800,
        moves: 30,
        elapsedSeconds: 75,
        seed: '2026-10-22',
        dailyStreak: 6,
        onNewGame: jest.fn(),
        onClose,
        onOpenDailyModal,
      });

      expect(findTextContaining(element, '6 Day Streak!')).not.toBeNull();
      const calBtn = findByAccessibilityLabel(element, 'View daily challenges calendar');
      expect(calBtn).not.toBeNull();
      calBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onOpenDailyModal).toHaveBeenCalledTimes(1);
    });
  });

  describe('GameOverModal Seed & Share', () => {
    test('renders Share Deck button and triggers onShare when clicked', () => {
      const onShare = jest.fn();
      const element: any = GameOverModal({
        visible: true,
        score: 100,
        moves: 20,
        elapsedSeconds: 60,
        seed: 'challenge-42',
        onNewGame: jest.fn(),
        onShare,
      });

      const backdropView = element.props.children;
      const card = React.Children.toArray(backdropView.props.children)[0] as any;
      const cardChildren = React.Children.toArray(card.props.children);
      const buttonContainer = cardChildren[4] as any;
      const buttons = React.Children.toArray(buttonContainer.props.children);

      const shareBtn = buttons.find((b: any) => b?.props?.accessibilityLabel === 'Share deck') as any;
      expect(shareBtn).toBeDefined();
      shareBtn.props.onPress();
      expect(onShare).toHaveBeenCalledTimes(1);
      expect(onShare).toHaveBeenCalledWith({ score: 100, elapsedSeconds: 60 });
    });

    test('renders Daily Challenge badge when seed is a date', () => {
      const element: any = GameOverModal({
        visible: true,
        score: 100,
        moves: 20,
        elapsedSeconds: 60,
        seed: '2026-10-09',
        onNewGame: jest.fn(),
      });

      const seedBadge = findTextContaining(element, 'Daily Challenge: #2026-10-09');
      expect(seedBadge).not.toBeNull();
    });

    test('renders "This deal was beatable!" banner when isWinnableDeal is true', () => {
      const element: any = GameOverModal({
        visible: true,
        score: 100,
        moves: 20,
        elapsedSeconds: 60,
        seed: '2',
        isWinnableDeal: true,
        onNewGame: jest.fn(),
      });

      const winnableBanner = findTextContaining(element, 'This deal was beatable!');
      expect(winnableBanner).not.toBeNull();
    });

    test('renders "Random Deal" banner when isWinnableDeal is false', () => {
      const element: any = GameOverModal({
        visible: true,
        score: 100,
        moves: 20,
        elapsedSeconds: 60,
        seed: 'unverified-seed',
        isWinnableDeal: false,
        onNewGame: jest.fn(),
      });

      const randomBanner = findTextContaining(element, 'Random Deal');
      expect(randomBanner).not.toBeNull();
    });
  });

  describe('SeedModal', () => {
    test('renders backdrop and triggers onClose when clicked off', () => {
      const onClose = jest.fn();
      const onPlaySeed = jest.fn();
      const element: any = SeedModal({
        visible: true,
        currentSeed: 'my-test-seed',
        drawCount: 1,
        onClose,
        onPlaySeed,
      });

      expect(element).not.toBeNull();
      expect(element.props.onRequestClose).toBe(onClose);

      const backdropView = element.props.children;
      const [backdropPressable]: any[] = React.Children.toArray(backdropView.props.children);
      expect(backdropPressable.props.style).toEqual(modalStyles.backdropPressable);
      backdropPressable.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('returns null when visible is false', () => {
      const element = SeedModal({
        visible: false,
        drawCount: 1,
        onClose: jest.fn(),
        onPlaySeed: jest.fn(),
      });

      expect(element).toBeNull();
    });

    test('renders Daily Challenge button and triggers onPlaySeed with today seed', () => {
      const onClose = jest.fn();
      const onPlaySeed = jest.fn();
      const todaySeed = getDailyChallengeSeed();

      const element: any = SeedModal({
        visible: true,
        currentSeed: 'custom-seed',
        drawCount: 1,
        onClose,
        onPlaySeed,
      });

      const dailyBtn = findByAccessibilityLabel(element, "Play today's daily challenge");
      expect(dailyBtn).toBeDefined();

      const textChild = React.Children.toArray(dailyBtn.props.children)[0] as any;
      expect(textChild.props.children).toBe('Play Today');

      dailyBtn.props.onPress();
      expect(onPlaySeed).toHaveBeenCalledWith(todaySeed);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    test('renders Replay on Daily Challenge button when currentSeed is today', () => {
      const onClose = jest.fn();
      const onPlaySeed = jest.fn();
      const todaySeed = getDailyChallengeSeed();

      const element: any = SeedModal({
        visible: true,
        currentSeed: todaySeed,
        drawCount: 1,
        onClose,
        onPlaySeed,
      });

      const dailyBtn = findByAccessibilityLabel(element, "Play today's daily challenge");
      expect(dailyBtn).toBeDefined();

      const textChild = React.Children.toArray(dailyBtn.props.children)[0] as any;
      expect(textChild.props.children).toBe('Replay');
    });

    test('renders current seed and handles share button click', () => {
      const onClose = jest.fn();
      const onPlaySeed = jest.fn();
      const onShareSeed = jest.fn();

      const element: any = SeedModal({
        visible: true,
        currentSeed: 'my-active-seed',
        drawCount: 1,
        onClose,
        onPlaySeed,
        onShareSeed,
      });

      const shareBtn = findByAccessibilityLabel(element, 'Share current seed');
      expect(shareBtn).toBeDefined();
      shareBtn.props.onPress();
      expect(onShareSeed).toHaveBeenCalledWith('my-active-seed');
    });

    test('renders note that custom seeds are not guaranteed to be winnable', () => {
      const element: any = SeedModal({
        visible: true,
        currentSeed: 'my-active-seed',
        drawCount: 1,
        onClose: jest.fn(),
        onPlaySeed: jest.fn(),
      });

      const note = findTextContaining(element, 'Custom seeds are not guaranteed to be winnable');
      expect(note).not.toBeNull();
    });

    test('renders Calendar button in SeedModal and triggers onOpenDailyModal', () => {
      const onClose = jest.fn();
      const onOpenDailyModal = jest.fn();
      const element: any = SeedModal({
        visible: true,
        drawCount: 1,
        onClose,
        onPlaySeed: jest.fn(),
        onOpenDailyModal,
        dailyStreak: 3,
      });

      const calBtn = findByAccessibilityLabel(element, 'Open daily challenges calendar');
      expect(calBtn).not.toBeNull();
      calBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onOpenDailyModal).toHaveBeenCalledTimes(1);
    });
  });

  describe('RewardsModal', () => {
    test('returns null when visible is false', () => {
      const element = RewardsModal({
        visible: false,
        rewardsState: DEFAULT_REWARDS_STATE,
        onClose: jest.fn(),
        onRedeemReward: jest.fn(),
        onEquipReward: jest.fn(),
      });
      expect(element).toBeNull();
    });

    test('renders backdrop pressable and close buttons that trigger onClose', () => {
      const onClose = jest.fn();
      const element: any = RewardsModal({
        visible: true,
        rewardsState: awardPoints(DEFAULT_REWARDS_STATE, 450),
        onClose,
        onRedeemReward: jest.fn(),
        onEquipReward: jest.fn(),
      });
      expect(element).not.toBeNull();
      expect(element.props.onRequestClose).toBe(onClose);

      const backdropPressable = findByAccessibilityLabel(element, 'Close rewards shop modal');
      expect(backdropPressable).not.toBeNull();
      backdropPressable.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);

      const closeIconBtn = findByAccessibilityLabel(element, 'Close rewards shop');
      closeIconBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(2);

      const doneBtn = findByAccessibilityLabel(element, 'Done');
      doneBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(3);
    });

    test('triggers onRedeemReward when clicking Unlock on an affordable locked item', () => {
      const onRedeemReward = jest.fn();
      const element: any = RewardsModal({
        visible: true,
        rewardsState: awardPoints(DEFAULT_REWARDS_STATE, 500),
        onClose: jest.fn(),
        onRedeemReward,
        onEquipReward: jest.fn(),
      });

      const unlockSapphire = findByAccessibilityLabel(
        element,
        'Unlock Royal Sapphire for 250 points'
      );
      expect(unlockSapphire).not.toBeNull();
      expect(unlockSapphire.props.disabled).toBe(false);
      unlockSapphire.props.onPress();
      expect(onRedeemReward).toHaveBeenCalledWith('felt_royal_sapphire');
    });

    test('disables Unlock button when player has insufficient points', () => {
      const element: any = RewardsModal({
        visible: true,
        rewardsState: awardPoints(DEFAULT_REWARDS_STATE, 100),
        onClose: jest.fn(),
        onRedeemReward: jest.fn(),
        onEquipReward: jest.fn(),
      });

      const unlockSapphire = findByAccessibilityLabel(
        element,
        'Unlock Royal Sapphire for 250 points'
      );
      expect(unlockSapphire).not.toBeNull();
      expect(unlockSapphire.props.disabled).toBe(true);
    });

    test('triggers onEquipReward when clicking Equip on an unlocked unequipped item', () => {
      const onEquipReward = jest.fn();
      const unlockedSapphire = redeemReward(
        awardPoints(DEFAULT_REWARDS_STATE, 500),
        'felt_royal_sapphire'
      ).state;

      const element: any = RewardsModal({
        visible: true,
        rewardsState: unlockedSapphire,
        onClose: jest.fn(),
        onRedeemReward: jest.fn(),
        onEquipReward,
      });

      const equipClassic = findByAccessibilityLabel(element, 'Equip Classic Emerald');
      expect(equipClassic).not.toBeNull();
      equipClassic.props.onPress();
      expect(onEquipReward).toHaveBeenCalledWith('felt_classic_emerald');
    });

    test('renders WinModal points earned breakdown and Rewards Shop button', () => {
      const onClose = jest.fn();
      const onOpenRewards = jest.fn();
      const element: any = WinModal({
        visible: true,
        score: 500,
        moves: 80,
        elapsedSeconds: 100,
        pointsEarned: {
          baseWinPoints: 100,
          scoreBonus: 100,
          draw3Bonus: 50,
          speedBonus: 50,
          dailyChallengeBonus: 0,
          streakBonus: 0,
          totalEarned: 300,
        },
        totalPoints: 750,
        onNewGame: jest.fn(),
        onClose,
        onOpenRewards,
      });

      expect(findTextContaining(element, '+300 Points Earned!')).not.toBeNull();
      expect(findTextContaining(element, 'Balance: 750')).not.toBeNull();

      const shopBtn = findByAccessibilityLabel(element, 'Open rewards shop');
      expect(shopBtn).not.toBeNull();
      shopBtn.props.onPress();
      expect(onClose).toHaveBeenCalledTimes(1);
      expect(onOpenRewards).toHaveBeenCalledTimes(1);
    });
  });

  describe('Modal Backdrop Mobile Bottom Shading', () => {
    test('backdropDark and backdropMedium extend past the bottom viewport edge while preserving vertical centering', () => {
      expect(MODAL_BOTTOM_BLEED).toBeGreaterThan(0);

      for (const backdropStyle of [modalStyles.backdropDark, modalStyles.backdropMedium]) {
        expect(backdropStyle.flex).toBe(1);
        expect(backdropStyle.marginBottom).toBe(-MODAL_BOTTOM_BLEED);
        expect(backdropStyle.padding).toBe(spacing.xxxl);
        expect(backdropStyle.paddingBottom).toBe(spacing.xxxl + MODAL_BOTTOM_BLEED);
        // Net vertical offset (marginBottom + paddingBottom - padding) must be 0
        // so the modal card's vertical center and content-box height remain unchanged.
        expect(
          backdropStyle.marginBottom + backdropStyle.paddingBottom - backdropStyle.padding
        ).toBe(0);
      }
    });

    test('all modals apply shared backdropMedium or backdropDark to their root backdrop view', () => {
      const settingsEl: any = SettingsModal({
        visible: true,
        settings: {
          drawCount: 1,
          autoMoveOnTap: true,
          soundEnabled: true,
          rightHanded: false,
        },
        onClose: jest.fn(),
        onChangeDrawCount: jest.fn(),
        onToggleSound: jest.fn(),
        onToggleAutoMove: jest.fn(),
        onToggleRightHanded: jest.fn(),
      });
      expect(settingsEl.props.children.props.style).toBe(modalStyles.backdropMedium);

      const statsEl: any = StatsModal({
        visible: true,
        stats: { gamesPlayed: 1, gamesWon: 1, highScore: 100, bestTimeSeconds: 60 },
        onClose: jest.fn(),
      });
      expect(statsEl.props.children.props.style).toBe(modalStyles.backdropMedium);

      const confirmEl: any = ConfirmModal({
        visible: true,
        title: 'Test',
        message: 'Confirm?',
        onConfirm: jest.fn(),
        onCancel: jest.fn(),
      });
      expect(confirmEl.props.children.props.style).toBe(modalStyles.backdropMedium);

      const seedEl: any = SeedModal({
        visible: true,
        drawCount: 1,
        onClose: jest.fn(),
        onPlaySeed: jest.fn(),
      });
      expect(seedEl.props.children.props.style).toBe(modalStyles.backdropMedium);

      const dailyEl: any = DailyChallengeModal({
        visible: true,
        dailyHistory: {},
        onClose: jest.fn(),
        onPlayChallenge: jest.fn(),
      });
      expect(dailyEl.props.children.props.style).toBe(modalStyles.backdropMedium);

      const winEl: any = WinModal({
        visible: true,
        score: 100,
        moves: 10,
        elapsedSeconds: 30,
        onNewGame: jest.fn(),
      });
      expect(winEl.props.children.props.style).toBe(modalStyles.backdropDark);

      const gameOverEl: any = GameOverModal({
        visible: true,
        score: 50,
        moves: 15,
        elapsedSeconds: 45,
        onNewGame: jest.fn(),
      });
      expect(gameOverEl.props.children.props.style).toBe(modalStyles.backdropDark);

      const rewardsEl: any = RewardsModal({
        visible: true,
        rewardsState: DEFAULT_REWARDS_STATE,
        onClose: jest.fn(),
        onRedeemReward: jest.fn(),
        onEquipReward: jest.fn(),
      });
      expect(rewardsEl.props.children.props.style).toBe(modalStyles.backdropMedium);
    });
  });
});

