# fair-meeting

[![CI](https://github.com/JCreatesGH/fair-meeting/actions/workflows/ci.yml/badge.svg)](https://github.com/JCreatesGH/fair-meeting/actions)
[![TypeScript](https://img.shields.io/badge/types-included-blue)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

Find the **fairest** meeting time across timezones — the one that minimizes who takes the pain, not just any moment where calendars technically overlap. Give it attendees and their timezones; get ranked slots with a fairness score.

![screenshot](assets/screenshot.png)

## Install

```bash
npm install fair-meeting
```

## Use it

```ts
import { bestSlot, rankSlots, viableSlots, formatSlot } from "fair-meeting";

const team = [
  { name: "London", utcOffset: 0 },
  { name: "New York", utcOffset: -5 },
  { name: "Bengaluru", utcOffset: 5.5, workStart: 10, workEnd: 18 },  // +5:30 — half-hour offsets work
];

bestSlot(team);            // { utcHour: 14, fairness: 78, perAttendee: [...] }
rankSlots(team);           // all 24 UTC start-hours, best first
viableSlots(team, 1, 0.3); // only slots where nobody is in the dead of night
formatSlot(bestSlot(team));// "14:00 UTC  fairness 78  ·  London 14:00, New York 09:00, Bengaluru 19:30*"
```

`utcOffset` may be fractional (India `5.5`, Nepal `5.75`, Newfoundland `-3.5`). A `*` after a local time means it falls outside that person's working hours.

## CLI

```bash
fair-meeting London:0 "New York:-5" Bengaluru:5.5:10-18 --top 3
# ★ 14:00 UTC  fairness 78  ·  London 14:00, New York 09:00, Bengaluru 19:30*
#   15:00 UTC  fairness 76  ·  ...
```

Each attendee is `Name:utcOffset[:startHour-endHour]`. Flags: `--duration H`, `--top N`, `--viable` (drop dead-of-night slots), `--json`.

## The fairness model

For each candidate UTC hour, every attendee gets a **convenience** score (1.0 mid-workday, tapering off through the edges of the day, ~0 overnight), honoring each person's own working hours and the meeting duration. A slot's fairness is:

```
fairness = 0.55 × average_convenience + 0.45 × worst_convenience
```

The heavy weight on the *worst-off* attendee is the whole point — it picks the time that spreads the inconvenience, instead of one that's perfect for the majority and brutal for one person.

## Development

```bash
npm install && npm test    # 16 tests
npm run build              # tsc, clean
```

## License

MIT
