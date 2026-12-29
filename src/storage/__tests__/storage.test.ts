import {
  clearDailyChallenges,
  clearGameState,
  clearStats,
  exportAllSaveData,
  importAllSaveData,
  loadDailyChallenges,
  loadGameState,
  loadRewardsState,
  loadSettings,
  loadStats,
  parseSaveData,
  recordDailyChallengeWon,
  recordGameEnd,
  resetRewardsState,
  resetStats,
  saveDailyChallenges,
  saveGameState,
  saveRewardsState,
  saveSettings,
  serializeSaveData,
} from '../storage';
import { dealKlondike } from '../../engine/deck';
import { drawCards } from '../../engine/klondike';
import { awardPoints, DEFAULT_REWARDS_STATE, redeemReward } from '../../engine/rewards';

// Mock AsyncStorage
const mockStorage: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(async (key: string, value: string) => {
    mockStorage[key] = value;
  }),
  getItem: jest.fn(async (key: string) => {
    return mockStorage[key] || null;
  }),
  removeItem: jest.fn(async (key: string) => {
    delete mockStorage[key];
  }),
}));

describe('Local Storage Persistence', () => {
  beforeEach(() => {
    for (const key in mockStorage) {
      delete mockStorage[key];
    }
  });

  test('saves and loads active game state with moves', async () => {
    const game = dealKlondike(1, 999);
    game.moves = 1;
    await saveGameState(game);

    const loaded = await loadGameState();
    expect(loaded).not.toBeNull();
    expect(loaded!.id).toBe(game.id);
    expect(loaded!.tableau.length).toBe(7);

    await clearGameState();
    const afterClear = await loadGameState();
    expect(afterClear).toBeNull();
  });

  test('loadGameState ignores saved game state if status is not playing or moves is 0', async () => {
    const game = dealKlondike(1, 999);
    game.moves = 0; // Unplayed deal
    await saveGameState(game);

    const loadedZeroMoves = await loadGameState();
    expect(loadedZeroMoves).toBeNull();

    game.moves = 2;
    game.status = 'idle';
    await saveGameState(game);

    const loadedIdle = await loadGameState();
    expect(loadedIdle).toBeNull();

    game.status = 'won';
    await saveGameState(game);

    const loadedWon = await loadGameState();
    expect(loadedWon).toBeNull();
  });

  test('records game end stats correctly', async () => {
    const initialStats = await loadStats();
    expect(initialStats.gamesPlayed).toBe(0);

    const afterWin = await recordGameEnd(true, 350, 120);
    expect(afterWin.gamesPlayed).toBe(1);
    expect(afterWin.gamesWon).toBe(1);
    expect(afterWin.highScore).toBe(350);
    expect(afterWin.bestTimeSeconds).toBe(120);

    const afterLoss = await recordGameEnd(false, 100, 200);
    expect(afterLoss.gamesPlayed).toBe(2);
    expect(afterLoss.gamesWon).toBe(1);
    expect(afterLoss.highScore).toBe(350); // Unchanged
    expect(afterLoss.bestTimeSeconds).toBe(120); // Unchanged

    // Converting an undone loss to a victory
    const afterUndoWin = await recordGameEnd(true, 500, 90, true);
    expect(afterUndoWin.gamesPlayed).toBe(2); // gamesPlayed unchanged
    expect(afterUndoWin.gamesWon).toBe(2); // gamesWon incremented
    expect(afterUndoWin.highScore).toBe(500); // updated
    expect(afterUndoWin.bestTimeSeconds).toBe(90); // updated
  });

  test('resets stats back to default values', async () => {
    await recordGameEnd(true, 400, 95);
    const beforeReset = await loadStats();
    expect(beforeReset.gamesPlayed).toBe(1);
    expect(beforeReset.gamesWon).toBe(1);
    expect(beforeReset.highScore).toBe(400);
    expect(beforeReset.bestTimeSeconds).toBe(95);

    const resetResult = await resetStats();
    expect(resetResult.gamesPlayed).toBe(0);
    expect(resetResult.gamesWon).toBe(0);
    expect(resetResult.highScore).toBe(0);
    expect(resetResult.bestTimeSeconds).toBeNull();

    const loadedAfter = await loadStats();
    expect(loadedAfter.gamesPlayed).toBe(0);
    expect(loadedAfter.gamesWon).toBe(0);
    expect(loadedAfter.highScore).toBe(0);
    expect(loadedAfter.bestTimeSeconds).toBeNull();

    // Verify clearStats works as well
    await recordGameEnd(true, 200, 50);
    await clearStats();
    const loadedAfterClear = await loadStats();
    expect(loadedAfterClear.gamesPlayed).toBe(0);
  });

  test('loads default settings when none are stored', async () => {
    const loaded = await loadSettings();
    expect(loaded.drawCount).toBe(1);
    expect(loaded.autoMoveOnTap).toBe(true);
    expect(loaded.soundEnabled).toBe(true);
    expect(loaded.rightHanded).toBe(false);
  });

  test('saves and loads user settings including soundEnabled and rightHanded', async () => {
    await saveSettings({ drawCount: 3, autoMoveOnTap: false, soundEnabled: false, rightHanded: true });
    const loaded = await loadSettings();
    expect(loaded.drawCount).toBe(3);
    expect(loaded.autoMoveOnTap).toBe(false);
    expect(loaded.soundEnabled).toBe(false);
    expect(loaded.rightHanded).toBe(true);
  });

  test('toggles rightHanded setting and persists independently', async () => {
    let settings = await loadSettings();
    expect(settings.rightHanded).toBe(false);

    settings = { ...settings, rightHanded: true };
    await saveSettings(settings);

    let loaded = await loadSettings();
    expect(loaded.rightHanded).toBe(true);
    expect(loaded.drawCount).toBe(1);

    settings = { ...loaded, rightHanded: false };
    await saveSettings(settings);

    loaded = await loadSettings();
    expect(loaded.rightHanded).toBe(false);
  });

  describe('Daily Challenges Persistence', () => {
    test('returns empty object when no daily challenges have been recorded', async () => {
      const history = await loadDailyChallenges();
      expect(history).toEqual({});
    });

    test('records a daily challenge victory and persists record', async () => {
      const dateKey = '2026-10-22';
      const updated = await recordDailyChallengeWon(dateKey, 520, 75, 110);

      expect(updated[dateKey]).toBeDefined();
      expect(updated[dateKey].completed).toBe(true);
      expect(updated[dateKey].score).toBe(520);
      expect(updated[dateKey].moves).toBe(75);
      expect(updated[dateKey].elapsedSeconds).toBe(110);
      expect(updated[dateKey].completedAt).toBeDefined();

      const loaded = await loadDailyChallenges();
      expect(loaded[dateKey]).toEqual(updated[dateKey]);
    });

    test('replaying a daily challenge retains highest score and best time', async () => {
      const dateKey = '2026-10-21';
      // First win: score 400, moves 90, time 150
      await recordDailyChallengeWon(dateKey, 400, 90, 150);

      // Second win: higher score 600, fewer moves 70, faster time 120
      const afterBetter = await recordDailyChallengeWon(dateKey, 600, 70, 120);
      expect(afterBetter[dateKey].score).toBe(600);
      expect(afterBetter[dateKey].moves).toBe(70);
      expect(afterBetter[dateKey].elapsedSeconds).toBe(120);

      // Third win: lower score 300, more moves 100, slower time 200 -> should retain best stats
      const afterLower = await recordDailyChallengeWon(dateKey, 300, 100, 200);
      expect(afterLower[dateKey].score).toBe(600);
      expect(afterLower[dateKey].moves).toBe(70);
      expect(afterLower[dateKey].elapsedSeconds).toBe(120);
    });

    test('clears daily challenges history', async () => {
      await recordDailyChallengeWon('2026-10-20', 500, 80, 100);
      const before = await loadDailyChallenges();
      expect(Object.keys(before).length).toBe(1);

      await clearDailyChallenges();
      const after = await loadDailyChallenges();
      expect(after).toEqual({});
    });
  });

  describe('Rewards Persistence', () => {
    test('loads default rewards state when none is stored', async () => {
      const loaded = await loadRewardsState();
      expect(loaded).toEqual(DEFAULT_REWARDS_STATE);
    });

    test('saves, loads, and resets rewards state', async () => {
      const withPoints = awardPoints(DEFAULT_REWARDS_STATE, 600);
      const redeemed = redeemReward(withPoints, 'felt_royal_sapphire').state;
      await saveRewardsState(redeemed);

      const loaded = await loadRewardsState();
      expect(loaded.points).toBe(350);
      expect(loaded.lifetimePoints).toBe(600);
      expect(loaded.unlockedIds).toContain('felt_royal_sapphire');
      expect(loaded.equipped.felt).toBe('felt_royal_sapphire');

      const reset = await resetRewardsState();
      expect(reset).toEqual(DEFAULT_REWARDS_STATE);
    });
  });

  describe('Full Save Export & Import', () => {
    test('exports all persisted data and imports it cleanly into a fresh store', async () => {
      const activeGame = drawCards(dealKlondike(3, 'export-roundtrip'));
      await saveGameState(activeGame);
      await recordGameEnd(true, 640, 105);
      await recordGameEnd(false, 120, 210);
      await saveSettings({
        drawCount: 3,
        autoMoveOnTap: false,
        soundEnabled: false,
        rightHanded: true,
        winningDealsOnly: false,
      });
      await recordDailyChallengeWon('2026-12-29', 700, 74, 98);
      const rewards = redeemReward(awardPoints(DEFAULT_REWARDS_STATE, 500), 'felt_royal_sapphire').state;
      await saveRewardsState(rewards);

      const exported = await exportAllSaveData({ exportedAt: '2026-12-29T12:00:00.000Z' });
      const rawJson = serializeSaveData(exported);

      // Wipe storage completely to simulate importing on a different device/browser
      for (const key in mockStorage) {
        delete mockStorage[key];
      }

      const parsed = parseSaveData(rawJson);
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) return;

      const imported = await importAllSaveData(parsed.save);
      expect(imported.activeGame?.id).toBe(activeGame.id);
      expect(imported.stats.gamesPlayed).toBe(2);
      expect(imported.stats.gamesWon).toBe(1);
      expect(imported.stats.highScore).toBe(640);
      expect(imported.stats.bestTimeSeconds).toBe(105);
      expect(imported.settings).toEqual({
        drawCount: 3,
        autoMoveOnTap: false,
        soundEnabled: false,
        rightHanded: true,
        winningDealsOnly: false,
      });
      expect(imported.dailyChallenges['2026-12-29']?.score).toBe(700);
      expect(imported.rewards.points).toBe(250);
      expect(imported.rewards.equipped.felt).toBe('felt_royal_sapphire');

      // Verify reloaded values from AsyncStorage match
      expect((await loadGameState())?.id).toBe(activeGame.id);
      expect(await loadStats()).toEqual(imported.stats);
      expect(await loadSettings()).toEqual(imported.settings);
      expect(await loadDailyChallenges()).toEqual(imported.dailyChallenges);
      expect(await loadRewardsState()).toEqual(imported.rewards);
    });

    test('uses live activeGame override when exporting and clears active game when importing null', async () => {
      const storedGame = drawCards(dealKlondike(1, 'stored-game'));
      await saveGameState(storedGame);

      const liveGame = { ...storedGame, elapsedSeconds: 99, score: 150 };
      const exportedWithLive = await exportAllSaveData({ activeGame: liveGame });
      expect(exportedWithLive.data.activeGame?.elapsedSeconds).toBe(99);
      expect(exportedWithLive.data.activeGame?.score).toBe(150);

      // Export with no active game
      const exportedWithoutGame = await exportAllSaveData({ activeGame: null });
      expect(exportedWithoutGame.data.activeGame).toBeNull();

      // Importing a save with activeGame: null clears previously stored active game
      await importAllSaveData(exportedWithoutGame);
      expect(await loadGameState()).toBeNull();
    });
  });
});
