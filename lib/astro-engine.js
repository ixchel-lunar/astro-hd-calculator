const path = require('path');
let sweph;
function getSw() {
  if (!sweph) { sweph = require('sweph'); sweph.set_ephe_path(path.join(process.cwd(), 'ephe')); }
  return sweph;
}

// HD gate lookup — exact degree boundaries from authoritative reference
const GATE_BOUNDARIES = [
  [25,358.25,3.875],[17,3.875,9.5],[21,9.5,15.125],[51,15.125,20.75],[42,20.75,26.375],[3,26.375,32.0],
  [27,32.0,37.625],[24,37.625,43.25],[2,43.25,48.875],[23,48.875,54.5],[8,54.5,60.125],
  [20,60.125,65.75],[16,65.75,71.375],[35,71.375,77.0],[45,77.0,82.625],[12,82.625,88.25],[15,88.25,93.875],
  [52,93.875,99.5],[39,99.5,105.125],[53,105.125,110.75],[62,110.75,116.375],[56,116.375,122.0],
  [31,122.0,127.625],[33,127.625,133.25],[7,133.25,138.875],[4,138.875,144.5],[29,144.5,150.125],
  [59,150.125,155.75],[40,155.75,161.375],[64,161.375,167.0],[47,167.0,172.625],[6,172.625,178.25],[46,178.25,183.875],
  [18,183.875,189.5],[48,189.5,195.125],[57,195.125,200.75],[32,200.75,206.375],[50,206.375,212.0],
  [28,212.0,217.625],[44,217.625,223.25],[1,223.25,228.875],[43,228.875,234.5],[14,234.5,240.125],
  [34,240.125,245.75],[9,245.75,251.375],[5,251.375,257.0],[26,257.0,262.625],[11,262.625,268.25],[10,268.25,273.875],
  [58,273.875,279.5],[38,279.5,285.125],[54,285.125,290.75],[61,290.75,296.375],[60,296.375,302.0],
  [41,302.0,307.625],[19,307.625,313.25],[13,313.25,318.875],[49,318.875,324.5],[30,324.5,330.125],
  [55,330.125,335.75],[37,335.75,341.375],[63,341.375,347.0],[22,347.0,352.625],[36,352.625,358.25],
];

function getHDGateAndLine(deg) {
  const d = ((deg % 360) + 360) % 360;
  for (const [gate, start, end] of GATE_BOUNDARIES) {
    const s = ((start % 360) + 360) % 360;
    const e = ((end   % 360) + 360) % 360;
    const inGate = s > e ? (d >= s || d < e) : (d >= s && d < e);
    if (inGate) {
      let o = d - s; if (o < 0) o += 360;
      return { gate, line: Math.min(Math.floor(o / 0.9375) + 1, 6) };
    }
  }
  return { gate: null, line: null };
}

const SIGNS = ['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'];

function degreeToSign(fullDegree) {
  const n = ((fullDegree % 360) + 360) % 360;
  const si = Math.floor(n / 30);
  const d2 = n % 30;
  const deg = Math.floor(d2);
  const mf = (d2 - deg) * 60;
  const min = Math.floor(mf);
  const sec = Math.floor((mf - min) * 60);
  return { sign: SIGNS[si], signIndex: si, degree: deg, minute: min, second: sec, fullDegree: n, formatted: `${deg}° ${min}' ${sec}" ${SIGNS[si]}` };
}

function dateTimeToJD(y, mo, d, h, mi, s, utc) {
  const sw = getSw();
  return sw.julday(y, mo, d, h - utc + mi / 60 + (s || 0) / 3600, sw.constants.SE_GREG_CAL);
}

// Lots — sect-based (Hellenistic / Astro-seek standard)
// Day chart  (Sun above horizon): Fortuna = ASC + Moon - Sun | Spirit = ASC + Sun - Moon
// Night chart (Sun below horizon): formulas flip
function calcLots(asc, sun, moon, isDay) {
  const n = d => ((d % 360) + 360) % 360;
  return isDay
    ? { fortuna: n(asc + moon - sun), spirit: n(asc + sun  - moon) }
    : { fortuna: n(asc + sun  - moon), spirit: n(asc + moon - sun) };
}

function getLunationPhase(sun, moon) {
  const a = ((moon - sun) % 360 + 360) % 360;
  let phase, phaseName, phaseDescription;
  if      (a < 45)  { phase='New Moon';     phaseName='New Moon';           phaseDescription='Seed'; }
  else if (a < 90)  { phase='Crescent';      phaseName='Crescent Moon';      phaseDescription='Push'; }
  else if (a < 135) { phase='First Quarter'; phaseName='First Quarter Moon'; phaseDescription='Breakthrough'; }
  else if (a < 180) { phase='Gibbous';       phaseName='Gibbous Moon';       phaseDescription='Refinement'; }
  else if (a < 225) { phase='Full Moon';     phaseName='Full Moon';          phaseDescription='Illumination'; }
  else if (a < 270) { phase='Disseminating'; phaseName='Disseminating Moon'; phaseDescription='Sharing'; }
  else if (a < 315) { phase='Last Quarter';  phaseName='Last Quarter Moon';  phaseDescription='Reorientation'; }
  else              { phase='Balsamic';      phaseName='Balsamic Moon';      phaseDescription='Release + Vision'; }
  return { phase, phaseName, phaseDescription, angle: a.toFixed(2) };
}

function getHouseNumber(pd, cusps) {
  const deg = ((pd % 360) + 360) % 360;
  for (let i = 0; i < 12; i++) {
    const s = ((cusps[i]           % 360) + 360) % 360;
    const e = ((cusps[(i + 1) % 12] % 360) + 360) % 360;
    if (s <= e) { if (deg >= s && deg < e) return i + 1; }
    else        { if (deg >= s || deg < e) return i + 1; }
  }
  return 1;
}

