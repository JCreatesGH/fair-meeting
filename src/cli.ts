#!/usr/bin/env node
import { Attendee } from "./types.js";
import { rankSlots, viableSlots } from "./find.js";
import { formatSlot } from "./format.js";

const USAGE = `fair-meeting — rank fair cross-timezone meeting times

Usage:
  fair-meeting <attendee...> [--duration H] [--top N] [--viable] [--json]

Each attendee is  Name:utcOffset[:startHour-endHour]
  e.g.  London:0   "New York:-5"   Bengaluru:5.5:10-18

Local times marked with * fall outside that person's working hours.`;

/** Parse "Name:offset[:start-end]" into an Attendee, or null if malformed. */
export function parseAttendee(arg: string): Attendee | null {
  const parts = arg.split(":");
  if (parts.length < 2) return null;
  const name = parts[0].trim();
  const offset = parseFloat(parts[1]);
  if (!name || Number.isNaN(offset)) return null;
  const a: Attendee = { name, utcOffset: offset };
  const hours = parts[2]?.match(/^(\d{1,2})-(\d{1,2})$/);
  if (hours) { a.workStart = parseInt(hours[1], 10); a.workEnd = parseInt(hours[2], 10); }
  return a;
}

export function run(argv: string[]): { code: number; out: string[]; err: string[] } {
  if (!argv.length || argv.includes("-h") || argv.includes("--help")) {
    return { code: argv.length ? 0 : 2, out: argv.length ? [USAGE] : [], err: argv.length ? [] : [USAGE] };
  }
  const flag = (name: string, def: number) => {
    const i = argv.indexOf(name);
    return i >= 0 ? Number(argv[i + 1]) : def;
  };
  const duration = flag("--duration", 1);
  const top = flag("--top", 5);
  const wantViable = argv.includes("--viable");
  const wantJson = argv.includes("--json");

  const flagsWithValues = new Set(["--duration", "--top"]);
  const attendees: Attendee[] = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) { if (flagsWithValues.has(arg)) i++; continue; }
    const a = parseAttendee(arg);
    if (!a) return { code: 2, out: [], err: [`fair-meeting: cannot parse attendee '${arg}'`, "", USAGE] };
    attendees.push(a);
  }
  if (!attendees.length) return { code: 2, out: [], err: ["fair-meeting: no attendees given", "", USAGE] };

  const ranked = wantViable ? viableSlots(attendees, duration) : rankSlots(attendees, duration);
  if (wantJson) return { code: 0, out: [JSON.stringify(ranked.slice(0, top), null, 2)], err: [] };
  const lines = ranked.slice(0, top).map((s, i) => `${i === 0 ? "★" : " "} ${formatSlot(s)}`);
  return { code: ranked.length ? 0 : 0, out: lines.length ? lines : ["(no viable slots)"], err: [] };
}

if (process.argv[1] && /cli\.js$/.test(process.argv[1])) {
  const { code, out, err } = run(process.argv.slice(2));
  out.forEach((l) => console.log(l));
  err.forEach((l) => console.error(l));
  process.exit(code);
}
