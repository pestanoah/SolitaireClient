import React from 'react';
import { TableMetaStrip } from '../TableMetaStrip';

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

describe('TableMetaStrip Component', () => {
  function renderStrip(props: any): any {
    const Component = (TableMetaStrip as any).type || TableMetaStrip;
    return Component(props);
  }

  it('renders seed badge, daily pill with streak, and rewards points pill', () => {
    const onOpenSeed = jest.fn();
    const onOpenDailyChallenge = jest.fn();
    const onOpenRewards = jest.fn();

    const tree = renderStrip({
      seed: '13090',
      dailyStreak: 4,
      points: 3650,
      onOpenSeed,
      onOpenDailyChallenge,
      onOpenRewards,
    });

    const seedBtn = findByAccessibilityLabel(tree, 'Seed: 13090. Tap to manage seed.');
    expect(seedBtn).not.toBeNull();
    expect(findTextContaining(seedBtn, '#13090')).not.toBeNull();
    seedBtn.props.onPress();
    expect(onOpenSeed).toHaveBeenCalledTimes(1);

    const dailyBtn = findByAccessibilityLabel(tree, 'Open daily challenges');
    expect(dailyBtn).not.toBeNull();
    expect(findTextContaining(dailyBtn, 'Daily (4)')).not.toBeNull();
    dailyBtn.props.onPress();
    expect(onOpenDailyChallenge).toHaveBeenCalledTimes(1);

    const pointsBtn = findByAccessibilityLabel(tree, 'Rewards shop: 3650 points');
    expect(pointsBtn).not.toBeNull();
    expect(findTextContaining(pointsBtn, '3650')).not.toBeNull();
    pointsBtn.props.onPress();
    expect(onOpenRewards).toHaveBeenCalledTimes(1);
  });

  it('routes date seed presses to the daily challenge modal', () => {
    const onOpenDailyChallenge = jest.fn();
    const tree = renderStrip({
      seed: '2026-10-22',
      onOpenDailyChallenge,
      onOpenSeed: jest.fn(),
    });

    const badge = findByAccessibilityLabel(
      tree,
      'Daily challenge: #2026-10-22. Tap to view calendar.'
    );
    expect(badge).not.toBeNull();
    badge.props.onPress();
    expect(onOpenDailyChallenge).toHaveBeenCalledTimes(1);
  });

  it('returns null when no metadata actions are provided', () => {
    const tree = renderStrip({});
    expect(tree).toBeNull();
  });
});
