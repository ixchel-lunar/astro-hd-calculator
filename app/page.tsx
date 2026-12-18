'use client';

import { useState, FormEvent } from 'react';
import { CityAutocomplete } from '@/components/CityAutocomplete';
import { formatChartText } from '@/lib/chart-text';

// ─── TYPES ────────────────────────────────────────────────────────────────────

interface PlanetPoint {
  sign:       string;
  degree:     number;
  minute:     number;
  second:     number;
  house:      number;
  hd:         { gate: number; line: number };
  label:      string;
  formatted:  string;
  retrograde?: boolean;
}

interface HDPlanet {
  degree: number;
  gate:   number;
  line:   number;
}

interface CalcResult {
  location: {
    displayName: string;
    latitude:    string;
    longitude:   string;
    utcOffset:   number;
    timezone:    string;
  };
  astrology: {
    planets:    Record<string, PlanetPoint>;
    ascendant:  PlanetPoint;
    mc:         PlanetPoint;
    sun:        PlanetPoint;
    moon:       PlanetPoint;
    fortuna:    PlanetPoint;
    spirit:     PlanetPoint;
    lunation:   { phase: string; phaseName: string; phaseDescription: string; angle: string };
    isDay:      boolean;
    chartType:  string;
    chartRuler: PlanetPoint | null;
    /** Two entries for Scorpio, Aquarius and Pisces rising. */
    chartRulers?: PlanetPoint[];
    houseCusps: Array<{ house: number; sign: string; degree: number }>;
  };
  humanDesign: {
    type:               string;
    strategy:           string;
    authority:          string;
    notSelf:            string;
    aura:               string;
    profile:            string;
    profileName:        string;
    definedCenters:     string[];
    undefinedCenters:   string[];
    openCenters?:       string[];
    personalityGates:   number[];
    designGates:        number[];
    personalityPlanets: Record<string, HDPlanet>;
    designPlanets:      Record<string, HDPlanet>;
  };
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────

function fmtDeg(p: PlanetPoint) {
  return `${p.degree}° ${p.minute}' ${p.sign}  (House ${p.house})`;
}

const ASTRO_PLANET_ORDER = [
  'Sun', 'Moon', 'Mercury', 'Venus', 'Mars',
  'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto',
  'Chiron', 'Black Moon Lilith', 'North Node',
];

function fmtOffset(offset: number) {
  const sign = offset >= 0 ? '+' : '−';
  return `UTC${sign}${Math.abs(offset)}`;
}

// ─── SUB-COMPONENTS ───────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <h2 style={{
      fontSize:      12,
      letterSpacing: '0.12em',
      textTransform: 'uppercase',
      color:         'var(--accent)',
      marginBottom:  20,
      marginTop:     32,
    }}>
      {children}
    </h2>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', gap: 12, marginBottom: 10, flexWrap: 'wrap' }}>
      <span style={{ color: 'var(--text-muted)', fontSize: 13, minWidth: 130 }}>{label}</span>
      <span style={{ color: 'var(--text)', fontSize: 14 }}>{value}</span>
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      background:   'var(--surface)',
      border:       '1px solid var(--border)',
      borderRadius: 6,
      padding:      '20px 24px',
      marginBottom: 16,
    }}>
      {children}
    </div>
  );
}

// ─── PLANET TABLE ─────────────────────────────────────────────────────────────

const PLANET_ORDER = [
  'Sun', 'Earth', 'Moon', 'North Node', 'South Node',
  'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn',
  'Uranus', 'Neptune', 'Pluto',
];

