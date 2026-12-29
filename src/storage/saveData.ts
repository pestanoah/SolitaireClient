import { DailyChallengeHistory, DailyChallengeRecord } from '../engine/daily';
import { normalizeRewardsState, RewardsState } from '../engine/rewards';
import {
  Card,
  GameState,
  MoveRecord,
  PileLocation,
  PileType,
  PlayerStats,
  Rank,
  Suit,
  UserSettings,
} from '../engine/types';

export const SAVE_FILE_FORMAT = 'solitaire-save' as const;
export const SAVE_FILE_VERSION = 1 as const;

export interface SaveDataPayload {
  activeGame: GameState | null;
  stats: PlayerStats;
  settings: UserSettings;
  dailyChallenges: DailyChallengeHistory;
  rewards: RewardsState;
}

export interface SaveFileEnvelope {
  format: typeof SAVE_FILE_FORMAT;
  version: typeof SAVE_FILE_VERSION;
  exportedAt: string;
  data: SaveDataPayload;
}

export type ParseSaveResult =
  | { ok: true; save: SaveFileEnvelope }
  | { ok: false; error: string };

const VALID_SUITS = new Set<Suit>(['spades', 'hearts', 'diamonds', 'clubs']);
const VALID_PILE_TYPES = new Set<PileType>(['stock', 'waste', 'foundation', 'tableau']);
const VALID_STATUSES = new Set<GameState['status']>(['idle', 'playing', 'paused', 'won', 'lost']);
const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isValidCard(value: unknown): value is Card {
  if (!isPlainObject(value)) return false;
  if (typeof value.id !== 'string' || value.id.length === 0) return false;
  if (typeof value.suit !== 'string' || !VALID_SUITS.has(value.suit as Suit)) return false;
  if (
    typeof value.rank !== 'number' ||
    !Number.isInteger(value.rank) ||
    value.rank < 1 ||
    value.rank > 13
  ) {
    return false;
  }
  if (typeof value.faceUp !== 'boolean') return false;
  return true;
}

function cloneCard(card: Card): Card {
  return {
    id: card.id,
    suit: card.suit,
    rank: card.rank as Rank,
    faceUp: card.faceUp,
  };
}

function isValidPileLocation(value: unknown): value is PileLocation {
  if (!isPlainObject(value)) return false;
  if (typeof value.type !== 'string' || !VALID_PILE_TYPES.has(value.type as PileType)) {
    return false;
  }
  if (typeof value.index !== 'number' || !Number.isInteger(value.index) || value.index < 0) {
    return false;
  }
  return true;
}

function validateMoveRecord(value: unknown): MoveRecord | null {
  if (!isPlainObject(value)) return null;
  if (!isValidPileLocation(value.from) || !isValidPileLocation(value.to)) return null;
  if (!Array.isArray(value.cardIds) || !value.cardIds.every((id) => typeof id === 'string')) {
    return null;
  }
  if (typeof value.pointsEarned !== 'number' || !Number.isFinite(value.pointsEarned)) {
    return null;
  }
  if (
    value.turnedOverCardId !== undefined &&
    typeof value.turnedOverCardId !== 'string'
  ) {
    return null;
  }

  const record: MoveRecord = {
    from: { type: value.from.type, index: value.from.index },
    to: { type: value.to.type, index: value.to.index },
    cardIds: [...value.cardIds],
    pointsEarned: value.pointsEarned,
  };
  if (value.turnedOverCardId !== undefined) {
    record.turnedOverCardId = value.turnedOverCardId;
  }
  return record;
}

