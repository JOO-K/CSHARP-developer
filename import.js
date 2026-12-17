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
    /* LAST.FM (12-17): Last.fm has no export of its own; the community
       lastfm-to-csv tool writes rows with NO header — artist, album, track,
       date. Every scrobble with an album counts as a listen of that album. */
    if (rows[0].length === 4 && /\d{1,2} \w{3} \d{4}|\d{4}-\d{2}-\d{2}/.test(rows[0][3]) &&
        !/^(artist|album|track|title)$/i.test(rows[0][0])) {
      out.source = 'Last.fm';
      const plays = new Map();
      rows.forEach(r => { const ar = (r[0] || '').trim(), al = (r[1] || '').trim(); if (ar && al) { const k = ar + '\u0001' + al; plays.set(k, (plays.get(k) || 0) + 1); } });
      [...plays].filter(([, n]) => n >= 2).sort((x, y) => y[1] - x[1]).forEach(([k]) => { const [artist, album] = k.split('\u0001'); out.albums.push({ artist, album, listened: true }); });
      return out;
    }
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
    // (12-17) + YouTube Music's Takeout "Artist Names" / "Artist Name 1", Deezer's "Song Title"
    const cArt = col('albumartist', 'artist', 'artistname', 'artists', 'artistnames', 'artistname1');
    const cSong = col('song', 'songname', 'songtitle', 'track', 'trackname', 'tracktitle', 'title', 'contentname');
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
    if (/\.(xlsx?|zip)$/i.test(file.name)) {
      ui.error(/zip$/i.test(file.name)
        ? 'That is the whole zip. Open it and upload the .csv or .json file inside (the guide for your app says which one).'
        : 'That is a spreadsheet (.xlsx). Open it in Excel, Numbers or Google Sheets, then save or download it as .csv and upload that.');
      return;
    }
    const text = await file.text();
    const got = readFile(file.name, text);
    if (!got.source || !(got.albums.length || got.tracks.length || got.artists.length)) {
      ui.error("That file doesn't look like an export we can read. It needs an artist column and an album (or song) column; the guide for your app says which file to pick.");
      return;
    }
    return runGot(got, file.name, ui);
  }
  async function runGot(got, label, ui) {
    const file = { name: label };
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
      const added = { albums: [], artists: [] };   // what this import changed, for the "Just imported" page
      recs.forEach(([rec, a]) => {
        const k = writeAlbum(rec, a); if (!k) return;
        counts[k]++;
        const d = logDrafts()[logKey({ title: rec.album, subtitle: rec.artist })] || {};
        added.albums.push({ album: rec.album, artist: rec.artist, image: rec.image, year: rec.year || 0, deezerId: rec.deezerId || 0,
          rating: d.rating || 0, text: d.text || '', fav: !!d.fav, kind: k });
      });
      // followed artists → the heart on their artist page
      got.artists.slice(0, MAX_ARTISTS).forEach(name => {
        try {
          const key = logKey({ title: name, isArtist: true });
          if ((logDrafts()[key] || {}).fav) return;
          writeDraftFlag({ title: name, isArtist: true }, 'fav', true);
          counts.artist++; added.artists.push(name);
        } catch (e) {}
      });
      const log = (() => { try { return JSON.parse(localStorage.getItem('sd-import-log') || '[]'); } catch (e) { return []; } })();
      log.unshift({ at: Date.now(), source: got.source, file: file.name, review: counts.review, rating: counts.rating, listened: counts.listened, artist: counts.artist, missed: counts.missed.length });
      try { localStorage.setItem('sd-import-log', JSON.stringify(log.slice(0, 10))); } catch (e) {}
      try { localStorage.setItem('sd-import-last', JSON.stringify({ at: Date.now(), source: got.source, albums: added.albums.slice(0, 300), artists: added.artists })); } catch (e) {}
      ui.done(got.source, counts, got.albums.length > MAX_ALBUMS || got.tracks.length > MAX_TRACKS);
      IMP.dirty = true;   // the profile is rebuilt when the page closes (a rebuild now would take this page with it)
    } catch (e) {
      ui.error('Something went wrong while importing. ' + (e && e.message ? e.message : ''));
    } finally {
      IMP.busy = false;
    }
  }

  /* ── CONNECT SPOTIFY (Eric 12-04: "there isn't like a button that opens the
     app up and allows permission to share?"). OAuth with PKCE — no secret, so
     it runs from this static page: the button leaves for Spotify's consent
     screen, Spotify sends you back with ?code=, and the code is traded for a
     token right here. Its own state keys (not app.js's taste connect,
     svcSpotify*), so the two flows can't pick up each other's return.
     Reads: saved albums (listened + heart), liked songs (→ their albums),
     followed artists and top artists (→ the artist heart), recently played
     (→ albums). Then the same pipeline as a file (runGot).
     ⚠ On an iPhone home-screen app the sign-in may come back in Safari, whose
     storage is separate from the home-screen app's — test in Safari first.
     ⚠ Spotify's Development Mode: the app OWNER needs Premium, and only users
     added under the app's User Management can sign in. The redirect URI must
     be registered exactly (location.origin + pathname). */
  const SPI_VER = 'sd-imp-sp-ver', SPI_STATE = 'sd-imp-sp-state';
  const spId = () => { try { return typeof SPOTIFY_CLIENT_ID !== 'undefined' ? SPOTIFY_CLIENT_ID : ''; } catch (e) { return ''; } };
  const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  /* ONE FIXED RETURN ADDRESS on the live site (12-04: Spotify answered
     "redirect_uri: Not matching configuration" on Eric's phone). The page can
     be open as /CSHARP-developer/, /csharp-developer/, …/index.html, and
     Spotify wants the registered string byte for byte — so on github.io it's
     always the canonical one. Local servers use their own address. */
  const redirect = () => /\.github\.io$/i.test(location.hostname)
    ? 'https://joo-k.github.io/CSHARP-developer/'
    : location.origin + location.pathname;
  async function spStart() {
    const verifier = b64u(crypto.getRandomValues(new Uint8Array(48)));
    const challenge = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    const state = 'imp' + b64u(crypto.getRandomValues(new Uint8Array(12)));
    try { localStorage.setItem(SPI_VER, verifier); localStorage.setItem(SPI_STATE, state); } catch (e) {}
    location.href = 'https://accounts.spotify.com/authorize?' + new URLSearchParams({
      client_id: spId(), response_type: 'code', redirect_uri: redirect(), state,
      scope: 'user-library-read user-follow-read user-top-read user-read-recently-played',
      code_challenge_method: 'S256', code_challenge: challenge,
    });
  }
  async function spGet(tok, path) {
    const r = await fetch('https://api.spotify.com/v1/' + path, { headers: { Authorization: 'Bearer ' + tok } });
    if (r.status === 403) throw new Error("Spotify said no (403). In Development Mode only accounts added under the app's User Management can sign in, and the app owner needs Premium.");
    if (!r.ok) return null;
    return r.json();
  }
  async function spPages(tok, path, key, max, ui, what) {
    const out = [];
    let url = path, n = 0;
    while (url && out.length < max) {
      ui.progress(out.length, max, what);
      const d = await spGet(tok, url).catch(e => { throw e; });
      const box = d && (key ? d[key] : d);
      if (!box || !box.items) break;
      out.push(...box.items);
      url = box.next ? box.next.replace('https://api.spotify.com/v1/', '') : '';
      if (++n > 20) break;
    }
    return out.slice(0, max);
  }
  async function spFinish(code, verifier, ui) {
    ui.progress(0, 0, 'Signing in to Spotify');
    const tok = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirect(), client_id: spId(), code_verifier: verifier }),
    }).then(r => r.json()).catch(() => null);
    if (!tok || !tok.access_token) throw new Error('Spotify sign-in did not complete' + (tok && tok.error_description ? ': ' + tok.error_description : '.'));
    const T = tok.access_token;
    const got = { source: 'Spotify', albums: [], tracks: [], artists: [] };
    const albumOf = al => al && al.name && (al.artists || [])[0] ? { artist: al.artists[0].name, album: al.name } : null;
    (await spPages(T, 'me/albums?limit=50', null, 300, ui, 'Reading your saved albums')).forEach(it => {
      const a = albumOf(it.album); if (a) got.albums.push(Object.assign(a, { listened: true, fav: true }));
    });
    (await spPages(T, 'me/tracks?limit=50', null, 500, ui, 'Reading your liked songs')).forEach(it => {
      const a = albumOf(it.track && it.track.album); if (a && it.track.album.album_type !== 'single') got.albums.push(Object.assign(a, { listened: true }));
    });
    (await spPages(T, 'me/following?type=artist&limit=50', 'artists', 200, ui, 'Reading the artists you follow')).forEach(a => a && a.name && got.artists.push(a.name));
    ui.progress(0, 0, 'Reading what you play most');
    const top = await spGet(T, 'me/top/artists?limit=30&time_range=medium_term').catch(() => null);
    ((top && top.items) || []).forEach(a => a && a.name && !got.artists.includes(a.name) && got.artists.push(a.name));
    const rec = await spGet(T, 'me/player/recently-played?limit=50').catch(() => null);
    ((rec && rec.items) || []).forEach(it => { const a = albumOf(it.track && it.track.album); if (a) got.albums.push(Object.assign(a, { listened: true })); });
    if (!got.albums.length && !got.artists.length) throw new Error('Nothing came back from Spotify for this account.');
    return runGot(got, 'Spotify account', ui);
  }
  // Back from Spotify: take the code off the URL at once, then finish on the profile's import page.
  const SP_BACK = (() => {
    const q = new URLSearchParams(location.search);
    let st = null; try { st = localStorage.getItem(SPI_STATE); } catch (e) {}
    if (!st || q.get('state') !== st) return null;
    let ver = ''; try { ver = localStorage.getItem(SPI_VER) || ''; localStorage.removeItem(SPI_VER); localStorage.removeItem(SPI_STATE); } catch (e) {}
    history.replaceState(null, '', redirect());
    return { code: q.get('code'), error: q.get('error'), ver };
  })();
  function resumeSpotify(tries) {
    if (!SP_BACK) return;
    const vis = e => e && e.offsetParent !== null;
    const row = [...document.querySelectorAll('.prof-act--imp, .sd-imp-row')].find(vis);
    if (!row) {
      if (tries === 0) { try { if (typeof navigate === 'function') navigate('profile'); } catch (e) {} }
      if (tries < 60) setTimeout(() => resumeSpotify(tries + 1), 250);
      return;
    }
    window.sdImportOpen(row);
    const ui = OV && OV._ui; if (!ui) return;
    if (SP_BACK.error || !SP_BACK.code || !SP_BACK.ver) { ui.error(SP_BACK.error === 'access_denied' ? 'Spotify connect was cancelled.' : 'Spotify sign-in did not complete.'); return; }
    spFinish(SP_BACK.code, SP_BACK.ver, ui).catch(e => { IMP.busy = false; ui.error(e && e.message ? e.message : 'Spotify import failed.'); });
  }
  /* RETURN DIAGNOSTICS (12-04: Eric saw a white page after Spotify's email
     code and nothing else). The moment the page knows it's back from Spotify
     it says so in a banner over everything, and any script error after that
     is printed in it — so a white page with no banner means Spotify never
     sent us back, and a banner with an error says what broke here. */
  function spBanner(msg, bad) {
    let b = document.getElementById('sd-sp-banner');
    if (!b) {
      b = document.createElement('div'); b.id = 'sd-sp-banner';
      b.style.cssText = 'position:fixed;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 12px);z-index:2147483647;padding:12px 14px;border-radius:14px;font:600 14px/1.35 "DM Sans",system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.4);';
      (document.body || document.documentElement).appendChild(b);
    }
    b.style.background = bad ? '#3a1416' : '#123a26'; b.style.color = '#fff';
    b.textContent = msg;
    clearTimeout(b._t); if (!bad) b._t = setTimeout(() => b.remove(), 6000);
  }
  if (SP_BACK) {
    window.addEventListener('error', e => spBanner('Error after Spotify: ' + (e.message || e) + (e.filename ? ' (' + e.filename.split('/').pop() + ':' + e.lineno + ')' : ''), true));
    window.addEventListener('unhandledrejection', e => spBanner('Error after Spotify: ' + ((e.reason && e.reason.message) || e.reason), true));
    const say = () => spBanner(SP_BACK.error ? 'Spotify said: ' + SP_BACK.error : !SP_BACK.ver ? 'Back from Spotify, but this browser lost the sign-in (start it again here).' : 'Back from Spotify, finishing the import…', !!SP_BACK.error || !SP_BACK.ver);
    if (document.body) say(); else document.addEventListener('DOMContentLoaded', say);
    setTimeout(() => resumeSpotify(0), 1200);
  } else if (/[?&](code|error)=/.test(location.search)) {
    // came back from Spotify but the sign-in started somewhere else (another browser / the home-screen app)
    const msg = () => spBanner('Back from Spotify, but the sign-in started in a different browser or app. Open Import your music here and tap Connect Spotify again.', true);
    if (document.body) msg(); else document.addEventListener('DOMContentLoaded', msg);
  }

  /* ── the page ── */
  const I = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>',
  };
  const SHOW_CONNECT = false;   // Connect Spotify button (12-04: off until the app can let everyone in)
  const SP_MARK = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.6 14.4a.6.6 0 0 1-.9.2c-2.4-1.5-5.4-1.8-9-1a.6.6 0 1 1-.3-1.2c3.9-.9 7.2-.5 9.9 1.1.3.2.4.6.3.9zm1.2-2.7a.8.8 0 0 1-1 .3c-2.7-1.7-6.9-2.2-10.2-1.2a.8.8 0 0 1-.4-1.5c3.7-1.1 8.3-.6 11.4 1.4.3.2.4.7.2 1zm.1-2.8C14.6 9 9.2 8.8 6.1 9.7a.9.9 0 1 1-.5-1.8c3.6-1.1 9.5-.9 13.3 1.4a.9.9 0 0 1-1 1.6z"/></svg>';
  const SOURCES = [
    { id: 'rym', name: 'Rate Your Music', color: '#2c7be5', mark: 'RYM', what: 'Your ratings and reviews',
      url: 'https://rateyourmusic.com/', when: 'Ready right away',
      how: 'Log in, open your profile, scroll to the bottom and tap <b>Export your data</b>. Then upload the .csv here.' },
    { id: 'spotify', name: 'Spotify', color: '#1db954', mark: 'S', what: 'Saved albums, liked songs, followed artists, what you played',
      url: 'https://www.spotify.com/account/privacy/', when: 'Arrives by email in a few days',
      how: 'Tick <b>Account data</b> under Download your data and request it. When the email comes, upload <b>YourLibrary.json</b> (or a <b>Streaming_History</b> file).' },
    { id: 'apple', name: 'Apple Music', color: '#fa2d48', mark: '♪', what: 'Your library and what you played',
      url: 'https://privacy.apple.com/', when: 'Arrives in up to a week',
      how: 'Choose <b>Get a copy of your data → Apple Media Services</b>. When it’s ready, upload <b>Apple Music Library Tracks.json</b> or the <b>Play Activity</b> .csv.' },
  ];
  function pageHtml() {
    const log = (() => { try { return JSON.parse(localStorage.getItem('sd-import-log') || '[]'); } catch (e) { return []; } })();
    return `
      <header class="sd-imp-hd">
        <button class="sd-imp-ic" data-act="close" aria-label="Back">${I.back}</button>
        <b>Import your music</b><span class="sd-imp-ic"></span>
      </header>
      <div class="sd-imp-body">
        <p class="sd-imp-lead">Bring your ratings, reviews and listening from other apps: tap <b>Get your data</b> to request it, then <b>Upload file</b> once it arrives.</p>
        ${SOURCES.map(s => `
          <section class="sd-imp-card" data-src="${s.id}">
            <div class="sd-imp-top">
              <span class="sd-imp-mark" style="background:${s.color}">${s.mark}</span>
              <span class="sd-imp-tx"><b>${s.name}</b><i>${s.what}</i></span>
            </div>
            <!-- TWO STEPS (Eric 12-04: "have it open the app to where u can
                 download info for now, and an upload info button for when u do
                 get it"): Get your data opens the service's own download page,
                 Upload file reads it when it comes. Connect Spotify is OFF
                 (SHOW_CONNECT) — Spotify's Development Mode only lets
                 allow-listed accounts in; the code is kept. -->
            ${SHOW_CONNECT && s.id === 'spotify' && spId() ? `<button class="sd-imp-btn sd-imp-btn--sp" data-act="spotify">${SP_MARK}<span>Connect Spotify</span></button>` : ''}
            <p class="sd-imp-how">${s.how}</p>
            <div class="sd-imp-steps">
              <a class="sd-imp-btn sd-imp-btn--ghost" href="${s.url}" target="_blank" rel="noopener">${I.out}<span>Get your data</span></a>
              <label class="sd-imp-btn">${I.up}<span>Upload file</span><input type="file" accept=".csv,.json,text/csv,application/json"></label>
            </div>
            <span class="sd-imp-when">${s.when}</span>
          </section>`).join('')}
        <div class="sd-imp-status" hidden></div>
        ${localStorage.getItem('sd-import-last') ? `<button class="sd-imp-btn sd-imp-btn--ghost sd-imp-last" data-act="results">See your last import</button>` : ''}
        ${log.length ? `<div class="sd-imp-lbl">Past imports</div>${log.map(l => `
          <div class="sd-imp-past"><b>${esc(l.source)}</b><i>${new Date(l.at).toLocaleDateString()} · ${l.review} reviews · ${l.rating} ratings · ${l.listened} listened${l.artist ? ` · ${l.artist} artists` : ''}${l.missed ? ` · ${l.missed} not found` : ''}</i></div>`).join('')}` : ''}
        <p class="sd-imp-note">Your file is read on your phone; nothing is uploaded anywhere.</p>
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
    /* KEPT ON SCREEN (12-04: Eric "I don't see the import after it imports").
       The app rebuilds its screens on its own a few seconds after load (the
       persona / rec deal), and this page lives INSIDE a screen, so a rebuild
       mid-import threw it away and the import finished out of sight. Every
       300ms: if the page has been detached, it moves into whichever phone
       screen is showing now — same node, so the progress, the tick card and
       Just imported carry on. */
    clearInterval(window._sdImpKeep);
    window._sdImpKeep = setInterval(() => {
      if (!OV) { clearInterval(window._sdImpKeep); return; }
      if (OV.isConnected) return;
      const scr = [...document.querySelectorAll('.app-screen')].find(e => e.offsetParent !== null && e.getBoundingClientRect().width);
      if (scr) scr.appendChild(OV);
    }, 300);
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
          <em>They're on your profile under Listened and Favorites, and your reviews are on Home under Your reviews.</em>
          <button class="sd-imp-btn" data-act="results">See what came in</button>`;
        buzz();
        confirmThenShow(src, c);
      },
      error(msg) { status.hidden = false; status.className = 'sd-imp-status is-err'; status.innerHTML = esc(msg); },
    };
    OV._ui = ui;
    OV.addEventListener('click', e => {
      const a = e.target.closest('[data-act]');
      if (a && a.dataset.act === 'close') window.sdImportClose();
      if (a && a.dataset.act === 'results') { showResults(); return; }
      const t = e.target.closest('[data-alb]');
      if (t) {
        const title = t.dataset.alb, artist = t.dataset.art, dzId = +t.dataset.dz || 0;
        leaveFor(() => openAlbum(title, artist, dzId));
        return;
      }
      const ar = e.target.closest('[data-artist]');
      if (ar) {
        const name = ar.dataset.artist;
        leaveFor(() => openArtist(name));
        return;
      }
      if (a && a.dataset.act === 'spotify') {
        if (IMP.busy) { ui.error('An import is already running.'); return; }
        ui.progress(0, 0, 'Opening Spotify'); spStart();
      }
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
  /* CONFIRMATION, THEN WHAT CAME IN (Eric 12-04: "a confirmation when u
     return to the app and then it takes you to the newly added stuff"). A card
     drops over the import page — a tick, "Spotify connected" / "Import
     complete", the counts — and 2.6s later (or on a tap) the page turns into
     JUST IMPORTED: your imported reviews (score + words), the albums as a
     cover grid, the artists. Taps open the album / artist page; it's kept in
     sd-import-last, so "See what came in" works again later. */
  let confirmT = 0;
  function confirmThenShow(src, c) {
    if (!OV) return;
    const n = c.review + c.rating + c.listened + c.artist;
    const card = document.createElement('div');
    card.className = 'sd-imp-confirm';
    card.innerHTML = `<div class="sd-imp-confirm-card">
        <span class="sd-imp-tick"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
        <b>${/^Spotify$/.test(src) ? 'Spotify connected' : 'Import complete'}</b>
        <i>${n ? `${n} thing${n === 1 ? '' : 's'} added from ${esc(src)}` : `Everything from ${esc(src)} was already here`}</i>
        ${n ? '<em>Taking you to them…</em>' : ''}
      </div>`;
    OV.appendChild(card);
    requestAnimationFrame(() => card.classList.add('open'));
    const go = () => { clearTimeout(confirmT); card.classList.remove('open'); setTimeout(() => card.remove(), 220); if (n) showResults(); };
    card.addEventListener('click', go);
    clearTimeout(confirmT); confirmT = setTimeout(go, 2600);
  }
  function showResults() {
    if (!OV) return;
    let L = null; try { L = JSON.parse(localStorage.getItem('sd-import-last') || 'null'); } catch (e) {}
    if (!L) return;
    const revs = L.albums.filter(a => a.text || a.rating), rest = L.albums.filter(a => !(a.text || a.rating));
    const fmt = r => (+r).toFixed(1);
    const tile = a => `<button class="sd-imp-tile" data-alb="${esc(a.album)}" data-art="${esc(a.artist)}" data-dz="${+a.deezerId || ''}">
        <span class="sd-imp-cover" style="background-image:url('${esc(a.image)}')"></span><b>${esc(a.album)}</b><i>${esc(a.artist)}</i></button>`;
    OV.innerHTML = `
      <header class="sd-imp-hd">
        <button class="sd-imp-ic" data-act="close" aria-label="Back">${I.back}</button>
        <b>Just imported</b><span class="sd-imp-ic"></span>
      </header>
      <div class="sd-imp-body">
        <p class="sd-imp-lead">From ${esc(L.source)} · ${new Date(L.at).toLocaleDateString()}</p>
        ${revs.length ? `<div class="sd-imp-lbl">Your reviews and ratings · ${revs.length}</div>${revs.map(a => `
          <button class="sd-imp-rev" data-alb="${esc(a.album)}" data-art="${esc(a.artist)}" data-dz="${+a.deezerId || ''}">
            <span class="sd-imp-cover sm" style="background-image:url('${esc(a.image)}')"></span>
            <span class="sd-imp-rev-tx"><b>${esc(a.album)}</b><i>${esc(a.artist)}</i>${a.text ? `<q>${esc(a.text)}</q>` : ''}</span>
            ${a.rating ? `<span class="sd-imp-score">${fmt(a.rating)}</span>` : ''}
          </button>`).join('')}` : ''}
        ${rest.length ? `<div class="sd-imp-lbl">Listened · ${rest.length}</div><div class="sd-imp-grid">${rest.map(tile).join('')}</div>` : ''}
        ${L.artists.length ? `<div class="sd-imp-lbl">Artists · ${L.artists.length}</div><div class="sd-imp-chips">${L.artists.map(n => `<button class="sd-imp-chip" data-artist="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}
      </div>`;
    OV.querySelector('.sd-imp-body').scrollTop = 0;
  }
  // open an imported album / artist (the record may not be loaded after a reload: fetched from Deezer then)
  function openAlbum(title, artist, dzId) {
    const have = typeof albumByTitle === 'function' ? albumByTitle(title, artist) : null;
    if (have) { window.openAlbumPage(have); return; }
    if (typeof dz !== 'function' || typeof dzRecord !== 'function') return;
    (dzId ? dz('album/' + dzId) : svcFindOnDeezer(artist, title).then(r => r ? { _rec: r } : null)).then(al => {
      if (!al || al.error) return;
      const rec = al._rec || dzRecord(al, al.artist);
      if (typeof dzAdopt === 'function') dzAdopt([rec]);
      window.openAlbumPage((typeof albumByTitle === 'function' && albumByTitle(rec.album, rec.artist)) || rec);
    }).catch(() => {});
  }
  function openArtist(name) {
    if ((window.ARCHIVE || []).some(a => a.artist === name)) { openArtistPageFor(name); return; }
    if (typeof dz !== 'function' || typeof dzRecord !== 'function') return;
    dz('search/artist?limit=5&q=' + encodeURIComponent(name)).then(r => {
      const hit = (((r || {}).data) || []).find(x => norm(x.name) === norm(name)) || (((r || {}).data) || [])[0];
      return hit && dz('artist/' + hit.id + '/albums?limit=40').then(d => {
        const raw = ((d || {}).data) || [], good = typeof dzGoodAlbum === 'function' ? raw.filter(dzGoodAlbum) : raw;
        if (typeof dzAdopt === 'function') dzAdopt((good.length ? good : raw).slice(0, 12).map(al => dzRecord(al, { name: hit.name, id: hit.id })));
        if ((window.ARCHIVE || []).some(a => a.artist === hit.name)) openArtistPageFor(hit.name);
      });
    }).catch(() => {});
  }
  function leaveFor(fn) {
    // rebuild the screens (the import changed the profile) BEFORE leaving, then go
    const ov = OV; OV = null; if (ov) ov.remove();
    if (IMP.dirty && !IMP.busy) { IMP.dirty = false; try { if (typeof sdRerender === 'function') sdRerender(); } catch (e) {} }
    setTimeout(fn, 60);
  }
  window.sdImportClose = function () {
    if (!OV) return;
    const ov = OV; OV = null;
    ov.classList.remove('open');
    setTimeout(() => {
      ov.remove();
      if (IMP.dirty && !IMP.busy) { IMP.dirty = false; try { if (typeof sdRerender === 'function') sdRerender(); } catch (e) {} }
    }, 260);
  };

  /* ══ THE IMPORT TAB (csharpdeveloper, Eric 2026-12-17) ═════════════════════
     "change live to import for now and make that the import tab … explain how
     we import through csv's and then it will tell you exactly how to get there
     by looking at the company docs … a 4x2 grid of platforms … streaming above
     and then review platforms like musicboard and rym and album of the year".

     Home's 4th feed tab (screens.js, data-tab="import") → renderFriendFeed →
     sdImportFeedHtml(). An explainer (what an export is, a CSV turning into
     records, the three steps), the 8 streaming services in a 4×2 grid of app
     tiles, the 3 review sites below; a tile opens its guide under its grid.
     Upload runs the same run() as the profile's import page; "See what came
     in" opens that page straight on its results.

     THE GUIDES are written from each company's own help pages (DOC on every
     one, linked at the bottom of the guide), researched 12-17. `kind` on each says how
     sure the route is: 'official' = a download button the company documents;
     'request' = no button, the company says to ask support (Tidal, SoundCloud);
     'community' = the company has no export, a third-party tool reads your
     public profile (Last.fm, Musicboard). ⚠ Menus move — re-check a guide
     when someone says it's wrong. Least sure: Amazon's category name, Deezer's
     menu path, RYM's export link placement. */
  const IMX = [
    { id: 'spotify', g: 'stream', name: 'Spotify', mark: 'S', bg: '#1db954', ink: '#0b0b0b', kind: 'official', wait: '~5 days',
      gets: ['Listened albums', 'Liked songs', 'Followed artists'],
      steps: ['Open your <b>Privacy settings</b> on spotify.com (Account → Privacy settings).',
              'Under <b>Download your data</b>, tick <b>Account data</b> and press <b>Request data</b>. Want every play you ever made? Tick <b>Extended streaming history</b> too (that one takes up to 30 days).',
              'Confirm with the link Spotify emails you right away.',
              'When the “your data is ready” email lands, download the zip and open it.'],
      file: 'YourLibrary.json  ·  or  Streaming_History_Audio_….json',
      open: { label: 'Open Spotify privacy', url: 'https://www.spotify.com/account/privacy/' },
      doc: { label: 'Spotify Support · Understanding my data', url: 'https://support.spotify.com/article/understanding-my-data/' } },
    { id: 'apple', g: 'stream', name: 'Apple Music', mark: '♪', bg: '#fa2d48', ink: '#fff', kind: 'official', wait: 'up to 7 days',
      gets: ['Your library', 'What you played', 'Loved songs'],
      steps: ['Sign in at <b>privacy.apple.com</b> with your Apple Account.',
              'Choose <b>Request a copy of your data</b>.',
              'Tick <b>Apple Media Services information</b>, continue, pick a file size and press <b>Complete request</b>.',
              'Apple emails you when it’s ready. Download it, unzip <b>Apple Media Services</b> and open the Apple Music Activity folder.'],
      file: 'Apple Music - Library Tracks.json  ·  or  Play History Daily Tracks.csv',
      open: { label: 'Open privacy.apple.com', url: 'https://privacy.apple.com/' },
      doc: { label: 'Apple Support · Get a copy of your data', url: 'https://support.apple.com/en-us/102208' } },
    { id: 'ytm', g: 'stream', name: 'YouTube Music', mark: '▶', bg: '#ff0033', ink: '#fff', kind: 'official', wait: 'hours to days',
      gets: ['Library songs', 'Albums they’re on'],
      steps: ['Go to <b>Google Takeout</b> (takeout.google.com) and press <b>Deselect all</b>.',
              'Scroll to <b>YouTube and YouTube Music</b>, tick it, then <b>All YouTube data included</b> → keep only <b>music-library-songs</b>.',
              'Press <b>Next step</b>, choose <b>Export once</b> as a .zip, then <b>Create export</b>.',
              'Google emails a download link. In the zip: Takeout → YouTube and YouTube Music → music (library and uploads).'],
      file: 'music-library-songs.csv',
      open: { label: 'Open Google Takeout', url: 'https://takeout.google.com/' },
      doc: { label: 'Google Account Help · Download your data', url: 'https://support.google.com/accounts/answer/3024190' } },
    { id: 'tidal', g: 'stream', name: 'TIDAL', mark: 'T', bg: '#000', ink: '#fff', kind: 'request', wait: 'ask support',
      gets: ['Your collection', 'What you played'],
      steps: ['TIDAL has no download button. Its Privacy Notice says to email <b>support@tidal.com</b>.',
              'Ask for “a copy of my personal data, including my music library and listening history”, from the email on your account.',
              'TIDAL replies with the files. Upload the one that lists your tracks or albums.'],
      file: 'the library / listening .csv they send',
      open: { label: 'Email TIDAL support', url: 'mailto:support@tidal.com?subject=Copy%20of%20my%20personal%20data&body=Hi%2C%20please%20send%20me%20a%20copy%20of%20my%20personal%20data%2C%20including%20my%20music%20library%20and%20listening%20history.' },
      doc: { label: 'TIDAL Privacy Notice', url: 'https://tidal.com/privacy' } },
    { id: 'amazon', g: 'stream', name: 'Amazon Music', mark: 'a', bg: '#25d1da', ink: '#0b0b0b', kind: 'official', wait: 'up to a month',
      gets: ['Your library', 'What you played'],
      steps: ['On amazon.com, open <b>Request Your Personal Information</b> (Help → Privacy).',
              'Pick <b>Request My Data</b>, choose the music category (or <b>Request All Your Data</b> at the bottom of the list) and press <b>Submit Request</b>.',
              'Click the confirmation link Amazon emails you, or the request never starts.',
              'A secure download link arrives by email. Unzip it and find the music folder.'],
      file: 'the music library / listening .csv',
      open: { label: 'Open Request My Data', url: 'https://www.amazon.com/hz/privacy-central/data-requests/preview.html' },
      doc: { label: 'Amazon Help · Request your personal information', url: 'https://www.amazon.com/gp/help/customer/display.html?nodeId=TP1zlemejtTn6pwYKS' } },
    { id: 'deezer', g: 'stream', name: 'Deezer', mark: 'D', bg: '#a238ff', ink: '#fff', kind: 'official', wait: 'up to 7 days',
      gets: ['Listening history', 'Favourites'],
      steps: ['On a computer, log in at <b>deezer.com</b> (the request isn’t in the app).',
              'Open <b>Account settings → Private information</b> and press <b>My personal data</b>.',
              'Enter the code Deezer emails you. A second email brings the download link (it expires after 30 days).',
              'The file is a spreadsheet (.xlsx): open it and save the listening history sheet <b>as .csv</b>.'],
      file: 'deezer-data_….xlsx  →  saved as .csv',
      open: { label: 'Open Deezer settings', url: 'https://www.deezer.com/account' },
      doc: { label: 'Deezer Support · Manage your privacy information', url: 'https://support.deezer.com/hc/en-gb/articles/360016118958' } },
    { id: 'soundcloud', g: 'stream', name: 'SoundCloud', mark: 'SC', bg: '#ff5500', ink: '#fff', kind: 'request', wait: 'ask support',
      gets: ['Listening history', 'Likes'],
      steps: ['SoundCloud has no download button: open the <b>Help Center</b> and start the <b>chatbot</b>.',
              'Ask for a <b>copy of your personal data</b> (a Subject Access Request). It includes your listening history.',
              'Download what they send. Some tracks can be missing if they aren’t available in your region.'],
      file: 'the listening history .csv',
      open: { label: 'Open SoundCloud Help', url: 'https://help.soundcloud.com/hc/en-us' },
      doc: { label: 'SoundCloud Help · Your listening history in a SAR', url: 'https://help.soundcloud.com/hc/en-us/articles/54853915859611' } },
    { id: 'lastfm', g: 'stream', name: 'Last.fm', mark: 'fm', bg: '#d51007', ink: '#fff', kind: 'community', wait: 'minutes',
      gets: ['Every scrobble', 'Albums you return to'],
      steps: ['Last.fm itself has no export, but your scrobbles are public, so a free community tool can read them.',
              'Open <b>lastfm-to-csv</b>, type your Last.fm username and let it run.',
              'Download the CSV. Albums you scrobbled at least twice come in as Listened.'],
      file: 'yourname.csv',
      open: { label: 'Open lastfm-to-csv', url: 'https://benjaminbenben.com/lastfm-to-csv/' },
      doc: { label: 'Last.fm · your library (needs to be public)', url: 'https://www.last.fm/settings/privacy' } },

    { id: 'rym', g: 'review', name: 'Rate Your Music', short: 'RYM', mark: 'RYM', bg: '#2c7be5', ink: '#fff', kind: 'official', wait: 'right away',
      gets: ['Ratings', 'Written reviews'],
      steps: ['Log in at <b>rateyourmusic.com</b> and open your profile.',
              'Scroll to the very bottom and click <b>export your data</b>, then <b>Begin export</b>.',
              'When it finishes, download the CSV. Ratings come over on Spindeck’s 5-star scale, reviews word for word.'],
      file: 'user_albums_export.csv',
      open: { label: 'Open Rate Your Music', url: 'https://rateyourmusic.com/' },
      doc: { label: 'Rate Your Music · your profile', url: 'https://rateyourmusic.com/' } },
    { id: 'aoty', g: 'review', name: 'Album of the Year', short: 'AOTY', mark: 'AOTY', bg: '#1f6f4a', ink: '#fff', kind: 'official', wait: 'right away',
      gets: ['Ratings', 'Reviews'],
      steps: ['Log in at <b>albumoftheyear.org</b> and open <b>Settings</b>.',
              'Use <b>Export ratings</b> (added April 2026) to download a .csv.',
              'Upload it here. Scores out of 100 become stars out of 5.'],
      file: 'your ratings .csv',
      open: { label: 'Open AOTY settings', url: 'https://www.albumoftheyear.org/settings/' },
      doc: { label: 'AOTY Changelog · rating export', url: 'https://www.albumoftheyear.org/changelog/' } },
    { id: 'musicboard', g: 'review', name: 'Musicboard', short: 'Musicboard', mark: 'MB', bg: '#ff3d5a', ink: '#fff', kind: 'community', wait: 'minutes',
      gets: ['Ratings', 'Reviews'],
      steps: ['Musicboard never shipped an export of its own. Your ratings are public, so a community tool can collect them.',
              'Open <b>Musicboard Exporter</b>, type your username and download the <b>album ratings CSV</b>.',
              'If it can’t reach Musicboard, try again later: it depends on Musicboard’s servers being up.'],
      file: 'album ratings .csv',
      open: { label: 'Open Musicboard Exporter', url: 'https://musicboardexport.bytecreator.dev/' },
      doc: { label: 'Musicboard Exporter · how it works', url: 'https://bytecreator.dev/blog/mb-export' } },
  ];
  const IX = {
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h15M13 6l6 6-6 6"/></svg>',
  };
  let SEL = null, STATUS = '';

  function heroArt() {
    // three real records from the archive, shown first as CSV rows, then as what they become
    const A = (window.ARCHIVE || []).filter(a => a && a.image && a.album && a.artist).slice(0, 3);
    while (A.length < 3) A.push({ album: 'Album', artist: 'Artist', image: '' });
    const R = [4.5, 4, 5];
    return `
      <div class="imx-art" aria-hidden="true">
        <div class="imx-sheet">
          <div class="imx-sheet-name">${IX.file}<span>export.csv</span></div>
          <div class="imx-row imx-row--hd"><span>artist</span><span>album</span><span>rating</span></div>
          ${A.map((a, i) => `<div class="imx-row"><span>${esc(a.artist)}</span><span>${esc(a.album)}</span><span>${R[i] * 2}/10</span></div>`).join('')}
        </div>
        <span class="imx-art-go">${IX.arrow}</span>
        <div class="imx-recs">
          ${A.map((a, i) => `<span class="imx-rec" style="--i:${i}"><span class="imx-rec-cv" style="background-image:url('${esc(a.image)}')"></span><b>${R[i].toFixed(1)}</b></span>`).join('')}
        </div>
      </div>`;
  }
  /* ROUND 2 (Eric 12-17: "too much text"): the title lighter and centred, a
     two-line intro with a "Find your app" button that scrolls to the list,
     the CSV picture, Upload CSV, then 1-2-3. The apps are ONE vertical stack
     of bars (mark · name · caret, no section headings); a bar's caret drops
     its guide open in place (.imx-item.on, grid-rows 0fr → 1fr). */
  function barHtml(p) {
    return `<div class="imx-item${SEL === p.id ? ' on' : ''}" data-id="${p.id}" style="--bg:${p.bg}">
        <button class="imx-bar" data-imx="${p.id}" aria-expanded="false">
          <span class="imx-mark" data-l="${p.mark.length}" style="--bg:${p.bg};--ink:${p.ink}">${p.mark}</span>
          <b>${esc(p.name)}</b>
          <span class="imx-caret"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></span>
        </button>
        <div class="imx-drop"><div class="imx-drop-in">${guideHtml(p)}</div></div>
      </div>`;
  }
  function guideHtml(p) {
    return `<div class="imx-guide">
        <ol class="imx-steps">${p.steps.map(s => `<li>${s}</li>`).join('')}</ol>
        <div class="imx-look">${IX.file}<span><em>Upload this file</em>${p.file.split(/\s+·\s+or\s+/).map(f => `<b>${esc(f)}</b>`).join('<i>or</i>')}</span></div>
        <div class="imx-g-btns">
          <a class="imx-btn imx-btn--ghost" href="${p.open.url}" target="_blank" rel="noopener">${I.out}<span>${esc(p.open.label)}</span></a>
          <label class="imx-btn">${I.up}<span>Upload file</span><input type="file" accept=".csv,.json,.txt,.xlsx,.zip,text/csv,application/json"></label>
        </div>
        <div class="imx-status"${STATUS ? '' : ' hidden'}>${STATUS}</div>
        <a class="imx-src" href="${p.doc.url}" target="_blank" rel="noopener">From ${esc(p.doc.label)} ↗</a>
      </div>`;
  }
  window.sdImportFeedHtml = function () {
    return `<section class="imx" onclick="event.stopPropagation(); sdImx(event)" onchange="sdImxFile(event)">
      <div class="imx-hero">
        <h2>Bring your music history with you.</h2>
        <p>Every app can give you a copy of your listening and ratings as a CSV file. Upload it and it becomes your Spindeck profile.</p>
        <button class="imx-jump" data-imx-act="jump">Find your app<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg></button>
        ${heroArt()}
        <label class="imx-btn imx-up">${I.up}<span>Upload CSV</span><input type="file" accept=".csv,.json,.txt,.xlsx,.zip,text/csv,application/json"></label>
        <div class="imx-status"${STATUS ? '' : ' hidden'}>${STATUS}</div>
        <ol class="imx-how">
          <li><b>Ask the app</b><i>Request your data</i></li>
          <li><b>Get the email</b><i>Minutes to days</i></li>
          <li><b>Upload it here</b><i>We fill your profile</i></li>
        </ol>
      </div>
      <div class="imx-list">${IMX.map(barHtml).join('')}</div>
    </section>`;
  };
  // the feed scrolls in .v3-body (not .v3-scroll-area): whichever ancestor actually scrolls
  function scroller(el) {
    for (let e = el && el.parentElement; e; e = e.parentElement) {
      if (/(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight) return e;
    }
    return null;
  }
  function scrollTo(el, pad) {
    const sc = scroller(el); if (!sc) return;
    const d = el.getBoundingClientRect().top - sc.getBoundingClientRect().top - (pad || 12);
    sc.scrollTo({ top: sc.scrollTop + d, behavior: 'smooth' });
  }
  function reveal(item) {
    // after the drop opens: if its bottom is off screen, scroll so the bar sits near the top
    setTimeout(() => {
      const sc = scroller(item); if (!sc) return;
      if (item.getBoundingClientRect().bottom > sc.getBoundingClientRect().bottom - 90) scrollTo(item, 70);
    }, 280);
  }
  function setStatus(html) {
    STATUS = html;
    document.querySelectorAll('.imx-status').forEach(s => { s.innerHTML = html; s.hidden = !html; });
  }
  const feedUi = {
    progress(i, n, what) {
      setStatus(`<b>${esc(what)}…</b><span class="imx-prog"><i style="width:${n ? Math.round(i / n * 100) : 0}%"></i></span><em>${i} of ${n}</em>`);
    },
    done(src, c, capped) {
      setStatus(`<b class="ok">Imported from ${esc(src)}</b>
        <span class="imx-sum">${c.review} reviews · ${c.rating} ratings · ${c.listened} listened${c.artist ? ` · ${c.artist} artists` : ''}</span>
        ${c.missed.length ? `<em>${c.missed.length} couldn’t be matched.</em>` : ''}
        ${capped ? `<em>Big file: the first ${MAX_ALBUMS} albums came in. Upload it again for more.</em>` : ''}
        <button class="imx-btn" data-imx-act="results">See what came in</button>`);
      buzz();
    },
    error(msg) { setStatus(`<span class="imx-err">${esc(msg)}</span>`); },
  };
  window.sdImx = function (e) {
    const act = e.target.closest('[data-imx-act]');
    if (act && act.dataset.imxAct === 'jump') { const l = act.closest('.imx').querySelector('.imx-list'); if (l) scrollTo(l, 10); return; }
    if (act && act.dataset.imxAct === 'results') {
      window.sdImportOpen(act);
      if (OV) { OV.classList.add('open'); showResults(); }
      return;
    }
    const t = e.target.closest('[data-imx]');
    if (!t) return;
    // in place (no repaint) so the drop animates; every shell follows (dark + light phones)
    SEL = SEL === t.dataset.imx ? null : t.dataset.imx;
    document.querySelectorAll('.imx-item').forEach(it => {
      const on = it.dataset.id === SEL;
      it.classList.toggle('on', on);
      const b = it.querySelector('.imx-bar'); if (b) b.setAttribute('aria-expanded', String(on));
    });
    buzz();
    if (SEL) reveal(t.closest('.imx-item'));
  };
  window.sdImxFile = function (e) {
    const inp = e.target.closest('input[type=file]');
    if (!inp || !inp.files || !inp.files[0]) return;
    const f = inp.files[0]; inp.value = '';
    if (IMP.busy) { feedUi.error('An import is already running.'); return; }
    feedUi.progress(0, 0, 'Reading ' + f.name);
    run(f, feedUi);
  };

  // Profile's "Import music" (12-17) → Home, on the Import tab
  window.sdImportGo = function () {
    window.FEED_TAB = 'import';
    try { if (typeof navigate === 'function') navigate('home'); } catch (e) {}
    setTimeout(() => { try { homeShells().forEach(s => renderFriendFeed(s)); } catch (e) {} }, 60);
  };
  window.sdImportRead = readFile;   // exposed for testing parsers
})();
