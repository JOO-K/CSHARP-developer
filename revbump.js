/* ============================================================
   REVIEW TEXT, A TOUCH LARGER (csharpdeveloper, Eric 2026-12-11: "make the
   text in the review boxes 1px larger for all text sizes, it's a bit small,
   and for larger phones 1.5px — it's a bit small on my friend's larger iPhone").

   The review cards (.v3-rev-card and their parts: .v3-rev-* / .v3-rsp-* — the
   feed, the album page's list, the profile, the artist page, the review
   popup, Swipe's reviews sheet) take their sizes from dozens of rules, so —
   the way fontbump.js does it — every px font-size in a rule whose selector
   names a review-card part (exact class names, so the album page's own
   .v3-rev-score / -filter / -write / -opts … are NOT touched) is rewritten
   ONCE, in place, at startup:
     +1px, or +1.5px on html.sd-bigphone (a 420px+ phone, set in index.html).
   em / rem / % sizes follow their bumped parent.
   ============================================================ */
(function sdRevBump() {
  var root = document.documentElement;
  var ADD = root.classList.contains('sd-bigphone') ? 1.5 : 1;
  // a review card, or EXACTLY one of the classes revCardInner (app.js) builds a card from
  var REV = /\.v3-(rev-card[\w-]*|rsp-[\w-]+|rev-(acts|av|big|big-n|cmt|cmts|cmt-av|cmt-body|cmt-more|editbtn|foot|name|name-row|pin-chip|record|record-[\w-]+|score-like|share-lbl|sharebtn|sub|text|time|top-acts|who|likes))(?![\w-])/;
  var SKIP = /^$/;                                               // (kept as a hook: nothing excluded now that REV is exact)
  var SHEETS = /\/(app|doomscroll|light|dms)\.css(\?|$)/;
  var done = typeof WeakSet === 'function' ? new WeakSet() : null;

  function bump(v) {
    var m = /^([\d.]+)px$/.exec(v);
    return m ? (Math.round((parseFloat(m[1]) + ADD) * 100) / 100) + 'px' : null;
  }
  function walk(rules) {
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i], sel = r.selectorText || '';
      if (r.style && r.style.fontSize && REV.test(sel)) {
        // a comma list: only when every part is a review-card part and none is an album-page control
        var parts = sel.split(','), ok = parts.every(function (p) { return REV.test(p) && !SKIP.test(p); });
        if (ok) {
          var nv = bump(r.style.fontSize.trim());
          if (nv) r.style.setProperty('font-size', nv, r.style.getPropertyPriority('font-size'));
        }
      }
      if (r.cssRules && r.cssRules.length) walk(r.cssRules);   // @media, @supports, @container
    }
  }
  function run() {
    var sheets = document.styleSheets;
    for (var i = 0; i < sheets.length; i++) {
      var s = sheets[i], node = s.ownerNode;
      if ((done && done.has(s)) || !node || node.tagName !== 'LINK' || !SHEETS.test(node.href || '')) continue;
      var rules; try { rules = s.cssRules; } catch (e) { continue; }
      if (!rules) continue;
      walk(rules);
      if (done) done.add(s);
    }
  }
  run();
  window.addEventListener('load', run);   // a sheet still loading at first run gets done here (once each)
  window.sdRevBump = { run: run, ADD: ADD };
})();
