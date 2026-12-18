const minute = 60_000;
const hour = 60 * minute;
const day = 24 * hour;

/** Each unit an uptime is said in, largest first. */
const units = [
  { size: day, one: 'day' },
  { size: hour, one: 'hour' },
  { size: minute, one: 'minute' },
] as const;

/**
 * How long something has run since `since` (ISO 8601), at `now`, in its largest whole unit:
 * "3 days", "1 hour". Under a minute is "Less than a minute".
 */
export function uptime(since: string, now: number): string {
  const ran = now - Date.parse(since);
  const unit = units.find(({ size }) => ran >= size);
  if (!unit) {
    return 'Less than a minute';
  }
  const count = Math.floor(ran / unit.size);
  return `${count} ${unit.one}${count === 1 ? '' : 's'}`;
}
