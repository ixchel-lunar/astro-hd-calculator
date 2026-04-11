# Astrology + Human Design Calculator

*Original tool by [Ixchel Lunar](https://github.com/ixchel-lunar)*

If this tool is useful to your research or practice, a small contribution helps keep it maintained and free for everyone.

[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-support%20this%20work-FFDD00?style=flat&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/decolonize_time)

---

A self-contained Next.js app that calculates a natal astrology chart and Human Design bodygraph from birth date, time, and place.

**No API keys required.** All external services (geocoding, timezone, city search) are free and open.

---

## What it calculates

**Astrology** (via Swiss Ephemeris)
- Sun, Moon, Ascendant — sign, degree, minute, house
- Chart ruler (planet ruling the Ascendant sign)
- House cusps (Placidus system)

**Human Design**
- Type, Strategy, Inner Authority
- Profile (e.g. 4/1)
- Defined and undefined centers
- Personality gates (conscious) and Design gates (unconscious, ~88° before birth)
- All planets: Sun, Moon, Earth, Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune, Pluto, North/South Node

---

## Requirements

- Node.js 20.x
- npm 10+

---

## Setup

```bash
git clone <your-repo-url>
cd astro-hd-calculator
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## How it works

1. The user enters name (optional), birth date, birth time, and birth city.
2. The city autocomplete queries [Photon/Komoot](https://photon.komoot.io) (OpenStreetMap data, no key needed).
3. On submit, `/api/calculate` is called:
   - Resolves lat/lng via [Nominatim](https://nominatim.org) if coordinates aren't already known.
   - Resolves the historical UTC offset via [timeapi.io](https://timeapi.io) (falls back to longitude estimate).
   - Runs `lib/astro-engine.js` using the [Swiss Ephemeris](https://www.astro.com/swisseph/) (`sweph` npm package).
   - Runs `lib/hd-engine.js` using the same ephemeris, computing both Personality and Design charts.
4. Results are displayed in the browser. **Nothing is stored.**

---

## Ephemeris files

The `ephe/` directory contains three Swiss Ephemeris data files:

| File | Coverage |
|---|---|
| `seas_18.se1` | Asteroid files |
| `semo_18.se1` | Moon |
| `sepl_18.se1` | Planets |

These are open-source data from [astro.com](https://www.astro.com/swisseph/). They cover dates from roughly 1800–2400 CE. For dates outside that range, download additional files from the Swiss Ephemeris FTP.

---

## Deploying

This app is compatible with [Vercel](https://vercel.com). Because `sweph` is a native Node.js addon, it **requires the Node.js runtime** (not Edge). The `next.config.ts` already sets `serverExternalPackages: ['sweph']` to prevent bundling issues.

On Vercel, set the Node.js version to 20.x in your project settings.

---

## Customizing

- **Theme:** Edit CSS custom properties in `app/globals.css`.
- **Form fields:** Edit `app/page.tsx`.
- **What's returned:** Edit `app/api/calculate/route.ts`.
- **Gate boundaries / channel map:** Edit `lib/hd-engine.js` (all HD logic is self-contained).

---

## License

MIT
