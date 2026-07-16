// Geocode city+country → lat/lng/utcOffset using OpenStreetMap Nominatim + Intl

export interface GeoResult {
  latitude: number;
  longitude: number;
  utcOffset: number;
  displayName: string;
}

// ─── GEOCODE ─────────────────────────────────────────────────────────────────
export async function geocode(city: string, country: string): Promise<GeoResult | null> {
  const query = encodeURIComponent(`${city}, ${country}`);
  const url = `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1`;

  const res = await fetch(url, {
    headers: { 'User-Agent': 'continuum-dashboard/1.0' },
  });

  if (!res.ok) return null;

  const results = await res.json();
  if (!results || results.length === 0) return null;

  const { lat, lon, display_name } = results[0];
  const latitude = parseFloat(lat);
  const longitude = parseFloat(lon);

  const utcOffset = getUtcOffset(latitude, longitude);

  return { latitude, longitude, utcOffset, displayName: display_name };
}

// ─── TIMEZONE OFFSET ─────────────────────────────────────────────────────────
// Uses longitude-based estimation as a fallback (±15° per hour)
// For accuracy, a real timezone database is recommended at deploy time
function getUtcOffset(lat: number, lon: number): number {
  // Rough estimate: 1 hour per 15 degrees of longitude
  return Math.round(lon / 15);
}

// ─── PRECISE TIMEZONE LOOKUP ─────────────────────────────────────────────────
// Call this with a known IANA timezone name to get the current UTC offset
export function getOffsetFromTimezone(timezoneName: string, dateStr: string, timeStr = '12:00'): number {
  try {
    const [hh = '12', mm = '00'] = String(timeStr || '12:00').split(':');
    // The birth time is a LOCAL wall-clock time. Build a "naive" instant by reading it as if it
    // were UTC, then correct: the true UTC instant is (local − offset). Sampling the zone offset
    // only at the naive instant reads the wrong side of a DST transition for e.g. an early-morning
    // birth on a spring-forward date (off by an hour). The offset is piecewise-constant, so one
    // correction pass — re-sample at (naive − offset) — resolves it everywhere except inside the
    // ~1h transition gap itself, which is inherently ambiguous.
    const naiveMs = Date.parse(`${dateStr}T${hh.padStart(2, '0')}:${mm.padStart(2, '0')}:00Z`);
    if (Number.isNaN(naiveMs)) return 0;

    // Zone offset (in hours) at a given UTC instant, or null if it can't be read.
    const offsetAt = (instantMs: number): number | null => {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: timezoneName,
        timeZoneName: 'shortOffset',
      }).formatToParts(new Date(instantMs));
      const tzPart = parts.find(p => p.type === 'timeZoneName')?.value || '';
      // tzPart looks like "GMT-8" or "GMT+5:30"
      const match = tzPart.match(/GMT([+-])(\d+)(?::(\d+))?/);
      if (!match) return null;
      const sign = match[1] === '+' ? 1 : -1;
      const hours = parseInt(match[2], 10);
      const minutes = parseInt(match[3] || '0', 10);
      return sign * (hours + minutes / 60);
    };

    // Pass 1: offset at the naive (local-as-UTC) instant. Pass 2: re-sample at the corrected
    // instant (local − offset) so DST-transition days resolve to the right side.
    const off0 = offsetAt(naiveMs);
    if (off0 === null) return 0;
    const off1 = offsetAt(naiveMs - off0 * 3_600_000);
    return off1 === null ? off0 : off1;
  } catch {
    return 0;
  }
}
