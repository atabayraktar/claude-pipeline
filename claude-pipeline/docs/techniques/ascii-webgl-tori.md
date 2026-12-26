# How donut-studio's "ASCII Tori" works (analysed 2026-12-01; reimplement, do not copy their code)

It is a single self-contained WebGL2 canvas (in an iframe), zero deps. Three GPU passes per frame:
1. SCENE pass: real 3D torus meshes (48x20 segments, tube/ring ~0.52) rendered with a simple lighting shader
   (one key light, Blinn-Phong spec pow ~46, small fill light, fake AO on the inner ring) into a SMALL offscreen
   render target whose size = the character grid (cols x rows), not the screen. Output: R = luminance*coverage, G = coverage.
2. CELL pass: one fragment per character cell reads that texture, lum = R/G, applies gamma (~0.9) and contrast (~1.45),
   and maps it to a glyph index in a ramp (index 0 = empty when coverage < 0.3). Optional edge glyphs | / - \ via Sobel on coverage.
3. FINAL pass: full-res pass that, per pixel, finds its cell, looks up the glyph index and samples a GLYPH ATLAS texture
   (built once per resize by drawing every ramp char with canvas 2D fillText into a strip, uploaded as a texture),
   then mixes background colour and ink colour by the atlas alpha.
Why it looks smooth: tiny cells (5x9 CSS px, scaled by DPR, max DPR 2), bold 700 mono, true 3D shading on the GPU,
fixed-timestep physics with interpolation (smooth motion at any fps), nothing done per-char on the CPU.
Motion: several donuts on a hex lattice drift slowly (≈0.3–1 units/s), spin 0.2–0.5 rad/s, gently bounce, mouse pushes them.
Perf: rAF only while IntersectionObserver says visible and document not hidden; reduced-motion slows motion; webgl2 missing -> no canvas.
Their ramp is a playful word string ("donut___studi0---"); we use our own ramp (e.g. " .:-=+*#%@" or an "ata"-based one).

## For our site
- One fixed full-viewport WebGL2 canvas behind content (pointer-events none), 3–6 tori (maybe one cube) drifting slowly,
  cells ~6x11 px, purple-tinted ink at low alpha so text stays readable; mouse-push optional and subtle.
- Lazy start after load/idle; pause offscreen/hidden; prefers-reduced-motion -> static single frame.
- Remove the old CPU canvas engine (lib/ascii3d.ts) entirely.