function PlanetTable({
  planets,
  label,
  accentColor,
}: {
  planets: Record<string, HDPlanet>;
  label: string;
  accentColor: string;
}) {
  const rows = PLANET_ORDER.filter(name => planets[name]);
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <p style={{ fontSize: 12, letterSpacing: '0.1em', textTransform: 'uppercase', color: accentColor, marginBottom: 12 }}>
        {label}
      </p>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left', color: 'var(--text-muted)', fontWeight: 400, paddingBottom: 6, paddingRight: 12 }}>Planet</th>
            <th style={{ textAlign: 'center', color: 'var(--text-muted)', fontWeight: 400, paddingBottom: 6, paddingRight: 12 }}>Gate</th>
            <th style={{ textAlign: 'center', color: 'var(--text-muted)', fontWeight: 400, paddingBottom: 6 }}>Line</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(name => {
            const p = planets[name];
            return (
              <tr key={name} style={{ borderTop: '1px solid var(--border)' }}>
                <td style={{ padding: '6px 12px 6px 0', color: 'var(--text-label)' }}>{name}</td>
                <td style={{ padding: '6px 12px 6px 0', textAlign: 'center', color: accentColor, fontWeight: 600 }}>{p.gate}</td>
                <td style={{ padding: '6px 0', textAlign: 'center', color: 'var(--text-muted)' }}>.{p.line}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── COPY BUTTON ──────────────────────────────────────────────────────────────

async function copyToClipboard(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Older browsers / non-secure contexts: fall back to a hidden textarea.
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
}

function CopyChartButton({ result }: { result: CalcResult }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await copyToClipboard(formatChartText(result));
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      style={{
        padding: '9px 18px',
        background: copied ? 'var(--surface)' : 'var(--accent)',
        color: copied ? 'var(--text)' : 'var(--bg)',
        border: copied ? '1px solid var(--border)' : '1px solid transparent',
        borderRadius: 4,
        fontSize: 14,
        fontWeight: 600,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
      }}
    >
      {copied ? 'Copied ✓' : 'Copy chart data'}
    </button>
  );
}

// ─── RESULTS ──────────────────────────────────────────────────────────────────

function Results({ result }: { result: CalcResult }) {
  const { location, astrology, humanDesign: hd } = result;

  return (
    <div style={{ marginTop: 48 }}>
      <hr className="divider" />

      {/* Copy chart — one click, plain text, paste anywhere */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
        <p style={{ fontSize: 12, color: 'var(--text-muted)', flex: 1, minWidth: 200 }}>
          Copies the full chart below as plain text, ready to paste anywhere.
        </p>
        <CopyChartButton result={result} />
      </div>

      {/* Location */}
      <SectionLabel>Location resolved</SectionLabel>
      <Card>
        <Row label="Place"      value={location.displayName} />
        <Row label="Latitude"   value={location.latitude} />
        <Row label="Longitude"  value={location.longitude} />
        {location.timezone && <Row label="Timezone"   value={location.timezone} />}
        <Row label="UTC offset" value={fmtOffset(location.utcOffset)} />
      </Card>

      {/* Astrology */}
      <SectionLabel>Astrology</SectionLabel>
      <Card>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'left', color: 'var(--text-muted)', fontWeight: 400, paddingBottom: 8, paddingRight: 16 }}>Planet</th>
              <th style={{ textAlign: 'left', color: 'var(--text-muted)', fontWeight: 400, paddingBottom: 8, paddingRight: 16 }}>Sign</th>
              <th style={{ textAlign: 'left', color: 'var(--text-muted)', fontWeight: 400, paddingBottom: 8, paddingRight: 16 }}>Degree</th>
              <th style={{ textAlign: 'center', color: 'var(--text-muted)', fontWeight: 400, paddingBottom: 8 }}>House</th>
            </tr>
          </thead>
          <tbody>
            {ASTRO_PLANET_ORDER.filter(n => astrology.planets[n]).map(name => {
              const p = astrology.planets[name];
              return (
                <tr key={name} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={{ padding: '7px 16px 7px 0', color: 'var(--text-label)' }}>
                    {name}{p.retrograde ? ' R' : ''}
                  </td>
                  <td style={{ padding: '7px 16px 7px 0', color: 'var(--accent)' }}>{p.sign}</td>
                  <td style={{ padding: '7px 16px 7px 0', color: 'var(--text)' }}>{p.degree}° {p.minute}&apos; {p.second}&quot;</td>
                  <td style={{ padding: '7px 0', textAlign: 'center', color: 'var(--text-muted)' }}>{p.house}</td>
                </tr>
              );
            })}
            {/* Ascendant */}
            <tr style={{ borderTop: '1px solid var(--border)' }}>
              <td style={{ padding: '7px 16px 7px 0', color: 'var(--text-label)' }}>Ascendant</td>
              <td style={{ padding: '7px 16px 7px 0', color: 'var(--accent)' }}>{astrology.ascendant.sign}</td>
              <td style={{ padding: '7px 16px 7px 0', color: 'var(--text)' }}>{astrology.ascendant.degree}° {astrology.ascendant.minute}&apos; {astrology.ascendant.second}&quot;</td>
              <td style={{ padding: '7px 0', textAlign: 'center', color: 'var(--text-muted)' }}>—</td>
            </tr>
            {/* MC */}
            <tr style={{ borderTop: '1px solid var(--border)' }}>
              <td style={{ padding: '7px 16px 7px 0', color: 'var(--text-label)' }}>Midheaven (MC)</td>
              <td style={{ padding: '7px 16px 7px 0', color: 'var(--accent)' }}>{astrology.mc.sign}</td>
              <td style={{ padding: '7px 16px 7px 0', color: 'var(--text)' }}>{astrology.mc.degree}° {astrology.mc.minute}&apos; {astrology.mc.second}&quot;</td>
              <td style={{ padding: '7px 0', textAlign: 'center', color: 'var(--text-muted)' }}>—</td>
            </tr>
            {/* Lot of Fortune */}
            <tr style={{ borderTop: '1px solid var(--border)' }}>
              <td style={{ padding: '7px 16px 7px 0', color: 'var(--text-label)' }}>Lot of Fortune</td>
              <td style={{ padding: '7px 16px 7px 0', color: 'var(--accent)' }}>{astrology.fortuna.sign}</td>
              <td style={{ padding: '7px 16px 7px 0', color: 'var(--text)' }}>{astrology.fortuna.degree}° {astrology.fortuna.minute}&apos; {astrology.fortuna.second}&quot;</td>
              <td style={{ padding: '7px 0', textAlign: 'center', color: 'var(--text-muted)' }}>{astrology.fortuna.house}</td>
            </tr>
            {/* Lot of Spirit */}
            <tr style={{ borderTop: '1px solid var(--border)' }}>
              <td style={{ padding: '7px 16px 7px 0', color: 'var(--text-label)' }}>Lot of Spirit</td>
              <td style={{ padding: '7px 16px 7px 0', color: 'var(--accent)' }}>{astrology.spirit.sign}</td>
              <td style={{ padding: '7px 16px 7px 0', color: 'var(--text)' }}>{astrology.spirit.degree}° {astrology.spirit.minute}&apos; {astrology.spirit.second}&quot;</td>
              <td style={{ padding: '7px 0', textAlign: 'center', color: 'var(--text-muted)' }}>{astrology.spirit.house}</td>
            </tr>
          </tbody>
        </table>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 14 }}>
          {astrology.chartType} · Moon phase: {astrology.lunation.phaseName} ({astrology.lunation.phaseDescription})
        </p>
        {(astrology.chartRulers ?? (astrology.chartRuler ? [astrology.chartRuler] : [])).map(r => (
          <p key={r.label} style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 6 }}>
            Chart ruler ({r.label}): {fmtDeg(r)}
          </p>
        ))}
      </Card>

      {/* Human Design — overview */}
      <SectionLabel>Human Design</SectionLabel>
      <Card>
        <Row label="Type"      value={hd.type} />
        <Row label="Strategy"  value={hd.strategy} />
        <Row label="Authority" value={hd.authority} />
        <Row label="Profile"   value={`${hd.profile} — ${hd.profileName}`} />
        <Row label="Not-Self"  value={hd.notSelf} />
        <Row label="Aura"      value={hd.aura} />
      </Card>

      <Card>
        <Row
          label="Defined centers"
          value={hd.definedCenters.length > 0 ? hd.definedCenters.join(', ') : 'None (Reflector)'}
        />
        <Row
          label="Undefined centers"
          value={hd.undefinedCenters.length > 0 ? hd.undefinedCenters.join(', ') : 'None'}
        />
        {hd.openCenters && (
          <Row
            label="Open centers"
            value={hd.openCenters.length > 0 ? hd.openCenters.join(', ') : 'None'}
          />
        )}
      </Card>

      {/* Planet tables — Personality + Design side by side */}
      <Card>
        <p style={{ color: 'var(--text-muted)', fontSize: 12, marginBottom: 20 }}>
          Personality = conscious (birth moment) · Design = unconscious (Sun 88° before birth)
        </p>
        <div style={{ display: 'flex', gap: 32, flexWrap: 'wrap' }}>
          <PlanetTable planets={hd.personalityPlanets} label="Personality (conscious)" accentColor="var(--accent)" />
          <PlanetTable planets={hd.designPlanets}      label="Design (unconscious)"    accentColor="#c07070" />
        </div>
      </Card>
    </div>
  );
}

