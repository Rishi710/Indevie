// Holiday decorations (garland and snowfall) show only between these dates, India
// time, and switch themselves off afterwards. Change the dates to reuse them next year, or set
// FESTIVE_ENABLED to false to hide everything now.
const FESTIVE_ENABLED = true;
const FESTIVE_START = new Date("2026-12-01T00:00:00+05:30");
const FESTIVE_END = new Date("2027-01-10T23:59:59+05:30");

export function isFestiveSeason(now: Date = new Date()): boolean {
  return FESTIVE_ENABLED && now >= FESTIVE_START && now <= FESTIVE_END;
}
