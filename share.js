/* ============================================================
   QUICK SHARE — the bento as an Instagram post
   ============================================================
   Turns YOUR rating + review of an album into a 1080×1350 image
   (Instagram's 4:5 portrait): the home screen's COMPACT bento,
   floating on the album's own artwork blurred into a wallpaper,
   then your words and the tracks you scored.

   ⚠️ Drawn on a CANVAS, not html2canvas. The real bento leans on
   CSS masks, backdrop-filter, aspect-ratio and SVG masks — all
   things html2canvas either drops or mangles — so screenshotting
   the DOM would produce a broken postcard. Canvas also gives
   exact pixel dimensions, which is what a social export needs.

   Sharing itself goes through the Web Share API with a real file,
   which on a phone opens the OS sheet with Instagram in it. There
   is no web API that posts to Instagram directly — nobody has
   one — so desktop (and any browser without file sharing) falls
   back to saving the PNG.

   Entry points: the log sheet's footer, and your own review card
   in an album's review list (`.v3-rev-card--mine`).
   ============================================================ */

const SHARE_W = 1080, SHARE_H = 1350;

/* ── canvas helpers ─────────────────────────────────────────── */
function shRoundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y,     x + w, y + h, r);
  g.arcTo(x + w, y + h, x,     y + h, r);
  g.arcTo(x,     y + h, x,     y,     r);
  g.arcTo(x,     y,     x + w, y,     r);
  g.closePath();
}

/* One rating vinyl: a disc with a label hole — the same object the app draws in
   `halfStars`, whose radial mask is transparent to 20%, opaque 21→91% of the
   box. `fill` 0..1 lets a half rating render as a half disc.

   ⚠️ The hole is PAINTED in the surface colour behind it, never punched with
   `destination-out`. That erases the card itself, so the exported PNG came out
   with five transparent dots straight through the bento. */
function shVinyl(g, cx, cy, r, colour, empty, hole, fill = 1) {
  const disc = (col, x0, x1) => {
    if (x1 <= x0) return;
    g.save();
    g.beginPath(); g.rect(x0, cy - r, x1 - x0, r * 2); g.clip();
    g.fillStyle = col;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  const lit = Math.max(0, Math.min(1, fill));
  const split = cx - r + r * 2 * lit;
  disc(colour, cx - r, split);
  disc(empty, split, cx + r);
  g.fillStyle = hole;
  g.beginPath(); g.arc(cx, cy, r * 0.225, 0, Math.PI * 2); g.fill();
}

// Wrap `text` to `max` lines at `width`, ellipsing the last line if it overruns.
function shWrap(g, text, width, max) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (g.measureText(t).width <= width) { line = t; continue; }
    if (line) lines.push(line);
    line = w;
    if (lines.length === max) break;
  }
  if (lines.length < max && line) lines.push(line);
  if (lines.length === max && words.length) {
    let last = lines[max - 1];
    if (g.measureText(last).width > width || line !== lines[max - 1]) {
      while (last.length && g.measureText(last + '…').width > width) last = last.slice(0, -1);
      lines[max - 1] = last.replace(/[\s,.]+$/, '') + '…';
    }
  }
  return lines;
}

/* Per-corner rounded rect. The album's bottom-left is SQUARE (it's the step
   junction), so the single-radius helper above can't draw it. */
function shRoundRect4(g, x, y, w, h, r) {
  const [tl, tr, br, bl] = r;
  g.beginPath();
  g.moveTo(x + tl, y);
  g.lineTo(x + w - tr, y);       if (tr) g.arcTo(x + w, y,     x + w, y + tr, tr);
  g.lineTo(x + w, y + h - br);   if (br) g.arcTo(x + w, y + h, x + w - br, y + h, br);
  g.lineTo(x + bl, y + h);       if (bl) g.arcTo(x,     y + h, x,     y + h - bl, bl);
  g.lineTo(x, y + tl);           if (tl) g.arcTo(x,     y,     x + tl, y, tl);
  g.closePath();
}

