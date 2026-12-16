// Browser-only practice exam results. Nothing here talks to a server.
export type ExamId = "arf" | "rcfe";

export type ExamResult = {
  exam: ExamId;
  score: number;
  total: number;
  completedAt: string;
};

export type ResultStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const EXAM_TOTALS: Record<ExamId, number> = { arf: 75, rcfe: 100 };
export const MAX_SAVED_RESULTS = 50;

export function examResultsKey(exam: ExamId): string {
  return `nicholai-exam-results-${exam}-v1`;
}

function isExamResult(value: unknown, exam: ExamId): value is ExamResult {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  const total = EXAM_TOTALS[exam];
  return (
    row.exam === exam &&
    row.total === total &&
    typeof row.score === "number" &&
    Number.isInteger(row.score) &&
    row.score >= 0 &&
    row.score <= total &&
    typeof row.completedAt === "string" &&
    row.completedAt.length === 24 &&
    !Number.isNaN(Date.parse(row.completedAt))
  );
}

// Corrupt or unexpected stored data is ignored rather than trusted.
export function parseExamResults(raw: string | null, exam: ExamId): ExamResult[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value
      .filter((row): row is ExamResult => isExamResult(row, exam))
      .map(({ exam, score, total, completedAt }) => ({ exam, score, total, completedAt }))
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt))
      .slice(0, MAX_SAVED_RESULTS);
  } catch {
    return [];
  }
}

// Returns null when storage cannot be read (blocked, disabled, or missing).
export function readExamResults(storage: ResultStorage | null, exam: ExamId): ExamResult[] | null {
  if (!storage) return null;
  try {
    return parseExamResults(storage.getItem(examResultsKey(exam)), exam);
  } catch {
    return null;
  }
}

export type SaveOutcome = { saved: boolean; results: ExamResult[] };

// saved is true only when the write succeeded and the stored copy reads back.
export function saveExamResult(
  storage: ResultStorage | null,
  exam: ExamId,
  score: number,
  completedAt: string = new Date().toISOString(),
): SaveOutcome {
  const previous = readExamResults(storage, exam) ?? [];
  const entry = { exam, score, total: EXAM_TOTALS[exam], completedAt };
  if (!storage || !isExamResult(entry, exam)) return { saved: false, results: previous };
  const next = [entry, ...previous].slice(0, MAX_SAVED_RESULTS);
  const key = examResultsKey(exam);
  try {
    storage.setItem(key, JSON.stringify(next));
    const readBack = parseExamResults(storage.getItem(key), exam);
    const saved = readBack.some(
      (row) => row.completedAt === completedAt && row.score === score,
    );
    return { saved, results: saved ? readBack : previous };
  } catch {
    return { saved: false, results: previous };
  }
}

export function clearExamResults(storage: ResultStorage | null, exam: ExamId): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(examResultsKey(exam));
    return storage.getItem(examResultsKey(exam)) === null;
  } catch {
    return false;
  }
}

export function browserStorage(): ResultStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
