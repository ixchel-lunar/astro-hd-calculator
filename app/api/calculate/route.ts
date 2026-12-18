import { NextRequest, NextResponse } from 'next/server';
import { getOffsetFromTimezone } from '@/lib/geocode';
import { enforceRateLimit } from '@/lib/ratelimit';
import {
  parseCoordinates, parseBirthMoment,
  InvalidBirthCoordinatesError, InvalidBirthMomentError,
} from '@/lib/coordinates';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  // Same limit as Continuum: 10 requests per minute per IP.
  const limited = enforceRateLimit(req, 'calculate', 10, 60_000);
  if (limited) return limited;

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'The request body must be JSON.' }, { status: 400 });
  }
  const { date, time, city, state, country, lat: latParam, lng: lngParam } = body ?? {};

  if (!date || !time || !city) {
    return NextResponse.json({ error: 'date, time, and city are required' }, { status: 400 });
  }

  let year: number, month: number, day: number, hour: number, minute: number;
  try {
    ({ year, month, day, hour, minute } = parseBirthMoment(date, time));
  } catch (err) {
    if (err instanceof InvalidBirthMomentError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    throw err;
  }

  // ── 1. Resolve lat/lng ────────────────────────────────────────────────────
  let latitude:     number;
  let longitude:    number;
  let display_name: string;

  // Test for presence, not truthiness: 0 is a real latitude (equator) and longitude (Greenwich).
  const hasCoords = latParam !== undefined && latParam !== null && latParam !== ''
                 && lngParam !== undefined && lngParam !== null && lngParam !== '';
  if (hasCoords) {
    // Client-supplied coordinates: a typo or garbage value must be a 400, not a wrong chart.
    try {
      ({ latitude, longitude } = parseCoordinates(latParam, lngParam));
    } catch (err) {
      if (err instanceof InvalidBirthCoordinatesError) {
        return NextResponse.json({ error: err.message }, { status: 400 });
      }
      throw err;
    }
    display_name = [city, state, country].filter(Boolean).join(', ');
  } else {
    const q      = encodeURIComponent([city, state, country].filter(Boolean).join(', '));
    const nomUrl = `https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1`;
    const nomRes = await fetch(nomUrl, {
      headers: { 'User-Agent': 'astro-hd-calculator/1.0' },
    });
    if (!nomRes.ok) return NextResponse.json({ error: 'Geocoding failed' }, { status: 502 });

    const nomData = await nomRes.json();
    if (!nomData || nomData.length === 0) {
      return NextResponse.json({ error: `Location not found: "${city}"` }, { status: 404 });
    }

    try {
      ({ latitude, longitude } = parseCoordinates(nomData[0].lat, nomData[0].lon));
    } catch (err) {
      if (err instanceof InvalidBirthCoordinatesError) {
        return NextResponse.json({ error: 'Geocoding returned invalid coordinates.' }, { status: 502 });
      }
      throw err;
    }
    display_name = nomData[0].display_name;
  }

  // ── 2. Timezone → accurate UTC offset ────────────────────────────────────
  let utcOffset = Math.round(longitude / 15); // longitude fallback
  let timezone  = '';

  try {
    const tzUrl = `https://timeapi.io/api/timezone/coordinate?latitude=${latitude}&longitude=${longitude}`;
    const tzRes = await fetch(tzUrl);
    if (tzRes.ok) {
      const tzData = await tzRes.json();
      timezone = tzData.timeZone || '';
      if (timezone) utcOffset = getOffsetFromTimezone(timezone, date, time);
    }
  } catch { /* fallback to longitude estimate */ }

  // ── 3. Calculate astrology chart ──────────────────────────────────────────
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { calculateChart } = require('@/lib/astro-engine');

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { calculateHD } = require('@/lib/hd-engine');

  let chart, hd;
  try {
    chart = calculateChart({
      year, month, day,
      hour, minute, second: 0,
      latitude, longitude, utcOffset,
    });
    // ── 4. Calculate Human Design ───────────────────────────────────────────
    hd = calculateHD(chart.julianDay);
  } catch (err) {
    console.error('Chart calculation failed:', err);
    return NextResponse.json(
      { error: 'The chart could not be calculated for this date and place.' },
      { status: 500 },
    );
  }

  // ── 5. Return combined result ─────────────────────────────────────────────
  return NextResponse.json({
    location: {
      displayName: display_name,
      latitude:    latitude.toFixed(4),
      longitude:   longitude.toFixed(4),
      utcOffset,
      timezone,
    },
    astrology: {
      planets:    chart.planets,
      ascendant:  chart.ascendant,
      mc:         chart.mc,
      sun:        chart.sun,
      moon:       chart.moon,
      fortuna:    chart.fortuna,
      spirit:     chart.spirit,
      lunation:   chart.lunation,
      isDay:      chart.isDay,
      chartType:  chart.chartType,
      chartRuler: chart.chartRuler,
      chartRulers: chart.chartRulers,
      houseCusps: chart.houseCusps,
    },
    humanDesign: hd,
  });
}