// Aspect-fill: cover the box, crop the overhang, like `background-size: cover`.
function shCover(g, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  g.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function shLoadImage(src) {
  return new Promise(resolve => {
    const img = new Image();
    // Same reason computeAlbumColors sets it: the personas' covers are Deezer
    // CDN URLs, and without CORS the canvas is tainted and toBlob() throws.
    if (/^https?:/i.test(src)) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/* ── the card ───────────────────────────────────────────────
   The COMPACT bento — home's resting state — floating on the album's own
   artwork, blurred out into a wallpaper.

   ⚠️ The bento is a FILLED SILHOUETTE, not a stroked frame. `.v3-master-frame`
   still carries the outlines in screens.js, but app.css paints them
   `transparent`: what you actually see is `.v3-bg-fill`'s **`bg-right`** path
   filled with the procedural `--v3-box1-color`, with the cover, the For-You
   panel, the CD and the live pill sitting on top of it. So this file copies
   that ONE path and re-derives every cell from its app.css percentage of the
   689×638 viewBox — each box below is `left/top/width/height` × 689 or 638.
   Stroking the master frame here drew a hairline the app hasn't shown in
   months.

   ⚠️ There is ONE For-You panel (`.v3-for-single`). The two angled panels the
   old master frame draws belong to a retired layout — putting them on the card
   makes it disagree with the app at a glance.

   ⚠️ Approximating the whole thing with rounded rects gives you a big cover
   with text under it, which reads as the FULLSCREEN album page — that mistake
   was made twice. The stepped shell is what says "bento". */
const BENTO_VB = { w: 689, h: 638 };

// `.v3-bg-fill .bg-right` — the stepped shell, verbatim from screens.js.
// It steps around the For-You column and notches out for the CD and the pill.
const BENTO_SHELL = 'M518.5 0.5H20.5C9.4543 0.5 0.5 9.4543 0.5 20.5V617.5C0.5 628.546 9.4543 637.5 20.5 637.5H518.5C529.546 637.5 538.5 628.546 538.5 617.5V609C538.5 570.34 569.84 539 608.5 539H668.5C679.546 539 688.5 530.046 688.5 519V107.5C688.5 96.4543 679.546 87.5 668.5 87.5H558.5C547.454 87.5 538.5 78.5457 538.5 67.5V20.5C538.5 9.45431 529.546 0.5 518.5 0.5Z';

const BENTO_ALBUM = { x: 0.48, y: 0.51, w: 537.49, h: 534.01, r: 20 }; // bottom-left square
const BENTO_FOR   = { x: 556.99, y: 105.01, w: 112.99, h: 415.02, r: 15 };
const BENTO_STRIP = { x: 0.48, y: 534.52, w: 537.97, h: 102.98 };  // under the cover, inside the shell
const BENTO_CD    = { cx: 615.52, cy: 614.02, r: 55 };
const BENTO_PILL  = { x: 556.51, y: 3.19, w: 132.01, h: 65.01 };

/* app.css sizes the strip's type and the pill's dots in PHONE px, everything
   else in % of the viewBox. At the 385px mockup the bento is 365px wide, so
   one px is 689/365 units — that constant converts the two systems. */
const U = 689 / 365;

/* The cover, blurred into a wallpaper. Downscale-then-upscale rather than
   `ctx.filter = 'blur()'`: the filter property is the obvious way and it's the
   one iOS Safari shipped last, and a card that silently renders the cover
   SHARP and full-bleed is worse than one with no wallpaper at all. Going
   through a 48px canvas blurs on every engine; the filter, where it exists,
   only smooths what is already soft. */
function shWallpaper(g, img) {
  const small = document.createElement('canvas');
  small.width = 48; small.height = 60;                  // the card's own 4:5
  const sg = small.getContext('2d');
  sg.imageSmoothingQuality = 'high';
  shCover(sg, img, 0, 0, 48, 60);

  g.save();
  g.imageSmoothingQuality = 'high';
  try { g.filter = 'blur(30px)'; } catch (e) { /* pre-17 Safari: the downscale carries it */ }
  // Overdraw the edges — a blur samples past them and would otherwise fade out.
  const o = 0.12;
  g.drawImage(small, -SHARE_W * o, -SHARE_H * o, SHARE_W * (1 + o * 2), SHARE_H * (1 + o * 2));
  g.restore();

  // Scrim: flat knock-down, then a vertical ramp so the review type below the
  // bento always has something dark under it whatever the cover looks like.
  g.fillStyle = 'rgba(17,17,22,0.55)';
  g.fillRect(0, 0, SHARE_W, SHARE_H);
  const ramp = g.createLinearGradient(0, 0, 0, SHARE_H);
  ramp.addColorStop(0,    'rgba(17,17,22,0.30)');
  ramp.addColorStop(0.45, 'rgba(17,17,22,0.45)');
  ramp.addColorStop(1,    'rgba(17,17,22,0.90)');
  g.fillStyle = ramp;
  g.fillRect(0, 0, SHARE_W, SHARE_H);
}

async function buildShareCard(album, review) {
  const cv = document.createElement('canvas');
  cv.width = SHARE_W; cv.height = SHARE_H;
  const g = cv.getContext('2d');

  const cols  = (await computeAlbumColors(album.image)) || {};
  const gold  = cols.star || cols.accent || '#e8a83c';
  /* ⚠️ `box1color`, NOT `box1`. `box1` is a `linear-gradient(…)` STRING — it's
     what `--v3-box1-bg` takes — and canvas silently ignores an unparseable
     fillStyle, so every fill using it kept whatever colour was set last. The
     shell wants the solid `--v3-box1-color` anyway; that's `box1color`. */
  const box1  = cols.box1color || '#2a2520';
  const ink   = 'rgba(232,226,214,0.88)';   // .v3-blue-album, compact
  const dim   = 'rgba(232,226,214,0.55)';   // .v3-blue-artist, compact
  const faint = 'rgba(232,226,214,0.35)';
  // ⚠️ NOT a faint grey — `.s-home-v3` sets --vinyl-empty to near-white, so an
  // unlit disc reads as part of the rating rather than as background texture.
  const empty = 'rgba(255,255,255,0.85)';
  const MAIN  = "'DM Sans', system-ui, sans-serif";
  const MONO  = "'SUSE Mono', 'Courier New', monospace";

  /* Art first — the background IS the cover, so nothing can be painted under it. */
  const cover = await shLoadImage(album.image);
  const seq   = (typeof albumSeq === 'function' ? albumSeq() : []) || [];
  const next  = seq.filter(a => a && a.album !== album.album)[0] || null;
  const nextA = next ? await shLoadImage(next.image) : null;

  g.fillStyle = '#111116';
  g.fillRect(0, 0, SHARE_W, SHARE_H);
  if (cover) shWallpaper(g, cover);

  /* Measure what goes UNDER the bento first, then give the bento whatever room
     is left — a fixed size either left a void above the breakdown or ran the
     tracklist off the bottom of the card. The type column is independent of
     the bento's width so the wrap doesn't move when the bento resizes. */
  const TW = 900, M = (SHARE_W - TW) / 2;
  const FOOT_Y = SHARE_H - 56, TOP = 70, BOTTOM = FOOT_Y - 86;
  const GAP1 = 58, GAP2 = 54, REV_LH = 42, BD_ROW = 38;
  g.font = 'italic 400 30px ' + MAIN;
  const revLines = (review.text || '').trim() ? shWrap(g, review.text.trim(), TW, 3) : [];
  const songs = (review.songs || []).filter(x => x && x.rating > 0).slice(0, 5);
  const revH = revLines.length * REV_LH;
  const bdH  = songs.length ? 28 + songs.length * BD_ROW : 0;
  const scoreH = review.rating ? 96 : 0;         // the big score row (2026-09-11) — see below
  const below = scoreH + (revH ? GAP1 + revH : 0) + (bdH ? GAP2 + bdH : 0);

  const ar = BENTO_VB.h / BENTO_VB.w;
  const BH = Math.max(700 * ar, Math.min(940 * ar, BOTTOM - TOP - below));
  const BW = BH / ar, BX = (SHARE_W - BW) / 2;
  const K  = BW / BENTO_VB.w;                    // one SVG unit → card px
  const PH = BW / 365;                           // one PHONE px → card px
  const BY = TOP + Math.max(0, (BOTTOM - TOP - (BH + below)) / 2);

  // Everything bento-shaped is drawn in SVG units inside this transform.
  g.save();
  g.translate(BX, BY);
  g.scale(K, K);

  /* The shell, floating on the wallpaper. `.v3-bg-fill` casts two drop-shadows
     sized in phone px, so they scale with the bento.
     ⚠️ shadowBlur/shadowOffset are NOT transformed — they're device px — so
     these use PH (phone px → card px), never the unit scale K. */
  const shell = new Path2D(BENTO_SHELL);
  g.save();
  g.fillStyle = box1;
  g.shadowColor = 'rgba(0,0,0,0.5)';
  g.shadowBlur = 14 * PH; g.shadowOffsetY = 6 * PH;
  g.fill(shell);
  g.shadowColor = 'rgba(0,0,0,0.55)';
  g.shadowBlur = 34 * PH; g.shadowOffsetY = 16 * PH;
  g.fill(shell);
  g.restore();

  // Cover — bottom-left corner SQUARE, it's the step junction (`.v3-album`)
  const A = BENTO_ALBUM;
  g.save();
  shRoundRect4(g, A.x, A.y, A.w, A.h, [A.r, A.r, A.r, 0]);
  g.clip();
  g.fillStyle = box1; g.fillRect(A.x, A.y, A.w, A.h);
  if (cover) shCover(g, cover, A.x, A.y, A.w, A.h);
  g.restore();

  // For You — ONE panel, showing what's up next (`.v3-for-single`)
  const F = BENTO_FOR;
  g.save();
  shRoundRect(g, F.x, F.y, F.w, F.h, F.r);
  g.clip();
  g.fillStyle = '#2a2520'; g.fillRect(F.x, F.y, F.w, F.h);
  if (nextA) shCover(g, nextA, F.x, F.y, F.w, F.h);
  g.restore();
  g.save();                                  // `::after`'s inset emboss, as a hairline
  shRoundRect(g, F.x + 1, F.y + 1, F.w - 2, F.h - 2, F.r);
  g.strokeStyle = 'rgba(255,255,255,0.07)';
  g.lineWidth = 2; g.stroke();
  g.restore();

  // CD — sits in the shell's bottom-right notch, so it's over the wallpaper
  const C = BENTO_CD;
  g.save();
  g.fillStyle = box1;
  g.shadowColor = 'rgba(0,0,0,0.32)';
  g.shadowBlur = 12 * PH; g.shadowOffsetY = 4 * PH;
  g.beginPath(); g.arc(C.cx, C.cy, C.r, 0, Math.PI * 2); g.fill();
  g.restore();
  g.save();
  g.beginPath(); g.arc(C.cx, C.cy, C.r, 0, Math.PI * 2); g.clip();
  if (cover) shCover(g, cover, C.cx - C.r, C.cy - C.r, C.r * 2, C.r * 2);
  g.restore();
  g.fillStyle = '#111116';                   // `.v3-cd-hole` — 10 phone px
  g.beginPath(); g.arc(C.cx, C.cy, 5 * U, 0, Math.PI * 2); g.fill();

  /* The live pill. In the app it's filled with the SCREEN colour, because it's
     a hole in the shell — but here the screen is the wallpaper, so it takes the
     shell's own fill and the bento reads as one object instead of a panel with
     a bite out of its corner. The dots are `.v3-ring`'s idle ARROW formation
     (six 3px dots pointing left); the offsets are app.css's, in phone px. */
  const PI = BENTO_PILL;
  g.fillStyle = box1;
  shRoundRect(g, PI.x, PI.y, PI.w, PI.h, PI.h / 2);
  g.fill();
  const rx = PI.x + PI.w / 2, ry = PI.y + PI.h / 2 + 2 * U;   // the ring sits 2px low in the pill
  g.fillStyle = 'rgba(232,226,214,0.92)';
  [[5, 0], [1, 0], [-3, 0], [-7, 0], [-5, -4], [-5, 4]].forEach(function (d) {
    g.beginPath();
    g.arc(rx + d[0] * U, ry + d[1] * U, 1.5 * U, 0, Math.PI * 2);
    g.fill();
  });

  /* The stats strip, inside the shell under the cover.
     ⚠️ The compact bento runs the weights the OTHER WAY to the rest of the app:
     album 700 leading, artist 400 receding (`.s-home-v3:not(--review)
     .v3-blue-album`). Type is sized in phone px, like the stylesheet. */
  const rating = Math.max(0, Math.min(5, Number(review.rating) || 0));
  const S = BENTO_STRIP, padX = S.x + 12 * U;
  // ⚠️ These are the compact bento's app.css px — album/artist, score, count —
  // with the dev box's row scales FOLDED IN, because the card has no transform
  // to inherit them from: 10.5 × 1.13, and 13 / 9.5 × 1.12. Re-tune the rows and
  // these have to be re-multiplied, or the card stops being a picture of the app.
  const f1 = 11.9 * U, f2 = 14.5 * U, f3 = 10.5 * U;
  const top = S.y + (S.h - (f1 + 3 * U + f2)) / 2;
  const y1  = top + f1 * 0.80;
  const y2  = top + f1 + 3 * U + f2 * 0.80;
  const SEP = '  ·  ';

  g.textBaseline = 'alphabetic';
  let tx = padX;
  g.font = '700 ' + f1.toFixed(2) + 'px ' + MAIN;
  g.fillStyle = ink;
  g.fillText(album.album, tx, y1);
  tx += g.measureText(album.album).width;
  g.font = '400 ' + f1.toFixed(2) + 'px ' + MAIN;
  g.fillStyle = 'rgba(232,226,214,0.22)';
  g.fillText(SEP, tx, y1);
  tx += g.measureText(SEP).width;
  g.fillStyle = dim;
  g.fillText(album.artist, tx, y1);
  if (album.year) {
    tx += g.measureText(album.artist).width;
    g.fillStyle = 'rgba(232,226,214,0.42)';
    g.fillText(SEP + album.year, tx, y1);
  }

  // MAIN, not MONO — the score is the headline and the count beside it is
  // metadata; see the note on `.v3-blue-score` in app.css for why they differ.
  g.font = '800 ' + f2.toFixed(2) + 'px ' + MAIN;
  g.fillStyle = 'rgba(232,226,214,0.82)';
  const scoreTxt = rating ? rating.toFixed(1) : '—';
  g.fillText(scoreTxt, padX, y2);
  // `.hstar` is a 10px box × the row's 1.12 scale, `.hstars` gaps 2px, and the
  // disc fills 91% of the box. The 8 is `.v3-blue-stars-row`'s 7px gap scaled;
  // 5.5 is half a box.
  const vr = 5.5 * U * 0.91, vstep = 11 * U + 2 * U;
  let vx = padX + g.measureText(scoreTxt).width + 8 * U + 5.5 * U;
  for (let i = 0; i < 5; i++) {
    shVinyl(g, vx, y2 - f2 * 0.30, vr, gold, empty, box1, rating - i);
    vx += vstep;
  }
  g.font = '400 ' + f3.toFixed(2) + 'px ' + MONO;
  g.fillStyle = faint;
  g.fillText(review.by ? '@' + review.by : 'your rating', vx - vstep + 12 * U, y2);   // past the last disc's edge (5.5 + 6.5)

  g.restore();

  let flow = BY + BH;

  /* THE SCORE, big, between the bento and the review (2026-09-11). The strip
     inside the bento already prints it, but at bento scale it is a footnote —
     and the score is the thing a shared review is for. Same shape as the album
     page's headline: the number at 800, the records on its baseline. */
  if (review.rating) {
    flow += 72;
    const sTxt = review.rating.toFixed(1);
    g.font = '800 72px ' + MAIN;
    g.fillStyle = 'rgba(232,226,214,0.94)';
    g.fillText(sTxt, M, flow);
    let vx = M + g.measureText(sTxt).width + 30 + 15;
    for (let i = 0; i < 5; i++) { shVinyl(g, vx, flow - 24, 15, gold, empty, '#111116', review.rating - i); vx += 37; }
    g.font = '400 19px ' + MONO;
    g.fillStyle = faint;
    g.letterSpacing = '3px';
    g.fillText(review.by ? ('@' + review.by).toUpperCase() : 'MY RATING', vx - 37 + 26, flow - 2);
    g.letterSpacing = '0px';
    flow += 24;
  }

  // Review, flowing out of the bento
  if (revLines.length) {
    flow += GAP1;
    g.font = 'italic 400 30px ' + MAIN;
    g.fillStyle = 'rgba(232,226,214,0.82)';
    revLines.forEach(function (ln, i) {
      const open  = i === 0 ? '“' : '';
      const close = i === revLines.length - 1 ? '”' : '';
      g.fillText(open + ln + close, M, flow + i * REV_LH);
    });
    flow += revH;
  }

  // Typographic breakdown of the tracks you actually scored
  if (songs.length) {
    const BD_Y = flow + GAP2;
    g.font = '400 18px ' + MONO;
    g.fillStyle = faint;
    g.letterSpacing = '3px';
    g.fillText('YOUR BREAKDOWN', M, BD_Y);
    g.letterSpacing = '0px';
    songs.forEach(function (sg, i) {
      const ry = BD_Y + 28 + i * BD_ROW;
      const sc = sg.rating.toFixed(1);
      g.font = '400 24px ' + MONO;
      const tw = g.measureText(sg.title).width, scW = g.measureText(sc).width;
      g.fillStyle = ink;
      g.fillText(sg.title, M, ry);
      g.fillStyle = gold;
      g.textAlign = 'right';
      g.fillText(sc, M + TW, ry);
      g.textAlign = 'left';
      const gap = TW - tw - scW - 20;
      if (gap > 12) {
        const dot = g.measureText('·').width || 6;
        g.fillStyle = 'rgba(232,226,214,0.20)';
        g.fillText('·'.repeat(Math.floor(gap / dot)), M + tw + 10, ry);
      }
    });
  }

  // Footer
  const P = window.PROFILE || {};
  g.font = '400 24px ' + MONO;
  g.fillStyle = dim;
  g.fillText('@' + (review.by || P.handle || 'you'), M, FOOT_Y);
  g.font = '800 24px ' + MAIN;
  g.fillStyle = gold;
  g.textAlign = 'right';
  g.letterSpacing = '3px';
  g.fillText('SPINDECK', SHARE_W - M, FOOT_Y);
  g.textAlign = 'left';
  g.letterSpacing = '0px';

  return cv;
}

/* ═══ SHARE — one button, one sheet, several things to share ══════════════
   `shareBtnHtml(kind, arg)` is the ONE share control, compact enough to sit
   anywhere (a 28px round icon), and `sdShare(btn)` turns its kind into a JOB —
   { title, sub, build(), text, url, file } — that the sheet renders. Adding a
   place to share from is one `shareBtnHtml` call; adding a KIND is one branch
   in `shareJob` and one card builder.

   Kinds today: `review` (your draft on an album — the arg is the album name,
   or blank for the shell's album), `playlist` (arg: the playlist's name),
   `favs` (the profile's five favourite albums; no arg).

   The sheet is 95% tall like the log sheet: the card large on top, then the
   apps (Instagram · X · Messages · Copy link · Save image), then the TEXT
   version of the same thing with Copy / Text it — so a review can go out as a
   picture, as a link, or as words. ⚠️ Every app button is a real gesture:
   `navigator.share` where the browser has it (that is where Instagram lives —
   the OS sheet), intent URLs where it doesn't, the clipboard for links and
   text, `sms:` for a message. Nothing here pretends to post. */
const SHARE_URL = 'https://joo-k.github.io/CSHARP-eric/';
const SHARE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v11"/><path d="m7.5 8 4.5-4.5L16.5 8"/><path d="M5 13.5v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/></svg>';
const SHARE_APPS = {
  ig:   { label: 'Instagram', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none"/></svg>' },
  x:    { label: 'X',         svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M4.5 4.5 19.5 19.5"/><path d="M19.5 4.5 4.5 19.5"/></svg>' },
  sms:  { label: 'Messages',  svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 11.6a8 8 0 0 1-8.6 8 9 9 0 0 1-3.2-.6L3.5 20.5l1.7-4.4a7.9 7.9 0 0 1-1.7-4.5 8 8 0 0 1 8.6-8 8 8 0 0 1 8.4 8Z"/></svg>' },
  link: { label: 'Copy link', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13.5a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.5 1.5"/><path d="M14 10.5a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.5-1.5"/></svg>' },
  tumblr: { label: 'Tumblr', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M14.563 24c-5.093 0-7.031-3.756-7.031-6.411V9.747H5.116V6.648c3.63-1.313 4.512-4.596 4.71-6.469C9.84.051 9.941 0 9.999 0h3.517v6.114h4.801v3.633h-4.82v7.47c.016 1.001.375 2.371 2.207 2.371h.09c.631-.02 1.486-.205 1.936-.419l1.156 3.425c-.436.636-2.4 1.374-4.156 1.404h-.178l.011.002z"/></svg>' },
  copytext: { label: 'Copy text', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>' },
  save: { label: 'Save image', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 18.5h14"/></svg>' },
};

window.shareBtnHtml = function (kind, arg, cls) {
  const a = String(arg == null ? '' : arg).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return `<button class="sd-share-btn${cls ? ' ' + cls : ''}" type="button" title="Share" aria-label="Share"
    data-kind="${kind}" data-arg="${a}" onclick="event.stopPropagation(); sdShare(this)">${SHARE_ICON}</button>`;
};

function shareSlug(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
function shareLink(kind, id) { return SHARE_URL + '#' + kind + '=' + encodeURIComponent(shareSlug(id)); }
function shareFilename(album) { return 'spindeck-' + shareSlug(album && album.album || album || 'card') + '.png'; }
function shareStars(r) { const f = Math.floor(r || 0), h = (r || 0) - f >= 0.5; return '●'.repeat(f) + (h ? '◐' : '') + '○'.repeat(5 - f - (h ? 1 : 0)); }

/* A job per kind. `text` is the words-only version; `build` paints the card. */
function shareJob(kind, arg, btn) {
  const P = window.PROFILE || {};
  const handle = '@' + (P.handle || 'you');
  if (kind === 'review') {
    const arch = window.ARCHIVE || [];
    const scr = btn && btn.closest && btn.closest('.s-home-v3');
    const album = (arg && arch.find(a => a.album === arg)) || (window.shellAlbum ? shellAlbum(scr) : null);
    if (!album) return null;
    const d = (window.albumDraft && albumDraft(album)) || {};
    return shareJobReview(album, { rating: d.rating || 0, text: d.text || '', songs: d.songs || [] });
  }
  if (kind === 'album') {
    /* the album page's Share (12-01): the album as it stands — overall score,
       top songs — whatever you've rated; the DM / story payload still carries yours */
    const arch = window.ARCHIVE || [];
    const scr = btn && btn.closest && btn.closest('.s-home-v3');
    const album = (arg && arch.find(a => a.album === arg)) || (window.shellAlbum ? shellAlbum(scr) : null);
    if (!album) return null;
    const d = (window.albumDraft && albumDraft(album)) || {};
    const job = shareJobReview(album, { rating: d.rating || 0, text: d.text || '', songs: d.songs || [] });
    job.build = () => scAlbumSpec(album).then(buildStoryCard);
    job.title = 'Share album';
    return job;
  }
  if (kind === 'rev') {
    // The review page's own card: the REVIEW as it looks there (photo, name,
    // score, the words), not the bento — see buildReviewCard.
    const R = (typeof REV_INDEX !== 'undefined') && REV_INDEX[arg];
    if (!R || !R.album) return null;
    const P = window.PROFILE || {};
    const handle = R.handle || (R.mine ? (P.handle || 'you') : shareSlug(R.name).replace(/-/g, '_'));
    const job = shareJobReview(R.album, { rating: R.rating || 0, text: R.text || '', songs: [], by: R.mine ? '' : handle });
    job.build = () => scReviewSpec(R.album, R.mine ? { rating: R.rating || 0, text: R.text || '' }
      : { rating: R.rating || 0, text: R.text || '', by: handle, face: R.face || R.pic || '' }).then(buildStoryCard);   // the story card (12-01)
    job.bg = R.album.image;
    if (!R.mine) job.title = 'Share ' + R.name + "'s review";
    return job;
  }
  if (kind === 'artist') {
    const name = arg;
    if (!name) return null;
    const rec = (window.ARCHIVE || []).find(a => a.artist === name) || {};
    const image = (window.ARTIST_IMG && ARTIST_IMG[name]) || rec.image || '';
    return {
      dm: { artist: { name, image, artistId: rec.artistId || 0 } },
      title: 'Share artist', sub: name,
      build: () => buildStoryCard(scArtistSpec(name, image)), bg: image,   // the story card (12-01)
      text: name + ' on Spindeck', url: shareLink('artist', name), file: 'spindeck-artist-' + shareSlug(name) + '.png',
    };
  }
  if (kind === 'playlist') {
    const pl = (typeof plLists === 'function' ? plLists() : []).find(l => l.name === arg || l.key === arg);
    if (!pl) return null;
    const tracks = (typeof plTracksFor === 'function' ? plTracksFor(pl) : []).slice(0, 6);
    return {
      title: 'Share playlist', sub: pl.name + ' · ' + pl.tracks + ' songs',
      build: () => buildPlaylistCard(pl, tracks),
      text: pl.name + ' — ' + pl.tracks + ' songs by ' + (pl.creator === 'you' ? handle : pl.creator) + ' on Spindeck',
      url: shareLink('playlist', pl.name), file: 'spindeck-playlist-' + shareSlug(pl.name) + '.png',
    };
  }
  if (kind === 'favs') {
    const arch = window.ARCHIVE || [];
    const favs = (P.favs || []).map(n => arch.find(a => a.album === n)).filter(Boolean);
    if (!favs.length) return null;
    return {
      title: 'Share favourites', sub: handle + ' · ' + favs.length + ' albums',
      build: () => buildFavsCard(P, favs),
      text: handle + "'s favourite albums on Spindeck: " + favs.map(a => a.album + ' by ' + a.artist).join(' · '),
      url: shareLink('profile', P.handle || 'you'), file: 'spindeck-favourites-' + shareSlug(P.handle) + '.png',
    };
  }
  return null;
}
function shareJobReview(album, review) {
  const P = window.PROFILE || {};
  const who = review.by || P.handle || 'you';                 // whose review this is
  const r = review.rating ? review.rating.toFixed(1).replace(/\.0$/, '') + '/5 ' + shareStars(review.rating) : '';
  const quote = (review.text || '').trim() ? '“' + review.text.trim() + '” — ' : '';
  /* SEND TO A FRIEND (csharpdeveloper, Eric 11-30): what a DM carries — the
     album card, YOUR rating if you've rated it, your words if this is your
     review, or the other person's review when you're passing theirs on. */
  const mineD = (window.albumDraft && albumDraft(album)) || {};
  const dm = { album: { title: album.album, artist: album.artist, image: album.image, year: album.year || 0,
    deezerId: album.deezerId || 0, artistId: album.artistId || 0,
    mine: review.by ? (mineD.rating || 0) : (review.rating || mineD.rating || 0),
    text: review.by ? '' : (review.text || '').trim().slice(0, 280),
    review: review.by ? { by: review.by, rating: review.rating || 0, text: (review.text || '').trim().slice(0, 280) } : null } };
  return {
    dm,
    title: 'Share your review', sub: album.album + ' · ' + album.artist,
    build: () => scReviewSpec(album, review).then(buildStoryCard), bg: album.image,   // the story card (12-01)
    text: quote + (r ? r + ' for ' : 'On ') + album.album + ' by ' + album.artist + ' · @' + who + ' on Spindeck',
    url: shareLink('review', who + '/' + album.album), file: shareFilename(album),
  };
}

window.sdShare = function (btn) {
  const job = shareJob(btn.dataset.kind, btn.dataset.arg, btn);
  if (job) openShareSheet(btn, job);
};

/* ── the review card: the page's hero, as a picture ─────────────
   Photo · name / @handle on the left, the score big with the records under
   it on the right, the words at reading size, and the record named at the
   foot — on the album's wallpaper. What you see on the review page is what
   goes out. */
async function buildReviewCard(R, handle) {
  const MAIN = "'DM Sans', system-ui, sans-serif", MONO = "'SUSE Mono', 'Courier New', monospace";
  const a = R.album || {};
  const { cv, g, img, gold } = await shBase(a.image);
  const P = window.PROFILE || {};
  const faceSrc = R.mine ? (P.pic || 'images/rp-01.jpg') : (R.pic || (typeof feedFace === 'function' ? feedFace(R.name) : ''));
  const face = faceSrc ? await shLoadImage(faceSrc) : null;
  const M = 90, ink = 'rgba(232,226,214,0.94)', dim = 'rgba(232,226,214,0.55)', empty = 'rgba(255,255,255,0.85)';
  // photo
  const FR = 66, FX = M + FR, FY = 150 + FR;
  g.save(); g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 26; g.shadowOffsetY = 10;
  g.fillStyle = '#333'; g.beginPath(); g.arc(FX, FY, FR, 0, Math.PI * 2); g.fill(); g.restore();
  if (face) { g.save(); g.beginPath(); g.arc(FX, FY, FR, 0, Math.PI * 2); g.clip(); shCover(g, face, FX - FR, FY - FR, FR * 2, FR * 2); g.restore(); }
  // name / handle
  g.textAlign = 'left';
  g.font = '800 46px ' + MAIN; g.fillStyle = ink;
  g.fillText(shWrap(g, R.name || 'Listener', 520, 1)[0] || '', M + FR * 2 + 28, FY - 6);
  g.font = '400 24px ' + MONO; g.fillStyle = dim;
  g.fillText('@' + handle + (R.ago ? '  ·  ' + R.ago : ''), M + FR * 2 + 28, FY + 34);
  // score, right
  const rating = R.rating || 0;
  g.textAlign = 'right';
  g.font = '800 112px ' + MAIN; g.fillStyle = ink;
  g.fillText(rating.toFixed(1), SHARE_W - M, FY + 22);
  const vr = 15, vstep = 38;
  let vx = SHARE_W - M - vr;
  for (let i = 4; i >= 0; i--) { shVinyl(g, vx, FY + 62, vr, gold, empty, '#111116', rating - i); vx -= vstep; }
  g.textAlign = 'left';
  // the words
  g.font = '400 36px ' + MAIN; g.fillStyle = 'rgba(232,226,214,0.9)';
  const lines = shWrap(g, R.text || '', SHARE_W - M * 2, 16);
  let y = FY + FR + 96;
  lines.forEach(ln => { g.fillText(ln, M, y); y += 50; });
  // the record, named — under the words, not pinned to the foot
  const RY = Math.min(SHARE_H - 200, y + 40), C = 96;
  g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 22; g.shadowOffsetY = 8;
  shRoundRect(g, M, RY, C, C, 14); g.fillStyle = '#222'; g.fill(); g.restore();
  if (img) { g.save(); shRoundRect(g, M, RY, C, C, 14); g.clip(); shCover(g, img, M, RY, C, C); g.restore(); }
  g.font = '700 30px ' + MAIN; g.fillStyle = ink;
  g.fillText(shWrap(g, a.album || '', 760, 1)[0] || '', M + C + 24, RY + 40);
  g.font = '400 26px ' + MAIN; g.fillStyle = dim;
  g.fillText(shWrap(g, (a.artist || '') + (a.year ? '  ·  ' + a.year : ''), 760, 1)[0] || '', M + C + 24, RY + 78);
  shFooter(g, MAIN, MONO, gold, handle);
  return cv;
}

/* ── the two other cards ────────────────────────────────────── */
function shFooter(g, MAIN, MONO, gold, handle) {
  const P = window.PROFILE || {};
  const M = 90, FOOT_Y = SHARE_H - 56;
  g.font = '400 24px ' + MONO; g.fillStyle = 'rgba(232,226,214,0.55)'; g.textAlign = 'left';
  g.fillText('@' + (handle || P.handle || 'you'), M, FOOT_Y);   // whose card this is
  g.font = '800 24px ' + MAIN; g.fillStyle = gold; g.textAlign = 'right'; g.letterSpacing = '3px';
  g.fillText('SPINDECK', SHARE_W - M, FOOT_Y);
  g.textAlign = 'left'; g.letterSpacing = '0px';
}
async function shBase(imgSrc) {
  const cv = document.createElement('canvas');
  cv.width = SHARE_W; cv.height = SHARE_H;
  const g = cv.getContext('2d');
  const img = imgSrc ? await shLoadImage(imgSrc) : null;
  const cols = (imgSrc && (await computeAlbumColors(imgSrc))) || {};
  g.fillStyle = '#111116'; g.fillRect(0, 0, SHARE_W, SHARE_H);
  if (img) shWallpaper(g, img);
  return { cv, g, img, gold: cols.star || cols.accent || '#e8a83c' };
}
/* Playlist: the cover big and square, the name under it, then the first
   tracks as a typographic list — the playlist card's own hierarchy. */
async function buildPlaylistCard(pl, tracks) {
  const MAIN = "'DM Sans', system-ui, sans-serif", MONO = "'SUSE Mono', 'Courier New', monospace";
  // A moving cover (mp4) cannot be drawn; fall back to the first track's art.
  const src = (typeof plIsVideo === 'function' && plIsVideo(pl.image)) ? (tracks[0] && tracks[0].image) : pl.image;
  const { cv, g, img, gold } = await shBase(src);
  const S = 640, X = (SHARE_W - S) / 2, Y = 110;
  g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 60; g.shadowOffsetY = 24;
  shRoundRect(g, X, Y, S, S, 28); g.fillStyle = '#222'; g.fill(); g.restore();
  if (img) { g.save(); shRoundRect(g, X, Y, S, S, 28); g.clip(); shCover(g, img, X, Y, S, S); g.restore(); }
  let y = Y + S + 92;
  g.textAlign = 'center';
  g.font = '800 54px ' + MAIN; g.fillStyle = 'rgba(232,226,214,0.94)';
  const nm = shWrap(g, pl.name, 900, 2);
  nm.forEach((ln, i) => g.fillText(ln, SHARE_W / 2, y + i * 62));
  y += nm.length * 62 + 10;
  g.font = '400 24px ' + MONO; g.fillStyle = 'rgba(232,226,214,0.5)';
  g.fillText(pl.tracks + ' SONGS  ·  BY ' + String(pl.creator === 'you' ? '@' + ((window.PROFILE || {}).handle || 'you') : pl.creator).toUpperCase(), SHARE_W / 2, y);
  g.textAlign = 'left';
  y += 70;
  tracks.forEach((t, i) => {
    const ry = y + i * 44;
    g.font = '400 26px ' + MONO; g.fillStyle = 'rgba(232,226,214,0.35)';
    g.fillText(String(i + 1).padStart(2, '0'), 90, ry);
    g.font = '700 26px ' + MAIN; g.fillStyle = 'rgba(232,226,214,0.9)';
    const title = shWrap(g, t.title, 480, 1)[0] || '';
    g.fillText(title, 150, ry);
    // the artist follows the name directly — one line, read as a pair
    const tw = g.measureText(title).width;
    g.font = '400 24px ' + MAIN; g.fillStyle = 'rgba(232,226,214,0.5)';
    g.fillText(shWrap(g, t.artist || '', SHARE_W - 90 - (150 + tw + 18), 1)[0] || '', 150 + tw + 18, ry);
  });
  shFooter(g, MAIN, MONO, gold);
  return cv;
}
/* Favourites: the five records as CDs on a ring around the handle — the
   profile's own wheel, flattened onto a card — clockwise from the top, and
   the same five named in that order beneath. */
async function buildFavsCard(P, favs) {
  const MAIN = "'DM Sans', system-ui, sans-serif", MONO = "'SUSE Mono', 'Courier New', monospace";
  const { cv, g, gold } = await shBase(favs[0] && favs[0].image);
  const CX = SHARE_W / 2, CY = 470, RING = 262, R = 104;
  const imgs = await Promise.all(favs.map(a => shLoadImage(a.image)));
  favs.forEach((a, i) => {
    const ang = -Math.PI / 2 + i * (Math.PI * 2 / favs.length);
    const x = CX + Math.cos(ang) * RING, y = CY + Math.sin(ang) * RING;
    // disc: shadow, cover clipped to the circle, then the label hole
    g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 34; g.shadowOffsetY = 14;
    g.fillStyle = '#222'; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.fill(); g.restore();
    if (imgs[i]) { g.save(); g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.clip(); shCover(g, imgs[i], x - R, y - R, R * 2, R * 2); g.restore(); }
    g.fillStyle = 'rgba(17,17,22,0.92)'; g.beginPath(); g.arc(x, y, R * 0.19, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.28)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, R * 0.19, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, R - 1, 0, Math.PI * 2); g.stroke();
    // the order, small, at the disc's foot
    g.font = '700 22px ' + MONO; g.fillStyle = 'rgba(232,226,214,0.55)'; g.textAlign = 'center';
    g.fillText(String(i + 1), x, y + R + 34); g.textAlign = 'left';
  });
  // the handle in the middle of the ring
  g.textAlign = 'center';
  g.font = '800 40px ' + MAIN; g.fillStyle = 'rgba(232,226,214,0.94)';
  g.fillText('@' + (P.handle || 'you'), CX, CY + 4);
  g.font = '400 19px ' + MONO; g.fillStyle = 'rgba(232,226,214,0.45)'; g.letterSpacing = '4px';
  g.fillText('FAVOURITE ALBUMS', CX, CY + 40);
  g.letterSpacing = '0px'; g.textAlign = 'left';
  // the five, named, in ring order
  const y0 = CY + RING + R + 110, ROW = 62, M = 110;
  favs.forEach((a, i) => {
    const y = y0 + i * ROW;
    g.font = '700 24px ' + MONO; g.fillStyle = 'rgba(232,226,214,0.35)';
    g.fillText(String(i + 1), M, y);
    g.font = '700 30px ' + MAIN; g.fillStyle = 'rgba(232,226,214,0.92)';
    const alb = shWrap(g, a.album, 520, 1)[0] || '';
    g.fillText(alb, M + 46, y);
    g.font = '400 26px ' + MAIN; g.fillStyle = 'rgba(232,226,214,0.55)';
    g.textAlign = 'right'; g.fillText(shWrap(g, a.artist + (a.year ? '  ·  ' + a.year : ''), 360, 1)[0] || '', SHARE_W - M, y); g.textAlign = 'left';
  });
  shFooter(g, MAIN, MONO, gold);
  return cv;
}
/* Artist (csharpdeveloper, 11-30): the photo as a big circle on its own
   wallpaper, the name under it, ARTIST · genre, the usual footer. */
async function buildArtistCard(name, image, genre) {
  const MAIN = "'DM Sans', system-ui, sans-serif", MONO = "'SUSE Mono', 'Courier New', monospace";
  const { cv, g, img, gold } = await shBase(image);
  const R = 300, CX = SHARE_W / 2, CY = 150 + R;
  g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 60; g.shadowOffsetY = 24;
  g.beginPath(); g.arc(CX, CY, R, 0, Math.PI * 2); g.fillStyle = '#222'; g.fill(); g.restore();
  if (img) { g.save(); g.beginPath(); g.arc(CX, CY, R, 0, Math.PI * 2); g.clip(); shCover(g, img, CX - R, CY - R, R * 2, R * 2); g.restore(); }
  let y = CY + R + 110;
  g.textAlign = 'center';
  g.font = '800 72px ' + MAIN; g.fillStyle = 'rgba(232,226,214,0.95)';
  const nm = shWrap(g, name, 900, 2);
  nm.forEach((ln, i) => g.fillText(ln, CX, y + i * 80));
  y += nm.length * 80 + 6;
  g.font = '400 26px ' + MONO; g.fillStyle = 'rgba(232,226,214,0.5)';
  g.fillText(('ARTIST' + (genre ? '  ·  ' + genre : '')).toUpperCase(), CX, y);
  g.textAlign = 'left';
  shFooter(g, MAIN, MONO, gold);
  return cv;
}
window.sdShareArtist = function (btn) {
  const scr = btn && btn.closest('.s-home-v3');
  const a = (scr && scr._album) || window.activeAlbum;
  if (!a || !a.artist) return;
  const job = shareJob('artist', a.artist, btn);
  if (job) openShareSheet(btn, job);
};

/* ── the sheet ──────────────────────────────────────────────── */
/* THE FULL-PAGE SHARE (12-01, Eric: "the exact same thing as the dm stories,
   where it becomes a full page share"): the cover blurred behind everything,
   a close button and "Share" up top, the Send to row (Your story + friends),
   the story card big in the middle, then Instagram · X · Save image. Same ids
   and classes the rest of this file drives (.sd-share-dm, .sd-share-preview
   canvas, .sd-share-note, [data-app]). */
function ensureShareSheet() {
  let ov = document.getElementById('sd-share');
  if (ov && ov.classList.contains('sd-sp')) return ov;
  if (ov) ov.remove();
  ov = document.createElement('div');
  ov.id = 'sd-share';
  ov.className = 'sd-sp';
  const app = (k, label) => `<button class="sd-sp-app" type="button" data-app="${k}"><span class="sd-sp-appic">${SHARE_APPS[k].svg}</span><span>${label}</span></button>`;
  ov.innerHTML = `
    <div class="sd-sp-bg"></div>
    <header class="sd-sp-hd">
      <button class="sd-sp-x" type="button" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <b class="sd-sp-title">Share</b><span class="sd-sp-sp"></span>
    </header>
    <div class="sd-share-dm"></div>
    <div class="sd-share-preview"><canvas></canvas><div class="sd-share-note"></div></div>
    <div class="sd-sp-apps">${app('ig', 'Instagram')}${app('tumblr', 'Tumblr')}${app('save', 'Save image')}</div>`;
  ov.addEventListener('click', e => e.stopPropagation());
  ov.querySelector('.sd-sp-x').addEventListener('click', closeShareSheet);
  ov.querySelectorAll('[data-app]').forEach(b => b.addEventListener('click', () => shareAct(ov, b.dataset.app, b)));
  ov.addEventListener('keydown', e => { if (e.key === 'Escape') closeShareSheet(); });
  return ov;
}
window.closeShareSheet = function () {
  const ov = document.getElementById('sd-share');
  if (ov) ov.classList.remove('open');
};

/* openShareSheet(el, job) — or the old (el, album, review), which becomes a
   review job so the log sheet's Share and shareMyReview keep working. */
window.openShareSheet = async function (triggerEl, job, review) {
  if (job && job.album && !job.build) job = shareJobReview(job, review || {});
  if (!job) return;
  const host = (triggerEl && triggerEl.closest && triggerEl.closest('.app-screen'))
             || document.querySelector('.app-screen') || document.body;
  const ov = ensureShareSheet();
  host.appendChild(ov);
  ov._job = job; ov._file = null;
  const bgEl = ov.querySelector('.sd-sp-bg');
  if (bgEl) bgEl.style.backgroundImage = job.bg ? `url("${String(job.bg).replace(/\/(\d+)x-/, '/250x250-').replace(/"/g, '%22')}")` : '';
  const ttl = ov.querySelector('.sd-sp-title'); if (ttl) ttl.textContent = job.title || 'Share';
  shareDmRow(ov, job);
  shareNote(ov, 'Building your card…', true);
  const shown = ov.querySelector('.sd-share-preview canvas');
  shown.getContext('2d').clearRect(0, 0, shown.width, shown.height);
  requestAnimationFrame(() => ov.classList.add('open'));

  const cv = await job.build();
  if (ov._job !== job) return;                    // another share opened meanwhile
  shown.width = cv.width; shown.height = cv.height;
  shown.getContext('2d').drawImage(cv, 0, 0);
  shareFit(ov);
  /* The blob is made HERE, not on the tap. Safari drops the user gesture that
     navigator.share needs if you await anything first, so the tap has to find
     the file already waiting. */
  try {
    const blob = await new Promise(res => cv.toBlob(res, 'image/png'));
    if (blob) ov._file = new File([blob], job.file || 'spindeck.png', { type: 'image/png' });
  } catch (e) { /* tainted canvas — the image buttons say so below */ }
  ov.querySelector('[data-app="save"]').disabled = !ov._file;
  if (!ov._file) shareNote(ov, "Couldn't build the image — the cover blocked the canvas read. Text and links still work.", true);
  else shareNote(ov, '', false);
};

/* THE CARD'S SIZE, IN CODE (12-01): as large as the box between the Send to
   row and the buttons allows, at the card's own ratio. CSS max-height on an
   absolutely placed canvas inside a flex item resolved to nothing on the phone
   (Eric: "way too small … doesn't show anything"), so it's measured. */
function shareFit(ov) {
  const box = ov && ov.querySelector('.sd-share-preview'), c = box && box.querySelector('canvas');
  if (!box || !c || !c.width) return;
  const W = box.clientWidth, H = box.clientHeight;
  if (!W || !H) { requestAnimationFrame(() => shareFit(ov)); return; }
  const k = Math.min(W / c.width, H / c.height);
  c.style.width = Math.floor(c.width * k) + 'px';
  c.style.height = Math.floor(c.height * k) + 'px';
  if (!ov._fitRO && window.ResizeObserver) { ov._fitRO = new ResizeObserver(() => shareFit(ov)); ov._fitRO.observe(box); }
}

/* SEND TO FRIENDS (csharpdeveloper, Eric 11-30: "share internally on the app
   to your friends thru the dm system"). A row of friends' faces at the top of
   the sheet (dms.js's list); tap to pick one or more, an optional message box
   and Send appear, and each pick gets the job's `dm` card in their thread. */
function shareDmRow(ov, job) {
  const box = ov.querySelector('.sd-share-dm');
  const fs = (job && job.dm && typeof sdDmFriends === 'function') ? sdDmFriends() : [];
  box.hidden = !fs.length;
  if (!fs.length) { box.innerHTML = ''; return; }
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  /* STORIES (12-01): "Your story" leads the row; a passed-on review posts as a repost (stories.js sdStoryAdd) */
  const P0 = window.PROFILE || {};
  const story = typeof sdStoryAdd === 'function'
    ? `<button class="sd-share-dm-face sd-share-dm-story" type="button"><span class="sd-share-dm-av" style="background-image:url('${esc(P0.pic || (typeof feedFace === 'function' ? feedFace('you') : ''))}')"><b>+</b></span><span>Your story</span></button>` : '';
  box.innerHTML = `
    <div class="sd-share-dm-hd">Send to</div>
    <div class="sd-share-dm-faces">${story}${fs.map(f => `
      <button class="sd-share-dm-face" type="button" data-u="${esc(f.user)}"><span class="sd-share-dm-av" style="background-image:url('${esc(f.face)}')"><i>✓</i></span><span>${esc(f.user)}</span></button>`).join('')}
    </div>
    <form class="sd-share-dm-go" hidden>
      <input class="sd-share-dm-msg" type="text" placeholder="Add a message…" autocomplete="off" enterkeyhint="send">
      <button class="sd-share-dm-send" type="submit">Send</button>
    </form>`;
  const form = box.querySelector('.sd-share-dm-go'), sendBtn = box.querySelector('.sd-share-dm-send');
  const picked = () => [...box.querySelectorAll('.sd-share-dm-face.on')].map(b => b.dataset.u);
  const sb = box.querySelector('.sd-share-dm-story');
  if (sb) sb.addEventListener('click', () => {
    if (sb.classList.contains('done')) return;
    // the story's preview first (stories.js confirmPost): Post marks this done
    sdStoryAdd(job.dm, ov.closest('.app-screen') || ov.parentNode, it => {
      sb.classList.add('done'); sb.querySelector('b').textContent = '✓';
      shareNote(ov, it.by ? 'Reposted to your story.' : 'Added to your story.');
    });
  });
  box.querySelectorAll('.sd-share-dm-face:not(.sd-share-dm-story)').forEach(b => b.addEventListener('click', () => {
    b.classList.toggle('on');
    const n = picked().length;
    form.hidden = !n;
    sendBtn.textContent = n > 1 ? 'Send separately (' + n + ')' : 'Send';
    if (typeof sdHaptic === 'function') try { sdHaptic(); } catch (e) {}
  }));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const who = picked(); if (!who.length) return;
    const note = box.querySelector('.sd-share-dm-msg').value.trim();
    who.forEach(u => window.sdDmSend(u, job.dm, note));
    box.querySelectorAll('.sd-share-dm-face.on').forEach(b => b.classList.remove('on'));
    box.querySelector('.sd-share-dm-msg').value = '';
    form.hidden = true;
    shareNote(ov, 'Sent to ' + (who.length > 1 ? who.length + ' friends' : who[0]) + '.');
  });
}

/* A toast over the card. `sticky` keeps it up (building, or a failure that
   the buttons need explaining); otherwise it shows for a beat and goes. */
function shareNote(ov, msg, sticky) {
  const n = ov.querySelector('.sd-share-note');
  clearTimeout(n._t);
  n.textContent = msg;
  n.classList.toggle('is-on', !!msg);
  if (msg && !sticky) n._t = setTimeout(() => n.classList.remove('is-on'), 1500);
}
function shareCopy(text) {
  try { return navigator.clipboard.writeText(text); } catch (e) { return Promise.reject(e); }
}
function shareAct(ov, app, btn) {
  const job = ov._job; if (!job) return;
  const words = job.text + (job.url ? ' ' + job.url : '');
  const nav = (data) => navigator.share ? navigator.share(data).catch(() => {}) : null;
  if (app === 'ig') {
    if (ov._file && navigator.canShare && navigator.canShare({ files: [ov._file] })) nav({ files: [ov._file], title: 'Spindeck', text: job.text });
    else shareNote(ov, ov._file ? 'Save the image below, then post it to Instagram.' : 'No image to share yet.');
  } else if (app === 'tumblr') {
    /* Tumblr (12-01, in X's place): the share tool takes a link + caption; the
       picture goes up from Save image (a web page can't hand Tumblr a file) */
    window.open('https://www.tumblr.com/widgets/share/tool?posttype=link&canonicalUrl=' + encodeURIComponent(job.url || SHARE_URL)
      + '&title=' + encodeURIComponent(job.sub || 'Spindeck') + '&caption=' + encodeURIComponent(job.text || ''), '_blank', 'noopener');
  } else if (app === 'x') {
    window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(words), '_blank', 'noopener');
  } else if (app === 'sms') {
    if (navigator.share) nav({ text: job.text, url: job.url });
    else window.location.href = 'sms:?&body=' + encodeURIComponent(words);
  } else if (app === 'link') {
    shareCopy(job.url || SHARE_URL).then(() => shareNote(ov, 'Link copied.'), () => shareNote(ov, job.url));
  } else if (app === 'save') {
    shareSave(ov);
  } else if (app === 'copytext') {
    shareCopy(words).then(() => shareNote(ov, 'Text copied.'), () => shareNote(ov, 'Select the text above to copy it.'));
  } else if (app === 'sendtext') {
    if (navigator.share) nav({ text: words });
    else window.location.href = 'sms:?&body=' + encodeURIComponent(words);
  }
}
function shareSave(ov) {
  if (!ov._file) return;
  const url = URL.createObjectURL(ov._file);
  const a = document.createElement('a');
  a.href = url; a.download = ov._file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  shareNote(ov, 'Saved.');
}

/* Resolve the album + your saved draft behind a share button, wherever it sits. */
window.shareMyReview = function (btn, albumName) {
  const arch = window.ARCHIVE || [];
  const scr = btn && btn.closest('.s-home-v3');
  const album = (albumName && arch.find(a => a.album === albumName))
             || (window.shellAlbum ? shellAlbum(scr) : null);
  if (!album) return;
  const d = (window.albumDraft && albumDraft(album)) || {};
  openShareSheet(btn, shareJobReview(album, { rating: d.rating || 0, text: d.text || '', songs: d.songs || [] }));
};

/* ══ THE STORY CARD (csharpdeveloper, Eric 12-01: "make things match our
   current aesthetic … the exact same thing as the dm stories, where it becomes
   a full page share … styled like we do it now with rating and album, and if u
   just share directly from the album or artist page it just shows the overall
   ratings and for artist it shows several albums … the spindeck logo in the
   lower right, the full one"). A 1080×1920 (9:16, an Instagram story) picture
   of the DM story (stories.js): blurred cover, who shared it, big score +
   discs, the CD, title / artist, the review on a feathered dark backing, then
   the song reviews (or an artist's albums), the belt logo + wordmark lower
   right. The content block is laid out first and shrunk to fit (CD, then
   review lines, then rows), then centred in the space between header and logo.

   spec = { kind: 'album' | 'artist', image, title, artist, year,
            who: { name, face, sub }, rating, avg, avgLine, text,
            rows: [{ n, title, rating, image?, sub? }], rowsLabel } */
const SC_W = 1080, SC_H = 1920;
const SC_MAIN = "'DM Sans', system-ui, sans-serif";
function scWallpaper(g, img, accent) {
  g.fillStyle = '#0d0d12'; g.fillRect(0, 0, SC_W, SC_H);
  if (img) {
    const small = document.createElement('canvas');
    small.width = 36; small.height = 64;
    const sg = small.getContext('2d'); sg.imageSmoothingQuality = 'high';
    shCover(sg, img, 0, 0, 36, 64);
    g.save(); g.imageSmoothingQuality = 'high'; g.globalAlpha = 0.55;
    try { g.filter = 'blur(40px)'; } catch (e) {}
    const o = 0.15;
    g.drawImage(small, -SC_W * o, -SC_H * o, SC_W * (1 + 2 * o), SC_H * (1 + 2 * o));
    g.restore();
  }
  if (accent) {                                   // the story's colour glow behind the CD
    const r = g.createRadialGradient(SC_W / 2, SC_H * 0.36, 0, SC_W / 2, SC_H * 0.36, SC_W * 0.9);
    r.addColorStop(0, accent); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.globalAlpha = 0.35; g.fillStyle = r; g.fillRect(0, 0, SC_W, SC_H); g.restore();
  }
  const ramp = g.createLinearGradient(0, 0, 0, SC_H);
  ramp.addColorStop(0, 'rgba(10,10,14,0.45)'); ramp.addColorStop(0.5, 'rgba(10,10,14,0.30)'); ramp.addColorStop(1, 'rgba(10,10,14,0.80)');
  g.fillStyle = ramp; g.fillRect(0, 0, SC_W, SC_H);
}
/* a soft dark backing: the shadow of a rect drawn off-canvas — feathered on
   every engine (ctx.filter isn't everywhere) */
function scFeather(g, x, y, w, h, a) {
  g.save();
  g.shadowColor = 'rgba(0,0,0,' + a + ')'; g.shadowBlur = 34; g.shadowOffsetX = 4000;
  g.fillStyle = '#000'; g.fillRect(x - 4000 + 14, y + 10, w - 28, h - 20);
  g.restore();
}
function scDiscs(g, cx, cy, r, step, val, gold, empty, hole) {
  let x = cx - step * 2;
  for (let i = 0; i < 5; i++) { shVinyl(g, x, cy, r, gold, empty, hole, val - i); x += step; }
}
function scEllipsis(g, t, w) {
  t = String(t || '');
  if (g.measureText(t).width <= w) return t;
  while (t.length && g.measureText(t + '…').width > w) t = t.slice(0, -1);
  return t + '…';
}
async function buildStoryCard(spec) {
  try { await Promise.all(['800 60px', '700 40px', '400 38px'].map(f => document.fonts.load(f + " 'DM Sans'"))); } catch (e) {}
  const cv = document.createElement('canvas'); cv.width = SC_W; cv.height = SC_H;
  const g = cv.getContext('2d');
  const [img, face, word] = await Promise.all([
    spec.image ? shLoadImage(spec.image) : null,
    spec.who && spec.who.face ? shLoadImage(spec.who.face) : null,
    shLoadImage('images/spindeck-wordmark-white.png')]);
  const rowImgs = await Promise.all((spec.rows || []).slice(0, 5).map(r => r.image ? shLoadImage(r.image) : null));
  let cols = {};
  try { cols = (spec.image && (await computeAlbumColors(spec.image))) || {}; } catch (e) {}
  const GOLD = '#e8a83c', INK = '#f3eee6', DIM = 'rgba(243,238,230,0.62)', EMPTY = 'rgba(255,255,255,0.26)', HOLE = '#1a1a20';
  scWallpaper(g, img, cols.box1color);
  const M = 80;

  // ── who shared it (top left): face, name, what they did
  if (spec.who) {
    const FY = 104, FR = 44;
    g.save(); g.beginPath(); g.arc(M + FR, FY + FR, FR, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#2a2a2e'; g.fillRect(M, FY, FR * 2, FR * 2);
    if (face) shCover(g, face, M, FY, FR * 2, FR * 2);
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3;
    g.beginPath(); g.arc(M + FR, FY + FR, FR + 1.5, 0, Math.PI * 2); g.stroke();
    g.textAlign = 'left'; g.fillStyle = INK; g.font = '700 40px ' + SC_MAIN;
    g.fillText(scEllipsis(g, spec.who.name, 700), M + FR * 2 + 26, FY + 40);
    g.fillStyle = DIM; g.font = '400 30px ' + SC_MAIN;
    g.fillText(scEllipsis(g, spec.who.sub || '', 700), M + FR * 2 + 26, FY + 82);
  }

  // ── measure the content block, shrinking until it fits
  const TOP = 250, BOT = SC_H - 190, AVAIL = BOT - TOP, TW = SC_W - M * 2;
  const isA = spec.kind === 'artist';
  g.font = '700 62px ' + SC_MAIN;
  const titleLines = shWrap(g, spec.title, TW, 2);
  const allText = (spec.text || '').trim();
  let revMax = 7, rowMax = Math.min(5, (spec.rows || []).length), S = 560;
  const ROW_H = isA ? 96 : 66;
  const layout = () => {
    g.font = '400 38px ' + SC_MAIN;
    const rev = allText ? shWrap(g, allText, TW - 64, revMax) : [];
    const h = { score: 236, cd: S, title: 30 + titleLines.length * 72 + 54, rev: rev.length ? 40 + rev.length * 54 + 48 : 0,
      rows: rowMax ? 44 + 52 + rowMax * ROW_H : 0 };
    return { rev, h, total: h.score + h.cd + h.title + h.rev + h.rows };
  };
  let L = layout();
  while (L.total > AVAIL && S > 340) { S -= 20; L = layout(); }
  while (L.total > AVAIL && revMax > 3) { revMax--; L = layout(); }
  while (L.total > AVAIL && rowMax > 2) { rowMax--; L = layout(); }
  let y = TOP + Math.max(0, (AVAIL - L.total) / 2);
  const CX = SC_W / 2;

  // ── the score: big number + its line, discs under (the story's block)
  const mine = spec.rating > 0, val = mine ? spec.rating : (spec.avg || 0);
  g.font = '800 156px ' + SC_MAIN;
  const num = val ? val.toFixed(1) : '–', nw = g.measureText(num).width;
  const T = (window.sdT || ((k, e) => e != null ? e : k));
  const l1 = mine ? '@' + spec.who.name : (isA ? T('Artist') : T('Average'));
  const l2 = mine ? (spec.avg ? T('avg', 'avg') + ' ' + spec.avg.toFixed(1) : T('rating', 'rating')) : (spec.avgLine || '');
  g.font = '700 34px ' + SC_MAIN; const w1 = g.measureText(l1).width;
  g.font = '400 28px ' + SC_MAIN; const w2 = g.measureText(l2).width;
  const sw = Math.min(380, Math.max(w1, w2)), gx = CX - (nw + 24 + sw) / 2, base = y + 130;
  g.textAlign = 'left';
  g.font = '800 156px ' + SC_MAIN; g.fillStyle = mine ? GOLD : INK; g.fillText(num, gx, base);
  g.font = '700 34px ' + SC_MAIN; g.fillStyle = INK; g.fillText(scEllipsis(g, l1, 380), gx + nw + 24, base - 40);
  g.font = '400 28px ' + SC_MAIN; g.fillStyle = DIM; g.fillText(scEllipsis(g, l2, 380), gx + nw + 24, base);
  scDiscs(g, CX, base + 62, 24, 60, val, mine ? GOLD : INK, EMPTY, HOLE);
  y += L.h.score;

  // ── the CD (an artist: their round photo)
  const cy = y + S / 2;
  g.save(); g.shadowColor = 'rgba(0,0,0,0.55)'; g.shadowBlur = 60; g.shadowOffsetY = 26;
  g.beginPath(); g.arc(CX, cy, S / 2, 0, Math.PI * 2); g.fillStyle = '#17171b'; g.fill(); g.restore();
  if (img) { g.save(); g.beginPath(); g.arc(CX, cy, S / 2, 0, Math.PI * 2); g.clip(); shCover(g, img, CX - S / 2, cy - S / 2, S, S); g.restore(); }
  g.strokeStyle = 'rgba(255,255,255,0.12)'; g.lineWidth = 3;
  g.beginPath(); g.arc(CX, cy, S / 2 - 1.5, 0, Math.PI * 2); g.stroke();
  if (!isA) {
    if (g.createConicGradient) {                  // the CD's sheen
      const sheen = g.createConicGradient(0.5, CX, cy);
      [[0, 0], [0.08, 0], [0.13, 0.2], [0.2, 0], [0.5, 0], [0.58, 0.14], [0.66, 0], [1, 0]].forEach(([s, a]) => sheen.addColorStop(s, 'rgba(255,255,255,' + a + ')'));
      g.save(); g.globalCompositeOperation = 'screen'; g.beginPath(); g.arc(CX, cy, S / 2, 0, Math.PI * 2); g.fillStyle = sheen; g.fill(); g.restore();
    }
    const hr = S * 0.11;
    g.fillStyle = 'rgba(220,220,230,0.45)'; g.beginPath(); g.arc(CX, cy, hr, 0, Math.PI * 2); g.fill();
    g.fillStyle = HOLE; g.beginPath(); g.arc(CX, cy, hr * 0.38, 0, Math.PI * 2); g.fill();
  }
  y += S;

  // ── title, artist · year
  g.textAlign = 'center';
  y += 30;
  g.font = '700 62px ' + SC_MAIN; g.fillStyle = INK;
  titleLines.forEach(t => { y += 72; g.fillText(t, CX, y - 14); });
  g.font = '400 38px ' + SC_MAIN; g.fillStyle = DIM;
  y += 50; g.fillText(scEllipsis(g, isA ? T('Artist') : (spec.artist || '') + (spec.year ? '  ·  ' + spec.year : ''), TW), CX, y - 6);
  y += 4;

  // ── the review, on a feathered backing
  if (L.rev.length) {
    y += 40;
    const bh = L.rev.length * 54 + 48;
    scFeather(g, M - 10, y, TW + 20, bh, 0.5);
    g.textAlign = 'left'; g.font = '400 38px ' + SC_MAIN; g.fillStyle = INK;
    L.rev.forEach((t, i) => g.fillText(t, M + 22, y + 24 + 40 + i * 54));
    y += bh;
  }

  // ── song reviews / top songs / albums
  if (rowMax) {
    y += 44;
    g.textAlign = 'left'; g.font = '700 26px ' + SC_MAIN; g.fillStyle = DIM;
    try { g.letterSpacing = '3px'; } catch (e) {}
    g.fillText(T(spec.rowsLabel || 'Songs').toUpperCase(), M, y + 30);
    try { g.letterSpacing = '0px'; } catch (e) {}
    y += 52;
    spec.rows.slice(0, rowMax).forEach((r, i) => {
      const mid = y + ROW_H / 2;
      let x = M;
      if (isA) {
        const T = 76;
        g.save(); shRoundRect(g, x, mid - T / 2, T, T, 10); g.clip(); g.fillStyle = '#2a2a2e'; g.fillRect(x, mid - T / 2, T, T);
        if (rowImgs[i]) shCover(g, rowImgs[i], x, mid - T / 2, T, T);
        g.restore();
        x += T + 24;
      } else {
        g.textAlign = 'left'; g.font = '400 30px ' + SC_MAIN; g.fillStyle = DIM; g.fillText(String(r.n || i + 1), x, mid + 11);
        x += 56;
      }
      const discW = 26 * 4 + 22, rx = SC_W - M - discW;
      g.font = '800 32px ' + SC_MAIN; g.fillStyle = GOLD; g.textAlign = 'right';
      g.fillText((+r.rating || 0).toFixed(1), rx - 22, mid + 11);
      g.textAlign = 'left';
      const tw = rx - 22 - 80 - x;
      if (isA && r.sub) {
        g.font = '700 32px ' + SC_MAIN; g.fillStyle = INK; g.fillText(scEllipsis(g, r.title, tw), x, mid - 4);
        g.font = '400 26px ' + SC_MAIN; g.fillStyle = DIM; g.fillText(scEllipsis(g, r.sub, tw), x, mid + 30);
      } else {
        g.font = (isA ? '700' : '400') + ' 32px ' + SC_MAIN; g.fillStyle = INK; g.fillText(scEllipsis(g, r.title, tw), x, mid + 11);
      }
      let dx = rx + 11;
      for (let k = 0; k < 5; k++) { shVinyl(g, dx, mid, 11, GOLD, EMPTY, HOLE, (+r.rating || 0) - k); dx += 26; }
      y += ROW_H;
    });
  }

  // ── the full logo, lower right: the INTRO's belt-drive mark (12-01, Eric: "the
  //    one we use for the transition animation") — belt, record, its centre,
  //    motor, stroked like .sd-intro-draw (26 in its -20 -20 1140 1005 box) — + wordmark
  const LH = 66, WH = 32, LB = SC_H - 92;
  let lx = SC_W - M;
  g.save(); g.globalAlpha = 0.92;
  if (word) { const ww = word.width * (WH / word.height); g.drawImage(word, lx - ww, LB - WH / 2, ww, WH); lx -= ww + 20; }
  g.restore();
  const k = LH / 1005, LW = 1140 * k;
  g.save();
  g.translate(lx - LW, LB - LH / 2); g.scale(k, k); g.translate(20, 20);
  g.strokeStyle = 'rgba(243,238,230,0.92)'; g.lineWidth = 34; g.lineCap = 'round'; g.lineJoin = 'round';
  if (typeof SD_INTRO_BELT === 'string' && typeof Path2D === 'function') g.stroke(new Path2D(SD_INTRO_BELT));
  [[480.68, 479.79, 409.75], [480.68, 479.79, 41.85], [969.17, 833.22, 79.7]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); });
  g.restore();
  return cv;
}

/* ── the specs each kind of share gets ── */
function scTracks(album, ms) {
  if (typeof window.sdDzTracks !== 'function' || !album) return Promise.resolve(null);
  return Promise.race([window.sdDzTracks(album).catch(() => null), new Promise(r => setTimeout(() => r(null), ms || 2500))]);
}
function scMySongs(album) {
  let all = {}; try { all = logDrafts(); } catch (e) {}
  const m = new Map();
  const alb = all['album::' + album.album + '::' + (album.artist || '')];
  ((alb && alb.songs) || []).forEach(s => { if (s && s.title && +s.rating > 0) m.set(s.title, +s.rating); });
  const tail = '::' + album.album;
  Object.keys(all).forEach(k => { if (k.startsWith('song::') && k.endsWith(tail) && +all[k].rating > 0) m.set(k.slice(6, -tail.length), +all[k].rating); });
  return [...m].map(([title, rating]) => ({ title, rating }));
}
const scK = n => n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n || 0);
function scYou() { const P = window.PROFILE || {}; return { name: P.handle || 'you', face: P.pic || (typeof feedFace === 'function' ? feedFace('you') : '') }; }
// a review: yours (with your song ratings) or someone else's (`by`)
async function scReviewSpec(album, review) {
  if (!(review.rating > 0) && !(review.text || '').trim()) return scAlbumSpec(album);
  const you = scYou(), by = review.by;
  const T = (window.sdT || ((k, e) => e != null ? e : k));
  const did = (review.text || '').trim() ? T('reviewed') : T('rated');
  const who = by ? { name: by, face: review.face || (typeof feedFace === 'function' ? feedFace(by) : ''), sub: did + ' · ' + T('shared by', 'shared by') + ' @' + you.name }
                 : { name: you.name, face: you.face, sub: did };
  let rows = [];
  if (!by) {
    const mine = scMySongs(album);
    if (mine.length) {
      const list = await scTracks(album, 2000);
      const pos = new Map((list || []).map(t => [t.title, t.pos]));
      rows = mine.map(s => ({ n: pos.get(s.title) || '·', title: s.title, rating: s.rating }))
        .sort((a, b) => (+a.n || 99) - (+b.n || 99));
    }
  }
  return { kind: 'album', image: album.image, title: album.album, artist: album.artist, year: album.year, who,
    rating: +review.rating || 0, avg: +album.rating || 0, text: review.text || '', rows, rowsLabel: 'Song reviews' };
}
// the album as it stands: the overall score and its top songs
const scKo = n => n >= 1e4 ? (n / 1e4).toFixed(n < 1e5 ? 1 : 0).replace(/\.0$/, '') + '만' : Math.round(n).toLocaleString('ko-KR');
async function scAlbumSpec(album) {
  const T = (window.sdT || ((k, e) => e != null ? e : k));
  const list = await scTracks(album, 2500);
  const agg = typeof songsFor === 'function' ? songsFor(album) : [];
  const rows = (list || []).slice().sort((a, b) => (b.rank || 0) - (a.rank || 0)).slice(0, 5)
    .map(t => ({ n: t.pos, title: t.title, rating: (agg[t.n] || {}).rating || 4 }));
  const you = scYou();
  return { kind: 'album', image: album.image, title: album.album, artist: album.artist, year: album.year,
    who: { name: you.name, face: you.face, sub: T('shared an album') }, rating: 0, avg: +album.rating || 0,
    avgLine: album.reviewCount ? ((window.sdLang && sdLang.get() === 'ko') ? '평가 ' + scKo(album.reviewCount) + '개' : scK(album.reviewCount) + ' ratings') : T('community'), rows, rowsLabel: 'Top songs' };
}
// an artist: the average of their albums, several of them listed
function scArtistSpec(name, image) {
  const T = (window.sdT || ((k, e) => e != null ? e : k));
  const albs = (window.ARCHIVE || []).filter(a => a.artist === name);
  const rated = albs.filter(a => +a.rating > 0);
  const avg = rated.length ? rated.reduce((s, a) => s + +a.rating, 0) / rated.length : 0;
  const you = scYou();
  return { kind: 'artist', image, title: name, who: { name: you.name, face: you.face, sub: T('shared an artist') },
    rating: 0, avg, avgLine: (window.sdLang && sdLang.get() === 'ko') ? '앨범 ' + albs.length + '개' : albs.length + ' album' + (albs.length === 1 ? '' : 's'),
    rows: albs.slice().sort((a, b) => (b.reviewCount || 0) - (a.reviewCount || 0)).slice(0, 5)
      .map(a => ({ title: a.album, sub: String(a.year || ''), rating: +a.rating || 0, image: a.image })), rowsLabel: 'Albums' };
}
