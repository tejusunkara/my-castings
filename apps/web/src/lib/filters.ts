/**
 * Matches and Applied are the same page with different settings, and their filters and
 * sort live in the URL (?status=new,saved&sources=backstage&...), so a refresh or a
 * bookmark brings back the same view.
 *
 * A missing parameter means the default; a present-but-empty one means "none selected".
 */
import type { MatchFilters } from "../api/matches";
import { MATCH_SORTS, type MatchSort, type MatchStatus } from "../api/types";

export interface View {
  // Statuses the page can list; it offers a tile for each when there is more than one.
  statuses: MatchStatus[];
  defaultStatuses: MatchStatus[];
  sorts: MatchSort[];
  defaultSort: MatchSort;
}

export const VIEWS = {
  // Roles still waiting on a decision. Dismissed ones stay out of the way unless asked
  // for, and applied ones live on their own page.
  matches: {
    statuses: ["new", "saved", "dismissed"],
    defaultStatuses: ["new", "saved"],
    sorts: ["deadline", "matched", "posted"],
    defaultSort: "deadline",
  },
  applied: {
    statuses: ["applied"],
    defaultStatuses: ["applied"],
    sorts: ["applied", "deadline", "posted"],
    defaultSort: "applied",
  },
} satisfies Record<string, View>;

export type ViewName = keyof typeof VIEWS;

export interface DashboardState {
  filters: MatchFilters;
  sort: MatchSort;
}

function list(params: URLSearchParams, key: string): string[] | null {
  const value = params.get(key);
  if (value === null) return null;
  return value.split(",").filter(Boolean);
}

export function readState(params: URLSearchParams, view: View): DashboardState {
  const statuses = list(params, "status");
  const sort = params.get("sort") as MatchSort | null;
  return {
    filters: {
      // A page with one status has no tiles to change it, so it always shows that one.
      statuses:
        statuses === null || view.statuses.length === 1
          ? view.defaultStatuses
          : view.statuses.filter((s) => statuses.includes(s)),
      sources: list(params, "sources"),
      projectType: params.get("type") ?? "",
      q: params.get("q") ?? "",
    },
    sort: sort && MATCH_SORTS.includes(sort) && view.sorts.includes(sort) ? sort : view.defaultSort,
  };
}

export function writeState({ filters, sort }: DashboardState, view: View): URLSearchParams {
  const params = new URLSearchParams();
  const sameAsDefault =
    filters.statuses.length === view.defaultStatuses.length &&
    view.defaultStatuses.every((s) => filters.statuses.includes(s));
  if (!sameAsDefault) params.set("status", filters.statuses.join(","));
  if (filters.sources !== null) params.set("sources", filters.sources.join(","));
  if (filters.projectType) params.set("type", filters.projectType);
  if (filters.q) params.set("q", filters.q);
  if (sort !== view.defaultSort) params.set("sort", sort);
  return params;
}

export function toggle<T>(items: readonly T[], item: T): T[] {
  return items.includes(item) ? items.filter((i) => i !== item) : [...items, item];
}
