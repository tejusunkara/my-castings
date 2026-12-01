import { describe, expect, it } from "vitest";

import { readState, toggle, VIEWS, writeState } from "./filters";

const view = VIEWS.matches;

describe("dashboard URL state", () => {
  it("uses defaults when the URL is empty", () => {
    const state = readState(new URLSearchParams(), view);
    expect(state.filters).toEqual({
      statuses: view.defaultStatuses,
      sources: null,
      projectType: "",
      q: "",
    });
    expect(state.sort).toBe(view.defaultSort);
    expect(writeState(state, view).toString()).toBe("");
  });

  it("round-trips every field", () => {
    const params = new URLSearchParams(
      "status=saved,dismissed&sources=backstage&type=Commercial&q=nyc&sort=posted",
    );
    const state = readState(params, view);
    expect(state.filters).toEqual({
      statuses: ["saved", "dismissed"],
      sources: ["backstage"],
      projectType: "Commercial",
      q: "nyc",
    });
    expect(readState(writeState(state, view), view)).toEqual(state);
  });

  it("keeps 'none selected' distinct from 'default'", () => {
    const state = readState(new URLSearchParams("status=&sources="), view);
    expect(state.filters.statuses).toEqual([]);
    expect(state.filters.sources).toEqual([]);
    expect(readState(writeState(state, view), view)).toEqual(state);
  });

  it("ignores unknown values", () => {
    const state = readState(new URLSearchParams("status=new,bogus&sort=random"), view);
    expect(state.filters.statuses).toEqual(["new"]);
    expect(state.sort).toBe(view.defaultSort);
  });

  it("keeps each page to its own statuses and sorts", () => {
    // An old bookmark of Matches showing applied roles, and an Applied URL with a
    // Matches-only sort.
    expect(readState(new URLSearchParams("status=new,applied"), view).filters.statuses).toEqual([
      "new",
    ]);
    const applied = readState(new URLSearchParams("status=new&sort=matched"), VIEWS.applied);
    expect(applied.filters.statuses).toEqual(["applied"]);
    expect(applied.sort).toBe("applied");
  });

  it("toggle adds and removes", () => {
    expect(toggle(["a", "b"], "a")).toEqual(["b"]);
    expect(toggle(["b"], "a")).toEqual(["b", "a"]);
  });
});
