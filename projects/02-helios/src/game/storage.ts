import { DifficultyId, HighScoreEntry, SavedData, ShipId } from './types';

const STORAGE_KEY = 'ship_mkx_save_v1';

const DEFAULT_SAVE: SavedData = {
  highScores: [],
  bestScore: 0,
  bestSector: 1,
  totalKills: 0,
  bossesDefeated: 0,
  selectedShip: 'vanguard',
  difficulty: 'pilot',
  soundOn: true,
  musicOn: true,
  scanlines: true,
  autoFire: false,
};

export function loadSavedData(): SavedData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SavedData>;
    const ship: ShipId =
      parsed.selectedShip === 'interceptor' || parsed.selectedShip === 'ironclad'
        ? parsed.selectedShip
        : 'vanguard';
    const diff: DifficultyId =
      parsed.difficulty === 'cadet' || parsed.difficulty === 'ace'
        ? parsed.difficulty
        : 'pilot';

    return {
      highScores: Array.isArray(parsed.highScores) ? parsed.highScores.slice(0, 5) : [],
      bestScore: typeof parsed.bestScore === 'number' ? parsed.bestScore : 0,
      bestSector: typeof parsed.bestSector === 'number' ? parsed.bestSector : 1,
      totalKills: typeof parsed.totalKills === 'number' ? parsed.totalKills : 0,
      bossesDefeated: typeof parsed.bossesDefeated === 'number' ? parsed.bossesDefeated : 0,
      selectedShip: ship,
      difficulty: diff,
      soundOn: typeof parsed.soundOn === 'boolean' ? parsed.soundOn : true,
      musicOn: typeof parsed.musicOn === 'boolean' ? parsed.musicOn : true,
      scanlines: typeof parsed.scanlines === 'boolean' ? parsed.scanlines : true,
      autoFire: typeof parsed.autoFire === 'boolean' ? parsed.autoFire : false,
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSavedData(data: SavedData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

export function recordRun(
  prev: SavedData,
  entry: Omit<HighScoreEntry, 'date'>,
  bossesThisRun: number
): { data: SavedData; isNewBest: boolean } {
  const isNewBest = entry.score > prev.bestScore && entry.score > 0;
  const fullEntry: HighScoreEntry = {
    ...entry,
    date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
  };

  const merged = [...prev.highScores, fullEntry]
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const next: SavedData = {
    ...prev,
    highScores: merged,
    bestScore: Math.max(prev.bestScore, entry.score),
    bestSector: Math.max(prev.bestSector, entry.sector),
    totalKills: prev.totalKills + entry.kills,
    bossesDefeated: prev.bossesDefeated + bossesThisRun,
  };

  persistSavedData(next);
  return { data: next, isNewBest };
}
