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
export function getOffsetFromTimezone(timezoneName: string, dateStr: string): number {
  try {
    const date = new Date(dateStr);
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezoneName,
      timeZoneName: 'shortOffset',
    });
    const parts = formatter.formatToParts(date);
    const tzPart = parts.find(p => p.type === 'timeZoneName')?.value || '';
    // tzPart looks like "GMT-8" or "GMT+5:30"
    const match = tzPart.match(/GMT([+-])(\d+)(?::(\d+))?/);
    if (!match) return 0;
    const sign = match[1] === '+' ? 1 : -1;
    const hours = parseInt(match[2], 10);
    const minutes = parseInt(match[3] || '0', 10);
    return sign * (hours + minutes / 60);
  } catch {
    return 0;
  }
}
