/* ══ STORIES — the DM inbox's faces row as story highlights (csharpdeveloper,
   Eric 2026-12-01): "share what u are listening to by posting to story, and it
   adds up like instagram the more u add … a review u did or an album or an
   artist … post other peoples reviews on your story as a repost … like by
   double tapping or right side go next or left side go back … the stories
   look like the swipe page but instead of the streaming icons u can see the
   users song reviews and their review so make the album image smaller".

   · The row (`sdStoryRowHtml`, used by dms.js's shellHtml): "Your story" first
     (+ badge = add), then friends with an unseen story (gold → pink ring),
     then seen ones (grey ring), then friends with none (no ring, a tap opens
     the thread as before).
   · YOUR story = `sd-stories-v1`.mine (the sddev: shim prefixes the key),
     items older than 24h drop off. Added from: the + (`openPicker`: your
     reviews, albums, artists), the share sheet's "Your story" bubble
     (`sdStoryAdd(job.dm)`, share.js — a passed-on review becomes a REPOST),
     and Repost on a friend's story.
   · FRIENDS' stories are MOCK, seeded per friend per day (`friendStories`) from
     FRIEND_ACTIVITY: their own reviews, reposts of other friends' reviews and
     plain album posts. Their song ratings are seeded once Deezer's tracklist
     (doomscroll.js's `sdDzTracks` cache) arrives.
   · The viewer (`openViewer`) is Swipe's page with a smaller CD: blurred cover,
     big score + discs, spinning CD, title / artist, SONG REVIEWS, the review.
     The top-rated song's Deezer preview plays. Segments up top fill over
     8s; tap right = next, left third = back, hold = pause, double-tap = like
     (heart burst), swipe left/right = next/previous person, swipe down = close.
   Self-contained: stories.css + this file, loaded after dms.js. */
