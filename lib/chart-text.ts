// Plain-text export of a calculated chart, for copying to the clipboard.
// The shapes mirror the /api/calculate response so the formatter and the UI
// can't drift apart.

export interface PlanetPoint {
  sign:       string;
  degree:     number;
  minute:     number;
  second:     number;
  house:      number;
  hd:         { gate: number | null; line: number | null };
  label:      string;
  formatted:  string;
  retrograde?: boolean;
}

export interface HDPlanet {
  degree: number;
  gate:   number;
  line:   number;
}

export interface CalcResult {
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

export const ASTRO_PLANET_ORDER = [
  'Sun', 'Moon', 'Mercury', 'Venus', 'Mars',
  'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto',
  'Chiron', 'Black Moon Lilith', 'North Node',
];

export const HD_PLANET_ORDER = [
  'Sun', 'Earth', 'Moon', 'North Node', 'South Node',
  'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn',
  'Uranus', 'Neptune', 'Pluto',
];

function fmtOffset(offset: number): string {
  const sign = offset >= 0 ? '+' : '-';
  return `UTC${sign}${Math.abs(offset)}`;
}

// withHouse=false for Ascendant/MC, which the UI also shows house-less.
function fmtPoint(p: PlanetPoint, withHouse = true): string {
  const retro = p.retrograde ? ' (retrograde)' : '';
  const house = withHouse && p.house ? `, House ${p.house}` : '';
  const gate  = p.hd?.gate ? `, HD Gate ${p.hd.gate}.${p.hd.line}` : '';
  return `${p.degree}° ${p.minute}' ${p.sign}${retro}${house}${gate}`;
}

function fmtGates(planets: Record<string, HDPlanet>): string {
  return HD_PLANET_ORDER
    .filter(name => planets[name])
    .map(name => `${name} ${planets[name].gate}.${planets[name].line}`)
    .join(', ');
}

export function formatChartText(result: CalcResult): string {
  const { location, astrology: a, humanDesign: hd } = result;
  const lines: string[] = [];

  lines.push('MY CHART DATA (Astrology + Human Design Calculator)');
  lines.push('');
  lines.push(`Place: ${location.displayName}`);
  lines.push(
    location.timezone
      ? `Timezone: ${location.timezone} (${fmtOffset(location.utcOffset)})`
      : `UTC offset: ${fmtOffset(location.utcOffset)}`
  );
  lines.push(`Chart type: ${a.chartType}`);
  lines.push(`Lunation: ${a.lunation.phaseName} (${a.lunation.phaseDescription})`);
  lines.push('');
  lines.push('LOTS');
  lines.push(`Lot of Fortune: ${fmtPoint(a.fortuna)}`);
  lines.push(`Lot of Spirit: ${fmtPoint(a.spirit)}`);
  lines.push('');
  lines.push('ASTROLOGY');
  for (const name of ASTRO_PLANET_ORDER) {
    const p = a.planets[name];
    if (p) lines.push(`${name}: ${fmtPoint(p)}`);
  }
  lines.push(`Ascendant: ${fmtPoint(a.ascendant, false)}`);
  lines.push(`Midheaven (MC): ${fmtPoint(a.mc, false)}`);
  // Scorpio, Aquarius and Pisces rising have two chart rulers.
  for (const r of a.chartRulers ?? (a.chartRuler ? [a.chartRuler] : [])) {
    lines.push(`Chart ruler (${r.label}): ${fmtPoint(r)}`);
  }
  lines.push('');
  lines.push('HUMAN DESIGN');
  lines.push(`Type: ${hd.type}`);
  lines.push(`Strategy: ${hd.strategy}`);
  lines.push(`Authority: ${hd.authority}`);
  lines.push(`Profile: ${hd.profile} (${hd.profileName})`);
  lines.push(`Not-Self: ${hd.notSelf}`);
  lines.push(`Aura: ${hd.aura}`);
  lines.push(`Defined centers: ${hd.definedCenters.length > 0 ? hd.definedCenters.join(', ') : 'None (Reflector)'}`);
  lines.push(`Undefined centers (active gates, no channel): ${hd.undefinedCenters.length > 0 ? hd.undefinedCenters.join(', ') : 'None'}`);
  if (hd.openCenters) lines.push(`Open centers (no active gates): ${hd.openCenters.length > 0 ? hd.openCenters.join(', ') : 'None'}`);
  lines.push('');
  lines.push('PERSONALITY GATES (conscious, birth moment)');
  lines.push(fmtGates(hd.personalityPlanets));
  lines.push('');
  lines.push('DESIGN GATES (unconscious, Sun 88° before birth)');
  lines.push(fmtGates(hd.designPlanets));

  return lines.join('\n');
}