function validateGameState(value: unknown): { ok: true; game: GameState | null } | { ok: false; error: string } {
  if (value === null || value === undefined) {
    return { ok: true, game: null };
  }

  if (!isPlainObject(value)) {
    return { ok: false, error: 'Invalid active game data in save file.' };
  }

  if (value.version !== 1) {
    return { ok: false, error: 'Unsupported active game version in save file.' };
  }

  if (typeof value.id !== 'string' || value.id.length === 0) {
    return { ok: false, error: 'Invalid active game ID in save file.' };
  }

  if (value.drawCount !== 1 && value.drawCount !== 3) {
    return { ok: false, error: 'Invalid draw mode in active game data.' };
  }

  if (typeof value.status !== 'string' || !VALID_STATUSES.has(value.status as GameState['status'])) {
    return { ok: false, error: 'Invalid active game status in save file.' };
  }

  if (!Array.isArray(value.stock) || !value.stock.every(isValidCard)) {
    return { ok: false, error: 'Invalid stock pile in active game data.' };
  }

  if (!Array.isArray(value.waste) || !value.waste.every(isValidCard)) {
    return { ok: false, error: 'Invalid waste pile in active game data.' };
  }

  if (
    !Array.isArray(value.foundations) ||
    value.foundations.length !== 4 ||
    !value.foundations.every((pile) => Array.isArray(pile) && pile.every(isValidCard))
  ) {
    return { ok: false, error: 'Invalid foundation piles in active game data.' };
  }

  if (
    !Array.isArray(value.tableau) ||
    value.tableau.length !== 7 ||
    !value.tableau.every((col) => Array.isArray(col) && col.every(isValidCard))
  ) {
    return { ok: false, error: 'Invalid tableau columns in active game data.' };
  }

  // Ensure no duplicate card IDs across active piles
  const seenCardIds = new Set<string>();
  const allPiles: Card[][] = [
    value.stock as Card[],
    value.waste as Card[],
    ...(value.foundations as Card[][]),
    ...(value.tableau as Card[][]),
  ];
  for (const pile of allPiles) {
    for (const card of pile) {
      if (seenCardIds.has(card.id)) {
        return { ok: false, error: 'Duplicate card detected in active game data.' };
      }
      seenCardIds.add(card.id);
    }
  }

  if (
    !isNonNegativeFiniteNumber(value.score) ||
    !isNonNegativeFiniteNumber(value.moves) ||
    !isNonNegativeFiniteNumber(value.elapsedSeconds) ||
    !isNonNegativeFiniteNumber(value.createdAt)
  ) {
    return { ok: false, error: 'Invalid numeric fields in active game data.' };
  }

  if (!Array.isArray(value.history)) {
    return { ok: false, error: 'Invalid move history in active game data.' };
  }
  const history: MoveRecord[] = [];
  for (const entry of value.history) {
    const validated = validateMoveRecord(entry);
    if (!validated) {
      return { ok: false, error: 'Invalid move record in active game history.' };
    }
    history.push(validated);
  }

  let initialDeck: Card[] | undefined;
  if (value.initialDeck !== undefined) {
    if (!Array.isArray(value.initialDeck) || !value.initialDeck.every(isValidCard)) {
      return { ok: false, error: 'Invalid initial deck in active game data.' };
    }
    initialDeck = (value.initialDeck as Card[]).map(cloneCard);
  }

  if (value.seed !== undefined && typeof value.seed !== 'string') {
    return { ok: false, error: 'Invalid seed in active game data.' };
  }

  // Only restore in-progress games with at least one move, matching loadGameState() semantics
  if (value.status !== 'playing' || value.moves <= 0) {
    return { ok: true, game: null };
  }

  const game: GameState = {
    version: 1,
    id: value.id,
    drawCount: value.drawCount,
    stock: (value.stock as Card[]).map(cloneCard),
    waste: (value.waste as Card[]).map(cloneCard),
    foundations: (value.foundations as Card[][]).map((pile) => pile.map(cloneCard)),
    tableau: (value.tableau as Card[][]).map((col) => col.map(cloneCard)),
    score: Math.floor(value.score),
    moves: Math.floor(value.moves),
    elapsedSeconds: Math.floor(value.elapsedSeconds),
    status: 'playing',
    history,
    createdAt: Math.floor(value.createdAt),
    ...(initialDeck !== undefined ? { initialDeck } : {}),
    ...(value.seed !== undefined ? { seed: value.seed } : {}),
  };

  return { ok: true, game };
}

