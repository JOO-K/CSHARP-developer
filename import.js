/* ══ IMPORT YOUR MUSIC (csharpdeveloper, Eric 2026-12-04) ═══════════════════
   "i want to be able to import my reviews from other review websites like
   rate your music, and albums that i've listened to and artists etc from
   spotify and apple music … put that import option at the bottom of the
   profile page".

   WHAT A STATIC PAGE CAN DO, honestly:
   · Rate Your Music has no API, but every member can EXPORT their ratings as a
     CSV (profile → bottom of the page → export). That file carries the score
     (0–10) and the review text, so reviews come across whole.
   · Spotify and Apple Music both hand out a DATA DOWNLOAD (Spotify: Account →
     Privacy → Download your data, a few days; Apple: privacy.apple.com → Get a
     copy of your data → Apple Media Services, up to a week). Spotify's
     YourLibrary.json lists saved albums, followed artists and liked songs;
     its streaming history lists what you played. Apple's Library Tracks JSON
     and Play Activity CSV list the same kind of thing.
   · Live sign-in is a different job: Spotify needs a registered app
     (SPOTIFY_CLIENT_ID in app.js, 25 allow-listed users in development mode);
     Apple Music needs a paid developer account and a signed token (a server).
     So this page imports FILES, which works for anyone, today.

   How: the file is read in the browser (nothing is uploaded), parsed into
   albums / songs / artists, each album matched on Deezer (svcFindOnDeezer,
   app.js; a song → its album via Deezer's track search), then written into
   the same draft store the review sheet uses (putDraft): a rating and review
   from RYM, Listened for what you saved or played, the heart for followed
   artists. Existing drafts are kept — an import only fills what's empty.
   Matched records join ARCHIVE (dzAdopt) so their pages open. MAX_ALBUMS caps
   one import (Deezer allows ~43 requests per 5s; 300 albums ≈ a minute).

   The entry is a row at the bottom of YOUR profile (screens.js profileHtml,
   `.sd-imp-row`) → sdImportOpen → a full page inside the phone screen. */
