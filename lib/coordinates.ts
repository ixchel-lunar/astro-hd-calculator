// Coordinate and birth-moment parsing with range validation, for every input that feeds the
// chart math. parseCoordinates is the same function as Continuum's lib/coordinates.ts: a
// NaN or an out-of-range typo ("1800" longitude) must be an error, not a silently wrong chart.

export class InvalidBirthCoordinatesError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidBirthCoordinatesError';
  }
}

export class InvalidBirthMomentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidBirthMomentError';
  }
}

// Parse + range-validate a lat/lng pair. Accepts strings or numbers: JSON body values and
// geocoder results arrive in different shapes. Throws InvalidBirthCoordinatesError on NaN or
// out-of-range input.
export function parseCoordinates(
  latitude: string | number,
  longitude: string | number,
): { latitude: number; longitude: number } {
  const lat = typeof latitude === 'number' ? latitude : parseFloat(latitude);
  const lng = typeof longitude === 'number' ? longitude : parseFloat(longitude);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new InvalidBirthCoordinatesError(`Latitude out of range: "${latitude}" (expected -90..90).`);
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new InvalidBirthCoordinatesError(`Longitude out of range: "${longitude}" (expected -180..180).`);
  }
  return { latitude: lat, longitude: lng };
}

// The ephe/ files cover 1800-2399; sweph uses the Moshier ephemeris outside that span, which is
// accurate from 3000 BCE to 3000 CE. Dates are read as Gregorian (SE_GREG_CAL), so a date before
// the 1582 calendar reform would be off by up to ten days: the range starts in 1583.
export const MIN_BIRTH_YEAR = 1583;
export const MAX_BIRTH_YEAR = 2999;

// Parse a YYYY-MM-DD date and an HH:MM (or HH:MM:SS) time into numbers, and reject impossible
// values (Feb 30, hour 24) with InvalidBirthMomentError.
export function parseBirthMoment(
  date: unknown,
  time: unknown,
): { year: number; month: number; day: number; hour: number; minute: number } {
  const d = typeof date === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim()) : null;
  if (!d) throw new InvalidBirthMomentError(`Birth date must be YYYY-MM-DD, got "${String(date)}".`);
  const t = typeof time === 'string' ? /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(time.trim()) : null;
  if (!t) throw new InvalidBirthMomentError(`Birth time must be HH:MM, got "${String(time)}".`);

  const [year, month, day] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const [hour, minute]     = [Number(t[1]), Number(t[2])];

  if (year < MIN_BIRTH_YEAR || year > MAX_BIRTH_YEAR) {
    throw new InvalidBirthMomentError(`Birth year must be between ${MIN_BIRTH_YEAR} and ${MAX_BIRTH_YEAR}.`);
  }
  // Date.UTC rolls an impossible day into the next month, so compare the result back.
  const check = new Date(Date.UTC(year, month - 1, day));
  if (month < 1 || month > 12 || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new InvalidBirthMomentError(`"${date}" is not a real calendar date.`);
  }
  if (hour > 23 || minute > 59) {
    throw new InvalidBirthMomentError(`"${time}" is not a real time of day.`);
  }
  return { year, month, day, hour, minute };
}
