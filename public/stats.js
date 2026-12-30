const STATS_KEY = 'splendor_stats_v1';

const DEFAULT_STATS = {
  played: 0,
  won: 0,
  bestScore: 0,
  fastestWinRounds: null,
};

export function loadStats() {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_STATS };
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { ...DEFAULT_STATS };
    const parsed = JSON.parse(raw);
    return {
      played: Number(parsed.played) || 0,
      won: Number(parsed.won) || 0,
      bestScore: Number(parsed.bestScore) || 0,
      fastestWinRounds:
        parsed.fastestWinRounds != null && Number.isFinite(Number(parsed.fastestWinRounds))
          ? Number(parsed.fastestWinRounds)
          : null,
    };
  } catch {
    return { ...DEFAULT_STATS };
  }
}

export function saveStats(stats) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    }
  } catch {
    // Ignore storage errors
  }
}

export function recordGameResult({ won, score, rounds }) {
  const stats = loadStats();
  stats.played += 1;
  if (won) {
    stats.won += 1;
    if (stats.fastestWinRounds == null || rounds < stats.fastestWinRounds) {
      stats.fastestWinRounds = rounds;
    }
  }
  if (score > stats.bestScore) {
    stats.bestScore = score;
  }
  saveStats(stats);
  return stats;
}

export function resetStats() {
  const fresh = { ...DEFAULT_STATS };
  saveStats(fresh);
  return fresh;
}
