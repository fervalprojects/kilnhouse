const HOUR = 60;
const DAY = 24 * HOUR;
/** India is at UTC+5:30 all year round. */
const KOLKATA_OFFSET = 5.5 * HOUR;

export const address = ["12th Main Road, Indiranagar", "Bengaluru 560038"];
export const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address.join(", "))}`;

type Hours = { open: number; close: number } | null;

const evening: Hours = { open: 17 * HOUR, close: 23 * HOUR };
const late: Hours = { open: 12 * HOUR, close: 25 * HOUR };

/** Minutes after midnight, from Sunday. Closing after 24:00 is early the next day. */
const week: Hours[] = [{ open: 12 * HOUR, close: 23 * HOUR }, null, evening, evening, evening, late, late];
const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const clock = (minutes: number) => {
  const hour = Math.floor(minutes / HOUR) % 24;
  return `${hour % 12 || 12} ${hour < 12 ? "am" : "pm"}`;
};

/** The same week, for people. `days` are the ones each row covers. */
export const timetable = [
  { label: "Mon", days: [1] },
  { label: "Tue – Thu", days: [2, 3, 4] },
  { label: "Fri – Sat", days: [5, 6] },
  { label: "Sun", days: [0] },
].map((row) => {
  const hours = week[row.days[0]];
  return { ...row, hours: hours ? `${clock(hours.open)} – ${clock(hours.close)}` : "Closed" };
});

/** What the sign on the door says. `minute` is counted from 1970, in UTC. `day` is the
 *  one whose hours apply: after midnight on a late night, that's still yesterday. */
export function doorSign(minute: number) {
  const local = minute + KOLKATA_OFFSET;
  const today = (Math.floor(local / DAY) + 4) % 7; // 1 January 1970 was a Thursday
  const now = local % DAY;

  const yesterday = (today + 6) % 7;
  const lastNight = week[yesterday];
  if (lastNight && now + DAY < lastNight.close) {
    return { open: true, day: yesterday, text: `Open now, until ${clock(lastNight.close)}` };
  }
  const hours = week[today];
  if (hours && now >= hours.open && now < hours.close) {
    return { open: true, day: today, text: `Open now, until ${clock(hours.close)}` };
  }
  if (hours && now < hours.open) return { open: false, day: today, text: `Closed, opens at ${clock(hours.open)}` };
  let next = (today + 1) % 7;
  while (!week[next]) next = (next + 1) % 7;
  return { open: false, day: today, text: `Closed, opens ${dayNames[next]} at ${clock(week[next]!.open)}` };
}
