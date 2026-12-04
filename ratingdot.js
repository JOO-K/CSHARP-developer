/* ══ THE RATING DOT (csharpdeveloper, Eric 2026-12-04) ══════════════════════
   "we always want to use a circle dot as the period in the ratings not a
   square, and lets add some spacing between the first number and the dot,
   like a tiny bit so its not touching".
   Ratings are written as plain "4.5" text in dozens of places (toFixed(1)
   all over app.js / doomscroll.js / player.js …), so instead of touching each
   one, a MutationObserver finds any text node that IS a rating — exactly
   digit · dot · digit — and rebuilds it as
       <sd-n>4<sd-d class="sd-dot"></sd-d><sd-t class="sd-dot-t">.</sd-t>5</sd-n>
   `.sd-dot` draws a round dot (an inline-block circle sitting on the
   baseline, sized in em so it follows the number) with a small gap before
   it; `.sd-dot-t` keeps the real "." at font-size 0, so textContent still
   reads "4.5" for any code that parses it back. Inside SVG <text> (the DM
   cards' scores) the "." goes invisible in a <tspan> that nudges it right,
   and a real <circle> is drawn on its spot (svgDot) — DM Sans's own period
   is square at heavy weights.
   Share-card canvases are drawn text, not DOM, and are not covered. */
(function () {
  const RE = /^(\s*\d)\.(\d+\s*)$/;
  const SVGNS = 'http://www.w3.org/2000/svg';
  const SKIP = 'textarea, input, script, style, [contenteditable], .sd-dot-t, sd-n';
  function fix(t) {
    const m = RE.exec(t.nodeValue || '');
    const p = t.parentNode;
    if (!m || !p || p.nodeType !== 1 || (p.closest && p.closest(SKIP))) return;
    if (p.namespaceURI === SVGNS) {
      if (p.tagName.toLowerCase() === 'tspan' && p.classList.contains('sd-dot-s')) return;
      /* SVG: DM Sans's own period is SQUARE at heavy weights (Eric 12-04: "in
         the dms the bento the rating is still using a square dot"). The "."
         stays in the text, nudged right and made invisible (it keeps the
         spacing and the textContent); a real <circle> is drawn on its spot,
         on the baseline, once the text has a layout (svgDot). */
      const ts = document.createElementNS(SVGNS, 'tspan');
      ts.setAttribute('class', 'sd-dot-s'); ts.setAttribute('dx', '0.06em');
      ts.textContent = '.';
      const after = document.createTextNode(m[2]);
      t.nodeValue = m[1];
      p.insertBefore(after, t.nextSibling); p.insertBefore(ts, after);
      const text = p.closest ? (p.closest('text') || p) : p;
      svgDot(text, 0);
      return;
    }
    /* ONE WRAPPER (12-04: in Popular songs the dot sat in the MIDDLE). In a
       flex parent each piece — "4", the dot, the "." and "5" — became its own
       flex item and was centred on its own, so the dot floated at mid-height.
       Wrapped in one inline <sd-n>, they're one item and the dot sits on the
       baseline. Custom tags (sd-n / sd-d / sd-t), not spans, so no page rule
       like `.row span { display: block }` can reach them. */
    const wrap = document.createElement('sd-n');
    const dot = document.createElement('sd-d'); dot.className = 'sd-dot'; dot.setAttribute('aria-hidden', 'true');
    const real = document.createElement('sd-t'); real.className = 'sd-dot-t'; real.textContent = '.';
    p.insertBefore(wrap, t);
    wrap.append(document.createTextNode(m[1]), dot, real, document.createTextNode(m[2]));
    p.removeChild(t);
  }
  function svgDot(text, tries) {
    if (!text.isConnected) return;
    const ts = text.querySelector('.sd-dot-s');
    if (!ts) return;
    let idx = 0;
    for (const n of text.childNodes) {                // the dot's character index in the whole <text>
      if (n === ts) break;
      idx += (n.textContent || '').length;
    }
    let pt, ext;
    try { pt = text.getStartPositionOfChar(idx); ext = text.getExtentOfChar(idx); } catch (e) { pt = null; }
    if (!pt || !ext || !ext.width) { if (tries < 40) setTimeout(() => svgDot(text, tries + 1), tries < 10 ? 50 : 300); return; }
    const fs = parseFloat(getComputedStyle(text).fontSize) || 16;
    const r = fs * 0.075;
    let c = text._sdDot;
    if (!c || !c.isConnected) {
      c = document.createElementNS(SVGNS, 'circle');
      c.setAttribute('class', 'sd-dot-c');
      text.parentNode.insertBefore(c, text.nextSibling);
      text._sdDot = c;
    }
    const tr = text.getAttribute('transform');
    if (tr) c.setAttribute('transform', tr); else c.removeAttribute('transform');
    c.setAttribute('cx', (ext.x + ext.width / 2).toFixed(2));
    c.setAttribute('cy', (pt.y - r).toFixed(2));
    c.setAttribute('r', r.toFixed(2));
    c.style.fill = getComputedStyle(text).fill;
    ts.style.fillOpacity = '0';
  }
  function scan(root) {
    if (!root) return;
    if (root.nodeType === 3) { fix(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => /\d\.\d/.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
    const hits = []; let n; while ((n = w.nextNode())) hits.push(n);
    hits.forEach(fix);
  }
  const mo = new MutationObserver(list => {
    for (const r of list) {
      if (r.type === 'characterData') fix(r.target);
      else r.addedNodes.forEach(scan);
    }
  });
  function start() {
    scan(document.body);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  // the webfont can land after a dot was placed: place them all again
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() =>
    document.querySelectorAll('.sd-dot-s').forEach(ts => { const t = ts.closest('text'); if (t) svgDot(t, 0); }));
})();