(function () {
  const MAX_ALBUMS = 300, MAX_TRACKS = 120, MAX_ARTISTS = 60;
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const buzz = () => { try { if (typeof sdHaptic === 'function') sdHaptic(); } catch (e) {} };

  /* ── parsing ── */
  function parseCsv(text) {
    const rows = [];
    let row = [], f = '', q = false;
    text = String(text).replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(f); f = '';
        if (row.some(x => x !== '')) rows.push(row);
        row = [];
      } else f += c;
    }
    row.push(f); if (row.some(x => x !== '')) rows.push(row);
    return rows;
  }
  const hk = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const clean = s => String(s || '').replace(/\[\/?[a-z]+[^\]]*\]/gi, '').replace(/<[^>]+>/g, '').replace(/\s+\n/g, '\n').trim();
  const half = n => Math.round(n * 2) / 2;

  // → { source, albums: [{artist, album, rating, text, listened, fav}], tracks: [{artist, track, album?}], artists: [names] }
  function readFile(name, text) {
    const out = { source: '', albums: [], tracks: [], artists: [] };
    let json = null;
    if (/^\s*[\[{]/.test(text)) { try { json = JSON.parse(text); } catch (e) {} }
    if (json) {
      // Spotify YourLibrary.json
      if (!Array.isArray(json) && (json.tracks || json.albums || json.artists)) {
        out.source = 'Spotify library';
        (json.albums || []).forEach(a => a && a.artist && a.album && out.albums.push({ artist: a.artist, album: a.album, listened: true, fav: true }));
        (json.tracks || []).forEach(t => t && t.artist && t.album && out.albums.push({ artist: t.artist, album: t.album, listened: true }));
        (json.artists || []).forEach(a => a && (a.name || a.artist) && out.artists.push(a.name || a.artist));
        return out;
      }
      const arr = Array.isArray(json) ? json : [];
      const first = arr.find(x => x && typeof x === 'object') || {};
      // Spotify extended streaming history
      if ('master_metadata_album_album_name' in first) {
        out.source = 'Spotify streaming history';
        const plays = new Map();
        arr.forEach(p => {
          const ar = p && p.master_metadata_album_artist_name, al = p && p.master_metadata_album_album_name;
          if (!ar || !al || (p.ms_played || 0) < 30000) return;
          const k = ar + '\u0001' + al; plays.set(k, (plays.get(k) || 0) + 1);
        });
        [...plays].sort((x, y) => y[1] - x[1]).forEach(([k]) => { const [artist, album] = k.split('\u0001'); out.albums.push({ artist, album, listened: true }); });
        return out;
      }
      // Spotify basic streaming history (no album names: songs → their album on Deezer)
      if ('artistName' in first && 'trackName' in first) {
        out.source = 'Spotify streaming history';
        const plays = new Map();
        arr.forEach(p => { if (!p || (p.msPlayed || 0) < 30000) return; const k = p.artistName + '\u0001' + p.trackName; plays.set(k, (plays.get(k) || 0) + (p.msPlayed || 0)); });
        [...plays].sort((x, y) => y[1] - x[1]).forEach(([k]) => { const [artist, track] = k.split('\u0001'); out.tracks.push({ artist, track }); });
        return out;
      }
      // Apple Music Library Tracks (JSON objects with Album / Artist)
      const ka = Object.keys(first);
      const pick = re => ka.find(k => re.test(hk(k)));
      const kAlb = pick(/^(album|albumname|albumtitle)$/), kArt = pick(/^(albumartist|artist|artistname)$/);
      if (kAlb && kArt) {
        out.source = 'Apple Music library';
        const kLike = pick(/like|loved|rating/);
        arr.forEach(t => {
          const artist = t[pick(/^albumartist$/) || kArt] || t[kArt], album = t[kAlb];
          if (artist && album) out.albums.push({ artist, album, listened: true, fav: kLike ? /like|love|^1$|^true$/i.test(String(t[kLike])) : false });
        });
        return out;
      }
      return out;
    }

    const rows = parseCsv(text);
    if (rows.length < 2) return out;
    const H = rows[0].map(hk), col = (...names) => names.map(n => H.indexOf(n)).find(i => i >= 0);
    const body = rows.slice(1);
    // Rate Your Music export
    const cTitle = col('title'), cFirst = col('firstname'), cLast = col('lastname'), cRate = col('rating'), cRev = col('review');
    if (cTitle != null && cLast != null && cRate != null) {
      out.source = 'Rate Your Music';
      body.forEach(r => {
        const artist = [r[cFirst] || '', r[cLast] || ''].join(' ').replace(/\s+/g, ' ').trim();
        const album = (r[cTitle] || '').trim();
        const n = parseFloat(r[cRate]) || 0;
        if (!artist || !album) return;
        out.albums.push({ artist, album, rating: n > 0 ? Math.max(0.5, half(n / 2)) : 0, text: cRev != null ? clean(r[cRev]) : '', listened: true });
      });
      return out;
    }
    // Any CSV with an artist and an album (Apple Play Activity / Library, other sites)
    const cAlb = col('album', 'albumname', 'albumtitle', 'release', 'releasetitle');
    const cArt = col('albumartist', 'artist', 'artistname', 'artists');
    const cSong = col('song', 'songname', 'track', 'trackname', 'title', 'contentname');
    const cScore = col('rating', 'score', 'myrating', 'yourrating');
    const cText = col('review', 'reviewtext', 'notes', 'comment');
    if (cArt != null && (cAlb != null || cSong != null)) {
      out.source = /apple/i.test(name) ? 'Apple Music' : 'CSV file';
      const seen = new Map();
      body.forEach(r => {
        const artist = (r[cArt] || '').trim(), album = cAlb != null ? (r[cAlb] || '').trim() : '';
        if (!artist) return;
        if (album) {
          let n = cScore != null ? parseFloat(r[cScore]) || 0 : 0;
          if (n > 5) n = n / 2;                                 // a 10-point scale
          if (n > 5) n = n / 10;                                // a 100-point scale (n was /2 already)
          out.albums.push({ artist, album, rating: n > 0 ? Math.max(0.5, half(n)) : 0, text: cText != null ? clean(r[cText]) : '', listened: true });
        } else if (cSong != null && r[cSong]) {
          const k = artist + '\u0001' + r[cSong]; seen.set(k, (seen.get(k) || 0) + 1);
        }
      });
      [...seen].sort((x, y) => y[1] - x[1]).forEach(([k]) => { const [artist, track] = k.split('\u0001'); out.tracks.push({ artist, track }); });
    }
    return out;
  }

  /* ── matching + writing ── */
  const norm = s => (typeof svcNorm === 'function' ? svcNorm(s) : String(s || '').toLowerCase());
  function merge(albums) {
    const M = new Map();
    albums.forEach(a => {
      const k = norm(a.artist) + '|' + norm(a.album);
      const o = M.get(k);
      if (!o) { M.set(k, Object.assign({ hits: 1 }, a)); return; }
      o.hits++;
      if (!o.rating && a.rating) o.rating = a.rating;
      if (!o.text && a.text) o.text = a.text;
      o.fav = o.fav || a.fav; o.listened = o.listened || a.listened;
    });
    // reviews first, then ratings, then the most played / saved
    return [...M.values()].sort((x, y) => (!!y.text - !!x.text) || (!!y.rating - !!x.rating) || (y.hits - x.hits));
  }
  async function trackToAlbum(t) {
    if (typeof dz !== 'function') return null;
    const r = await dz('search/track?limit=5&q=' + encodeURIComponent(`artist:"${t.artist}" track:"${t.track}"`));
    const want = norm(t.artist);
    const hit = (((r || {}).data) || []).find(x => x && x.artist && x.album && norm(x.artist.name) === want);
    return hit ? { artist: hit.artist.name, album: hit.album.title } : null;
  }
  function writeAlbum(rec, a) {
    const key = logKey({ title: rec.album, subtitle: rec.artist });
    const d = logDrafts()[key] || { rating: 0, listened: false, later: false, fav: false, text: '', songs: [] };
    let changed = false;
    if (a.rating && !d.rating) { d.rating = a.rating; changed = true; }
    if (a.text && !(d.text || '').trim()) { d.text = a.text; changed = true; }
    if (a.listened && !d.listened) { d.listened = true; changed = true; }
    if (a.fav && !d.fav) { d.fav = true; changed = true; }
    if (!changed) return null;
    d.image = d.image || rec.image;
    d.snap = (typeof libSnapFor === 'function' && libSnapFor({ title: rec.album, subtitle: rec.artist })) || d.snap ||
      { year: rec.year || 0, genre: rec.genre || '', tracks: rec.tracks || 10, image: rec.image || '', deezerId: rec.deezerId, artistId: rec.artistId };
    d.imported = IMP.source;
    putDraft(key, d);
    return d.text ? 'review' : d.rating ? 'rating' : 'listened';
  }

  let IMP = { busy: false, source: '', dirty: false };
  async function run(file, ui) {
    if (IMP.busy) return;
    const text = await file.text();
    const got = readFile(file.name, text);
    if (!got.source || !(got.albums.length || got.tracks.length || got.artists.length)) {
      ui.error("That file doesn't look like an export we can read. Try the RYM ratings CSV, Spotify's YourLibrary.json or streaming history, or Apple's Library Tracks file.");
      return;
    }
    IMP.busy = true; IMP.source = got.source;
    const counts = { review: 0, rating: 0, listened: 0, artist: 0, missed: [] };
    try {
      // songs → albums first
      const tracks = got.tracks.slice(0, MAX_TRACKS);
      let n = 0;
      for (const t of tracks) {
        ui.progress(++n, tracks.length, 'Finding the albums your songs are on');
        const a = await trackToAlbum(t).catch(() => null);
        if (a) got.albums.push(Object.assign(a, { listened: true }));
      }
      const albums = merge(got.albums).slice(0, MAX_ALBUMS);
      n = 0;
      const recs = [];
      await Promise.all(albums.map(a => svcFindOnDeezer(a.artist, a.album).catch(() => null).then(rec => {
        ui.progress(++n, albums.length, 'Matching albums on Deezer');
        if (!rec) { counts.missed.push(a.artist + ' — ' + a.album); return; }
        rec._rec = false; recs.push([rec, a]);
      })));
      if (recs.length && typeof dzAdopt === 'function') dzAdopt(recs.map(x => x[0]));
      recs.forEach(([rec, a]) => { const k = writeAlbum(rec, a); if (k) counts[k]++; });
      // followed artists → the heart on their artist page
      got.artists.slice(0, MAX_ARTISTS).forEach(name => {
        try {
          const key = logKey({ title: name, isArtist: true });
          if ((logDrafts()[key] || {}).fav) return;
          writeDraftFlag({ title: name, isArtist: true }, 'fav', true);
          counts.artist++;
        } catch (e) {}
      });
      const log = (() => { try { return JSON.parse(localStorage.getItem('sd-import-log') || '[]'); } catch (e) { return []; } })();
      log.unshift({ at: Date.now(), source: got.source, file: file.name, review: counts.review, rating: counts.rating, listened: counts.listened, artist: counts.artist, missed: counts.missed.length });
      try { localStorage.setItem('sd-import-log', JSON.stringify(log.slice(0, 10))); } catch (e) {}
      ui.done(got.source, counts, got.albums.length > MAX_ALBUMS || got.tracks.length > MAX_TRACKS);
      IMP.dirty = true;   // the profile is rebuilt when the page closes (a rebuild now would take this page with it)
    } catch (e) {
      ui.error('Something went wrong while importing. ' + (e && e.message ? e.message : ''));
    } finally {
      IMP.busy = false;
    }
  }

  /* ── the page ── */
  const I = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>',
  };
  const SOURCES = [
    { id: 'rym', name: 'Rate Your Music', color: '#2c7be5', mark: 'RYM', what: 'Your ratings and reviews',
      how: 'On rateyourmusic.com, open your profile, scroll to the bottom and choose <b>Export your data</b>. Pick the .csv file it gives you.' },
    { id: 'spotify', name: 'Spotify', color: '#1db954', mark: 'S', what: 'Saved albums, liked songs, followed artists, what you played',
      how: 'In Spotify: <b>Account → Privacy → Download your data</b>. When the email arrives (a few days), pick <b>YourLibrary.json</b> or a <b>Streaming_History</b> file.' },
    { id: 'apple', name: 'Apple Music', color: '#fa2d48', mark: '♪', what: 'Your library and what you played',
      how: 'At <b>privacy.apple.com</b>, choose <b>Get a copy of your data → Apple Media Services</b>. Pick <b>Apple Music Library Tracks.json</b> or the <b>Play Activity</b> .csv.' },
  ];
  function pageHtml() {
    const log = (() => { try { return JSON.parse(localStorage.getItem('sd-import-log') || '[]'); } catch (e) { return []; } })();
    return `
      <header class="sd-imp-hd">
        <button class="sd-imp-ic" data-act="close" aria-label="Back">${I.back}</button>
        <b>Import your music</b><span class="sd-imp-ic"></span>
      </header>
      <div class="sd-imp-body">
        <p class="sd-imp-lead">Bring your ratings, reviews and listening from other apps. Files are read on your phone; nothing is uploaded.</p>
        ${SOURCES.map(s => `
          <section class="sd-imp-card" data-src="${s.id}">
            <div class="sd-imp-top">
              <span class="sd-imp-mark" style="background:${s.color}">${s.mark}</span>
              <span class="sd-imp-tx"><b>${s.name}</b><i>${s.what}</i></span>
            </div>
            <p class="sd-imp-how">${s.how}</p>
            <label class="sd-imp-btn">${I.up}<span>Choose file</span><input type="file" accept=".csv,.json,text/csv,application/json"></label>
          </section>`).join('')}
        <div class="sd-imp-status" hidden></div>
        ${log.length ? `<div class="sd-imp-lbl">Past imports</div>${log.map(l => `
          <div class="sd-imp-past"><b>${esc(l.source)}</b><i>${new Date(l.at).toLocaleDateString()} · ${l.review} reviews · ${l.rating} ratings · ${l.listened} listened${l.artist ? ` · ${l.artist} artists` : ''}${l.missed ? ` · ${l.missed} not found` : ''}</i></div>`).join('')}` : ''}
        <p class="sd-imp-note">Signing in straight to Spotify or Apple Music needs a registered app on their side, so for now it's the file route.</p>
      </div>`;
  }
  let OV = null;
  window.sdImportOpen = function (btn) {
    const host = (btn && btn.closest('.app-screen')) || document.querySelector('.var-active .app-screen') || document.body;
    const old = host.querySelector('.sd-imp'); if (old) old.remove();
    OV = document.createElement('div');
    OV.className = 'sd-imp';
    OV.innerHTML = pageHtml();
    host.appendChild(OV);
    buzz();
    requestAnimationFrame(() => OV && OV.classList.add('open'));
    const status = OV.querySelector('.sd-imp-status');
    const ui = {
      progress(i, n, what) {
        status.hidden = false; status.className = 'sd-imp-status';
        status.innerHTML = `<b>${esc(what)}…</b><span class="sd-imp-bar"><i style="width:${n ? Math.round(i / n * 100) : 0}%"></i></span><em>${i} of ${n}</em>`;
      },
      done(src, c, capped) {
        status.hidden = false; status.className = 'sd-imp-status is-done';
        status.innerHTML = `<b>Imported from ${esc(src)}</b>
          <span class="sd-imp-sum">${c.review} reviews · ${c.rating} ratings · ${c.listened} listened${c.artist ? ` · ${c.artist} artists` : ''}</span>
          ${c.missed.length ? `<details><summary>${c.missed.length} couldn't be found</summary><div>${c.missed.slice(0, 80).map(esc).join('<br>')}</div></details>` : ''}
          ${capped ? `<em>Big file: the first ${MAX_ALBUMS} albums came in. Import it again later for more.</em>` : ''}
          <em>They're on your profile under Listened and Favorites, and your reviews are on Home under Your reviews.</em>`;
        buzz();
      },
      error(msg) { status.hidden = false; status.className = 'sd-imp-status is-err'; status.innerHTML = esc(msg); },
    };
    OV.addEventListener('click', e => {
      const a = e.target.closest('[data-act]');
      if (a && a.dataset.act === 'close') window.sdImportClose();
    });
    OV.addEventListener('change', e => {
      const inp = e.target.closest('input[type=file]');
      if (!inp || !inp.files || !inp.files[0]) return;
      const f = inp.files[0]; inp.value = '';
      if (IMP.busy) { ui.error('An import is already running.'); return; }
      ui.progress(0, 0, 'Reading ' + f.name);
      run(f, ui);
    });
  };
  window.sdImportClose = function () {
    if (!OV) return;
    const ov = OV; OV = null;
    ov.classList.remove('open');
    setTimeout(() => {
      ov.remove();
      if (IMP.dirty && !IMP.busy) { IMP.dirty = false; try { if (typeof sdRerender === 'function') sdRerender(); } catch (e) {} }
    }, 260);
  };
  window.sdImportRead = readFile;   // exposed for testing parsers
})();
