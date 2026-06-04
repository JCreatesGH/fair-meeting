export interface Attendee {
  name: string;
  utcOffset: number;     // hours from UTC, e.g. London 0/1, NYC -5/-4, Tokyo +9
  workStart?: number;    // local hour work begins (default 9)
  workEnd?: number;      // local hour work ends (default 17)
}

export interface SlotScore {
  utcHour: number;                       // 0..23 (meeting start in UTC)
  fairness: number;                      // 0..100, higher = better & more equitable
  worstConvenience: number;              // 0..1 for the least-served attendee
  perAttendee: Array<{ name: string; localHour: number; convenience: number; inHours: boolean }>;
}
