import { dealKlondike } from '../../engine/deck';
import { drawCards } from '../../engine/klondike';
import { awardPoints, DEFAULT_REWARDS_STATE, redeemReward } from '../../engine/rewards';
import {
  formatSaveImportSummary,
  parseSaveData,
  SAVE_FILE_FORMAT,
  SAVE_FILE_VERSION,
  SaveFileEnvelope,
  serializeSaveData,
} from '../saveData';

function createValidEnvelope(overrides?: Partial<SaveFileEnvelope['data']>): SaveFileEnvelope {
  const dealt = dealKlondike(1, 'save-test-seed');
  const activeGame = drawCards(dealt);
  const rewardsWithPoints = awardPoints(DEFAULT_REWARDS_STATE, 500);
  const redeemed = redeemReward(rewardsWithPoints, 'felt_royal_sapphire').state;

  return {
    format: SAVE_FILE_FORMAT,
    version: SAVE_FILE_VERSION,
    exportedAt: '2026-12-29T12:00:00.000Z',
    data: {
      activeGame,
      stats: {
        gamesPlayed: 15,
        gamesWon: 9,
        highScore: 840,
        bestTimeSeconds: 112,
      },
      settings: {
        drawCount: 3,
        autoMoveOnTap: false,
        soundEnabled: false,
        rightHanded: true,
        winningDealsOnly: false,
      },
      dailyChallenges: {
        '2026-12-28': {
          completed: true,
          score: 620,
          moves: 85,
          elapsedSeconds: 140,
          completedAt: '2026-12-28T18:00:00.000Z',
        },
        '2026-12-29': {
          completed: true,
          score: 710,
          moves: 72,
          elapsedSeconds: 115,
          completedAt: '2026-12-29T09:30:00.000Z',
        },
      },
      rewards: redeemed,
      ...overrides,
    },
  };
}

