/* ============================================================
   FEEDBACK — the user-testing chrome (csharpuser, 2026-09-25; cut down
   2026-09-26: the Patch notes panel and the tester's page rail are gone —
   "lets just make it so the feedback box that pops up has no text, just a
   textbox and post"). PATCH_NOTES stays as data: its top date is the build
   tag on every recording and every note.
   Eric: "we are reappropriating this website to be more about user testing
   … replace [the dev stuff] with patchnotes in the upper left with a
   feedback button next to it". Two buttons in the toolbar's left section
   (index.html) open two popovers built here. Desktop viewer only; loads
   last and touches nothing in app.js.

   The dev toolbar, the left page rail and the recs bar are still in the
   page — `?tools` on the URL brings them back (body.sd-tools, app.js), the
   same switch the mobile side already had.

   ADDING A NOTE: put a new entry at the TOP of PATCH_NOTES. `date` is shown
   as written; `items` are one line each, in tester language (what changed
   for the person holding the phone, not how). The newest entry is marked.
   ============================================================ */

const PATCH_NOTES = [
  {
    date: '4 Dec 2026',
    title: 'One typeface, friends in Swipe',
    items: [
      'Import your music, at the bottom of your profile: your Rate Your Music ratings and reviews, and your Spotify or Apple Music library and listening, from the files those apps let you download.',
      'The whole app uses one typeface now, including the labels under your profile counts.',
      'Ratings use a round dot with a little more room after the first number.',
      'Swipe shows which friends listened to the album (and who reviewed it, in gold) beside the CD. Tap them for the reviews.',
      'On an album page, the Rate album circle has a + and gives a little hop now and then until you rate it.',
    ],
  },
  {
    date: '3 Dec 2026',
    title: 'Recent activity',
    items: [
      'Recent activity sits at the top of Messages (the music note). Likes, replies, follows and milestones are gathered there instead of in your chats.',
      'Updates come in batches: “velvetblast and 3 others liked your review of Loveless”.',
      'When one of your reviews takes off, Recent activity tells you, with its likes, views and replies.',
      'The row of friends’ pictures at the top of Messages is gone.',
    ],
  },
  {
    date: '1 Dec 2026',
    title: 'Messages and sharing',
    items: [
      'Notifications live in Messages now: when someone likes or replies to your review, or follows you, it shows up in your chat with them.',
      'Milestones (like a review passing 100 upvotes) come from the official Spindeck chat.',
      'The bell is gone; this Patch notes button sits in its place.',
      'Sharing is a full page with a picture card. Send it to friends, post it to Instagram or Tumblr, or save it.',
      'The album page has a Share button next to Favorite, and your own reviews have a share icon.',
      'Tap the CD on an album page, or on an album someone sent you, to hear it in Swipe.',
      'Swipe: search artists, albums and songs. Pick an album to go through that artist’s albums in the order they came out.',
      'Artist pages have a Preview button that plays through their albums in Swipe.',
    ],
  },
  {
    date: '30 Nov 2026',
    title: 'Messages',
    items: [
      'The paper plane at the top opens your messages with friends.',
      'Send an album, an artist or a review to friends from any Share.',
      'Swipe pulls from all of Deezer now, so it never runs out of albums.',
      'Trending’s rows (New Releases, Top Albums, Genres) come from Deezer.',
    ],
  },
  {
    date: '23 Nov 2026',
    title: 'Artist pages and reviews',
    items: [
      'Artist pages list their popular songs with a heart on each; View more opens the full list.',
      'Your posted reviews open ready to edit; a bar at the top tells you when you have unsaved changes.',
      'Artist names open the artist page wherever you see them.',
      'Swipe has one column of buttons: Like · Listened · Later · Reviews · Share.',
    ],
  },
  {
    date: '9 Nov 2026',
    title: 'Trending is Swipe',
    items: [
      'Trending opens straight into Swipe: one album per screen, its preview playing, swipe for the next.',
      'Pick genres (or For You) from the button at the top left.',
      'Lyrics mode shows a song’s lyrics line by line as it plays.',
    ],
  },
  {
    date: '13 Oct 2026',
    title: 'Version 0.20',
    items: [
      'Settings work now: Dark / Light / Auto theme, Reduce motion, and which notifications you get.',
      'Connect Deezer in Settings to fill the app with your own albums (Spotify and Last.fm are coming).',
      'A switch for whether people on Spindeck can see what you’re listening to.',
      'Back is smarter: going back from an album returns to your search as you left it, and friends’ profiles, Settings and Notifications all go back where you came from.',
      'Closing the rate sheet from the + search takes you back to that search.',
      'Your profile’s saved things: Fav songs · Fav albums · Listened · Listen later.',
      'Delete your own comments with the trash icon beside the heart.',
    ],
  },
  {
    date: '25 Sep 2026',
    title: 'Simpler, calmer',
    items: [
      'Plain line icons everywhere — the dot-matrix icons, the belt heart and the pulley bubble are gone.',
      'The blue POPULAR REVIEW ribbon is gone; nothing wraps round a face any more.',
      'Almost nothing moves on its own now: no spinning records, scrolling quotes, pulsing dots or blinking cursors.',
      'Profile has a Picks section — Favourite songs · Listened · Listen later — between the stats and the pinned reviews.',
      'Dev tools are out of the viewer. This panel and the Feedback button replace them.',
    ],
  },
  {
    date: '24 Sep 2026',
    title: 'The review sheet',
    items: [
      'Tap a friend’s review under the deck to open it as a sheet with its comments and a place to reply.',
      'Short reviews (two lines or fewer) sit centred; longer ones keep their left edge, with View more.',
      'Popular community reviews are dealt into the friends deck now and then.',
    ],
  },
  {
    date: '23 Sep 2026',
    title: 'Home is your friends',
    items: [
      'Home shows a deck of your friends’ recent reviews — swipe the covers to move through them.',
      'Search has its own button in the bottom bar: Home · Search · Trending · Profile.',
      'The bottom bar is a plain pill; the CD console still opens up out of it.',
    ],
  },
  {
    date: '22 Sep 2026',
    title: 'Reviews only',
    items: [
      'This build is about reviews. The Shop, Playlists and the "friends listening now" ticker are gone.',
      'Profile is your card, your stats, your pinned reviews and your review history.',
      'The Album Wall (Trending) stays.',
    ],
  },
];

