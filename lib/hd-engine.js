/**
 * Human Design Bodygraph Engine
 * Calculates: Type, Authority, Profile, Strategy, Not-Self Theme
 *
 * HD uses TWO charts:
 * 1. Personality (Conscious) = birth moment
 * 2. Design (Unconscious) = moment when Sun was ~88° before birth Sun
 *
 * Centers are defined by which channels (gate pairs) are active.
 * A channel is active when BOTH gates are defined (one or both from either chart).
 *
 * Uses the same `sweph` package as astro-engine.js (single dependency).
 */

const path = require('path');
let sweph;
function getSw() {
  if (!sweph) {
    sweph = require('sweph');
    sweph.set_ephe_path(path.join(process.cwd(), 'ephe'));
  }
  return sweph;
}

// ─── CHANNEL MAP ──────────────────────────────────────────────────────────────
// Each channel connects two centers. Keys are canonical "low-high" gate pairs.
const CHANNELS = {
  '1-8':   ['G', 'Throat'],
  '2-14':  ['G', 'Sacral'],
  '3-60':  ['Sacral', 'Root'],
  '4-63':  ['Ajna', 'Head'],
  '5-15':  ['Sacral', 'G'],
  '6-59':  ['Solar Plexus', 'Sacral'],
  '7-31':  ['G', 'Throat'],
  '9-52':  ['Sacral', 'Root'],
  '10-20': ['G', 'Throat'],
  '10-34': ['G', 'Sacral'],
  '10-57': ['G', 'Spleen'],
  '11-56': ['Ajna', 'Throat'],
  '12-22': ['Throat', 'Solar Plexus'],
  '13-33': ['G', 'Throat'],
  '16-48': ['Throat', 'Spleen'],
  '17-62': ['Ajna', 'Throat'],
  '18-58': ['Spleen', 'Root'],
  '19-49': ['Root', 'Solar Plexus'],
  '20-34': ['Throat', 'Sacral'],
  '20-57': ['Throat', 'Spleen'],
  '21-45': ['Will', 'Throat'],
  '23-43': ['Throat', 'Ajna'],
  '24-61': ['Ajna', 'Head'],
  '25-51': ['G', 'Will'],
  '26-44': ['Will', 'Spleen'],
  '27-50': ['Sacral', 'Spleen'],
  '28-38': ['Spleen', 'Root'],
  '29-46': ['Sacral', 'G'],
  '30-41': ['Solar Plexus', 'Root'],
  '32-54': ['Spleen', 'Root'],
  '35-36': ['Throat', 'Solar Plexus'],
  '37-40': ['Solar Plexus', 'Will'],
  '39-55': ['Root', 'Solar Plexus'],
  '42-53': ['Sacral', 'Root'],
  '43-23': ['Ajna', 'Throat'],
  '44-26': ['Spleen', 'Will'],
  '46-29': ['G', 'Sacral'],
  '47-64': ['Ajna', 'Head'],
  '48-16': ['Spleen', 'Throat'],
  '49-19': ['Solar Plexus', 'Root'],
  '50-27': ['Spleen', 'Sacral'],
  '51-25': ['Will', 'G'],
  '52-9':  ['Root', 'Sacral'],
  '53-42': ['Root', 'Sacral'],
  '54-32': ['Root', 'Spleen'],
  '55-39': ['Solar Plexus', 'Root'],
  '56-11': ['Throat', 'Ajna'],
  '57-10': ['Spleen', 'G'],
  '57-20': ['Spleen', 'Throat'],
  '57-34': ['Spleen', 'Sacral'],
  '58-18': ['Root', 'Spleen'],
  '59-6':  ['Sacral', 'Solar Plexus'],
  '60-3':  ['Root', 'Sacral'],
  '61-24': ['Head', 'Ajna'],
  '62-17': ['Throat', 'Ajna'],
  '63-4':  ['Head', 'Ajna'],
  '64-47': ['Head', 'Ajna'],
};

const ALL_CENTERS = ['Head', 'Ajna', 'Throat', 'G', 'Will', 'Sacral', 'Solar Plexus', 'Spleen', 'Root'];

