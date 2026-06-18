import { SlotScore } from "./types.js";

/** A local hour (possibly fractional, e.g. 19.5 for a +5:30 zone) as "HH:MM". */
export function formatHour(h: number): string {
  const norm = ((h % 24) + 24) % 24;
  let hh = Math.floor(norm);
  let mm = Math.round((norm - hh) * 60);
  if (mm === 60) { mm = 0; hh = (hh + 1) % 24; }
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

/** One readable line for a slot: UTC start, fairness, and everyone's local time. */
export function formatSlot(slot: SlotScore): string {
  const people = slot.perAttendee
    .map((p) => `${p.name} ${formatHour(p.localHour)}${p.inHours ? "" : "*"}`)
    .join(", ");
  return `${formatHour(slot.utcHour)} UTC  fairness ${slot.fairness}  ·  ${people}`;
}