// ─── PAGE ─────────────────────────────────────────────────────────────────────

export default function CalculatorPage() {
  const [submitting, setSubmitting] = useState(false);
  const [error,      setError]      = useState('');
  const [result,     setResult]     = useState<CalcResult | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setResult(null);
    setSubmitting(true);

    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));

    try {
      const res = await fetch('/api/calculate', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          date:    data.birthDate,
          time:    data.birthTime,
          city:    data.birthCity,
          state:   data.birthState,
          country: data.birthCountry,
          lat:     data.birthLat,
          lng:     data.birthLng,
        }),
      });

      const json = await res.json();

      if (!res.ok) {
        setError(json.error || 'Something went wrong. Please try again.');
        return;
      }

      setResult(json as CalcResult);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main style={{ paddingTop: 64, paddingBottom: 80, minHeight: '100vh' }}>
      <div className="container">

        <div style={{ marginBottom: 40 }}>
          <h1 style={{ fontSize: 26, marginBottom: 10 }}>Astrology + Human Design Calculator</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14, lineHeight: 1.7 }}>
            Enter a birth date, time, and place to calculate the natal astrology chart
            and Human Design bodygraph. No data is stored.
          </p>
        </div>

        <form onSubmit={handleSubmit}>

          {/* Name */}
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', marginBottom: 6 }}>
              <span style={{ fontSize: 14, color: 'var(--text-label)' }}>Name (optional)</span>
            </label>
            <input type="text" name="name" placeholder="e.g. Alex Smith" />
          </div>

          {/* Date + Time */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
            <div>
              <label style={{ display: 'block', marginBottom: 6 }}>
                <span style={{ fontSize: 14, color: 'var(--text-label)' }}>
                  Birth date <span style={{ color: 'var(--accent)' }}>*</span>
                </span>
              </label>
              <input type="date" name="birthDate" required />
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: 6 }}>
                <span style={{ fontSize: 14, color: 'var(--text-label)' }}>
                  Birth time (24hr) <span style={{ color: 'var(--accent)' }}>*</span>
                </span>
              </label>
              <input type="time" name="birthTime" required placeholder="14:30" />
              <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 5 }}>
                Use your best estimate if unsure. Ascendant changes every ~2 hours.
              </p>
            </div>
          </div>

          {/* City */}
          <CityAutocomplete
            label="Birth city"
            required
            fieldNames={{ city: 'birthCity', state: 'birthState', country: 'birthCountry', lat: 'birthLat', lng: 'birthLng' }}
            style={{ marginBottom: 28 }}
          />

          {error && (
            <p style={{ color: 'var(--danger)', marginBottom: 16, fontSize: 14 }}>{error}</p>
          )}

          <button type="submit" className="btn-primary" disabled={submitting}
            style={{ width: '100%', justifyContent: 'center' }}>
            {submitting ? 'Calculating…' : 'Calculate chart'}
          </button>

        </form>

        {result && <Results result={result} />}

      </div>
    </main>
  );
}
