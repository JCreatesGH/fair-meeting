import { describe, it, expect } from "vitest";
import { localHour, scoreSlot } from "./score";
import { rankSlots, bestSlot, viableSlots } from "./find";
import type { Attendee } from "./types";

describe("localHour", () => {
  it("wraps around midnight", () => {
    expect(localHour(23, 9)).toBe(8);     // Tokyo
    expect(localHour(2, -5)).toBe(21);    // NYC previous evening
    expect(localHour(12, 0)).toBe(12);
  });
});

describe("scoreSlot", () => {
  const team: Attendee[] = [
    { name: "London", utcOffset: 0 },
    { name: "NYC", utcOffset: -5 },
  ];

  it("midday-UTC is good for London, afternoon for NYC", () => {
    const s = scoreSlot(team, 14);   // London 14:00, NYC 09:00
    const byName = Object.fromEntries(s.perAttendee.map((p) => [p.name, p]));
    expect(byName["London"].inHours).toBe(true);
    expect(byName["NYC"].inHours).toBe(true);
    expect(s.fairness).toBeGreaterThan(60);
  });

  it("middle of someone's night tanks fairness", () => {
    const s = scoreSlot(team, 3);    // London 03:00, NYC 22:00
    expect(s.worstConvenience).toBeLessThan(0.3);
    expect(s.fairness).toBeLessThan(40);
  });
});

describe("rankSlots / bestSlot", () => {
  const global: Attendee[] = [
    { name: "SF", utcOffset: -8 },
    { name: "London", utcOffset: 0 },
    { name: "Tokyo", utcOffset: 9 },
  ];

  it("returns 24 slots sorted by fairness", () => {
    const ranked = rankSlots(global);
    expect(ranked).toHaveLength(24);
    for (let i = 1; i < ranked.length; i++)
      expect(ranked[i - 1].fairness).toBeGreaterThanOrEqual(ranked[i].fairness);
  });

  it("best slot for a 3-continent team maximizes fairness without a 3am attendee", () => {
    const ranked = rankSlots(global);
    const best = ranked[0];
    // it is the top-ranked slot by fairness
    expect(best.fairness).toBe(Math.max(...ranked.map((s) => s.fairness)));
    // and nobody is dragged into the dead of night for the chosen time
    expect(best.worstConvenience).toBeGreaterThan(0.1);
  });

  it("two-timezone team gets a high-fairness slot", () => {
    const best = bestSlot([{ name: "London", utcOffset: 0 }, { name: "Berlin", utcOffset: 1 }]);
    expect(best.fairness).toBeGreaterThan(75);
  });

  it("viableSlots filters out night meetings", () => {
    const slots = viableSlots(global, 1, 0.3);
    expect(slots.every((s) => s.worstConvenience >= 0.3)).toBe(true);
  });

  it("respects custom working hours", () => {
    const earlyBird: Attendee[] = [{ name: "Early", utcOffset: 0, workStart: 6, workEnd: 14 }];
    const s = scoreSlot(earlyBird, 7);   // 07:00 local — in their hours
    expect(s.perAttendee[0].inHours).toBe(true);
  });
});
