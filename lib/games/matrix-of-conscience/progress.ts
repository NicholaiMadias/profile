export const MATRIX_PROGRESS_VERSION = 2;

export type MatrixCampaignProgress = {
  version: typeof MATRIX_PROGRESS_VERSION;
  checkpointLevel: number;
  completedLevels: number[];
};

export function freshMatrixProgress(): MatrixCampaignProgress {
  return { version: MATRIX_PROGRESS_VERSION, checkpointLevel: 1, completedLevels: [] };
}

function validLevel(value: unknown, maxLevel: number): value is number {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= maxLevel;
}

export function parseMatrixProgress(raw: string | null, maxLevel: number): MatrixCampaignProgress {
  const fresh = freshMatrixProgress();
  if (!raw || !Number.isInteger(maxLevel) || maxLevel < 1) return fresh;

  // A legacy checkpoint could mean "all sectors open," not ten victories.
  if (/^\d+$/.test(raw)) {
    const checkpointLevel = Number(raw);
    return validLevel(checkpointLevel, maxLevel) ? { ...fresh, checkpointLevel } : fresh;
  }

  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || !('version' in value)) return fresh;
    if (value.version === 1 && 'unlockedLevel' in value && validLevel(value.unlockedLevel, maxLevel)) {
      return { ...fresh, checkpointLevel: value.unlockedLevel };
    }
    if (value.version === MATRIX_PROGRESS_VERSION) {
      const completedLevels = 'completedLevels' in value && Array.isArray(value.completedLevels)
        ? Array.from(new Set(value.completedLevels.filter((level): level is number => validLevel(level, maxLevel))))
          .sort((a, b) => a - b)
        : [];
      const checkpointLevel = 'checkpointLevel' in value && validLevel(value.checkpointLevel, maxLevel)
        ? value.checkpointLevel
        : fresh.checkpointLevel;
      return { version: MATRIX_PROGRESS_VERSION, checkpointLevel, completedLevels };
    }
  } catch {
    // Corrupt or unrelated storage is treated as a fresh campaign.
  }
  return fresh;
}

export function recordMatrixVictory(
  progress: MatrixCampaignProgress,
  level: number,
  maxLevel: number,
): MatrixCampaignProgress {
  if (!validLevel(level, maxLevel) || progress.completedLevels.includes(level)) return progress;

  const completedLevels = [...progress.completedLevels, level].sort((a, b) => a - b);
  // Suggest the next uncleared sector, wrapping to earlier sectors after sector 10.
  const nextLevel = Array.from({ length: maxLevel }, (_, offset) => ((level + offset) % maxLevel) + 1)
    .find(candidate => !completedLevels.includes(candidate));
  return { version: MATRIX_PROGRESS_VERSION, completedLevels, checkpointLevel: nextLevel ?? level };
}

export function serializeMatrixProgress(progress: MatrixCampaignProgress): string {
  return JSON.stringify(progress);
}
