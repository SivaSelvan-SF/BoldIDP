// The signed-in user's open reviews. One request serves the sidebar's "new" badge, its In Review share and the queue's
// "Assigned to me" count, so they are not each asked for separately.
import { getReviewQueue } from '../api/reviewApi';

/** More open reviews than this (rare) and the In Review share has to be counted by the server. */
const ASSIGNED_PAGE_SIZE = 50;

export type AssignedToMe = {
  ids: string[];
  total: number;
  /** How many of them are In Review; null when the page does not hold them all, so it cannot be counted here. */
  inReview: number | null;
};

export const assignedToMeQuery = {
  queryKey: ['reviewQueue', 'assignedToMe'] as const,
  queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<AssignedToMe> => {
    const { items, totalCount } = (await getReviewQueue({ page: 1, pageSize: ASSIGNED_PAGE_SIZE, assignedTo: 'me' }, signal)).data;
    const complete = items.length >= totalCount && items.every((item) => Boolean(item.reviewStatus));
    return {
      ids: items.map((item) => item.reviewId),
      total: totalCount,
      inReview: complete ? items.filter((item) => item.reviewStatus === 'InReview').length : null,
    };
  },
};