// ASC sign to chart ruler(s): [planet name, sweph body ID]. Scorpio, Aquarius and Pisces have two
// rulers each, the traditional one first: Mars and Pluto, Saturn and Uranus, Jupiter and Neptune
// (same table as Continuum's astro-engine.js). Scorpio was once 6 (Saturn) alone, so a Scorpio
// rising chart printed Saturn's position as its ruler.
const CHART_RULERS = {
  Aries: [['Mars', 4]], Taurus: [['Venus', 3]], Gemini: [['Mercury', 2]], Cancer: [['Moon', 1]],
  Leo: [['Sun', 0]], Virgo: [['Mercury', 2]], Libra: [['Venus', 3]], Scorpio: [['Mars', 4], ['Pluto', 9]],
  Sagittarius: [['Jupiter', 5]], Capricorn: [['Saturn', 6]],
  Aquarius: [['Saturn', 6], ['Uranus', 7]], Pisces: [['Jupiter', 5], ['Neptune', 8]],
};
// Planet body IDs and display names (sweph constants)
// SE_CHIRON = 15, SE_OSCU_APOG = 13 (True/Osculating Black Moon Lilith)
const PLANET_BODIES = [
  { id: 0,  name: 'Sun' },
  { id: 1,  name: 'Moon' },
  { id: 2,  name: 'Mercury' },
  { id: 3,  name: 'Venus' },
  { id: 4,  name: 'Mars' },
  { id: 5,  name: 'Jupiter' },
  { id: 6,  name: 'Saturn' },
  { id: 7,  name: 'Uranus' },
  { id: 8,  name: 'Neptune' },
  { id: 9,  name: 'Pluto' },
  { id: 15, name: 'Chiron' },
  { id: 13, name: 'Black Moon Lilith' }, // SE_OSCU_APOG (true/osculating)
  { id: 11, name: 'North Node' }, // SE_TRUE_NODE — matches hd-engine.js; 10 is SE_MEAN_NODE
];

function calculateChart(b) {
  const sw = getSw();
  const { year, month, day, hour, minute, second = 0, latitude, longitude, utcOffset } = b;
  const jd   = dateTimeToJD(year, month, day, hour, minute, second, utcOffset);
  const flag = sw.constants.SEFLG_SWIEPH | sw.constants.SEFLG_SPEED;

  const hr = sw.houses(jd, latitude, longitude, 'P');
  if (hr.error) throw new Error(`Houses: ${hr.error}`);
  const cusps  = hr.data.houses;
  const ascDeg = cusps[0];
  const mcDeg  = cusps[9]; // 10th house cusp = Midheaven

  function bp(deg, label) {
    return { ...degreeToSign(deg), house: getHouseNumber(deg, cusps), hd: getHDGateAndLine(deg), label };
  }

  // Calculate all planets
  const planets = {};
  let sunDeg = 0, moonDeg = 0;
  for (const { id, name } of PLANET_BODIES) {
    // jd is a UNIVERSAL-TIME Julian day, so use calc_ut — swe_calc expects Ephemeris Time
    // and was silently off by Delta-T (~1 min → arcminutes of position).
    const r = sw.calc_ut(jd, id, flag);
    // r.error also carries WARNINGS: outside 1800–2399 (the ephe/ files) sweph falls back to the
    // Moshier ephemeris, fills r.data with valid positions and notes the fallback in r.error.
    // Only a negative flag (ERR) means no position, e.g. Chiron with no seas_ file.
    if (r.flag < 0) continue;
    const deg = r.data[0];
    const retrograde = r.data[3] < 0; // negative speed = retrograde
    planets[name] = { ...bp(deg, name), retrograde };
    if (name === 'Sun')  sunDeg  = deg;
    if (name === 'Moon') moonDeg = deg;
  }

  // Sect: Sun above horizon = day chart
  const isDay = ((ascDeg - sunDeg) % 360 + 360) % 360 < 180;
  const { fortuna: fortunaDeg, spirit: spiritDeg } = calcLots(ascDeg, sunDeg, moonDeg, isDay);

  // Chart ruler(s). chartRuler stays the first one, for readers built before Scorpio had two.
  const ascSign = SIGNS[Math.floor(((ascDeg % 360) + 360) % 360 / 30)];
  const chartRulers = [];
  for (const [name, bodyId] of CHART_RULERS[ascSign] || []) {
    const rr = sw.calc_ut(jd, bodyId, flag);
    if (rr.flag >= 0) chartRulers.push({ ...bp(rr.data[0], `${ascSign} Ruler (${name})`), planet: name });
  }
  const chartRuler = chartRulers[0] || null;

  return {
    input: b,
    julianDay: jd,
    isDay,
    chartType: isDay ? 'Day chart' : 'Night chart',
    planets,
    sun:        planets['Sun'],
    moon:       planets['Moon'],
    ascendant:  bp(ascDeg,     'Ascendant'),
    mc:         bp(mcDeg,      'Midheaven'),
    fortuna:    bp(fortunaDeg, 'Lot of Fortune'),
    spirit:     bp(spiritDeg,  'Lot of Spirit'),
    lunation:   getLunationPhase(sunDeg, moonDeg),
    chartRuler,
    chartRulers,
    houseCusps: cusps.map((c, i) => ({ house: i + 1, ...degreeToSign(c) }))
  };
}

module.exports = { CHART_RULERS, calculateChart, getHDGateAndLine, degreeToSign, getLunationPhase };
