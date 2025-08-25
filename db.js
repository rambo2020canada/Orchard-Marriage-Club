/*
 * Simple storage abstraction.
 * Primary: IndexedDB (if available). Fallback: localStorage.
 * For brevity in this demo, we implement only localStorage.
 */

const STORAGE_KEY = 'marriage_game_state';

/**
 * Load persisted state from storage.
 * Returns null if none exists.
 */
export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('Failed to load state', err);
  }
  return null;
}

/**
 * Save state to storage.
 * @param {Object} state
 */
export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to save state', err);
  }
}

/**
 * Clear saved state.
 */
export function clearState() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.error('Failed to clear state', err);
  }
}