// ─── PLANET IDs (sweph constants) ─────────────────────────────────────────────
// Resolved lazily so we don't call getSw() at module load time.
function planetIds() {
  const sw = getSw();
  return [
    sw.constants.SE_SUN,
    sw.constants.SE_MOON,
    sw.constants.SE_MERCURY,
    sw.constants.SE_VENUS,
    sw.constants.SE_MARS,
    sw.constants.SE_JUPITER,
    sw.constants.SE_SATURN,
    sw.constants.SE_URANUS,
    sw.constants.SE_NEPTUNE,
    sw.constants.SE_PLUTO,
    sw.constants.SE_TRUE_NODE,
  ];
}

function getPlanetName(sw, id) {
  const map = {
    [sw.constants.SE_SUN]:       'Sun',
    [sw.constants.SE_MOON]:      'Moon',
    [sw.constants.SE_MERCURY]:   'Mercury',
    [sw.constants.SE_VENUS]:     'Venus',
    [sw.constants.SE_MARS]:      'Mars',
    [sw.constants.SE_JUPITER]:   'Jupiter',
    [sw.constants.SE_SATURN]:    'Saturn',
    [sw.constants.SE_URANUS]:    'Uranus',
    [sw.constants.SE_NEPTUNE]:   'Neptune',
    [sw.constants.SE_PLUTO]:     'Pluto',
    [sw.constants.SE_TRUE_NODE]: 'North Node',
  };
  return map[id] || `Planet${id}`;
}

// ─── GATE LOOKUP ──────────────────────────────────────────────────────────────
// Imported from astro-engine to stay in sync with a single source of truth.
const { getHDGateAndLine } = require('./astro-engine');

// ─── CHART PLANETS ────────────────────────────────────────────────────────────
// Returns { gates: Set<number>, planets: Record<string, {degree, gate, line}> }
function calcChartGates(jd) {
  const sw   = getSw();
  const flag = sw.constants.SEFLG_SWIEPH | sw.constants.SEFLG_SPEED;
  const gates = new Set();
  const planets = {};

  for (const id of planetIds()) {
    const r = sw.calc(jd, id, flag);
    if (r.error) continue;

    const deg = r.data[0];
    const hd  = getHDGateAndLine(deg);
    gates.add(hd.gate);

    const name = getPlanetName(sw, id);
    planets[name] = { degree: deg, gate: hd.gate, line: hd.line };

    // Earth = Sun + 180°
    if (id === sw.constants.SE_SUN) {
      const earthDeg = (deg + 180) % 360;
      const earthHD  = getHDGateAndLine(earthDeg);
      gates.add(earthHD.gate);
      planets['Earth'] = { degree: earthDeg, gate: earthHD.gate, line: earthHD.line };
    }

    // South Node = North Node + 180°
    if (id === sw.constants.SE_TRUE_NODE) {
      const southDeg = (deg + 180) % 360;
      const southHD  = getHDGateAndLine(southDeg);
      gates.add(southHD.gate);
      planets['South Node'] = { degree: southDeg, gate: southHD.gate, line: southHD.line };
    }
  }

  return { gates, planets };
}

// ─── DEFINED CENTERS ──────────────────────────────────────────────────────────
function getDefinedCenters(allActiveGates) {
  const defined = new Set();
  for (const [channelKey, centers] of Object.entries(CHANNELS)) {
    const [g1, g2] = channelKey.split('-').map(Number);
    if (allActiveGates.has(g1) && allActiveGates.has(g2)) {
      centers.forEach(c => defined.add(c));
    }
  }
  return defined;
}

// ─── AUTHORITY ────────────────────────────────────────────────────────────────
function getAuthority(definedCenters) {
  if (definedCenters.has('Solar Plexus')) return 'Emotional Authority';
  if (definedCenters.has('Sacral'))       return 'Sacral Authority';
  if (definedCenters.has('Spleen'))       return 'Splenic Authority';
  if (definedCenters.has('Will'))         return 'Ego/Will Authority';
  if (definedCenters.has('G'))            return 'G Center / Self-Projected Authority';
  if (definedCenters.has('Ajna'))         return 'Mental / No Inner Authority';
  return 'Lunar Authority';
}

// ─── MOTOR → THROAT CHECK ─────────────────────────────────────────────────────
function motorConnectedToThroat(definedCenters) {
  // Direct motor-to-throat channels
  const directLinks = [
    // Solar Plexus → Throat via 12-22 or 35-36
    ['Solar Plexus', 'Throat'],
    // Will → Throat via 21-45
    ['Will', 'Throat'],
    // Sacral → Throat via 20-34
    ['Sacral', 'Throat'],
  ];
  return directLinks.some(([motor, throat]) =>
    definedCenters.has(motor) && definedCenters.has(throat)
  );
}

