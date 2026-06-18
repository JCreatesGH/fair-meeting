import { Attendee, SlotScore } from "./types.js";

export function localHour(utcHour: number, offset: number): number {
  return ((utcHour + offset) % 24 + 24) % 24;
}

/** Each whole hour the meeting touches, starting at `localStartHour`. */
function meetingHours(localStartHour: number, durationHours: number): number[] {
  const hours: number[] = [];
  for (let h = 0; h < Math.max(1, durationHours); h++) hours.push((localStartHour + h) % 24);
  return hours;
}

/** Convenience of a local hour for an attendee: 1.0 mid-workday, tapering to 0
 * outside work hours, with a hard floor for the middle of the night. */
export function convenience(localStartHour: number, durationHours: number, a: Attendee): number {
  const start = a.workStart ?? 9;
  const end = a.workEnd ?? 17;
  let score = 0;
  let samples = 0;
  // sample each hour of the meeting
  for (let h = 0; h < Math.max(1, durationHours); h++) {
    const hour = (localStartHour + h) % 24;
    samples++;
    if (hour >= start && hour < end) {
      // peak in the middle of the workday
      const mid = (start + end) / 2;
      const half = (end - start) / 2 || 1;
      score += 1 - 0.4 * Math.min(1, Math.abs(hour + 0.5 - mid) / half);
    } else if (hour >= start - 1 && hour < end + 1) {
      score += 0.4;        // just outside hours: tolerable
    } else if (hour >= 7 && hour <= 22) {
      score += 0.15;       // awake but inconvenient
    } else {
      score += 0;          // night
    }
  }
  return score / samples;
}

export function scoreSlot(attendees: Attendee[], utcHour: number, durationHours = 1): SlotScore {
  const per = attendees.map((a) => {
    const lh = localHour(utcHour, a.utcOffset);
    const conv = convenience(lh, durationHours, a);
    const start = a.workStart ?? 9, end = a.workEnd ?? 17;
    // the whole meeting (not just its start hour) must fall within work hours
    const inHours = meetingHours(lh, durationHours).every((h) => h >= start && h < end);
    return { name: a.name, localHour: lh, convenience: round(conv), inHours };
  });
  const avg = per.reduce((s, p) => s + p.convenience, 0) / per.length;
  const worst = Math.min(...per.map((p) => p.convenience));
  // fairness rewards a high average but punishes inequality (gap to the worst-off)
  const fairness = round((0.55 * avg + 0.45 * worst) * 100);
  return { utcHour, fairness, worstConvenience: round(worst), perAttendee: per };
}

const round = (n: number) => Math.round(n * 1000) / 1000;
