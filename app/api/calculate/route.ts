import { NextRequest, NextResponse } from 'next/server';
import { getOffsetFromTimezone } from '@/lib/geocode';

export const runtime = 'nodejs';
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { date, time, city, state, country, lat: latParam, lng: lngParam } = body;

  if (!date || !time || !city) {
    return NextResponse.json({ error: 'date, time, and city are required' }, { status: 400 });
  }

  const [year, month, day] = (date as string).split('-').map(Number);
  const [hour, minute]     = (time as string).split(':').map(Number);

  // ── 1. Resolve lat/lng ────────────────────────────────────────────────────
  let latitude:     number;
  let longitude:    number;
  let display_name: string;

  if (latParam && lngParam) {
    latitude     = parseFloat(latParam);
    longitude    = parseFloat(lngParam);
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

    latitude     = parseFloat(nomData[0].lat);
    longitude    = parseFloat(nomData[0].lon);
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

  const chart = calculateChart({
    year, month, day,
    hour, minute, second: 0,
    latitude, longitude, utcOffset,
  });

  // ── 4. Calculate Human Design ─────────────────────────────────────────────
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { calculateHD } = require('@/lib/hd-engine');

  const hd = calculateHD(chart.julianDay);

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
