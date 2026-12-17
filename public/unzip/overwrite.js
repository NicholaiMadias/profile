// Open Doors Unzip: what to do when an extracted file already exists.
//
// Framework-free so the page can use it and the tests can run it in Node.

export const OVERWRITE_CHOICES = Object.freeze({
  REPLACE: 'replace',
  REPLACE_ALL: 'replace-all',
  SKIP: 'skip',
  CANCEL: 'cancel',
});

/** Thrown by a writer when the user chose to skip an existing file. */
export class SkippedFileError extends Error {
  constructor(path) {
    super(`${path} was skipped because a file with that name already exists.`);
    this.name = 'SkippedFileError';
    this.skipped = true;
  }
}

export function isSkippedFileError(error) {
  // The archive core wraps writer errors, keeping the original as `cause`.
  for (let e = error, depth = 0; e && depth < 5; e = e.cause, depth += 1) {
    if (e.name === 'SkippedFileError' || e.skipped === true) return true;
  }
  return false;
}

/** Thrown by a writer when the user chose to cancel the extraction. */
export function extractionCancelledError() {
  const error = new Error('Extraction was cancelled.');
  // The archive core turns AbortError into its CANCELLED error, which stops
  // extraction even when continueOnError is set.
  error.name = 'AbortError';
  return error;
}

/**
 * Tracks the user's choices for one extraction. Create a new one for each run,
 * so "Replace all" never carries over to the next extraction.
 *
 * `ask(path)` shows the prompt and resolves to one of OVERWRITE_CHOICES.
 */
export function createOverwritePolicy(ask) {
  let replaceAll = false;
  return {
    get replaceAll() {
      return replaceAll;
    },
    /**
     * Decide what to do about an existing file at `path`.
     * Resolves to 'replace' or 'skip'. Rejects when the user cancels.
     */
    async decide(path) {
      if (replaceAll) return 'replace';
      const choice = await ask(path);
      if (choice === OVERWRITE_CHOICES.REPLACE_ALL) {
        replaceAll = true;
        return 'replace';
      }
      if (choice === OVERWRITE_CHOICES.REPLACE) return 'replace';
      if (choice === OVERWRITE_CHOICES.SKIP) return 'skip';
      // Cancel, a dismissed dialog, or anything unexpected: stop, never replace.
      throw extractionCancelledError();
    },
  };
}

/**
 * Find out whether `dir` already holds a file named `name`.
 * Only NotFoundError means the name is free. Any other failure (for example a
 * permission error, or a folder with that name) is rethrown.
 */
export async function existingFileHandle(dir, name) {
  try {
    return await dir.getFileHandle(name);
  } catch (error) {
    if (error?.name === 'NotFoundError') return null;
    throw error;
  }
}
