import React from 'react';
import { Card } from '../../engine/types';
import { CardView } from '../CardView';
import { TableauColumn } from '../TableauColumn';

function findCardViews(element: any, results: any[] = []): any[] {
  if (!element || typeof element !== 'object') return results;
  if (element.type === CardView) {
    results.push(element);
  }
  const children = React.Children.toArray(element.props?.children);
  for (const child of children) {
    findCardViews(child, results);
  }
  return results;
}

function collectTexts(element: any, out: string[] = []): string[] {
  if (element === null || element === undefined) return out;
  if (typeof element === 'string' || typeof element === 'number') {
    out.push(String(element));
    return out;
  }
  const children = React.Children.toArray(element.props?.children);
  for (const child of children) {
    collectTexts(child, out);
  }
  return out;
}

describe('TableauColumn & CardView drag exposure', () => {
  beforeEach(() => {
    jest.spyOn(React, 'useMemo').mockImplementation((fn: any) => fn());
    jest.spyOn(React, 'useCallback').mockImplementation((fn: any) => fn);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const cards: Card[] = [
    { id: 'c_1', suit: 'hearts', rank: 7, faceUp: true },
    { id: 'c_2', suit: 'spades', rank: 6, faceUp: true },
    { id: 'c_3', suit: 'diamonds', rank: 5, faceUp: true },
  ];

  function renderColumn(hiddenCardIds: string[] = []): any {
    const Component = (TableauColumn as any).type || TableauColumn;
    return Component({
      columnIndex: 0,
      cards,
      cardWidth: 60,
      cardHeight: 84,
      hiddenCardIds,
      onCardPress: jest.fn(),
    });
  }

  it('uses compactHeader only for cards that have a visible card stacked above them', () => {
    const tree = renderColumn([]);
    const cardViews = findCardViews(tree);
    expect(cardViews).toHaveLength(3);
    expect(cardViews[0].props.compactHeader).toBe(true);
    expect(cardViews[1].props.compactHeader).toBe(true);
    expect(cardViews[2].props.compactHeader).toBe(false);
  });

  it('switches the newly exposed card underneath to full face while dragging top cards', () => {
    // Dragging the top card exposes c_2 underneath
    const draggingTop = renderColumn(['c_3']);
    const viewsTop = findCardViews(draggingTop);
    expect(viewsTop[0].props.compactHeader).toBe(true);
    expect(viewsTop[1].props.compactHeader).toBe(false);
    expect(viewsTop[2].props.compactHeader).toBe(false);

    // Dragging a two-card stack (c_2, c_3) exposes c_1 underneath
    const draggingStack = renderColumn(['c_2', 'c_3']);
    const viewsStack = findCardViews(draggingStack);
    expect(viewsStack[0].props.compactHeader).toBe(false);
  });

  it('still renders center suit and bottom-right corner on CardView even when compactHeader is true', () => {
    const Component = (CardView as any).type || CardView;
    const tree = Component({
      card: cards[0],
      width: 60,
      height: 84,
      compactHeader: true,
    });

    const texts = collectTexts(tree);
    // Top-left ('7', '♥'), center ('♥'), and bottom-right ('7', '♥')
    expect(texts).toEqual(['7', '♥', '♥', '7', '♥']);
  });
});
