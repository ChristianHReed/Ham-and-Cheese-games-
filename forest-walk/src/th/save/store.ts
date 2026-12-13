// Local storage for the game, as JSON values under 'th_*' keys.
// Every read and write of device storage goes through here, so the backing store can change
// later (for example to IndexedDB) without touching game code. Errors (private mode, full storage)
// are swallowed: get returns the default and set does nothing.

export const store = {
  get<T>(k: string, d: T): T {
    try { const v = localStorage.getItem('fw.' + k); return v ? (JSON.parse(v) as T) : d; } catch (e) { return d; }
  },
  set(k: string, v: unknown): void {
    try { localStorage.setItem('fw.' + k, JSON.stringify(v)); } catch (e) { /* storage full or unavailable */ }
  },
  /** Like set, but reports whether the write fit (used to trim photos until they do). */
  trySet(k: string, v: unknown): boolean {
    try { localStorage.setItem('fw.' + k, JSON.stringify(v)); return true; } catch (e) { return false; }
  },
};
