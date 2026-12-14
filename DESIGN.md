# Gravitas-01 Design Direction

## Design Read
Reading this as: real-time 3D gravimetric physics instrument for technical explorers, in an aerospace HUD / laboratory optics style (`ui-ux-pro-max` HUD / Sci-Fi FUI), dial `ENERGY 2 / RHYTHM 2 / MOTION 3`.

## Typography (R-06, Fontsource Local WOFF2)
- **Display & Primary Readout**: `Orbitron` (600, 700) for the `Gravitas-01` instrument wordmark and primary `G` acceleration figure, giving crisp aerospace hardware geometry.
- **Interface & Controls**: `Exo 2` (400, 500, 600, 700) for all buttons, tabs, presets, slider labels, and documentation copy.
- **Telemetry & Calibration**: `Roboto Mono` (400, 500, 600) with `tabular-nums` for live numerical readouts and fader values so digits never jitter horizontally.

## Palette & Contrast (R-25, R-29)
- **Chamber Void & Surfaces**: `#05070a` (3D background), `#0d1117` (instrument console), `#171f2b` (interactive control fill), `#212c3d` (hover).
- **Accessible Borders (WCAG 1.4.11 >= 3:1)**: `#5b677a` resting border (`3.30:1` vs `#0d1117`), `#75849a` hover border (`4.98:1`), `#fbbf24` focus ring (`9.81:1`).
- **Inks**: `#f1f5f9` primary (`17.27:1`), `#b8c4d4` secondary (`10.71:1`).
- **Deliberate Accent**: Warm tungsten amber `#f59e0b` (bright `#fbbf24`, dark CTA ink `#0b0e14` at `8.99:1`) reserved for primary CTAs, active fader fill, active mode markers, and keyboard focus outlines. Negative anti-gravity polarity shifts only within the 3D WebGL field shaders (`#38bdf8`).

## Layout & Craft (R-05, R-10, R-17)
- Full-bleed `100dvh` 3D viewport on desktop with floating top-left reticle lockup, floating top-right viewport toolbar, bottom-left asymmetric telemetry strip, and one frosted right-side tabbed console (`backdrop-filter: blur(14px)` on 1 element only).
- Clean two-breakpoint responsive reflow at `<=1080px` (tablet) and `<=680px` (mobile) with `>=44px` touch targets and zero horizontal overflow.
- All numeric telemetry is explicitly labeled `Simulated model readouts`.
