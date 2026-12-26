// Deterministic visual checks (no LLM). Called by qa.mjs per page per viewport with a Playwright page.
// Returns [{ level: 'FAIL'|'WARN', check, msg }]: overflow, spilling icons, missing/broken imagery, empty gaps,
// narrow header/footer on wide screens, un-animated toggles, small touch targets, clipped text, hero clutter, duplicate CTAs.

export async function autoScroll(page) {
  // Warm-up before ANY check/screenshot: force lazy imgs eager, scroll the whole page in ~400px steps
  // (lazy images load, IntersectionObserver reveals fire), force reveals visible (Reveal uses data-in="false"),
  // wait for imgs + networkidle, return to top and let hero animations settle.
  const forceReveals = () => document.querySelectorAll('[data-in="false"]').forEach((e) => { e.dataset.in = 'true'; });
  const eager = () => document.querySelectorAll('img[loading="lazy"]').forEach((im) => { im.loading = 'eager'; });
  await page.evaluate(eager);
  await page.evaluate(async () => {
    const h = () => Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
    for (let y = 0; y < h() && y < 40000; y += 400) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
    scrollTo(0, h()); await new Promise((r) => setTimeout(r, 300));
  });
  await page.evaluate(forceReveals);
  await page.evaluate(eager);
  await page.evaluate(async () => {
    const imgs = [...document.images];
    await Promise.race([
      Promise.all(imgs.map((im) => (im.complete ? 0 : new Promise((r) => { im.addEventListener('load', r, { once: true }); im.addEventListener('error', r, { once: true }); })))),
      new Promise((r) => setTimeout(r, 8000)),
    ]);
    await Promise.all(imgs.map((im) => (im.decode ? im.decode().catch(() => {}) : 0)));
  });
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.evaluate(forceReveals);
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(1500);
}

