const at = (iso: string) => new Date(`${iso}T12:00:00Z`);

export const formatDay = (iso: string) =>
  new Intl.DateTimeFormat("de-AT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(at(iso));

export const formatShortDate = (iso: string) =>
  new Intl.DateTimeFormat("de-AT", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(at(iso));

/** Today's date in Austria as YYYY-MM-DD (matches are local dates). */
export const todayInVienna = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Vienna", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);

export const formatWeekdayDate = (iso: string) =>
  new Intl.DateTimeFormat("de-AT", { weekday: "short", day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(at(iso));

/** "Sa 12.12." — one-line date for compact rows. */
export const formatShortDay = (iso: string) =>
  `${new Intl.DateTimeFormat("de-AT", { weekday: "short", timeZone: "UTC" }).format(at(iso)).replace(".", "")} ${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;

export const formatStand = (isoDateTime: string) =>
  new Intl.DateTimeFormat("de-AT", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Vienna" }).format(new Date(isoDateTime));

/** Typographic minus for negative numbers, explicit plus for positive goal difference. */
export const formatDiff = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

/**
 * nuLiga mixes "KRITZINGER, Maurice" and "Pitter, Noah". Display all-caps surnames in title case so a
 * list reads evenly; mixed-case surnames (e.g. "McDonald") stay as published. Data is not changed.
 */
export const displayName = (name: string) =>
  name.replace(/^[^,]+/, (surname) =>
    surname === surname.toUpperCase() && /\p{Lu}{2}/u.test(surname)
      ? surname.toLowerCase().replace(/(^|[\s\-'])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase())
      : surname);
