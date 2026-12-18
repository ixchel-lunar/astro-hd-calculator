'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

// ─── TYPES ────────────────────────────────────────────────────────────────────

export interface CityResult {
  name:    string;
  state:   string;
  country: string;
  lat:     number;
  lng:     number;
}

export interface CityAutocompleteProps {
  label?:      string;
  required?:   boolean;
  /** Names for the hidden inputs submitted with the form */
  fieldNames?: {
    city?:    string;
    state?:   string;
    country?: string;
    lat?:     string;
    lng?:     string;
  };
  style?: React.CSSProperties;
  /** Pre-fill the text input (e.g. "Austin, Texas, United States") */
  initialValue?: string;
  /** Callback fired when a city is selected from the dropdown */
  onSelect?: (city: CityResult) => void;
  /** Callback fired as the user types (for saving raw text without dropdown selection) */
  onTextChange?: (text: string) => void;
}

// ─── COMPONENT ────────────────────────────────────────────────────────────────

export function CityAutocomplete({
  label      = 'Birth City',
  required   = false,
  fieldNames = {},
  style,
  initialValue = '',
  onSelect: onSelectProp,
  onTextChange,
}: CityAutocompleteProps) {
  const {
    city:    cityField    = 'city',
    state:   stateField   = 'state',
    country: countryField = 'country',
    lat:     latField     = 'lat',
    lng:     lngField     = 'lng',
  } = fieldNames;

  const [query,    setQuery]    = useState(initialValue);
  const [results,  setResults]  = useState<CityResult[]>([]);
  const [selected, setSelected] = useState<CityResult | null>(null);
  const [open,     setOpen]     = useState(false);
  const [fetching, setFetching] = useState(false);

  const debounceRef  = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);

  // ── Search via Photon (OpenStreetMap) ──────────────────────────────────────
  const search = useCallback(async (q: string) => {
    if (q.length < 2) { setResults([]); setOpen(false); return; }
    setFetching(true);
    try {
      const url =
        `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&layer=city&layer=district`;
      const res  = await fetch(url);
      const json = await res.json() as { features?: unknown[] };

      type PhotonFeature = {
        properties: { name?: string; state?: string; country?: string };
        geometry:   { coordinates: [number, number] };
      };

      const cities: CityResult[] = ((json.features ?? []) as PhotonFeature[]).map(f => ({
        name:    f.properties.name    ?? '',
        state:   f.properties.state   ?? '',
        country: f.properties.country ?? '',
        lat:     f.geometry.coordinates[1],
        lng:     f.geometry.coordinates[0],
      }));

      setResults(cities);
      setOpen(cities.length > 0);
    } catch {
      setResults([]);
    } finally {
      setFetching(false);
    }
  }, []);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setQuery(val);
    setSelected(null);
    onTextChange?.(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(val), 300);
  }

  function handleSelect(city: CityResult) {
    setSelected(city);
    setQuery([city.name, city.state, city.country].filter(Boolean).join(', '));
    setResults([]);
    setOpen(false);
    onSelectProp?.(city);
  }

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const isOpen = open && results.length > 0;

  return (
    <div ref={containerRef} style={{ position: 'relative', ...style }}>

      <label style={{ display: 'block', marginBottom: 6 }}>
        <span style={{ fontSize: 14, color: 'var(--text-label)' }}>
          {label}
          {required && <span style={{ color: 'var(--accent)', marginLeft: 4 }}>*</span>}
        </span>
      </label>

      <input
        type="text"
        value={query}
        onChange={handleChange}
        onFocus={() => results.length > 0 && setOpen(true)}
        placeholder="Start typing a city…"
        autoComplete="off"
        style={{
          background:   'var(--surface)',
          border:       '1px solid var(--border)',
          borderRadius: isOpen ? '4px 4px 0 0' : 4,
          color:        'var(--text)',
          fontSize:     15,
          padding:      '10px 14px',
          width:        '100%',
          outline:      'none',
          boxSizing:    'border-box',
        }}
      />

      {/* Hidden inputs captured by FormData on submit. With no suggestion picked, the typed text
          goes as the city and lat/lng stay empty, so the server geocodes it. */}
      <input type="hidden" name={cityField}    value={selected?.name    ?? query.trim()} />
      <input type="hidden" name={stateField}   value={selected?.state   ?? ''} />
      <input type="hidden" name={countryField} value={selected?.country ?? ''} />
      <input type="hidden" name={latField}     value={selected != null ? String(selected.lat) : ''} />
      <input type="hidden" name={lngField}     value={selected != null ? String(selected.lng) : ''} />

      {isOpen && (
        <ul style={{
          position:     'absolute',
          top:          '100%',
          left:         0,
          right:        0,
          margin:       0,
          padding:      0,
          listStyle:    'none',
          background:   'var(--surface)',
          border:       '1px solid var(--border)',
          borderTop:    'none',
          borderRadius: '0 0 4px 4px',
          zIndex:       300,
          maxHeight:    260,
          overflowY:    'auto',
        }}>
          {results.map((city, i) => (
            <li key={i}>
              <button
                type="button"
                onMouseDown={() => handleSelect(city)}
                style={{
                  display:      'block',
                  width:        '100%',
                  textAlign:    'left',
                  padding:      '10px 14px',
                  background:   'transparent',
                  border:       'none',
                  borderBottom: i < results.length - 1 ? '1px solid var(--border)' : 'none',
                  color:        'var(--text)',
                  fontSize:     14,
                  cursor:       'pointer',
                }}
                onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)')}
                onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
              >
                <span>{city.name}</span>
                {(city.state || city.country) && (
                  <span style={{ color: 'var(--text-muted)', marginLeft: 8, fontSize: 13 }}>
                    {[city.state, city.country].filter(Boolean).join(', ')}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {fetching && (
        <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 5 }}>Searching…</p>
      )}
    </div>
  );
}
