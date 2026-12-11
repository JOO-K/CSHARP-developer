/* ════════════════════════════════════════════════════════════════════════════
   ARTIST PROMOS IN SWIPE (csharpdeveloper, 12-10) — STARTING OVER.
   Eric: "these are pretty bad, let's start from scratch: a blank page with
   just the Aerosmith logo, nothing else, on the beige background, as the only
   marketing promo on right now, so I can dial it in."

   So: one promo ('aero'), a beige card with the logo centred. No tag, no
   hint, no entry animation. Built up from here a piece at a time.
   (The earlier two rounds are parked, unloaded, in promos-old/.)

   doomscroll.js owns WHERE they go (every 4th card, sd-doom-promos switch on
   the Genres page), pauses the album audio while one is on screen, and moves
   the CD with its album's card next to a promo (trackCd).
   window.SDPromo = { ids, pick(), html(id), observe(el, scroller), focus(el), blur() }
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  const IDS = ['aero'];
  const P = {
    aero: () => `<img class="pm-logo" src="images/mk/aero-logo-ink.png" alt="Aerosmith" draggable="false">`,
  };
  // preload + decode the logos up front, so the circle never waits on an image (12-10)
  ['images/mk/aero-logo-ink.png'].forEach(src => { const im = new Image(); im.src = src; if (im.decode) im.decode().catch(() => {}); });
  const pick = () => IDS[Math.floor(Math.random() * IDS.length)];
  const html = id => `<section class="ds-promo pm-${id}" data-promo="${id}">${P[id]()}</section>`;
  window.SDPromo = { ids: IDS, pick, html, observe() {}, focus(el) { el.classList.add('pm-focus'); }, blur() { document.querySelectorAll('.ds-promo.pm-focus').forEach(x => x.classList.remove('pm-focus')); } };
})();
