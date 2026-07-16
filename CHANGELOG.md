# Changelog

All notable changes to this project are documented here.

## [Unreleased]

## [2.0.0] - 2026-07-16

### Added

- **Full planet set is now calculated and shown.** Beyond Sun and Moon, the chart
  now computes Mercury, Venus, Mars, Jupiter, Saturn, Uranus, Neptune, Pluto,
  Chiron, Black Moon Lilith (true/osculating apogee), and the North Node — each
  with its sign, degree, house, retrograde flag, and Human Design gate/line. The
  North Node uses the **true node** (`SE_TRUE_NODE`), matching the Human Design
  engine. Previously only Sun, Moon, and the Ascendant were shown.
- **Lot of Fortune, Lot of Spirit, Moon phase, and Day/Night chart are now shown.**
  The engine already computed these (day/night sect, the Hellenistic Lots, and the
  lunation phase), but the calculator never surfaced them. They now come through the
  API and appear in the astrology section.
- **Midheaven (MC) is now shown.** A dedicated MC point (the 10th-house cusp) with
  its sign, degree, and Human Design gate/line now appears as its own row.
- **Retrograde planets are flagged.** Each planet carries a `retrograde` flag derived
  from its ephemeris speed (negative longitudinal speed = retrograde), and the
  astrology table appends an "R" to any retrograde body.
- **Per-planet Human Design activation tables.** Two side-by-side tables
  (Personality/conscious and Design/unconscious) list the gate and line for each
  body — Sun, Earth, Moon, North Node, South Node, and the planets — including
  bodies absent from the old summary view.
- **Arcsecond precision** in the astrology table (degree° minute′ second″), where the
  previous rows showed only degree and minute.
- **"Copy chart data" button.** One click copies the full result — location, chart type,
  Moon phase, Lots, every astrology placement, and the complete Human Design profile with
  Personality and Design gates — as plain text, ready to paste anywhere.

### Changed

- **Astrology results are now a table** with separate Planet, Sign, Degree, and House
  columns, replacing the old Sun/Moon/Ascendant label rows. The chart ruler moved to
  a caption beneath the table.

### Fixed

- **Planet positions were off by ΔT.** Across both the astrology engine and the Human
  Design engine, positions are now computed with `calc_ut` instead of `calc`. The
  Julian day is Universal Time, but `calc` expects Ephemeris Time, so every position
  was silently shifted by ΔT (~69 seconds). Near a boundary this could change a body's
  degree, sign, house, and HD gate/line — and it brings the astrology and Human Design
  tabs into agreement.
- **Human Design gate wheel had a gap.** Gate 45's upper boundary was corrected from
  82.458° to 82.625°, restoring its full 5.625° width. Positions in that arc previously
  matched no gate and returned nothing; they now resolve to Gate 45.
- **Human Design Type could be misclassified.** The motor-to-Throat check now traverses
  the graph of active channels and requires a real connected path (instead of treating a
  motor and the Throat as connected whenever both were merely defined somewhere), and it
  correctly counts the Root as a motor (it reaches the Throat only indirectly, via the
  Solar Plexus). This fixes split-definition charts — e.g. a Generator mis-read as a
  Manifesting Generator, or a Projector as a Manifestor.
- **Design chart is now cast at the exact 88° solar arc.** The unconscious/Design chart
  previously used a flat 88-day approximation; because the Sun's speed varies, that could
  drift by days and shift lines or even gates. It now solves (via Newton's method) for the
  exact moment the Sun was 88° behind the natal Sun.
- **UTC offset is now correct on DST-change days.** The timezone offset is resolved for the
  true birth *instant* — the local birth time converted to UTC — instead of sampling the zone
  at the wall-clock time read as if it were UTC. Previously a birth in the early-morning hours
  around a spring-forward transition read the wrong side of the change and shifted the whole
  chart by an hour (e.g. Los Angeles, 2021-03-14 03:30 resolved to UTC−8 instead of UTC−7).

### Removed

- **Old aggregated gate-number lists.** The "Both charts / Personality / Design" summary
  rows that listed raw gate numbers were replaced by the new per-planet Personality and
  Design tables, which show each chart's gate and line individually.