describe('Save Data Serialization & Validation', () => {
  test('round-trips a complete save envelope cleanly', () => {
    const envelope = createValidEnvelope();
    const json = serializeSaveData(envelope);
    const parsed = parseSaveData(json);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.save.format).toBe(SAVE_FILE_FORMAT);
    expect(parsed.save.version).toBe(SAVE_FILE_VERSION);
    expect(parsed.save.exportedAt).toBe(envelope.exportedAt);
    expect(parsed.save.data.stats).toEqual(envelope.data.stats);
    expect(parsed.save.data.settings).toEqual(envelope.data.settings);
    expect(parsed.save.data.dailyChallenges).toEqual(envelope.data.dailyChallenges);
    expect(parsed.save.data.rewards).toEqual(envelope.data.rewards);
    expect(parsed.save.data.activeGame).toEqual(envelope.data.activeGame);
  });

  test('accepts a save envelope with null activeGame', () => {
    const envelope = createValidEnvelope({ activeGame: null });
    const parsed = parseSaveData(serializeSaveData(envelope));

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.save.data.activeGame).toBeNull();
  });

  test('normalizes an unplayed or finished activeGame to null', () => {
    const unplayed = dealKlondike(1, 'unplayed-seed');
    const parsedUnplayed = parseSaveData(
      serializeSaveData(createValidEnvelope({ activeGame: unplayed }))
    );
    expect(parsedUnplayed.ok).toBe(true);
    if (parsedUnplayed.ok) {
      expect(parsedUnplayed.save.data.activeGame).toBeNull();
    }

    const wonGame = { ...drawCards(dealKlondike(1, 'won-seed')), status: 'won' as const };
    const parsedWon = parseSaveData(
      serializeSaveData(createValidEnvelope({ activeGame: wonGame }))
    );
    expect(parsedWon.ok).toBe(true);
    if (parsedWon.ok) {
      expect(parsedWon.save.data.activeGame).toBeNull();
    }
  });

  test('rejects empty string and invalid JSON', () => {
    expect(parseSaveData('').ok).toBe(false);
    expect(parseSaveData('   ').ok).toBe(false);
    expect(parseSaveData('{ not valid json').ok).toBe(false);
  });

  test('rejects wrong format or unsupported version', () => {
    const envelope = createValidEnvelope();
    const wrongFormat = { ...envelope, format: 'other-app-save' };
    expect(parseSaveData(JSON.stringify(wrongFormat)).ok).toBe(false);

    const futureVersion = { ...envelope, version: 99 };
    const versionRes = parseSaveData(JSON.stringify(futureVersion));
    expect(versionRes.ok).toBe(false);
    if (!versionRes.ok) {
      expect(versionRes.error).toContain('Unsupported save file version');
    }
  });

  test('rejects invalid stats, settings, dailyChallenges, and rewards shapes', () => {
    const base = createValidEnvelope();

    expect(
      parseSaveData(
        JSON.stringify({
          ...base,
          data: { ...base.data, stats: { ...base.data.stats, gamesPlayed: -5 } },
        })
      ).ok
    ).toBe(false);

    expect(
      parseSaveData(
        JSON.stringify({
          ...base,
          data: { ...base.data, settings: { ...base.data.settings, drawCount: 2 } },
        })
      ).ok
    ).toBe(false);

    expect(
      parseSaveData(
        JSON.stringify({
          ...base,
          data: {
            ...base.data,
            dailyChallenges: { 'not-a-date': { completed: true, score: 100, moves: 10, elapsedSeconds: 30, completedAt: '2026-01-01' } },
          },
        })
      ).ok
    ).toBe(false);

    expect(
      parseSaveData(
        JSON.stringify({
          ...base,
          data: { ...base.data, rewards: { points: -10 } },
        })
      ).ok
    ).toBe(false);
  });

  test('normalizes rewards so starter items stay unlocked and invalid equipped IDs fall back', () => {
    const base = createValidEnvelope({
      rewards: {
        points: 120,
        lifetimePoints: 200,
        unlockedIds: ['unknown_id'],
        equipped: {
          felt: 'felt_royal_sapphire', // not unlocked
          cardBack: 'nonexistent',
          cardFace: 'face_classic_white',
          confetti: 'confetti_classic',
        },
      },
    });

    const parsed = parseSaveData(serializeSaveData(base));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.save.data.rewards.unlockedIds).toContain('felt_classic_emerald');
    expect(parsed.save.data.rewards.unlockedIds).not.toContain('unknown_id');
    expect(parsed.save.data.rewards.equipped.felt).toBe('felt_classic_emerald');
    expect(parsed.save.data.rewards.equipped.cardBack).toBe('back_classic_navy');
  });

  test('rejects activeGame with invalid piles, bad card data, or duplicate card IDs', () => {
    const base = createValidEnvelope();
    const active = base.data.activeGame!;

    // Wrong foundation pile count
    expect(
      parseSaveData(
        JSON.stringify({
          ...base,
          data: { ...base.data, activeGame: { ...active, foundations: [[], []] } },
        })
      ).ok
    ).toBe(false);

    // Invalid card rank
    const badStock = [...active.stock];
    badStock[0] = { ...badStock[0], rank: 99 as any };
    expect(
      parseSaveData(
        JSON.stringify({
          ...base,
          data: { ...base.data, activeGame: { ...active, stock: badStock } },
        })
      ).ok
    ).toBe(false);

    // Duplicate card ID across stock and waste
    const dupWaste = [...active.waste, { ...active.stock[0] }];
    const dupRes = parseSaveData(
      JSON.stringify({
        ...base,
        data: { ...base.data, activeGame: { ...active, waste: dupWaste } },
      })
    );
    expect(dupRes.ok).toBe(false);
    if (!dupRes.ok) {
      expect(dupRes.error).toContain('Duplicate card');
    }
  });

  test('formats concise confirmation summary with and without active game', () => {
    const withGame = createValidEnvelope();
    const summaryWith = formatSaveImportSummary(withGame);
    expect(summaryWith).toContain('9/15 games won');
    expect(summaryWith).toContain('250 pts');
    expect(summaryWith).toContain('2 daily challenges');
    expect(summaryWith).toContain('active game included');

    const withoutGame = createValidEnvelope({
      activeGame: null,
      dailyChallenges: {
        '2026-12-29': {
          completed: true,
          score: 500,
          moves: 70,
          elapsedSeconds: 100,
          completedAt: '2026-12-29T10:00:00.000Z',
        },
      },
    });
    const summaryWithout = formatSaveImportSummary(withoutGame);
    expect(summaryWithout).toContain('1 daily challenge');
    expect(summaryWithout).toContain('no active game');
  });
});
