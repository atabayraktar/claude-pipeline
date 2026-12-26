---
name: nextjs-conventions
description: Conventions for Next.js App Router projects (TypeScript, Tailwind). Use when building or fixing a Next.js site.
---
- App Router. Server Components by default; add "use client" only for state, effects, or browser APIs.
- TypeScript strict. No `any` unless commented why.
- Tailwind with design tokens in tailwind config or CSS variables, taken from .pipeline/design-brief.md. No arbitrary hex values scattered in JSX.
- Fonts via next/font. Images via next/image with width/height or fill+sizes. Load only the font weights that are used, and no italic styles.
- Semantic HTML, one h1 per page, visible focus states, alt text, contrast AA.
- Small components (under ~120 lines). Content in data files, not hardcoded deep in JSX.
- Metadata per page (title, description, Open Graph). Responsive checked at 390px and 1440px.
- Prefer CSS over JS for animation. Respect prefers-reduced-motion.