(function () {
  const KEY = 'sd-stories-v1', DAY = 864e5, DUR = 8000;
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const face = u => (typeof feedFace === 'function' ? feedFace(u) : '');
  const buzz = () => { try { if (typeof sdHaptic === 'function') sdHaptic(); } catch (e) {} };
  const PR = () => window.PROFILE || {};
  const myFace = () => PR().pic || face('you');
  const myName = () => PR().handle || 'you';
  function rng(str) {
    let h = 2166136261;
    for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  }
  const half = x => Math.max(0.5, Math.min(5, Math.round(x * 2) / 2));
  function ago(at) {
    const m = Math.max(0, Math.round((Date.now() - at) / 60000));
    if (m < 1) return 'now';
    if (m < 60) return m + 'm';
    return Math.round(m / 60) + 'h';
  }
  const discs = r => [1, 2, 3, 4, 5].map(i => `<span class="hstar ${r >= i ? 'full' : r >= i - 0.5 ? 'half' : 'empty'}"></span>`).join('');

  /* ── store ── */
  let ST = null;
  function load() {
    if (!ST) {
      try { ST = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { ST = null; }
      if (!ST || typeof ST !== 'object') ST = {};
      ST.mine = ST.mine || []; ST.seen = ST.seen || {}; ST.liked = ST.liked || {};
    }
    const cut = Date.now() - DAY;
    ST.mine = ST.mine.filter(s => s && s.at > cut);
    return ST;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} }

  /* ── friends + their seeded stories ── */
  function friends() {
    const m = new Map();
    (window.FRIEND_ACTIVITY || []).forEach(f => { if (f && f.user) { if (!m.has(f.user)) m.set(f.user, []); m.get(f.user).push(f); } });
    return [...m].map(([user, acts]) => ({ user, acts }));
  }
  const unq = q => String(q || '').trim().replace(/^["“]+|["”]+$/g, '');
  const albRef = (title, artist, image, year, dz) => ({ title, artist, image: image || '', year: year || 0, deezerId: dz || 0 });
  const SEEDED = new Map();
  function friendStories(user) {
    const bucket = Math.floor(Date.now() / DAY), key = user + ':' + bucket;
    if (SEEDED.has(key)) return SEEDED.get(key);
    const r = rng('st:' + key), all = window.FRIEND_ACTIVITY || [], arc = window.ARCHIVE || [];
    const mine = all.filter(f => f.user === user), others = all.filter(f => f.user !== user);
    const out = [];
    if (r() >= 0.28) {                                   // ~70% of friends have a story today
      const n = 1 + Math.floor(r() * 4);
      let hrs = 1 + r() * 18, oi = 0;
      for (let i = 0; i < n; i++) {
        const roll = r(), id = 'f:' + user + ':' + bucket + ':' + i;
        const at = Date.now() - hrs * 3600e3;
        hrs = Math.max(0.1, hrs - (0.3 + r() * 4));
        const own = oi < mine.length ? mine[oi] : null;
        if (own && roll < 0.5) {
          oi++;
          out.push({ id, at, user, kind: 'album', album: albRef(own.album, own.artist, own.image, own.year), rating: +own.rating || 0, text: unq(own.quote) });
        } else if (others.length && roll < 0.75) {
          const o = others[Math.floor(r() * others.length)];
          out.push({ id, at, user, kind: 'album', album: albRef(o.album, o.artist, o.image, o.year), rating: +o.rating || 0, text: unq(o.quote), by: o.user });
        } else if (arc.length) {
          const a = arc[Math.floor(r() * Math.min(arc.length, 60))];
          out.push({ id, at, user, kind: 'album', album: albRef(a.album, a.artist, a.image, a.year, a.deezerId), rating: half((+a.rating || 3.5) + (r() - 0.5) * 1.5), text: '' });
        }
      }
    }
    SEEDED.set(key, out);
    return out;
  }
  const itemsOf = u => u === 'me' ? load().mine : friendStories(u);
  const unseen = u => itemsOf(u).some(s => !load().seen[s.id]);

  /* ── the row ── */
  function faceBtn(u, cls, img, label) {
    return `<button class="sd-dm-face sd-st-face${cls}" data-st="${esc(u)}"><span class="sd-st-ring"><span class="sd-dm-av" style="background-image:url('${esc(img)}')"></span>${u === 'me' ? '<i class="sd-st-plus" data-st-add="1">+</i>' : ''}</span><span>${esc(label)}</span></button>`;
  }
  window.sdStoryRowHtml = function () {
    const fs = friends().map(f => ({ u: f.user, has: friendStories(f.user).length > 0, un: unseen(f.user) }));
    fs.sort((a, b) => (b.has - a.has) || (b.un - a.un));
    const me = load().mine.length;
    return `<div class="sd-dm-faces">${faceBtn('me', me ? (unseen('me') ? ' has-st' : ' seen-st') : '', myFace(), 'Your story')}${
      fs.map(f => faceBtn(f.u, f.has ? (f.un ? ' has-st' : ' seen-st') : '', face(f.u), f.u)).join('')}</div>`;
  };
  function repaintRow(host) {
    const row = host && host.querySelector('.sd-dm-inbox .sd-dm-faces');
    if (!row) return;
    const sl = row.scrollLeft;
    row.outerHTML = window.sdStoryRowHtml();
    const nw = host.querySelector('.sd-dm-inbox .sd-dm-faces'); if (nw) nw.scrollLeft = sl;
  }
  /* dms.js hands every tap on a face here; true = handled */
  window.sdStoryTap = function (btn, host, e) {
    const u = btn.dataset.st;
    if (u === 'me') {
      if (e && e.target.closest('[data-st-add]')) { openPicker(host); return true; }
      if (load().mine.length) openViewer(host, ['me'], 'me'); else openPicker(host);
      return true;
    }
    if (!friendStories(u).length) return false;           // no story → the thread, as before
    const queue = friends().map(f => f.user).filter(x => friendStories(x).length)
      .sort((a, b) => unseen(b) - unseen(a));
    openViewer(host, queue, u);
    return true;
  };

  /* ── adding ── */
  function mySongs(title, artist) {
    let all = {}; try { all = logDrafts(); } catch (e) {}
    const m = new Map();
    const alb = all['album::' + title + '::' + (artist || '')];
    ((alb && alb.songs) || []).forEach(s => { if (s && s.title && +s.rating > 0) m.set(s.title, +s.rating); });
    const tail = '::' + title;
    Object.keys(all).forEach(k => {
      if (k.startsWith('song::') && k.endsWith(tail) && +all[k].rating > 0) m.set(k.slice(6, -tail.length), +all[k].rating);
    });
    return [...m].map(([t, rating]) => ({ title: t, rating }));
  }
  function add(item) {
    delete item._onCancel;
    const S = load();
    item.id = 'm:' + Date.now() + ':' + Math.floor(Math.random() * 1e4);
    item.at = Date.now(); item.user = 'me';
    S.mine.push(item);
    save();
    // a friend reacts to it a few seconds later, in your DMs (dms.js, MOCK)
    if (window.sdDmReactLater) window.sdDmReactLater('story', item.kind === 'artist' ? item.artist.name : item.album.title, item.kind === 'artist' ? item.artist.image : item.album.image);
    if (OVH) repaintRow(OVH);
    return item;
  }
  function itemFromCard(card) {
    if (!card) return null;
    if (card.artist) return { kind: 'artist', artist: { name: card.artist.name, image: card.artist.image || '' } };
    const a = card.album; if (!a) return null;
    const ref = albRef(a.title, a.artist, a.image, a.year, a.deezerId);
    if (a.review && a.review.by) return { kind: 'album', album: ref, rating: +a.review.rating || 0, text: a.review.text || '', by: a.review.by };
    return { kind: 'album', album: ref, rating: +a.mine || 0, text: a.text || '', songs: mySongs(a.title, a.artist) };
  }
  /* the share sheet's "Your story" (share.js): card = the job's dm payload.
     With a host it shows the preview first and calls done(item) once posted. */
  window.sdStoryAdd = function (card, host, done) {
    const item = itemFromCard(card);
    if (!item) return null;
    if (!host) return add(item);
    confirmPost(host, item, it => { if (done) done(it); });
    return null;
  };
  function itemAlbumOf(title, artist) {
    const rec = (typeof albumByTitle === 'function' && albumByTitle(title, artist)) || {};
    let d = {}; try { d = logDrafts()['album::' + title + '::' + (artist || '')] || {}; } catch (e) {}
    const snap = d.snap || {};
    return { kind: 'album', album: albRef(title, artist, rec.image || snap.image, rec.year || snap.year, rec.deezerId),
      rating: +d.rating || 0, text: (d.text || '').trim().slice(0, 400), songs: mySongs(title, artist) };
  }

  /* THE DOUBLE CHECK (csharpdeveloper, Eric 12-01: "a double check system when
     u want to add to your story where it asks after showing you what your story
     would look like if u want to post it"). Every way in — the picker, the
     share sheet's Your story, Repost — opens this first: the story exactly as
     the viewer will draw it (bodyHtml), your face up top, then Cancel / Post to
     story. Cancel leaves you where you were. */
  function confirmPost(host, item, after) {
    const old = host.querySelector('.sd-st--confirm'); if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'sd-st sd-st--confirm';
    const img = item.kind === 'artist' ? item.artist.image : item.album.image;
    el.innerHTML = `
      <div class="sd-st-bg"></div>
      <header class="sd-st-hd"><span class="sd-st-av"></span><span class="sd-st-who"><b>${window.sdT ? sdT('Your story', 'Your story') : 'Your story'}</b><i>${window.sdT ? sdT('Story preview', 'Preview') : 'Preview'}</i></span><button class="sd-st-x" data-c="no" aria-label="Cancel">${IC.x}</button></header>
      <div class="sd-st-stage">${bodyHtml(item, 'me')}</div>
      <footer class="sd-stc-ft">
        <button class="sd-stc-btn sd-stc-no" data-c="no">Cancel</button>
        <button class="sd-stc-btn sd-stc-yes" data-c="yes">${item.by ? 'Repost to story' : 'Post to story'}</button>
      </footer>`;
    el.querySelector('.sd-st-av').style.backgroundImage = `url("${myFace()}")`;
    el.querySelector('.sd-st-bg').style.backgroundImage = img ? `url("${String(img).replace(/\/(\d+)x-/, '/250x250-').replace(/"/g, '%22')}")` : '';
    try { if (img && typeof computeAlbumColors === 'function') computeAlbumColors(img).then(c => { if (c && c.box1color) el.style.setProperty('--st-acc', c.box1color); }).catch(() => {}); } catch (e) {}
    // a repost's song ratings come with the tracklist (seeded like the viewer's)
    if (item.kind === 'album' && !item.songs && typeof window.sdDzTracks === 'function') {
      window.sdDzTracks(albumRec(item)).then(list => {
        item.songs = list ? seedSongs(item, list) : [];
        const box = el.querySelector('.sd-st-songbox'); if (box) box.innerHTML = songsHtml(item);
      }).catch(() => { item.songs = []; });
    }
    const shut = () => { el.classList.remove('open'); setTimeout(() => el.remove(), 220); };
    el.addEventListener('click', e => {
      e.stopPropagation();
      const b = e.target.closest('[data-c]'); if (!b) return;
      if (b.dataset.c === 'yes') { const it = add(item); buzz(); shut(); if (after) after(it); }
      else { shut(); if (item._onCancel) item._onCancel(); }
    });
    host.appendChild(el);
    requestAnimationFrame(() => el.classList.add('open'));
    buzz();
  }

  /* ── the picker: what to add (your reviews · albums · artists) ── */
  let OVH = null;                                          // the DM layer we live in
  function myReviews() {
    let all = {}; try { all = logDrafts(); } catch (e) {}
    return Object.keys(all).filter(k => k.startsWith('album::') && (+all[k].rating > 0 || (all[k].text || '').trim()))
      .map(k => { const [, t, ar] = k.split('::'); return { t, ar, d: all[k] }; })
      .sort((a, b) => (b.d.updated || 0) - (a.d.updated || 0));
  }
  function pickRows(q) {
    q = q.trim().toLowerCase();
    const arc = window.ARCHIVE || [];
    const hit = s => !q || String(s).toLowerCase().includes(q);
    const revs = myReviews().filter(x => hit(x.t) || hit(x.ar)).slice(0, 8);
    const imgOf = (t, ar, d) => { const a = typeof albumByTitle === 'function' && albumByTitle(t, ar); return (a && a.image) || (d && d.snap && d.snap.image) || ''; };
    const row = (kind, img, b, i, extra, data) => `<button class="sd-st-prow${kind === 'artist' ? ' is-artist' : ''}" ${data}><span class="sd-st-pimg" style="background-image:url('${esc(img)}')"></span><span class="sd-st-ptx"><b>${esc(b)}</b><i>${esc(i)}</i></span>${extra || ''}<span class="sd-st-padd">Add</span></button>`;
    let h = '';
    if (revs.length) h += '<div class="sd-st-plbl">Your reviews</div>' + revs.map(x => row('album', imgOf(x.t, x.ar, x.d), x.t, x.ar,
      +x.d.rating > 0 ? `<span class="sd-st-pr">${(+x.d.rating).toFixed(1)}</span>` : '', `data-pk="album" data-t="${esc(x.t)}" data-a="${esc(x.ar)}"`)).join('');
    const albs = (q ? arc.filter(a => hit(a.album) || hit(a.artist)) : arc.slice().sort((a, b) => (b.reviewCount || 0) - (a.reviewCount || 0))).slice(0, 12);
    if (albs.length) h += '<div class="sd-st-plbl">Albums</div>' + albs.map(a => row('album', a.image, a.album, a.artist + (a.year ? ' · ' + a.year : ''), '', `data-pk="album" data-t="${esc(a.album)}" data-a="${esc(a.artist)}"`)).join('');
    const seen = new Set(), arts = [];
    arc.forEach(a => { if (a.artist && !seen.has(a.artist) && hit(a.artist)) { seen.add(a.artist); arts.push(a); } });
    if (arts.length) h += '<div class="sd-st-plbl">Artists</div>' + arts.slice(0, 6).map(a => row('artist', (window.ARTIST_IMG && ARTIST_IMG[a.artist]) || a.image, a.artist, 'Artist', '', `data-pk="artist" data-a="${esc(a.artist)}"`)).join('');
    return h || '<div class="sd-st-pempty">Nothing by that name.</div>';
  }
  function openPicker(host) {
    OVH = host;
    const old = host.querySelector('.sd-st-pick'); if (old) old.remove();
    const pk = document.createElement('div');
    pk.className = 'sd-st-pick';
    pk.innerHTML = `
      <header class="sd-st-phd"><button class="sd-st-x" data-pick="close" aria-label="Close">${IC.x}</button><b>Add to your story</b><span></span></header>
      <label class="sd-dm-search sd-st-psearch">${IC.search}<input type="search" placeholder="Search albums and artists" autocomplete="off"></label>
      <div class="sd-st-plist">${pickRows('')}</div>`;
    host.appendChild(pk);
    const list = pk.querySelector('.sd-st-plist');
    pk.querySelector('input').addEventListener('input', e => { list.innerHTML = pickRows(e.target.value); });
    pk.addEventListener('click', e => {
      e.stopPropagation();
      if (e.target.closest('[data-pick="close"]')) { closePicker(pk); return; }
      const r = e.target.closest('.sd-st-prow'); if (!r) return;
      let item;
      if (r.dataset.pk === 'artist') {
        const a = r.dataset.a;
        item = { kind: 'artist', artist: { name: a, image: (window.ARTIST_IMG && ARTIST_IMG[a]) || ((window.ARCHIVE || []).find(x => x.artist === a) || {}).image || '' } };
      } else item = itemAlbumOf(r.dataset.t, r.dataset.a);
      confirmPost(host, item, () => { closePicker(pk); toast(host, 'Added to your story'); });
    });
    requestAnimationFrame(() => pk.classList.add('open'));
  }
  function closePicker(pk) { pk.classList.remove('open'); setTimeout(() => pk.remove(), 260); }
  function toast(host, msg) {
    const t = document.createElement('div');
    t.className = 'sd-st-toast'; t.textContent = msg;
    host.appendChild(t);
    requestAnimationFrame(() => t.classList.add('on'));
    setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, 1600);
  }

  /* ── icons ── */
  const IC = {
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>',
    repost: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>'
  };

  /* ── the viewer ── */
  let V = null;
  function albumRec(it) {
    const a = it.album;
    return (typeof albumByTitle === 'function' && albumByTitle(a.title, a.artist)) || { album: a.title, artist: a.artist, image: a.image, year: a.year, deezerId: a.deezerId || 0 };
  }
  function avgOf(it) {
    const arc = window.ARCHIVE || [];
    if (it.kind === 'artist') {
      const rs = arc.filter(a => a.artist === it.artist.name && +a.rating > 0).map(a => +a.rating);
      return rs.length ? rs.reduce((x, y) => x + y, 0) / rs.length : 0;
    }
    return +albumRec(it).rating || 0;
  }
  /* a friend's song ratings, seeded once the tracklist is in (stable) */
  function seedSongs(it, list) {
    const r = rng('sts:' + (it.by || it.user) + ':' + it.album.title);
    const pool = list.slice(), n = Math.min(pool.length, 3 + Math.floor(r() * 3)), out = [];
    for (let i = 0; i < n; i++) {
      const t = pool.splice(Math.floor(r() * pool.length), 1)[0];
      out.push({ title: t.title, rating: half((it.rating || 3.5) + (r() - 0.5) * 2) });
    }
    const pos = new Map(list.map(t => [t.title, t.pos]));
    return out.sort((x, y) => (pos.get(x.title) || 0) - (pos.get(y.title) || 0));
  }
  function songsHtml(it) {
    if (it.kind === 'artist') {
      const albs = (window.ARCHIVE || []).filter(a => a.artist === it.artist.name).sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 4);
      if (!albs.length) return '';
      return `<div class="sd-st-shd">Albums</div><ol class="sd-st-songs">${albs.map(a => `<li><span class="sd-st-st">${esc(a.album)}</span><span class="sd-st-sr">${(+a.rating || 0).toFixed(1)}</span><span class="sd-st-sd">${discs(+a.rating || 0)}</span></li>`).join('')}</ol>`;
    }
    const songs = it.songs;
    if (!songs) return `<div class="sd-st-shd">Song reviews</div><ol class="sd-st-songs"><li class="sd-st-smsg">Loading songs…</li></ol>`;
    if (!songs.length) return '';
    const pos = new Map((V && V.tracks || []).map(t => [t.title, t.pos]));
    return `<div class="sd-st-shd">Song reviews</div><ol class="sd-st-songs">${songs.slice(0, 5).map(s => `<li><span class="sd-st-sn">${pos.get(s.title) || '·'}</span><span class="sd-st-st">${esc(s.title)}</span><span class="sd-st-sr">${(+s.rating).toFixed(1)}</span><span class="sd-st-sd">${discs(+s.rating)}</span></li>`).join('')}</ol>`;
  }
  function bodyHtml(it, owner) {
    const isA = it.kind === 'artist';
    const img = isA ? it.artist.image : it.album.image;
    const avg = avgOf(it), r = +it.rating || 0;
    const who = it.by || (owner === 'me' ? myName() : owner);
    const score = r > 0
      ? `<div class="sd-st-big">${r.toFixed(1)}</div><div class="sd-st-side"><b>@${esc(who)}</b><span>${avg ? 'avg ' + avg.toFixed(1) : 'rating'}</span></div>`
      : `<div class="sd-st-big">${avg ? avg.toFixed(1) : '–'}</div><div class="sd-st-side"><b>${isA ? 'Artist' : 'Average'}</b><span>${isA ? 'avg of albums' : 'community'}</span></div>`;
    return `
      ${it.by ? `<div class="sd-st-rp">${IC.repost}<span>@${esc(it.by)}'s review</span></div>` : ''}
      <div class="sd-st-score${r > 0 ? '' : ' is-avg'}"><div class="sd-st-srow">${score}</div><div class="sd-st-discs">${discs(r || avg)}</div></div>
      <div class="sd-st-cd${isA ? ' is-artist' : ''}"><div class="sd-st-disc" style="background-image:url('${esc(img)}')">${isA ? '' : '<span class="sd-st-hole"></span>'}</div></div>
      <button class="sd-st-title sd-st-link" type="button">
        <span class="sd-st-alb">${esc(isA ? it.artist.name : it.album.title)}${!isA && it.album.year ? `<span class="sd-st-yr">${esc(it.album.year)}</span>` : ''}</span>
        <span class="sd-st-art">${esc(isA ? 'Artist' : it.album.artist)}</span>
      </button>
      ${(it.text || '').trim() ? `<div class="sd-st-rev"><span>${esc(it.text.trim())}</span></div><button class="sd-st-more" type="button" hidden>Read full review</button>` : ''}
      <div class="sd-st-songbox">${songsHtml(it)}</div>`;   /* round 2: song reviews UNDER the review */
  }
  function footHtml(it, owner) {
    const liked = !!load().liked[it.id];
    if (owner === 'me') {
      const r = rng('seen:' + it.id), n = 2 + Math.floor(r() * 9);
      const fs = friends().map(f => f.user).sort(() => r() - 0.5).slice(0, 3);
      return `<span class="sd-st-seenby">${fs.map(u => `<i style="background-image:url('${esc(face(u))}')"></i>`).join('')}<b>Seen by ${n}</b></span>
        <button class="sd-st-fb" data-f="add" aria-label="Add to story">${IC.plus}</button>
        <button class="sd-st-fb" data-f="del" aria-label="Delete">${IC.trash}</button>`;
    }
    return `<form class="sd-st-reply"><input type="text" placeholder="Reply to ${esc(owner)}…" autocomplete="off" enterkeyhint="send"></form>
      <button class="sd-st-fb sd-st-like${liked ? ' on' : ''}" data-f="like" aria-label="Like">${IC.heart}</button>
      ${it.kind === 'album' && (it.rating || it.text) ? `<button class="sd-st-fb" data-f="repost" aria-label="Repost to your story">${IC.repost}</button>` : ''}`;
  }

  function openViewer(host, queue, start) {
    OVH = host;
    closeViewer(true);
    const el = document.createElement('div');
    el.className = 'sd-st';
    el.innerHTML = `
      <div class="sd-st-bg"></div>
      <div class="sd-st-bars"></div>
      <header class="sd-st-hd"><span class="sd-st-av"></span><span class="sd-st-who"><b></b><i></i></span><button class="sd-st-x" data-f="close" aria-label="Close">${IC.x}</button></header>
      <div class="sd-st-stage"></div>
      <div class="sd-st-burst">${IC.heart}</div>
      <footer class="sd-st-ft"></footer>`;
    host.appendChild(el);
    V = { el, host, queue, ui: Math.max(0, queue.indexOf(start)), ii: 0, t: 0, last: 0, paused: 0, audio: new Audio(), tok: 0, tracks: null };
    V.audio.volume = matchMedia('(pointer: coarse)').matches ? 1 : 0.35;
    V.ii = firstUnseen(queue[V.ui]);
    wire(el);
    show();
    requestAnimationFrame(() => el.classList.add('open'));
    V.last = performance.now();
    V.raf = requestAnimationFrame(tick);
    buzz();
  }
  function firstUnseen(u) { const its = itemsOf(u), i = its.findIndex(s => !load().seen[s.id]); return i < 0 ? 0 : i; }
  function cur() { return V ? itemsOf(V.queue[V.ui])[V.ii] : null; }
  function show() {
    const owner = V.queue[V.ui], its = itemsOf(owner), it = its[V.ii];
    if (!it) { closeViewer(); return; }
    const S = load(); if (!S.seen[it.id]) { S.seen[it.id] = true; save(); }
    V.t = 0; V.tok++; V.tracks = null;
    const el = V.el;
    el.querySelector('.sd-st-bars').innerHTML = its.map((_, i) => `<i class="${i < V.ii ? 'done' : ''}"><b></b></i>`).join('');
    el.querySelector('.sd-st-av').style.backgroundImage = `url("${owner === 'me' ? myFace() : face(owner)}")`;
    el.querySelector('.sd-st-who b').textContent = owner === 'me' ? (window.sdT ? sdT('Your story', 'Your story') : 'Your story') : owner;
    el.querySelector('.sd-st-who i').textContent = ago(it.at) + (it.by ? ' · reposted' : '');
    const img = it.kind === 'artist' ? it.artist.image : it.album.image;
    const bg = el.querySelector('.sd-st-bg');
    bg.style.backgroundImage = img ? `url("${String(img).replace(/\/(\d+)x-/, '/250x250-').replace(/"/g, '%22')}")` : '';
    el.querySelector('.sd-st-stage').innerHTML = bodyHtml(it, owner);
    el.querySelector('.sd-st-ft').innerHTML = footHtml(it, owner);
    requestAnimationFrame(() => {           // READ FULL REVIEW only when the 6-line clamp cut it
      const sp = el.querySelector('.sd-st-rev span'), mb = el.querySelector('.sd-st-more');
      if (sp && mb) mb.hidden = sp.scrollHeight <= sp.clientHeight + 2;
    });
    try {
      if (img && typeof computeAlbumColors === 'function') { const tok = V.tok; computeAlbumColors(img).then(c => { if (V && V.tok === tok && c && c.box1color) el.style.setProperty('--st-acc', c.box1color); }).catch(() => {}); }
    } catch (e) {}
    music(it, owner);
  }
  /* the tracklist (Swipe's cache): songs for a friend's item, and the preview */
  function music(it, owner) {
    const a = V.audio, tok = V.tok;
    a.pause();
    if (it.kind === 'artist' || typeof window.sdDzTracks !== 'function') return;
    window.sdDzTracks(albumRec(it)).then(list => {
      if (!V || V.tok !== tok) return;
      V.tracks = list || [];
      if (!it.songs && (it.user !== 'me' || it.by)) it.songs = list ? seedSongs(it, list) : [];
      else if (!it.songs) it.songs = [];
      const box = V.el.querySelector('.sd-st-songbox'); if (box) box.innerHTML = songsHtml(it);
      if (!list) return;
      const best = (it.songs || []).slice().sort((x, y) => y.rating - x.rating).map(s => list.find(t => t.title === s.title && t.preview)).find(Boolean)
        || list.filter(t => t.preview).sort((x, y) => y.rank - x.rank)[0];
      if (!best) return;
      a.src = best.preview; a.currentTime = 0;
      if (!V.paused) a.play().catch(() => {});
    }).catch(() => {});
  }
  function tick(now) {
    if (!V) return;
    const dt = Math.min(100, now - V.last); V.last = now;
    if (!V.paused) {
      V.t += dt;
      const bar = V.el.querySelector('.sd-st-bars i:nth-child(' + (V.ii + 1) + ') b');
      if (bar) bar.style.width = Math.min(100, V.t / DUR * 100) + '%';
      if (V.t >= DUR) { next(); if (!V) return; }
    }
    V.raf = requestAnimationFrame(tick);
  }
  function next() {
    const its = itemsOf(V.queue[V.ui]);
    if (V.ii + 1 < its.length) { V.ii++; show(); return; }
    nextUser();
  }
  function prev() {
    if (V.ii > 0) { V.ii--; show(); return; }
    prevUser();
  }
  function nextUser() {
    if (V.ui + 1 >= V.queue.length) { closeViewer(); return; }
    V.ui++; V.ii = firstUnseen(V.queue[V.ui]); swap(); show();
  }
  function prevUser() {
    if (V.ui === 0) { show(); return; }
    V.ui--; V.ii = 0; swap(); show();
  }
  function swap() { const s = V.el.querySelector('.sd-st-stage'); s.classList.remove('swap'); void s.offsetWidth; s.classList.add('swap'); }
  function pause(on, why) {
    if (!V) return;
    V.paused = on ? (V.paused | why) : (V.paused & ~why);
    V.el.classList.toggle('is-paused', !!V.paused);
    if (V.paused) V.audio.pause(); else if (V.audio.src) V.audio.play().catch(() => {});
  }
  function like(x, y) {
    const it = cur(); if (!it || V.queue[V.ui] === 'me') return;
    const S = load(); S.liked[it.id] = true; save();
    const lk = V.el.querySelector('.sd-st-like'); if (lk) lk.classList.add('on');
    const b = V.el.querySelector('.sd-st-burst');
    b.style.left = x + 'px'; b.style.top = y + 'px';
    b.classList.remove('go'); void b.offsetWidth; b.classList.add('go');
    buzz();
  }
  /* READ FULL REVIEW → the app's own review page (the review sheet,
     openReviewSheet), raised over the story; the story waits until it closes.
     Keyed like the feed (`pin::<album>::<user>`, feedRevKey's shape) so its
     likes and comments are the same thread as everywhere else; yours is the
     album page's `mine::<album>`. */
  function openFull() {
    const it = cur(); if (!it || !V) return;
    const owner = V.queue[V.ui], author = it.by || owner, mine = author === 'me';
    if (typeof window.openReviewSheet === 'function' && typeof REV_INDEX !== 'undefined' && it.album) {
      const album = albumRec(it);
      const key = mine ? 'mine::' + album.album : 'pin::' + album.album + '::' + author;
      if (!REV_INDEX[key] || !(REV_INDEX[key].text || '').trim()) {
        const r = rng('rv:' + key);
        REV_INDEX[key] = { key, album, name: mine ? 'You' : author, mine, rating: +it.rating || 0, text: it.text.trim(),
          ago: ago(it.at), likes: 3 + Math.floor(r() * 40), comments: Math.floor(r() * 6), face: mine ? myFace() : face(author) };
      }
      pause(true, 4);
      window.openReviewSheet(key, false, V.el);
      const sh = window._rsh;
      if (sh) {
        sh.style.zIndex = '9600';                 // over the DM layer and the story
        const wait = setInterval(() => { if (!sh.isConnected || !V) { clearInterval(wait); pause(false, 4); } }, 250);
        return;
      }
      pause(false, 4);
    }
    pause(true, 4);
    const sh = document.createElement('div');
    sh.className = 'sd-st-full';
    sh.innerHTML = `<div class="sd-st-fullbox"><div class="sd-st-fullhd"><b>@${esc(it.by || (V.queue[V.ui] === 'me' ? myName() : V.queue[V.ui]))}'s review</b><button class="sd-st-x" aria-label="Close">${IC.x}</button></div><div class="sd-st-fulltx">${esc(it.text.trim())}</div></div>`;
    V.el.appendChild(sh);
    const done = () => { sh.classList.remove('open'); setTimeout(() => sh.remove(), 220); pause(false, 4); };
    sh.addEventListener('pointerdown', e => e.stopPropagation());
    sh.addEventListener('click', e => { if (e.target === sh || e.target.closest('.sd-st-x')) done(); });
    requestAnimationFrame(() => sh.classList.add('open'));
  }
  function closeViewer(instant) {
    if (!V) return;
    const v = V; V = null;
    cancelAnimationFrame(v.raf);
    try { v.audio.pause(); v.audio.src = ''; } catch (e) {}
    if (instant) v.el.remove();
    else { v.el.classList.remove('open'); setTimeout(() => v.el.remove(), 240); }
    repaintRow(v.host);
  }

  function wire(el) {
    el.addEventListener('click', e => e.stopPropagation());   // never reaches dms.js's handler
    const stage = el.querySelector('.sd-st-stage');
    let d = null, tapT = 0, lastTap = 0;
    const local = e => { const r = el.getBoundingClientRect(), k = r.width / (el.offsetWidth || r.width); return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k, w: el.offsetWidth }; };
    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('.sd-st-link, .sd-st-more')) return;
      const p = local(e);
      try { stage.setPointerCapture(e.pointerId); } catch (err) {}   // a hold that drifts off still ends here
      d = { x: p.x, y: p.y, held: false, t: performance.now() };
      d.hold = setTimeout(() => { if (d) { d.held = true; pause(true, 1); } }, 220);
    });
    stage.addEventListener('pointermove', e => {
      if (!d) return;
      const p = local(e), dy = p.y - d.y;
      if (Math.abs(p.x - d.x) > 10 || Math.abs(dy) > 10) clearTimeout(d.hold);
      if (dy > 0) { el.style.transform = `translateY(${dy * 0.6}px) scale(${1 - Math.min(dy, 300) / 2000})`; }
    });
    const end = e => {
      if (!d) return;
      const dd = d; d = null;
      clearTimeout(dd.hold);
      el.style.transform = '';
      if (e.type === 'pointercancel') { if (dd.held) pause(false, 1); return; }
      const p = local(e), dx = p.x - dd.x, dy = p.y - dd.y;
      if (dd.held) { pause(false, 1); return; }
      if (dy > 90) { closeViewer(); return; }
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) nextUser(); else prevUser(); return; }
      if (Math.abs(dx) > 12 || Math.abs(dy) > 12) return;
      const now = performance.now();
      if (tapT && now - lastTap < 280) { clearTimeout(tapT); tapT = 0; like(p.x, p.y); return; }
      lastTap = now;
      const back = p.x < p.w * 0.3;
      tapT = setTimeout(() => { tapT = 0; if (V) (back ? prev : next)(); }, 260);
    };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('click', e => {
      if (e.target.closest('.sd-st-more')) { openFull(); return; }
      if (!e.target.closest('.sd-st-link')) return;
      const it = cur(); if (!it) return;
      closeViewer(true);
      if (it.kind === 'artist') { if (window.sdDmOpenArtistAny) sdDmOpenArtistAny(it.artist.name, 0); }
      else if (window.sdDmOpenAlbumAny) sdDmOpenAlbumAny(it.album.title, it.album.artist, it.album.deezerId || 0);
    });
    el.querySelector('.sd-st-hd').addEventListener('click', e => { if (e.target.closest('[data-f="close"]')) closeViewer(); });
    const ft = el.querySelector('.sd-st-ft');
    ft.addEventListener('click', e => {
      const b = e.target.closest('[data-f]'); if (!b || !V) return;
      const it = cur(), host = V.host;
      if (b.dataset.f === 'like') {
        const S = load(), on = !S.liked[it.id];
        if (on) S.liked[it.id] = true; else delete S.liked[it.id];
        save(); b.classList.toggle('on', on); buzz();
      } else if (b.dataset.f === 'repost') {
        const item = { kind: 'album', album: Object.assign({}, it.album), rating: it.rating || 0, text: it.text || '', by: it.by || it.user, songs: it.songs ? it.songs.slice() : null };
        pause(true, 8);
        item._onCancel = () => pause(false, 8);
        confirmPost(V.el, item, () => { pause(false, 8); toast(host, 'Reposted to your story'); });
      } else if (b.dataset.f === 'add') {
        closeViewer(true); openPicker(host);
      } else if (b.dataset.f === 'del') {
        const S = load(); S.mine = S.mine.filter(s => s.id !== it.id); save(); buzz();
        if (!S.mine.length) { closeViewer(); return; }
        V.ii = Math.min(V.ii, S.mine.length - 1); show();
      }
    });
    ft.addEventListener('focusin', () => pause(true, 2));
    ft.addEventListener('focusout', () => pause(false, 2));
    ft.addEventListener('submit', e => {
      e.preventDefault();
      const inp = e.target.querySelector('input'), text = inp.value.trim(), it = cur();
      if (!text || !it || !V) return;
      const owner = V.queue[V.ui];
      const card = it.kind === 'artist' ? { artist: { name: it.artist.name, image: it.artist.image } }
        : { album: { title: it.album.title, artist: it.album.artist, image: it.album.image, year: it.album.year, deezerId: it.album.deezerId || 0, mine: 0, text: '', review: null } };
      if (window.sdDmSend) sdDmSend(owner, card, text);
      inp.value = ''; inp.blur();
      toast(V.host, 'Sent to ' + owner);
    });
    el.addEventListener('keydown', e => {
      if (e.target.closest('input')) return;
      if (e.key === 'Escape') { e.stopPropagation(); closeViewer(); }
      else if (e.key === 'ArrowRight') next();
      else if (e.key === 'ArrowLeft') prev();
    });
  }
})();
