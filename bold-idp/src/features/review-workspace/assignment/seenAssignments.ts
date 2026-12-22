// Remembers which reviews assigned to the signed-in user they have already opened, so the menu and the queue can mark
// the others as new. Kept per user in this browser only; when storage is unavailable everything simply counts as seen
// after it was shown once in this tab.

const PREFIX = 'boldidp.review.seenAssignments.';
const MAX_ENTRIES = 500;
const memory = new Map<string, Set<string>>();
const listeners = new Set<() => void>();
let version = 0;

/** Changes every time a review is marked seen (snapshot for useSyncExternalStore). */
export const getSeenVersion = () => version;

function read(userId: string): Set<string> {
  const cached = memory.get(userId);
  if (cached) return cached;
  let ids: string[] = [];
  try {
    const raw = window.localStorage.getItem(PREFIX + userId);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) ids = parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    // Storage blocked or corrupt: start empty for this tab.
  }
  const set = new Set(ids);
  memory.set(userId, set);
  return set;
}

export function isAssignmentSeen(userId: string | undefined, reviewId: string): boolean {
  return !userId || read(userId).has(reviewId);
}

export function markAssignmentSeen(userId: string | undefined, reviewId: string): void {
  if (!userId) return;
  const set = read(userId);
  if (set.has(reviewId)) return;
  set.add(reviewId);
  const ids = [...set].slice(-MAX_ENTRIES);
  try {
    window.localStorage.setItem(PREFIX + userId, JSON.stringify(ids));
  } catch {
    // Storage blocked: the in-memory set still covers this tab.
  }
  version += 1;
  listeners.forEach((notify) => notify());
}

/** Re-render hook support: called whenever a review is marked seen in this tab. */
export function subscribeSeenAssignments(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** For tests. */
export function resetSeenAssignments(): void {
  memory.clear();
}
