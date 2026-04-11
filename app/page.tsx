'use client';

import { useState, FormEvent } from 'react';
import { CityAutocomplete } from '@/components/CityAutocomplete';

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
    sun:        PlanetPoint;
    moon:       PlanetPoint;
    ascendant:  PlanetPoint;
    chartRuler: PlanetPoint | null;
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

// ─── RESULTS ──────────────────────────────────────────────────────────────────

function Results({ result }: { result: CalcResult }) {
  const { location, astrology, humanDesign: hd } = result;

  const personalityOnly = hd.personalityGates.filter(g => !hd.designGates.includes(g)).sort((a, b) => a - b);
  const designOnly      = hd.designGates.filter(g => !hd.personalityGates.includes(g)).sort((a, b) => a - b);
  const both            = hd.personalityGates.filter(g => hd.designGates.includes(g)).sort((a, b) => a - b);

  return (
    <div style={{ marginTop: 48 }}>
      <hr className="divider" />

      {/* Location */}
      <SectionLabel>Location resolved</SectionLabel>
      <Card>
        <Row label="Place"     value={location.displayName} />
        <Row label="Latitude"  value={location.latitude} />
        <Row label="Longitude" value={location.longitude} />
        {location.timezone && <Row label="Timezone" value={location.timezone} />}
        <Row label="UTC offset" value={fmtOffset(location.utcOffset)} />
      </Card>

      {/* Astrology */}
      <SectionLabel>Astrology</SectionLabel>
      <Card>
        <Row label="Sun"       value={fmtDeg(astrology.sun)} />
        <Row label="Moon"      value={fmtDeg(astrology.moon)} />
        <Row label="Ascendant" value={fmtDeg(astrology.ascendant)} />
        {astrology.chartRuler && (
          <Row label="Chart ruler" value={`${astrology.chartRuler.label} — ${fmtDeg(astrology.chartRuler)}`} />
        )}
      </Card>

      {/* Human Design */}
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
      </Card>

      <Card>
        <p style={{ color: 'var(--text-muted)', fontSize: 12, marginBottom: 14 }}>
          Gates are listed by number. Personality = conscious (black); Design = unconscious (red); Both = defined in both charts.
        </p>
        {both.length > 0 && (
          <Row label="Both charts"  value={both.join(', ')} />
        )}
        <Row label="Personality"    value={personalityOnly.length > 0 ? personalityOnly.join(', ') : '—'} />
        <Row label="Design"         value={designOnly.length > 0 ? designOnly.join(', ') : '—'} />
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
