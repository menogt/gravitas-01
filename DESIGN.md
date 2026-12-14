# GRAVITAS-01 Design Direction

## Design Read
Reading this as: real-time 3D gravimetric physics instrument for technical explorers, in a warm-tungsten and deep-obsidian aerospace laboratory style, dial `ENERGY 2 / RHYTHM 2 / MOTION 3`.

## Dial Commitments
- **ENERGY 2**: Restraint in the UI chrome paired with a high-contrast, physically lit 3D gravimetric core as the unmistakable focal point.
- **RHYTHM 2**: Full-bleed 3D chamber canvas paired asymmetrically with a compact, collapsible single-column control drawer and a minimal simulated-output strip.
- **MOTION 3**: Purpose-driven 3D physical choreography (3,200 GPU accretion/repulsion particles, rotating gimbal rings, warped geodesic spacetime membrane, expanding Fresnel shockwaves, and smooth camera damping), paused immediately when `prefers-reduced-motion: reduce` is active or toggled via Pause.

## Visual Decisions & Rationale (R-31)
- **Palette (R-29)**:
  - Core base 1: Deep obsidian chamber void `#05070a` and solid control surface `#0d1117` (eliminates harsh specular competition against the glowing 3D core).
  - Core base 2: Brushed slate surface `#18202c` with `#5b677a` resting borders (`3.30:1` vs `#0d1117`) and `#75849a` hover borders (`4.98:1`), ensuring WCAG 1.4.11 non-text contrast.
  - Neutral inks: `#f1f5f9` (`17.27:1`) and `#b8c4d4` (`10.71:1`) for unmistakable legibility.
  - Deliberate UI accent: Warm tungsten amber `#f59e0b` (hover `#fbbf24`, dark ink `#0b0e14` at `8.99:1`) reserved strictly for primary actions, slider thumbs, active mode marker, and keyboard `:focus-visible` outlines.
  - 3D Physical Polarity Cue: Positive attractive fields heat the core and plasma streams along a blackbody ember-gold-white ramp; negative anti-gravity fields shift only the physical 3D shaders and particle emission toward cryogenic ice `#38bdf8` so polarity is readable directly in the simulation.
- **Typography (R-06)**: Clean geometric system sans (`"Segoe UI", system-ui, sans-serif`) in sentence case for readable controls without sci-fi uppercase screaming; tabular monospace (`"Cascadia Mono", Consolas, monospace`) used solely for live changing numerical readouts so digits never jitter horizontally.
- **Glassmorphism Dose Cap (R-10)**: `backdrop-filter: blur(12px)` is applied exclusively to the floating instrument drawer (1 element) while modal overlays and chips remain solid.
- **Honest Simulated Telemetry (R-17 / R-38)**: Readouts are explicitly labeled `Simulated Model Readouts` and report real simulation quantities (field acceleration in `G`, active particle/probe buffer counts, dimensionless orbital speed `u/s`, and coupling percentage derived directly from active control parameters).