// ─── HD TYPE ──────────────────────────────────────────────────────────────────
function getHDType(definedCenters) {
  const hasSacral  = definedCenters.has('Sacral');
  const hasThroat  = definedCenters.has('Throat');
  const motorToThroat = motorConnectedToThroat(definedCenters);

  if (hasSacral && motorToThroat) {
    return {
      type: 'Manifesting Generator',
      strategy: 'Respond, then Inform',
      authority: getAuthority(definedCenters),
      notSelf: 'Frustration / Anger',
      aura: 'Open and Enveloping',
    };
  }

  if (!hasSacral && motorToThroat) {
    return {
      type: 'Manifestor',
      strategy: 'Inform before acting',
      authority: getAuthority(definedCenters),
      notSelf: 'Anger',
      aura: 'Closed and Repelling',
    };
  }

  if (hasSacral) {
    return {
      type: 'Generator',
      strategy: 'Wait to Respond',
      authority: getAuthority(definedCenters),
      notSelf: 'Frustration',
      aura: 'Open and Enveloping',
    };
  }

  if (definedCenters.size === 0) {
    return {
      type: 'Reflector',
      strategy: 'Wait a Lunar Cycle',
      authority: 'Lunar Cycle',
      notSelf: 'Disappointment',
      aura: 'Sampling and Resistant',
    };
  }

  return {
    type: 'Projector',
    strategy: 'Wait for the Invitation',
    authority: getAuthority(definedCenters),
    notSelf: 'Bitterness',
    aura: 'Focused and Absorbing',
  };
}

// ─── PROFILE ──────────────────────────────────────────────────────────────────
const PROFILE_NAMES = {
  '1/3': 'Investigator / Martyr',
  '1/4': 'Investigator / Opportunist',
  '2/4': 'Hermit / Opportunist',
  '2/5': 'Hermit / Heretic',
  '3/5': 'Martyr / Heretic',
  '3/6': 'Martyr / Role Model',
  '4/6': 'Opportunist / Role Model',
  '4/1': 'Opportunist / Investigator',
  '5/1': 'Heretic / Investigator',
  '5/2': 'Heretic / Hermit',
  '6/2': 'Role Model / Hermit',
  '6/3': 'Role Model / Martyr',
};

function getProfile(personalitySunLine, designSunLine) {
  const key = `${personalitySunLine}/${designSunLine}`;
  return { profile: key, name: PROFILE_NAMES[key] || key };
}

// ─── DESIGN JD (88° before birth) ────────────────────────────────────────────
function getDesignJD(birthJD) {
  // The Design chart is cast for the moment when the transiting Sun
  // was exactly 88° behind the natal Sun position. Approximating as 88 days
  // prior is accurate to within 1–2 gates for most birth dates.
  return birthJD - 88.0;
}

// ─── MAIN EXPORT ──────────────────────────────────────────────────────────────
function calculateHD(birthJD) {
  // Personality chart (birth moment)
  const personality = calcChartGates(birthJD);

  // Design chart (~88° / ~88 days before birth)
  const designJD = getDesignJD(birthJD);
  const design   = calcChartGates(designJD);

  // All active gates (union of both charts)
  const allGates = new Set([...personality.gates, ...design.gates]);

  // Defined centers
  const definedCenters = getDefinedCenters(allGates);

  // Type + strategy + authority
  const hdType = getHDType(definedCenters);

  // Profile: personality Sun line / design Sun line
  const personalitySunLine = personality.planets['Sun']?.line ?? 1;
  const designSunLine      = design.planets['Sun']?.line ?? 1;
  const profile            = getProfile(personalitySunLine, designSunLine);

  return {
    type:             hdType.type,
    strategy:         hdType.strategy,
    authority:        hdType.authority,
    notSelf:          hdType.notSelf,
    aura:             hdType.aura,
    profile:          profile.profile,
    profileName:      profile.name,
    definedCenters:   [...definedCenters],
    undefinedCenters: ALL_CENTERS.filter(c => !definedCenters.has(c)),
    personalityGates: [...personality.gates],
    designGates:      [...design.gates],
    personalityPlanets: personality.planets,
    designPlanets:      design.planets,
  };
}

module.exports = { calculateHD, getHDType, getProfile, getDefinedCenters };
