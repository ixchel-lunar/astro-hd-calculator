import { NextRequest, NextResponse } from 'next/server';
import { getOffsetFromTimezone } from '@/lib/geocode';
import { enforceRateLimit } from '@/lib/ratelimit';
import { parseCoordinates } from '@/lib/coordinates';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  // Same limit as Continuum: 30 requests per minute per IP.
  const limited = enforceRateLimit(req, 'geocode', 30, 60_000);
  if (limited) return limited;

  const { searchParams } = req.nextUrl;
  const city    = searchParams.get('city')    || '';
  const country = searchParams.get('country') || '';
  const date    = searchParams.get('date')    || new Date().toISOString().slice(0, 10);

  if (!city) return NextResponse.json({ error: 'city required' }, { status: 400 });

  // ── 1. Nominatim: city + country → lat/lng ────────────────────────────────
  const query = encodeURIComponent(`${city}, ${country}`);
  const nomUrl = `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1`;

  const nomRes = await fetch(nomUrl, {
    headers: { 'User-Agent': 'continuum-dashboard/1.0' },
  });
  if (!nomRes.ok) return NextResponse.json({ error: 'Geocoding failed' }, { status: 502 });

  const nomData = await nomRes.json();
  if (!nomData || nomData.length === 0) {
    return NextResponse.json({ error: `Location not found: "${city}, ${country}"` }, { status: 404 });
  }

  const { lat, lon, display_name } = nomData[0];
  let latitude: number, longitude: number;
  try {
    ({ latitude, longitude } = parseCoordinates(lat, lon));
  } catch {
    return NextResponse.json({ error: 'Geocoding returned invalid coordinates.' }, { status: 502 });
  }

  // ── 2. timeapi.io: lat/lng → IANA timezone name ──────────────────────────
  let utcOffset = Math.round(longitude / 15); // fallback: longitude estimate
  let timezone  = '';

  try {
    const tzUrl = `https://timeapi.io/api/timezone/coordinate?latitude=${latitude}&longitude=${longitude}`;
    const tzRes = await fetch(tzUrl);
    if (tzRes.ok) {
      const tzData = await tzRes.json();
      timezone = tzData.timeZone || '';
      if (timezone) {
        // Get offset for the actual birth date (handles historical DST correctly)
        utcOffset = getOffsetFromTimezone(timezone, date);
      }
    }
  } catch {
    // fallback to longitude estimate — already set above
  }

  return NextResponse.json({
    latitude:    latitude.toFixed(4),
    longitude:   longitude.toFixed(4),
    utcOffset:   utcOffset.toString(),
    timezone,
    displayName: display_name,
  });
}