function validateStats(value: unknown): { ok: true; stats: PlayerStats } | { ok: false; error: string } {
  if (!isPlainObject(value)) {
    return { ok: false, error: 'Invalid statistics data in save file.' };
  }

  if (
    !isNonNegativeFiniteNumber(value.gamesPlayed) ||
    !isNonNegativeFiniteNumber(value.gamesWon) ||
    !isNonNegativeFiniteNumber(value.highScore)
  ) {
    return { ok: false, error: 'Invalid statistics values in save file.' };
  }

  if (value.bestTimeSeconds !== null && !isNonNegativeFiniteNumber(value.bestTimeSeconds)) {
    return { ok: false, error: 'Invalid best time value in save file.' };
  }

  return {
    ok: true,
    stats: {
      gamesPlayed: Math.floor(value.gamesPlayed),
      gamesWon: Math.floor(value.gamesWon),
      highScore: Math.floor(value.highScore),
      bestTimeSeconds: value.bestTimeSeconds === null ? null : Math.floor(value.bestTimeSeconds),
    },
  };
}

function validateSettings(value: unknown): { ok: true; settings: UserSettings } | { ok: false; error: string } {
  if (!isPlainObject(value)) {
    return { ok: false, error: 'Invalid settings data in save file.' };
  }

  if (value.drawCount !== 1 && value.drawCount !== 3) {
    return { ok: false, error: 'Invalid draw mode setting in save file.' };
  }

  if (typeof value.autoMoveOnTap !== 'boolean') {
    return { ok: false, error: 'Invalid tap-to-move setting in save file.' };
  }

  if (value.soundEnabled !== undefined && typeof value.soundEnabled !== 'boolean') {
    return { ok: false, error: 'Invalid sound setting in save file.' };
  }

  if (value.rightHanded !== undefined && typeof value.rightHanded !== 'boolean') {
    return { ok: false, error: 'Invalid right-handed setting in save file.' };
  }

  if (value.winningDealsOnly !== undefined && typeof value.winningDealsOnly !== 'boolean') {
    return { ok: false, error: 'Invalid winnable deals setting in save file.' };
  }

  return {
    ok: true,
    settings: {
      drawCount: value.drawCount,
      autoMoveOnTap: value.autoMoveOnTap,
      soundEnabled: value.soundEnabled ?? true,
      rightHanded: value.rightHanded ?? false,
      winningDealsOnly: value.winningDealsOnly ?? true,
    },
  };
}

function validateDailyChallenges(
  value: unknown
): { ok: true; dailyChallenges: DailyChallengeHistory } | { ok: false; error: string } {
  if (!isPlainObject(value)) {
    return { ok: false, error: 'Invalid daily challenges data in save file.' };
  }

  const normalized: DailyChallengeHistory = {};

  for (const [key, record] of Object.entries(value)) {
    if (!DATE_KEY_REGEX.test(key)) {
      return { ok: false, error: 'Invalid daily challenge date key in save file.' };
    }
    if (!isPlainObject(record)) {
      return { ok: false, error: 'Invalid daily challenge record in save file.' };
    }
    if (
      typeof record.completed !== 'boolean' ||
      !isNonNegativeFiniteNumber(record.score) ||
      !isNonNegativeFiniteNumber(record.moves) ||
      !isNonNegativeFiniteNumber(record.elapsedSeconds) ||
      typeof record.completedAt !== 'string'
    ) {
      return { ok: false, error: 'Invalid daily challenge entry values in save file.' };
    }

    const validatedRecord: DailyChallengeRecord = {
      completed: record.completed,
      score: Math.floor(record.score),
      moves: Math.floor(record.moves),
      elapsedSeconds: Math.floor(record.elapsedSeconds),
      completedAt: record.completedAt,
    };
    normalized[key] = validatedRecord;
  }

  return { ok: true, dailyChallenges: normalized };
}