export async function runVisualChecks(page, { vw, vh }) {
  return page.evaluate(async ({ vw, vh }) => {
    const out = [];
    const add = (level, check, msg) => out.push({ level, check, msg });
    const cs = (el) => getComputedStyle(el);
    const sel = (el) => {
      if (!el || !el.tagName) return '?';
      let s = el.tagName.toLowerCase();
      if (el.id) return s + '#' + el.id;
      const cls = (el.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 2);
      if (cls.length) s += '.' + cls.join('.');
      const label = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
      return label ? `${s} "${label}"` : s;
    };
    const visible = (el) => {
      for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
        const s = cs(n);
        if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) < 0.05) return false;
      }
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };
    const srOnly = (el) => { const r = el.getBoundingClientRect(); const s = cs(el); return r.width <= 2 || r.height <= 2 || (s.position === 'absolute' && s.clip && s.clip !== 'auto'); };
    const sy = scrollY;
    const docRect = (el) => { const r = el.getBoundingClientRect(); return { top: r.top + sy, bottom: r.bottom + sy, width: r.width, height: r.height }; };
    const inChrome = (el) => !!el.closest('header, nav, footer, [role=banner], [role=contentinfo], [role=navigation]');
    const main = document.querySelector('main') || document.body;

    // (a) horizontal page overflow
    const sw = document.documentElement.scrollWidth;
    if (sw > vw + 1) {
      const culprits = [];
      for (const el of document.body.querySelectorAll('*')) {
        if (culprits.length >= 3) break;
        const r = el.getBoundingClientRect();
        if (r.right > vw + 1 && r.width > 0 && visible(el) && !(el.parentElement && el.parentElement.getBoundingClientRect().right > vw + 1)) culprits.push(sel(el));
      }
      add('FAIL', 'overflow-x', `page is ${sw}px wide at ${vw}px viewport (horizontal scroll); widest: ${culprits.join(', ') || 'unknown'}`);
    }

    // (b) children spilling out of small interactive / pill / rounded containers
    const boxes = document.querySelectorAll('button, a, label, summary, [role=button], [role=switch], [role=tab], [role=checkbox], [class*="toggle" i], [class*="switch" i], [class*="pill" i], [class*="chip" i], [class*="badge" i], [class*="icon" i]');
    let spill = 0;
    for (const box of boxes) {
      if (spill >= 6) break;
      const br = box.getBoundingClientRect();
      if (br.width < 8 || br.height < 8 || br.width > 320 || br.height > 120 || !visible(box)) continue;
      const s = cs(box);
      const clipped = /hidden|clip/.test(s.overflow + s.overflowX + s.overflowY);
      for (const ch of box.querySelectorAll('svg, img, i, span, div, [class*="icon" i], [class*="thumb" i], [class*="knob" i]')) {
        if (!visible(ch) || srOnly(ch)) continue;
        const cr = ch.getBoundingClientRect();
        const over = Math.max(br.left - cr.left, cr.right - br.right, br.top - cr.top, cr.bottom - br.bottom);
        if (over > 1.5) {
          add(clipped ? 'WARN' : 'FAIL', 'spill', `${sel(ch)} exceeds its container ${sel(box)} by ${Math.round(over)}px${clipped ? ' (clipped/cut off)' : ' (spills out)'}`);
          spill++; break;
        }
      }
    }

    // (c) imagery: loaded, broken, empty gaps, sparse sections
    const imgs = [...main.querySelectorAll('img')];
    const loaded = imgs.filter((i) => i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().width >= 40);
    const broken = imgs.filter((i) => i.complete && i.naturalWidth === 0 && (i.currentSrc || i.getAttribute('src')));
    for (const b of broken.slice(0, 4)) add('FAIL', 'img-broken', `broken image ${(b.currentSrc || b.getAttribute('src') || '').slice(0, 90)}`);
    const bgEls = [];
    let scanned = 0;
    for (const el of main.querySelectorAll('*')) {
      if (++scanned > 4000) break;
      const bi = cs(el).backgroundImage;
      if (bi && bi.includes('url(') && el.getBoundingClientRect().width >= 80) bgEls.push(el);
    }
    const media = main.querySelectorAll('video, picture, canvas').length;
    if (loaded.length + bgEls.length + media === 0) add('FAIL', 'no-imagery', 'page main content has zero loaded images (img/background/video); add real stock or client photos');

    const blocks = [];
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let t = walker.nextNode(), k = 0; t && k < 6000; t = walker.nextNode(), k++) {
      if (!t.textContent.trim() || !t.parentElement || !visible(t.parentElement)) continue;
      const range = document.createRange(); range.selectNodeContents(t);
      const r = range.getBoundingClientRect();
      if (r.height > 0 && r.width > 0) blocks.push([r.top + sy, r.bottom + sy]);
    }
    for (const el of [...main.querySelectorAll('img, svg, video, canvas, iframe, input, textarea, select, button, picture'), ...bgEls]) {
      if (el.tagName.toLowerCase() !== 'svg' && el.closest('svg')) continue;
      if (!visible(el)) continue;
      const r = docRect(el);
      if (r.width >= 24 && r.height >= 24) blocks.push([r.top, r.bottom]);
    }
    // Cards / boxes with a visible background or border are content too (placeholder tiles, framed logos); full-width section wrappers are not.
    for (const el of main.querySelectorAll('li, article, div, a, figure')) {
      if (!visible(el)) continue;
      const r = docRect(el);
      if (r.width < 80 || r.height < 60 || r.height > 1000 || r.width >= vw * 0.98) continue;
      const st = cs(el);
      const bg = st.backgroundColor, hasBg = bg && bg !== 'transparent' && !/rgba(.*,s*0)$/.test(bg);
      const hasGrad = st.backgroundImage && st.backgroundImage !== 'none' && /gradient/.test(st.backgroundImage);
      const hasBorder = ['Top', 'Right', 'Bottom', 'Left'].some((d) => parseFloat(st['border' + d + 'Width']) > 0 && st['border' + d + 'Style'] !== 'none');
      if (hasBg || hasGrad || hasBorder) blocks.push([r.top, r.bottom]);
    }
    blocks.sort((x, y) => x[0] - y[0]);
    const merged = [];
    for (const b of blocks) { const m = merged[merged.length - 1]; if (m && b[0] <= m[1]) m[1] = Math.max(m[1], b[1]); else merged.push([...b]); }
    let gaps = 0;
    for (let i = 1; i < merged.length && gaps < 4; i++) {
      const g = merged[i][0] - merged[i - 1][1];
      if (g > 240) { add('WARN', 'empty-gap', `${Math.round(g)}px empty vertical gap at y=${Math.round(merged[i - 1][1])}..${Math.round(merged[i][0])}`); gaps++; }
    }
    const sections = [...new Set(main.querySelectorAll(':scope > *, section'))].filter((s) => s.getBoundingClientRect().height > 600);
    let sparse = 0;
    for (const s of sections) {
      if (sparse >= 3) break;
      const r = docRect(s);
      let covered = 0;
      for (const [a, b] of merged) covered += Math.max(0, Math.min(b, r.bottom) - Math.max(a, r.top));
      const ratio = covered / r.height;
      if (ratio < 0.15) { add('WARN', 'sparse-section', `${sel(s)} is ${Math.round(r.height)}px tall but only ${Math.round(ratio * 100)}% has content`); sparse++; }
    }

    // (c2) footer must reach the viewport bottom even on short pages (no empty band under the footer)
    {
      const ft = document.querySelector('footer');
      if (ft) {
        const fr = ft.getBoundingClientRect();
        const docH = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
        const bottom = fr.bottom + (window.scrollY || 0);
        if (docH <= vh + 2 && bottom < vh - 2) add('FAIL', 'footer-not-at-bottom', `footer ends at ${Math.round(bottom)}px but the viewport is ${vh}px tall (page short: footer must be pushed to the bottom)`);
        else if (docH - bottom > 8) add('WARN', 'space-below-footer', `${Math.round(docH - bottom)}px of empty space below the footer`);
      }
    }

    // (d) header / footer / main width on large screens
    if (vw >= 1920) {
      const span = (root) => {
        let l = Infinity, r = -Infinity;
        for (const el of root.querySelectorAll('a, button, img, svg, p, span, h1, h2, h3, h4, li, input, select')) {
          if (el.tagName.toLowerCase() !== 'svg' && el.closest('svg')) continue;
          if (!visible(el) || srOnly(el)) continue;
          const b = el.getBoundingClientRect();
          l = Math.min(l, b.left); r = Math.max(r, b.right);
        }
        return r > l ? r - l : 0;
      };
      for (const [name, el] of [['header', document.querySelector('header, [role=banner]')], ['footer', document.querySelector('footer, [role=contentinfo]')]]) {
        if (!el) continue;
        const w = span(el), pct = w / vw;
        if (w && pct < 0.7) add('FAIL', 'narrow-chrome', `${name} content spans ${Math.round(pct * 100)}% of ${vw}px (needs >= 85%: fluid wide container)`);
        else if (w && pct < 0.85) add('WARN', 'narrow-chrome', `${name} content spans ${Math.round(pct * 100)}% of ${vw}px (target >= 85%)`);
      }
      const mw = span(main) / vw;
      if (mw && mw < 0.6) add('WARN', 'narrow-main', `main content spans only ${Math.round(mw * 100)}% of ${vw}px; layout sits in a narrow column (max-width only for text measure)`);
    }

    // (e) expanding UI without animation (best effort, static CSS inspection)
    const animated = (el) => {
      if (!el) return false;
      const s = cs(el);
      const tr = s.transitionProperty !== 'none' && s.transitionDuration.split(',').some((d) => parseFloat(d) > 0);
      return tr || (s.animationName && s.animationName !== 'none') || (s.interpolateSize && s.interpolateSize !== 'numeric-only');
    };
    const anyAnimated = (el) => !!el && (animated(el) || [...el.children].slice(0, 3).some(animated) || animated(el.parentElement));
    let noAnim = 0;
    for (const d of document.querySelectorAll('details')) {
      if (noAnim >= 4) break;
      const content = [...d.children].find((c) => c.tagName !== 'SUMMARY');
      let pseudo = false;
      try { pseudo = parseFloat(getComputedStyle(d, '::details-content').transitionDuration) > 0; } catch {}
      if (!pseudo && !anyAnimated(d) && !anyAnimated(content)) { add('WARN', 'no-animation', `<details> ${sel(d.querySelector('summary') || d)} opens/closes instantly (no transition/animation)`); noAnim++; }
    }
    for (const t of document.querySelectorAll('[aria-expanded]')) {
      if (noAnim >= 6) break;
      if (!visible(t)) continue;
      const id = t.getAttribute('aria-controls');
      const panel = id ? document.getElementById(id) : t.nextElementSibling;
      if (id && !panel) { add('WARN', 'no-animation', `${sel(t)} controls #${id} which is not in the DOM when closed (mount/unmount = no open/close animation)`); noAnim++; continue; }
      if (panel && !anyAnimated(panel)) { add('WARN', 'no-animation', `${sel(t)} toggles ${sel(panel)} with no transition/animation CSS`); noAnim++; }
    }
    for (const d of document.querySelectorAll('dialog')) {
      if (noAnim >= 7) break;
      if (!animated(d)) { add('WARN', 'no-animation', `<dialog> ${sel(d)} has no transition/animation`); noAnim++; }
    }

    // (f) touch targets on mobile
    if (vw <= 600) {
      const small = [];
      for (const el of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, summary, [role=button], [role=switch], [role=tab]')) {
        if (!visible(el) || srOnly(el)) continue;
        const par = el.parentElement;
        if (el.tagName === 'A' && cs(el).display === 'inline' && par && /^(P|LI|SPAN|SMALL)$/.test(par.tagName) && par.textContent.trim().length > el.textContent.trim().length + 10) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 40 || r.height < 40) small.push(`${sel(el)} ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      if (small.length) add('WARN', 'touch-target', `${small.length} tap targets under 40px, e.g. ${small.slice(0, 4).join('; ')}`);
    }

    // (g) clipped text
    let clip = 0;
    for (const el of document.body.querySelectorAll('h1, h2, h3, h4, p, a, button, span, li, label, div')) {
      if (clip >= 4) break;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const s = cs(el);
      if (!/hidden|clip/.test(s.overflowX + s.overflowY) || srOnly(el) || !visible(el)) continue;
      if (s.webkitLineClamp && s.webkitLineClamp !== 'none') continue;
      const xCut = el.scrollWidth > el.clientWidth + 1;
      const yCut = /hidden|clip/.test(s.overflowY) && el.clientHeight > 0 && el.scrollHeight > el.clientHeight + 2;
      if (xCut || yCut) { add('WARN', 'text-clipped', `${sel(el)} text is cut off (${xCut ? 'width' : 'height'}${s.textOverflow === 'ellipsis' ? ', ellipsis' : ''})`); clip++; }
    }

    // (h) hero clutter and duplicated CTA in the first viewport
    const firstView = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < vh && visible(el); };
    const heroText = [];
    for (const el of main.querySelectorAll('h1, h2, h3, p, span, li, div, small, a, address, time')) {
      if (inChrome(el) || !firstView(el)) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim();
      if (own) heroText.push(own);
    }
    const pats = [
      ['address', /\b(cad(desi)?\.?|caddesi|sok(ak)?\.?|mah(allesi)?\.?|bulvar[ıi]|blv\.|no\s*[:.]\s*\d|street|avenue|ave\.|road|suite|kat\s*\d)(?=\s|$|[.,:])/i],
      ['open-status', /(şu an açık|su an acik|şimdi açık|simdi acik|bugün açık|bugun acik|şu an kapalı|su an kapali|open now|now open|open today|closed now)/i],
      ['hours', /\b\d{1,2}[:.]\d{2}\s*[-–]\s*\d{1,2}[:.]\d{2}\b/],
      ['rating-badge', /(★|⭐|\b[45][.,]\d\s*\/\s*5\b|google'?(da|de)?\s*\d|\d+\+?\s*(yıl|yil|years?)\s*(deneyim|experience))/i],
    ];
    const hits = new Set();
    for (const text of heroText) for (const [k, re] of pats) if (re.test(text)) hits.add(`${k}: "${text.slice(0, 40)}"`);
    let chips = 0;
    for (const el of main.querySelectorAll('span, div, p, small, li')) {
      if (chips >= 2 || inChrome(el) || el.closest('a, button') || !firstView(el)) continue;
      const r = el.getBoundingClientRect(), s = cs(el), txt = el.textContent.trim();
      const rad = parseFloat(s.borderTopLeftRadius) || 0;
      const filled = !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor) || parseFloat(s.borderTopWidth) > 0;
      if (r.height >= 16 && r.height <= 44 && txt && txt.length <= 40 && rad >= r.height / 2 - 1 && filled) { hits.add(`badge/chip: "${txt.slice(0, 30)}"`); chips++; }
    }
    for (const h of [...hits].slice(0, 4)) add('WARN', 'hero-clutter', `first viewport shows info clutter (${h}); hero should be one composed moment`);
    const ctas = new Map();
    for (const el of document.querySelectorAll('a[href], button')) {
      if (!firstView(el)) continue;
      const label = (el.textContent || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').toLowerCase();
      if (label.length < 3 || label.length > 40) continue;
      ctas.set(label, (ctas.get(label) || 0) + 1);
    }
    for (const [label, n] of ctas) if (n > 1) add('WARN', 'duplicate-cta', `"${label}" appears ${n}x in the first viewport (header + hero?); one place per action`);

    // (i) pixelated / oversized imagery (devicePixelRatio treated as 1; object-fit cover uses the larger axis scale)
    {
      let pix = 0, big = 0;
      const imgCheck = (label, nw, nh, rw, rh, fit, isHero, bytes, src, srcsetMax = 0) => {
        if (!nw || rw < 40) return;
        const scale = fit === 'cover' && nh && rh ? Math.max(rw / nw, rh / nh) : rw / nw;
        const eff = nw * scale; // natural width needed to be 1:1 at displayed size
        if (scale > 1 / 0.9 && pix < 6) { add('FAIL', 'img-pixelated', `${label} src=${String(src || '').split('/').pop().slice(0, 80)} is ${nw}px wide but shown at ${Math.round(rw)}px (needs ${Math.round(eff)}px; upscaled, will look pixelated)`); pix++; }
        else if (scale > 1 / 1.3 && scale <= 1 / 0.9 && pix < 6 && !(srcsetMax >= rw * 1.3)) { add('WARN', 'img-lowres', `${label} is ${nw}px wide for a ${Math.round(rw)}px slot (under 1.3x; use a larger source)`); pix++; }
        if (!isHero && big < 4 && ((nw >= 2400 && nw > 3 * rw) || (bytes && bytes > 1200000))) { add('WARN', 'img-huge', `${label} is ${nw}px${bytes ? ` / ${Math.round(bytes / 1024)}KB` : ''} for a ${Math.round(rw)}px slot (oversized file)`); big++; }
      };
      for (const im of document.body.querySelectorAll('img')) {
        if (!im.complete || !im.naturalWidth || !visible(im)) continue;
        const r = im.getBoundingClientRect();
        const src = im.currentSrc || im.getAttribute('src') || '';
        if (/\.svg(\?|$)/i.test(src) || src.startsWith('data:image/svg')) continue;
        let bytes = 0;
        try { const e = performance.getEntriesByName(src)[0]; bytes = e ? e.transferSize || 0 : 0; } catch {}
        const hero = r.top + sy < vh && r.width >= vw * 0.6;
        // Responsive images (srcset with w descriptors): at DPR 1 the browser correctly picks a candidate close to the slot,
        // so naturalWidth ~ slot is expected, not low-res. Judge the largest candidate instead (a 2x/3x screen gets that one).
        const ws = [...(im.getAttribute('srcset') || '').matchAll(/\s(\d+)w(?:,|$)/g)].map((m) => +m[1]);
        const maxW = ws.length ? Math.max(...ws) : 0;
        imgCheck(sel(im), im.naturalWidth, im.naturalHeight, r.width, r.height, cs(im).objectFit, hero, bytes, src, maxW);
      }
      for (const el of bgEls.slice(0, 40)) {
        if (!visible(el)) continue;
        const m = /url\(["']?([^"')]+)["']?\)/.exec(cs(el).backgroundImage);
        if (!m || /\.svg(\?|$)|^data:image\/svg/i.test(m[1])) continue;
        const probe = new Image(); probe.src = m[1];
        if (!probe.complete || !probe.naturalWidth) continue;
        const r = el.getBoundingClientRect();
        const size = cs(el).backgroundSize;
        const hero = r.top + sy < vh && r.width >= vw * 0.6;
        imgCheck('bg ' + sel(el), probe.naturalWidth, probe.naturalHeight, r.width, r.height, size === 'cover' ? 'cover' : '', hero, 0, m[1]);
      }
    }

    // (j) native form controls
    {
      let n = 0;
      for (const s of document.body.querySelectorAll('select')) {
        if (n >= 4) break;
        if (!visible(s)) continue;
        add('FAIL', 'native-select', `${sel(s)} is a native <select>; use a custom dropdown control`); n++;
      }
      for (const i of document.body.querySelectorAll('input[type=checkbox], input[type=radio]')) {
        if (n >= 6) break;
        if (!visible(i) || srOnly(i)) continue;
        const st = cs(i);
        if ((st.appearance || st.webkitAppearance) === 'auto') { add('WARN', 'native-checkbox', `${sel(i)} is a native ${i.type} without custom styling (appearance auto)`); n++; }
      }
    }

    // (k) section eyebrow: small uppercase / wide-tracked label directly above a heading in the same section
    {
      let n = 0;
      const isHead = (e) => !!e && /^H[1-3]$/.test(e.tagName);
      for (const el of main.querySelectorAll('p, span, div, small, a, h4, h5, h6')) {
        if (n >= 4) break;
        if (inChrome(el) || el.closest('button, a, label') && el.tagName !== 'A' || !visible(el)) continue;
        if (el.children.length > 1) continue;
        const txt = el.textContent.trim();
        if (!txt || txt.length > 40) continue;
        const s = cs(el);
        const fs = parseFloat(s.fontSize), ls = parseFloat(s.letterSpacing) || 0;
        if (fs > 14 || !(s.textTransform === 'uppercase' || ls >= fs * 0.08 || txt === txt.toUpperCase() && /[A-ZÇĞİÖŞÜ]{3}/.test(txt))) continue;
        let next = el.nextElementSibling;
        if (!isHead(next) && el.parentElement && el.parentElement.children.length === 1) next = el.parentElement.nextElementSibling;
        if (!isHead(next)) continue;
        const sec = el.closest('section, article, [class*="section" i]') || main;
        if (!sec.contains(next)) continue;
        add('WARN', 'eyebrow', `${sel(el)} is a section eyebrow above ${next.tagName.toLowerCase()} "${next.textContent.trim().slice(0, 30)}"; section carries only its own heading`); n++;
      }
    }

    // (l) fixed elements overlapping footer content at bottom scroll position (390, 1440, 1920 only)
    if (vw === 390 || vw === 1440 || vw === 1920) {
      const footer = document.querySelector('footer, [role=contentinfo]');
      if (footer) {
        scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 500)); // let scroll-driven fixed bars settle
        const fixed = [];
        let scan = 0;
        for (const el of document.body.querySelectorAll('*')) {
          if (++scan > 4000) break;
          if (cs(el).position !== 'fixed' || footer.contains(el) || !visible(el)) continue;
          const r = el.getBoundingClientRect();
          if (r.width >= vw * 0.9 && r.height >= vh * 0.9) continue; // full-screen layer
          if (r.top <= 1 && r.height < 120) continue; // top header bar
          fixed.push(el);
        }
        const targets = [...footer.querySelectorAll('a, button, p, li, h1, h2, h3, h4, h5, span, address, input')]
          .filter((t) => visible(t) && !srOnly(t) && [...t.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim() || c.nodeType === 1 && /^(IMG|SVG)$/i.test(c.tagName) || /^(A|BUTTON|INPUT)$/.test(t.tagName)));
        let n = 0;
        for (const f of fixed) {
          if (n >= 3) break;
          const fr = f.getBoundingClientRect();
          for (const t of targets) {
            if (f.contains(t) || t.contains(f)) continue;
            const tr = t.getBoundingClientRect();
            const ox = Math.min(fr.right, tr.right) - Math.max(fr.left, tr.left), oy = Math.min(fr.bottom, tr.bottom) - Math.max(fr.top, tr.top);
            if (ox > 2 && oy > 2) { add('FAIL', 'sticky-overlap', `fixed ${sel(f)} overlaps footer ${sel(t)} at page bottom (${Math.round(ox)}x${Math.round(oy)}px); add bottom padding or hide/offset it near the footer`); n++; break; }
          }
        }
        scrollTo({ top: sy, behavior: 'instant' });
      }
    }

    // (m) hero headline wrapping to more than 3 lines
    {
      const h1 = document.querySelector('h1');
      if (h1 && visible(h1)) {
        const range = document.createRange(); range.selectNodeContents(h1);
        const tops = new Set();
        for (const r of range.getClientRects()) if (r.width > 1 && r.height > 1) tops.add(Math.round(r.top / 6));
        if (tops.size > 3) add('WARN', 'hero-headline', `h1 "${h1.textContent.trim().slice(0, 30)}" wraps to ${tops.size} lines at ${vw}px (max 3; shorten or reduce size)`);
      }
    }

    // (n) very tall hairline decor (thin line running down the page)
    {
      let n = 0, scanned2 = 0;
      for (const el of document.body.querySelectorAll('*')) {
        if (n >= 3 || ++scanned2 > 4000) break;
        const tag = el.tagName.toLowerCase();
        if (/^(html|body|script|style|input|textarea|select|option|img|video|canvas|iframe|a|button|svg|path|br|hr)$/.test(tag)) continue;
        const r = el.getBoundingClientRect();
        if (r.width > 4 || r.width <= 0 || r.height <= vh * 1.5) continue;
        const s = cs(el);
        if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) < 0.05) continue;
        if (el.textContent.trim() || el.querySelector('a, button, input, img, video')) continue;
        if (!(parseFloat(s.borderLeftWidth) > 0 || parseFloat(s.borderRightWidth) > 0 || !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor) || s.backgroundImage !== 'none')) continue;
        add('WARN', 'long-vertical-decor', `${sel(el)} is a ${Math.round(r.width)}px x ${Math.round(r.height)}px decorative line (over 1.5 viewport heights); remove page-long decor`); n++;
      }
    }

    return out;
  }, { vw, vh });
}

// Collapse per-viewport results into report lines: "FAIL [home @390,768] spill: ..."
export function formatVisual(results) {
  const map = new Map();
  for (const { slug, vw, items } of results) for (const it of items) {
    const key = `${it.level}|${slug}|${it.check}|${it.msg.replace(/\d+/g, '#')}`;
    const e = map.get(key) || { ...it, slug, widths: [] };
    if (!e.widths.includes(vw)) e.widths.push(vw);
    map.set(key, e);
  }
  const all = [...map.values()].sort((a, b) => (a.level === b.level ? 0 : a.level === 'FAIL' ? -1 : 1)).map((e) => `${e.level} [${e.slug} @${e.widths.join(',')}] ${e.check}: ${e.msg}`);
  const fails = all.filter((l) => l.startsWith('FAIL')).length;
  return { lines: all.slice(0, 60), fails, warns: all.length - fails, more: Math.max(0, all.length - 60) };
}
