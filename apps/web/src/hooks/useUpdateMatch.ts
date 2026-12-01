import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";

import { updateMatch, type MatchFilters, type MatchPatch } from "../api/matches";
import type { CastingCall, Match } from "../api/types";

/**
 * Changes a match's status or note. The new value shows at once in every cached list and
 * casting call (and the match leaves lists that don't show its new status); afterwards everything under "matches" and "casting-call" is refetched so
 * counts and filters settle on the server's answer.
 */
export function useUpdateMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: number; patch: MatchPatch }) => updateMatch(id, patch),
    onMutate: async ({ id, patch }) => {
      await queryClient.cancelQueries({ queryKey: ["matches", "list"] });
      const lists = queryClient.getQueriesData<InfiniteData<Match[]>>({
        queryKey: ["matches", "list"],
      });
      for (const [key, data] of lists) {
        if (!data) continue;
        // A list keyed by statuses drops a match whose new status it doesn't show, so a
        // role marked Applied leaves Matches at once.
        const { statuses } = key[2] as MatchFilters;
        const keep = (m: Match) => !patch.status || m.id !== id || statuses.includes(patch.status);
        queryClient.setQueryData<InfiniteData<Match[]>>(key, {
          ...data,
          pages: data.pages.map((page) =>
            page.filter(keep).map((m) => (m.id === id ? { ...m, ...patch } : m)),
          ),
        });
      }
      queryClient.setQueriesData<CastingCall>(
        { queryKey: ["casting-call"] },
        (call) =>
          call && {
            ...call,
            roles: call.roles.map((r) =>
              r.saved_match?.id === id ? { ...r, saved_match: { ...r.saved_match, ...patch } } : r,
            ),
          },
      );
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["matches"] }),
        queryClient.invalidateQueries({ queryKey: ["casting-call"] }),
      ]),
  });
}