/* Where feedback goes. Set FEEDBACK_TO to an email address and Send opens a
   prefilled mail; leave it empty and Send copies the note to the clipboard
   for the tester to paste wherever they talk to you. */
const FEEDBACK_TO = '';

(function () {
  const $ = id => document.getElementById(id);

  function closeAll() {
    const p = $('fb-pop'); if (p) p.hidden = true;
    const b = $('btn-feedback'); if (b) b.classList.remove('on');
  }

  window.toggleFeedback = function () {
    const pop = $('fb-pop');
    if (!pop) return;
    const open = pop.hidden;
    closeAll();
    if (open) {
      pop.hidden = false;
      const b = $('btn-feedback'); if (b) b.classList.add('on');
      const ta = $('fb-text');
      if (ta) setTimeout(() => ta.focus(), 30);
      const st = $('fb-status');
      if (st) st.textContent = '';
    }
  };

  // What the tester was looking at, so a note like "the button does nothing"
  // arrives with the screen it was about.
  function context() {
    const scr = (typeof SCREENS !== 'undefined' && typeof currentIdx !== 'undefined' && SCREENS[currentIdx]) ? SCREENS[currentIdx].name : '';
    const who = window.ACTIVE_PERSONA || '';
    const bits = [];
    if (scr) bits.push('Screen: ' + scr);
    if (who) bits.push('Persona: ' + who);
    bits.push('Build: ' + (PATCH_NOTES[0] ? PATCH_NOTES[0].date : ''));
    return bits.join(' · ');
  }

  /* POST (Eric, 2026-09-26): the note goes into the tester's session — a
     `feedback` line in the transcript, uploaded at once (recorder.js exposes
     sdRecPost while it records). Not recording (?tools, ?norec, blocked) →
     the old ways: a prefilled mail if FEEDBACK_TO is set, else the clipboard. */
  window.sendFeedback = function (btn) {
    const ta = $('fb-text'), st = $('fb-status');
    const text = (ta && ta.value || '').trim();
    if (!text) { if (st) st.textContent = 'Write something first.'; if (ta) ta.focus(); return; }
    if (window.sdRecPost && window.sdRecPost(text)) {
      if (st) st.textContent = 'Posted.';
      if (ta) ta.value = '';
      setTimeout(closeAll, 700);
      return;
    }
    const body = text + '\n\n— ' + context();
    if (FEEDBACK_TO) {
      location.href = 'mailto:' + FEEDBACK_TO + '?subject=' + encodeURIComponent('Spindeck feedback') + '&body=' + encodeURIComponent(body);
      if (st) st.textContent = 'Opening your mail app…';
      return;
    }
    const done = () => { if (st) st.textContent = 'Copied — paste it to Eric.'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(body).then(done, () => fallbackCopy(body, done));
    else fallbackCopy(body, done);
  };
  function fallbackCopy(s, done) {
    const t = document.createElement('textarea');
    t.value = s; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); } catch (e) {}
    t.remove(); done();
  }

  // A click anywhere outside the open popover (or Esc) shuts it.
  document.addEventListener('click', e => {
    if (e.target.closest('#fb-pop, #btn-feedback')) return;
    closeAll();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeAll(); });
})();


