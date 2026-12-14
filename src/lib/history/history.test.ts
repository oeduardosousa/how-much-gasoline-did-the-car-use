import { describe, expect, it } from "vitest";
import { addEntry, HISTORY_MAX, parseHistory, removeEntry, type HistoryEntry } from "./history";

const entry = (id: string): HistoryEntry => ({
  id,
  savedAt: "2026-12-13T10:00:00.000Z",
  car: "FIAT MOBI TREKKING 2026",
  route: "A → B",
  distanceKm: 100,
  sampleDistance: false,
  fuel: "gasoline",
  litres: { low: 5.6, likely: 6.9, high: 8.6 },
  cost: null,
});

describe("history", () => {
  it("reads nothing from empty or broken storage", () => {
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory("not json")).toEqual([]);
    expect(parseHistory('[{"id":1}]')).toEqual([]);
  });

  it("round-trips valid entries", () => {
    const list = [entry("a"), entry("b")];
    expect(parseHistory(JSON.stringify(list))).toEqual(list);
  });

  it("adds newest first and keeps at most HISTORY_MAX", () => {
    let list: HistoryEntry[] = [];
    for (let i = 0; i < HISTORY_MAX + 5; i += 1) list = addEntry(list, entry(String(i)));
    expect(list).toHaveLength(HISTORY_MAX);
    expect(list[0].id).toBe(String(HISTORY_MAX + 4));
  });

  it("removes one entry by id", () => {
    expect(removeEntry([entry("a"), entry("b")], "a").map((e) => e.id)).toEqual(["b"]);
  });
});
