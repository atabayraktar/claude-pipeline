---
name: shopify-conventions
description: Conventions for editing Shopify Online Store 2.0 themes. Use when changing a Shopify theme's UI.
---
- Online Store 2.0: JSON templates, sections with {% schema %}, blocks, and theme settings so the merchant can edit things without code.
- No hardcoded merchant text in Liquid; use schema settings or locales.
- Reuse the theme's existing snippets and CSS variables; add new design tokens in one place (settings_schema or a single CSS variables block).
- Keep section CSS scoped to the section. Avoid !important and avoid editing vendor/minified files.
- Responsive images with the image_url filter and widths; lazy-load below the fold.
- Run `shopify theme check` when available. Never touch live data, orders, or app settings.
- Work on a duplicate/dev theme, never directly on the published theme.