/* ══ PATCH NOTES IN THE APP (csharpdeveloper, Eric 12-01: "in the upper left
   can we have patch notes"). The header's top-left bubble (where the bell
   was) opens this full page inside the phone screen: every PATCH_NOTES entry,
   newest first, the newest marked New. A dot on the bubble until you've
   opened the newest one (`sd-patch-seen`, the sddev: shim prefixes it). */
(function () {
  const SEEN = 'sd-patch-seen';
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const newest = () => (PATCH_NOTES[0] || {}).date || '';
  function paintDot() {
    let seen = ''; try { seen = localStorage.getItem(SEEN) || ''; } catch (e) {}
    document.documentElement.classList.toggle('sd-pn-new', seen !== newest());
  }
  const langNow = () => (window.sdLang ? window.sdLang.get() : 'en');
  const themeNow = () => {
    try { if (typeof sdThemeLight === 'function') return sdThemeLight() ? 'light' : 'dark'; } catch (e) {}
    return document.documentElement.classList.contains('sd-light') ? 'light' : 'dark';
  };
  window.sdPatchOpen = function (btn, instant) {
    const host = (btn && btn.closest('.app-screen')) || document.querySelector('.app-screen') || document.body;
    const old = host.querySelector('.sd-pn'); if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'sd-pn';
    el.innerHTML = `
      <header class="sd-pn-hd">
        <button class="sd-pn-x" type="button" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button>
        <b>Patch notes</b><span></span>
      </header>
      <div class="sd-pn-list">
        <!-- APPEARANCE (Eric 12-01: "put the toggle inside the patch notes") —
             the same theme Settings sets (sdSetTheme). Swipe stays dark. -->
        <div class="sd-pn-theme">
          <span><b>Appearance</b><i>Swipe, Lyrics and Player stay dark</i></span>
          <div class="sd-pn-seg">${['dark', 'light'].map(m => `<button type="button" data-theme="${m}" class="${themeNow() === m ? 'on' : ''}">${m === 'dark' ? 'Dark' : 'Light'}</button>`).join('')}</div>
        </div>
        <!-- LANGUAGE (Eric 12-01): the interface in Korean, reviews as written (i18n.js) -->
        <div class="sd-pn-theme">
          <span><b>Language</b><i>Reviews stay in the language they were written in</i></span>
          <div class="sd-pn-seg">${[['en', 'English'], ['ko', '한국어']].map(([k, l]) => `<button type="button" data-lang="${k}" class="${langNow() === k ? 'on' : ''}">${l}</button>`).join('')}</div>
        </div>${PATCH_NOTES.map((n, i) => `
        <section class="sd-pn-entry">
          <div class="sd-pn-meta"><span>${esc(n.date)}</span>${i === 0 ? '<i>New</i>' : ''}</div>
          <h3>${esc(n.title)}</h3>
          <ul>${n.items.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
        </section>`).join('')}
      </div>`;
    el.addEventListener('click', e => e.stopPropagation());
    const close = () => { el.classList.remove('open'); setTimeout(() => el.remove(), 240); };
    el.querySelector('.sd-pn-x').addEventListener('click', close);
    el.querySelectorAll('[data-lang]').forEach(b => b.addEventListener('click', () => {
      if (b.classList.contains('on') || !window.sdLang) return;
      window.sdLang.set(b.dataset.lang);
      el.querySelectorAll('[data-lang]').forEach(x => x.classList.toggle('on', x === b));
      try { if (typeof sdHaptic === 'function') sdHaptic(); } catch (e) {}
    }));
    el.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => {
      if (b.classList.contains('on') || typeof window.sdSetTheme !== 'function') return;
      const scroll = el.querySelector('.sd-pn-list').scrollTop;
      window.sdSetTheme(b.dataset.theme);           // re-renders the screens (this page goes with them)…
      setTimeout(() => {                            // …so it comes straight back, where you were
        const scr = [...document.querySelectorAll('.app-screen')].find(e => e.offsetParent !== null);
        window.sdPatchOpen(scr, true);
        const nl = document.querySelector('.sd-pn .sd-pn-list'); if (nl) nl.scrollTop = scroll;
      }, 0);
    }));
    host.appendChild(el);
    if (instant) el.classList.add('open', 'sd-pn-instant');
    else requestAnimationFrame(() => el.classList.add('open'));
    try { localStorage.setItem(SEEN, newest()); } catch (e) {}
    paintDot();
    try { if (typeof sdHaptic === 'function') sdHaptic(); } catch (e) {}
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paintDot); else paintDot();
})();