function validateRewards(value: unknown): { ok: true; rewards: RewardsState } | { ok: false; error: string } {
  if (!isPlainObject(value)) {
    return { ok: false, error: 'Invalid rewards data in save file.' };
  }

  if (value.points !== undefined && !isNonNegativeFiniteNumber(value.points)) {
    return { ok: false, error: 'Invalid rewards points value in save file.' };
  }

  if (value.lifetimePoints !== undefined && !isNonNegativeFiniteNumber(value.lifetimePoints)) {
    return { ok: false, error: 'Invalid lifetime points value in save file.' };
  }

  if (
    value.unlockedIds !== undefined &&
    (!Array.isArray(value.unlockedIds) ||
      !value.unlockedIds.every((id) => typeof id === 'string'))
  ) {
    return { ok: false, error: 'Invalid unlocked rewards list in save file.' };
  }

  if (value.equipped !== undefined && !isPlainObject(value.equipped)) {
    return { ok: false, error: 'Invalid equipped rewards in save file.' };
  }

  return {
    ok: true,
    rewards: normalizeRewardsState(value as Partial<RewardsState>),
  };
}

/**
 * Serializes a save envelope into formatted JSON suitable for writing to a file.
 */
export function serializeSaveData(save: SaveFileEnvelope): string {
  return JSON.stringify(save, null, 2);
}

/**
 * Parses and rigorously validates a JSON save file string.
 */
export function parseSaveData(rawJson: string): ParseSaveResult {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    return { ok: false, error: 'Save file is empty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      error: 'Invalid JSON file. Please select a valid Solitaire save file.',
    };
  }

  if (!isPlainObject(parsed)) {
    return { ok: false, error: 'Not a valid Solitaire save file.' };
  }

  if (parsed.format !== SAVE_FILE_FORMAT) {
    return { ok: false, error: 'Not a valid Solitaire save file.' };
  }

  if (parsed.version !== SAVE_FILE_VERSION) {
    return {
      ok: false,
      error: `Unsupported save file version (${String(parsed.version)}).`,
    };
  }

  if (!isPlainObject(parsed.data)) {
    return { ok: false, error: 'Save file is missing saved data.' };
  }

  const statsRes = validateStats(parsed.data.stats);
  if (!statsRes.ok) return statsRes;

  const settingsRes = validateSettings(parsed.data.settings);
  if (!settingsRes.ok) return settingsRes;

  const dailyRes = validateDailyChallenges(parsed.data.dailyChallenges);
  if (!dailyRes.ok) return dailyRes;

  const rewardsRes = validateRewards(parsed.data.rewards);
  if (!rewardsRes.ok) return rewardsRes;

  const activeGameRes = validateGameState(parsed.data.activeGame);
  if (!activeGameRes.ok) return activeGameRes;

  const exportedAt =
    typeof parsed.exportedAt === 'string' && !Number.isNaN(Date.parse(parsed.exportedAt))
      ? parsed.exportedAt
      : new Date().toISOString();

  return {
    ok: true,
    save: {
      format: SAVE_FILE_FORMAT,
      version: SAVE_FILE_VERSION,
      exportedAt,
      data: {
        activeGame: activeGameRes.game,
        stats: statsRes.stats,
        settings: settingsRes.settings,
        dailyChallenges: dailyRes.dailyChallenges,
        rewards: rewardsRes.rewards,
      },
    },
  };
}

/**
 * Formats a concise human-readable confirmation summary for an imported save file.
 */
export function formatSaveImportSummary(save: SaveFileEnvelope): string {
  const { stats, dailyChallenges, rewards, activeGame } = save.data;
  const completedDailies = Object.values(dailyChallenges).filter((r) => r.completed).length;

  const parts: string[] = [
    `${stats.gamesWon}/${stats.gamesPlayed} games won`,
    `${rewards.points} pts`,
    `${completedDailies} daily ${completedDailies === 1 ? 'challenge' : 'challenges'}`,
    activeGame ? 'active game included' : 'no active game',
  ];

  return `This will replace all of your current saved data with this backup (${parts.join(' • ')}).`;
}
