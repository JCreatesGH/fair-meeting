import { Attendee, SlotScore } from "./types.js";
import { scoreSlot } from "./score.js";

export function rankSlots(attendees: Attendee[], durationHours = 1): SlotScore[] {
  const slots: SlotScore[] = [];
  for (let utc = 0; utc < 24; utc++) slots.push(scoreSlot(attendees, utc, durationHours));
  return slots.sort((a, b) => b.fairness - a.fairness);
}

export function bestSlot(attendees: Attendee[], durationHours = 1): SlotScore {
  return rankSlots(attendees, durationHours)[0];
}

/** Slots where everyone is at least `floor` convenient (default: nobody in the dead of night). */
export function viableSlots(attendees: Attendee[], durationHours = 1, floor = 0.3): SlotScore[] {
  return rankSlots(attendees, durationHours).filter((s) => s.worstConvenience >= floor);
}
