import { describe, it, expect } from "vitest";
import { localHour, scoreSlot } from "./score";
import { rankSlots, bestSlot, viableSlots } from "./find";
import { formatHour, formatSlot } from "./format";
import { parseAttendee, run } from "./cli";
import type { Attendee } from "./types";

describe("localHour", () => {
  it("wraps around midnight", () => {
    expect(localHour(23, 9)).toBe(8);     // Tokyo
    expect(localHour(2, -5)).toBe(21);    // NYC previous evening
    expect(localHour(12, 0)).toBe(12);
  });
  it("supports fractional (half-hour) offsets", () => {
    expect(localHour(9, 5.5)).toBe(14.5);   // India +5:30 -> 14:30 local
    expect(localHour(23, 5.75)).toBe(4.75); // Nepal +5:45, wraps midnight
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

  it("inHours reflects the whole meeting, not just its start", () => {
    const a: Attendee[] = [{ name: "X", utcOffset: 0 }];          // 9-17
    expect(scoreSlot(a, 16, 1).perAttendee[0].inHours).toBe(true);   // 16:00-17:00
    expect(scoreSlot(a, 16, 2).perAttendee[0].inHours).toBe(false);  // 16:00-18:00 spills out
  });
});

describe("formatHour / formatSlot", () => {
  it("formats whole and half hours", () => {
    expect(formatHour(9)).toBe("09:00");
    expect(formatHour(14.5)).toBe("14:30");
    expect(formatHour(-1)).toBe("23:00");   // wraps
  });
  it("renders a slot with each local time and marks out-of-hours with *", () => {
    const slot = scoreSlot([{ name: "London", utcOffset: 0 }, { name: "Tokyo", utcOffset: 9 }], 3);
    const line = formatSlot(slot);          // London 03:00 (out), Tokyo 12:00 (in)
    expect(line).toContain("London 03:00*");
    expect(line).toContain("Tokyo 12:00");
  });
});

describe("cli", () => {
  it("parses an attendee with offset and optional hours", () => {
    expect(parseAttendee("London:0")).toEqual({ name: "London", utcOffset: 0 });
    expect(parseAttendee("Bengaluru:5.5:10-18")).toEqual({ name: "Bengaluru", utcOffset: 5.5, workStart: 10, workEnd: 18 });
    expect(parseAttendee("nope")).toBeNull();
    expect(parseAttendee("Bad:xyz")).toBeNull();
  });
  it("ranks slots, starring the best, and respects --top", () => {
    const r = run(["London:0", "NYC:-5", "--top", "3"]);
    expect(r.code).toBe(0);
    expect(r.out).toHaveLength(3);
    expect(r.out[0].startsWith("★")).toBe(true);
    expect(r.out[0]).toContain("UTC");
  });
  it("emits JSON with --json", () => {
    const r = run(["London:0", "--json", "--top", "2"]);
    const parsed = JSON.parse(r.out[0]);
    expect(parsed).toHaveLength(2);
    expect(parsed[0]).toHaveProperty("fairness");
  });
  it("errors (exit 2) on a malformed attendee and on no attendees", () => {
    expect(run(["good:0", "garbage"]).code).toBe(2);
    expect(run([]).code).toBe(2);
  });
});
