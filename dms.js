/* ══ MESSAGES — a simple DM inbox (csharpdeveloper, Eric 2026-11-30) ══════════
   "replace the upper right feedback bubble, i want to implement a dm system
   where u can message your friends and see messages, a really simple one …
   like instagrams but in our style".

   The header's paper-plane bubble (.v3-bubble--dm, both headers in screens.js)
   opens `.sd-dm`, a full-screen layer inside the phone screen (like the
   feedback card was): INBOX → a THREAD slides over it; the pencil opens NEW
   MESSAGE (pick a friend).
   · Friends = the people in FRIEND_ACTIVITY (data.js), so the faces are the
     same `feedFace` pictures every review shows.
   · Conversations are MOCK, seeded per friend (`seedThread`, stable — never
     rolled), some carrying an album card from that friend's own reviews; a
     tap on the card opens the album page.
   · What you send is kept in localStorage `sd-dms-v1` (the sddev: shim
     prefixes it), and the friend "types" and answers once from `REPLIES`.
   · Unread count rides on the bubble through one CSS variable on <html>
     (`--sd-dm-n`), so no header has to be re-rendered to show it.
   Self-contained: dms.css + this file, loaded after app.js. */
(function () {
  const KEY = 'sd-dms-v1';
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const face = u => (typeof feedFace === 'function' ? feedFace(u) : '');
  const buzz = () => { try { if (typeof sdHaptic === 'function') sdHaptic(); } catch (e) {} };

  /* ── store ── */
  let ST = null;
  function load() {
    if (ST) return ST;
    try { ST = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { ST = null; }
    if (!ST || typeof ST !== 'object') ST = {};
    ST.threads = ST.threads || {};   // user → full message list, once you've written to them
    ST.read = ST.read || {};         // user → number of messages seen
    return ST;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} }

  /* ── friends + seeded threads ── */
  function friends() {
    const seen = new Map();
    (window.FRIEND_ACTIVITY || []).forEach(f => { if (f && f.user && !seen.has(f.user)) seen.set(f.user, []); if (f && f.user) seen.get(f.user).push(f); });
    if (!seen.size) ['echoplex', 'staticfog', 'kira_m', 'nova_wr', 'drumkid', 'helio'].forEach(u => seen.set(u, []));
    return [...seen].map(([user, acts]) => ({ user, acts }));
  }
  function rng(str) {
    let h = 2166136261;
    for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  }
  const OPENERS = [
    'ok you NEED to hear this', 'have you listened to this yet', 'this one is for you',
    'been on repeat all week', 'thought of you the second this came on', 'tell me this isnt the best thing ever'];
  const THEIRS = [
    'the second half is unreal', 'track 3 especially', 'lmk what you rate it', 'no skips honestly',
    'saw your review btw, way too low haha', 'are you going to the show next month?', 'ok but the production on this',
    'just wrote my review', 'what are you listening to rn', 'need new recs, go'];
  const MINE = [
    'ok adding it to listen later', 'omg yes', 'wait this is so good', 'giving it a proper listen tonight',
    'i think i gave it a 4?', 'haha fair', 'send more', 'already obsessed', 'not my thing but i see it'];
  const REPLIES = [
    'haha yes', 'agreed 100%', 'ok wait i need to relisten now', 'lmao', 'you get it',
    'adding that to my list', 'have you heard their older stuff?', 'ok rating it tonight', 'see this is why we\'re friends', 'hm hot take but ok'];
  const AGO = [3, 12, 40, 95, 180, 420, 900, 1600, 3000, 6000];   // minutes ago, newest first by friend order

  function seedThread(f, n) {
    const r = rng('dm:' + f.user), pick = a => a[Math.floor(r() * a.length)];
    const base = AGO[n % AGO.length] + Math.floor(r() * 20);
    const msgs = [], len = 2 + Math.floor(r() * 4);
    const act = f.acts[Math.floor(r() * Math.max(1, f.acts.length))];
    let t = base + len * 6;
    if (act && r() < 0.75) {
      msgs.push({ me: false, ago: t + 4, text: pick(OPENERS) });
      msgs.push({ me: false, ago: t + 3, album: { title: act.album, artist: act.artist, image: act.image } });
    }
    for (let i = 0; i < len; i++) {
      t -= 6;
      const mine = i % 2 === (r() < 0.5 ? 0 : 1);
      msgs.push({ me: mine, ago: Math.max(base, t), text: pick(mine ? MINE : THEIRS) });
    }
    if (msgs.length && msgs[msgs.length - 1].me && n < 3) msgs.push({ me: false, ago: base, text: pick(THEIRS) });   // the newest few end on them → unread
    const now = Date.now();
    return msgs.map(m => ({ me: m.me, at: now - m.ago * 60000, text: m.text, album: m.album }));
  }
  function threadOf(user) {
    const S = load();
    if (S.threads[user]) return S.threads[user];
    const fs = friends(), n = fs.findIndex(f => f.user === user);
    const f = n >= 0 ? fs[n] : { user, acts: [] };
    const seed = seedThread(f, n < 0 ? 9 : n);
    S.threads[user] = seed;             // pin the seed so times and the read count stay put
    if (S.read[user] == null) S.read[user] = seed.length - (seed[seed.length - 1] && !seed[seed.length - 1].me && n < 3 ? 1 : 0);
    save();
    return seed;
  }
  const unreadOf = user => { const t = threadOf(user); return Math.max(0, t.length - (load().read[user] || 0)); };
  function markRead(user) { load().read[user] = threadOf(user).length; save(); paintBadge(); }
  function paintBadge() {
    const n = friends().reduce((s, f) => s + (unreadOf(f.user) ? 1 : 0), 0);
    const h = document.documentElement;
    h.style.setProperty('--sd-dm-n', n ? `"${n}"` : '""');
    h.classList.toggle('sd-dm-has', n > 0);
  }

  function ago(at) {
    const m = Math.max(0, Math.round((Date.now() - at) / 60000));
    if (m < 1) return 'now';
    if (m < 60) return m + 'm';
    if (m < 1440) return Math.round(m / 60) + 'h';
    if (m < 10080) return Math.round(m / 1440) + 'd';
    return Math.round(m / 10080) + 'w';
  }
  const preview = m => !m ? '' : (m.me ? 'You: ' : '') + (m.album ? (m.album.mine && m.me ? 'Rated ' + fmt(m.album.mine) + ' · ' : 'Sent ') + m.album.title : m.artist ? 'Sent ' + m.artist.name : m.text);
  const fmt = r => (+r).toFixed(1).replace(/\.0$/, '');
  function discs(r) {   // the app's vinyl discs, as text glyphs: full · half · empty
    const f = Math.floor(r), h = r - f >= 0.5;
    return '<span class="sd-dm-discs">' + '<i class="f"></i>'.repeat(f) + (h ? '<i class="h"></i>' : '') + '<i></i>'.repeat(5 - f - (h ? 1 : 0)) + '</span>';
  }

  /* ── icons ── */
  const I = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>'
  };

  /* ── views ── */
  function inboxHtml(q) {
    const fs = friends();
    const rows = fs.map(f => ({ f, t: threadOf(f.user) }))
      .filter(x => !q || x.f.user.toLowerCase().includes(q))
      .sort((a, b) => (b.t[b.t.length - 1] || {}).at - (a.t[a.t.length - 1] || {}).at);
    return rows.map(({ f, t }) => {
      const last = t[t.length - 1], un = unreadOf(f.user) > 0;
      return `<button class="sd-dm-row${un ? ' is-unread' : ''}" data-u="${esc(f.user)}">
        <span class="sd-dm-av" style="background-image:url('${esc(face(f.user))}')"></span>
        <span class="sd-dm-rowtx"><b>${esc(f.user)}</b><i>${esc(preview(last))} · ${ago(last ? last.at : Date.now())}</i></span>
        ${un ? '<span class="sd-dm-dot"></span>' : ''}
      </button>`;
    }).join('') || '<div class="sd-dm-empty">No one by that name.</div>';
  }
  function shellHtml() {
    const fs = friends();
    return `
      <section class="sd-dm-view sd-dm-inbox">
        <header class="sd-dm-hd">
          <button class="sd-dm-ic" data-act="close" aria-label="Close messages">${I.back}</button>
          <span class="sd-dm-title">Messages</span>
          <button class="sd-dm-ic" data-act="new" aria-label="New message">${I.pen}</button>
        </header>
        <label class="sd-dm-search">${I.search}<input type="search" placeholder="Search friends" autocomplete="off"></label>
        <div class="sd-dm-faces">${fs.map(f => `
          <button class="sd-dm-face" data-u="${esc(f.user)}"><span class="sd-dm-av" style="background-image:url('${esc(face(f.user))}')"></span><span>${esc(f.user)}</span></button>`).join('')}
        </div>
        <div class="sd-dm-lbl">Messages</div>
        <div class="sd-dm-list"></div>
      </section>
      <section class="sd-dm-view sd-dm-new" aria-hidden="true">
        <header class="sd-dm-hd">
          <button class="sd-dm-ic" data-act="new-back" aria-label="Back">${I.back}</button>
          <span class="sd-dm-title">New message</span><span class="sd-dm-ic"></span>
        </header>
        <div class="sd-dm-lbl">Friends</div>
        <div class="sd-dm-list">${fs.map(f => `
          <button class="sd-dm-row" data-u="${esc(f.user)}"><span class="sd-dm-av" style="background-image:url('${esc(face(f.user))}')"></span>
            <span class="sd-dm-rowtx"><b>${esc(f.user)}</b><i>${f.acts.length} review${f.acts.length === 1 ? '' : 's'}</i></span></button>`).join('')}
        </div>
      </section>
      <section class="sd-dm-view sd-dm-thread" aria-hidden="true"></section>`;
  }
  function bubbleHtml(m, i, t) {
    const next = t[i + 1], prev = t[i - 1];
    const tail = !next || next.me !== m.me || next.at - m.at > 600000;
    const gap = prev && m.at - prev.at > 3600000 ? `<div class="sd-dm-when">${ago(m.at)} ago</div>` : '';
    const cls = `sd-dm-msg ${m.me ? 'me' : 'them'}${tail ? ' tail' : ''}`;
    if (m.album) {
      /* A shared album (11-30): the cover, then the sender's rating if they've
         rated it, their words, or the review they passed on (with its author). */
      const A = m.album, who = m.me ? 'You' : 'They';
      const rate = A.mine ? `<span class="sd-dm-rate"><em>${who} rated</em><b>${fmt(A.mine)}</b>${discs(A.mine)}</span>` : '';
      const words = A.text ? `<q class="sd-dm-quote">${esc(A.text)}</q>` : '';
      const rev = A.review ? `<span class="sd-dm-rev"><em>@${esc(A.review.by)}'s review${A.review.rating ? ` · <b>${fmt(A.review.rating)}</b>` : ''}</em>${A.review.text ? `<q class="sd-dm-quote">${esc(A.review.text)}</q>` : ''}</span>` : '';
      return `${gap}<div class="${cls}"><button class="sd-dm-alb" data-alb="${esc(A.title)}" data-art="${esc(A.artist)}" data-dz="${+A.deezerId || ''}">
        <span class="sd-dm-cover" style="background-image:url('${esc(A.image)}')"></span>
        <b>${esc(A.title)}</b><i>${esc(A.artist)}</i>${rate}${words}${rev}</button></div>`;
    }
    if (m.artist) {
      return `${gap}<div class="${cls}"><button class="sd-dm-alb sd-dm-art" data-artist="${esc(m.artist.name)}" data-dz="${+m.artist.artistId || ''}">
        <span class="sd-dm-cover round" style="background-image:url('${esc(m.artist.image)}')"></span>
        <b>${esc(m.artist.name)}</b><i>Artist</i></button></div>`;
    }
    return `${gap}<div class="${cls}"><span class="sd-dm-bub">${esc(m.text)}</span></div>`;
  }
  function threadHtml(user) {
    const t = threadOf(user);
    return `
      <header class="sd-dm-hd">
        <button class="sd-dm-ic" data-act="thread-back" aria-label="Back">${I.back}</button>
        <button class="sd-dm-who" data-act="profile"><span class="sd-dm-av" style="background-image:url('${esc(face(user))}')"></span><span><b>${esc(user)}</b><i>Tap to see profile</i></span></button>
        <span class="sd-dm-ic"></span>
      </header>
      <div class="sd-dm-msgs">
        <div class="sd-dm-intro"><span class="sd-dm-av big" style="background-image:url('${esc(face(user))}')"></span><b>${esc(user)}</b><i>You're friends on Spindeck</i></div>
        ${t.map((m, i) => bubbleHtml(m, i, t)).join('')}
      </div>
      <form class="sd-dm-compose">
        <input class="sd-dm-input" type="text" placeholder="Message…" autocomplete="off" enterkeyhint="send">
        <button class="sd-dm-send" type="submit" aria-label="Send" disabled>${I.send}</button>
      </form>`;
  }

  /* ── behaviour ── */
  let OV = null, CUR = null, typingT = 0;
  function show(view) {
    // The inbox stays put; New message and a thread slide over it from the right.
    OV.querySelectorAll('.sd-dm-view').forEach(v => {
      const up = v.classList.contains('sd-dm-' + view);
      v.classList.toggle('is-up', up);
      v.setAttribute('aria-hidden', up ? 'false' : 'true');
    });
    OV.dataset.view = view;
  }
  function paintInbox() {
    const q = (OV.querySelector('.sd-dm-search input').value || '').trim().toLowerCase();
    OV.querySelector('.sd-dm-inbox .sd-dm-list').innerHTML = inboxHtml(q);
  }
  function scrollEnd(smooth) {
    const box = OV && OV.querySelector('.sd-dm-msgs');
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  }
  function openThread(user) {
    CUR = user;
    const th = OV.querySelector('.sd-dm-thread');
    th.innerHTML = threadHtml(user);
    show('thread');
    markRead(user);
    paintInbox();
    requestAnimationFrame(() => scrollEnd(false));
    const inp = th.querySelector('.sd-dm-input'), btn = th.querySelector('.sd-dm-send');
    inp.addEventListener('input', () => { btn.disabled = !inp.value.trim(); });
    th.querySelector('.sd-dm-compose').addEventListener('submit', e => {
      e.preventDefault();
      const text = inp.value.trim();
      if (!text) return;
      inp.value = ''; btn.disabled = true;
      send(user, text);
    });
  }
  function appendMsg(user, m) {
    const t = threadOf(user);
    t.push(m);
    if (user === CUR) markRead(user);
    save();
    if (!OV || user !== CUR) { paintBadge(); return; }
    const box = OV.querySelector('.sd-dm-msgs');
    // re-render the messages so the bubble tails regroup
    box.innerHTML = box.querySelector('.sd-dm-intro').outerHTML + t.map((x, i) => bubbleHtml(x, i, t)).join('');
    const last = box.lastElementChild; if (last) last.classList.add('is-new');
    scrollEnd(true);
    paintInbox();
  }
  function send(user, text, card) {
    buzz();
    if (card) appendMsg(user, Object.assign({ me: true, at: Date.now() }, card));
    if (text) appendMsg(user, { me: true, at: Date.now() + 1, text });
    clearTimeout(typingT);
    // They answer once, after a beat, with a "typing" bubble first (MOCK).
    typingT = setTimeout(() => {
      if (OV && CUR === user) {
        const box = OV.querySelector('.sd-dm-msgs');
        box.insertAdjacentHTML('beforeend', '<div class="sd-dm-msg them tail sd-dm-typing"><span class="sd-dm-bub"><i></i><i></i><i></i></span></div>');
        scrollEnd(true);
      }
      typingT = setTimeout(() => {
        const r = rng(user + ':' + threadOf(user).length);
        appendMsg(user, { me: false, at: Date.now(), text: REPLIES[Math.floor(r() * REPLIES.length)] });
      }, 1400);
    }, 700);
  }
  function close() {
    if (!OV) return;
    const ov = OV; OV = null; CUR = null; clearTimeout(typingT);
    ov.classList.remove('open');
    setTimeout(() => ov.remove(), 260);
  }

  /* ANY DEEZER ALBUM / ARTIST (11-30): a card opens even when that record
     isn't loaded this visit — the album is fetched by its Deezer id (or found
     by name), joins ARCHIVE, then opens; an artist's albums are pulled in the
     way search's Deezer artists are, so the artist page has something to show. */
  function adopt(recs) {
    const A = window.ARCHIVE || [], have = new Set(A.map(a => (a.artist + '|' + a.album).toLowerCase()));
    const add = recs.filter(r => r && r.album && r.image && !have.has((r.artist + '|' + r.album).toLowerCase()));
    if (add.length) { window.ARCHIVE = A.concat(add); window.SEARCH_INDEX = null; }
  }
  function openAlbumAny(title, artist, dzId) {
    const have = typeof albumByTitle === 'function' ? albumByTitle(title, artist) : null;
    if (have) { close(); window.openAlbumPage(have); return; }
    if (typeof dz !== 'function' || typeof dzRecord !== 'function') return;
    const find = dzId ? dz('album/' + dzId)
      : dz('search/album?limit=10&q=' + encodeURIComponent('artist:"' + artist + '" album:"' + title + '"'))
          .then(r => ((r && r.data) || []).find(x => String(x.title).toLowerCase() === String(title).toLowerCase()) || ((r && r.data) || [])[0]);
    find.then(al => {
      if (!al || al.error) return;
      const rec = dzRecord(al, al.artist);
      adopt([rec]);
      const got = albumByTitle(rec.album, rec.artist) || rec;
      close(); window.openAlbumPage(got);
    }).catch(() => {});
  }
  function openArtistAny(name, dzId) {
    if ((window.ARCHIVE || []).some(a => a.artist === name)) { close(); openArtistPageFor(name); return; }
    if (typeof dz !== 'function' || typeof dzRecord !== 'function') return;
    const idP = dzId ? Promise.resolve(dzId)
      : dz('search/artist?limit=5&q=' + encodeURIComponent(name)).then(r => (((r && r.data) || []).find(x => String(x.name).toLowerCase() === name.toLowerCase()) || {}).id);
    idP.then(id => id && dz('artist/' + id + '/albums?limit=40').then(r => {
      const raw = (r && r.data) || [];
      const good = typeof dzGoodAlbum === 'function' ? raw.filter(dzGoodAlbum) : raw;
      adopt((good.length ? good : raw).slice(0, 12).map(al => dzRecord(al, { name, id })));
      if ((window.ARCHIVE || []).some(a => a.artist === name)) { close(); openArtistPageFor(name); }
    })).catch(() => {});
  }

  window.sdDmOpen = function (btn) {
    const host = (btn && btn.closest('.app-screen')) || document.querySelector('.var-active .app-screen') || document.body;
    const old = host.querySelector('.sd-dm'); if (old) old.remove();
    OV = document.createElement('div');
    OV.className = 'sd-dm';
    OV.innerHTML = shellHtml();
    host.appendChild(OV);
    show('inbox');
    paintInbox();
    buzz();
    OV.querySelector('.sd-dm-search input').addEventListener('input', paintInbox);
    OV.addEventListener('click', e => {
      const a = e.target.closest('[data-act]'), u = e.target.closest('[data-u]'), alb = e.target.closest('.sd-dm-alb');
      if (alb && alb.dataset.artist) { openArtistAny(alb.dataset.artist, +alb.dataset.dz || 0); return; }
      if (alb) { openAlbumAny(alb.dataset.alb, alb.dataset.art, +alb.dataset.dz || 0); return; }
      if (a) {
        const act = a.dataset.act;
        if (act === 'close') close();
        else if (act === 'new') show('new');
        else if (act === 'new-back' || act === 'thread-back') { CUR = null; clearTimeout(typingT); show('inbox'); paintInbox(); }
        else if (act === 'profile' && CUR) { const who = CUR; close(); if (window.openFriendProfile) openFriendProfile(who); }
        return;
      }
      if (u) openThread(u.dataset.u);
    });
    OV.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    requestAnimationFrame(() => OV && OV.classList.add('open'));
  };

  /* For the share sheet (share.js): the friends to send to, and the send.
     `card` is the job's dm payload — { album: {…} } or { artist: {…} }. */
  window.sdDmFriends = () => friends().map(f => ({ user: f.user, face: face(f.user) }));
  window.sdDmSend = function (user, card, text) {
    if (!user || !(card || text)) return;
    if (OV && CUR === user) { send(user, text, card); return; }
    // Not open on that thread: store it, and the friend still answers (unread).
    const t = threadOf(user);
    if (card) t.push(Object.assign({ me: true, at: Date.now() }, card));
    if (text) t.push({ me: true, at: Date.now() + 1, text });
    load().read[user] = t.length; save();
    setTimeout(() => {
      const r = rng(user + ':' + threadOf(user).length);
      appendMsg(user, { me: false, at: Date.now(), text: REPLIES_SHARE[Math.floor(r() * REPLIES_SHARE.length)] });
      if (OV) paintInbox();
    }, 2500);
  };
  const REPLIES_SHARE = ['ooh adding this', 'wait how did you know', 'on it rn', 'ok your rating is wild', 'listening tonight!', 'omg i love this'];

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paintBadge); else paintBadge();
})();
