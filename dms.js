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
  const OFFICIAL = 'spindeck';
  const face = u => {
    if (u === OFFICIAL) return 'images/spindeck-appicon.png';
    try { const pics = typeof ntfPeople === 'function' ? ntfPeople() : {}; if (pics[u]) return pics[u]; } catch (e) {}
    return typeof feedFace === 'function' ? feedFace(u) : '';
  };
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
  const OFFICIAL_REPLIES = ['Thanks for writing in! The team reads every message.', 'Got it, thank you. We\'ll pass this on.',
    'Thanks! Feedback like this shapes what we build next.', 'Noted. Keep the reviews coming!'];
  const AGO = [3, 12, 40, 95, 180, 420, 900, 1600, 3000, 6000];   // minutes ago, newest first by friend order

  function seedThread(f, n) {
    const r = rng('dm:' + f.user), pick = a => a[Math.floor(r() * a.length)];
    const base = AGO[n % AGO.length] + Math.floor(r() * 20);
    const msgs = [], len = 2 + Math.floor(r() * 4);
    const act = f.acts[Math.floor(r() * Math.max(1, f.acts.length))];
    let t = base + len * 6;
    if (act && r() < 0.75) {
      msgs.push({ me: false, ago: t + 4, text: pick(OPENERS) });
      msgs.push({ me: false, ago: t + 3, album: { title: act.album, artist: act.artist, image: act.image, year: act.year || 0 } });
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
    const seed = user === OFFICIAL
      ? [{ me: false, at: Date.now() - 3 * 864e5, text: "Welcome to Spindeck! Updates about your reviews land here. Reply any time, we read everything." }]
      : n < 0 ? [] : seedThread(f, n);   // not a friend (they only interacted with you): no made-up chat
    S.threads[user] = seed;             // pin the seed so times and the read count stay put
    if (S.read[user] == null) S.read[user] = seed.length - (seed[seed.length - 1] && !seed[seed.length - 1].me && n < 3 ? 1 : 0);
    save();
    return seed;
  }

  /* ── NOTIFICATIONS ARE MESSAGES (csharpdeveloper, Eric 12-01: "now all
     notifications are down thru the dm system — if someone interacts with you
     or your content it comes out in the dms, similar to instagram"). The
     header's bell is gone. Each interaction is an ACTIVITY in that person's
     chat: liked / replied to your review, started following you, liked your
     story; milestones come from the official Spindeck chat. Seeded once from
     the old inbox (screens.js ntfItems), stored in ST.acts, merged into the
     thread by time (viewOf). Live ones: sdDmActivity(user, act) — fired when you
     post a review or a story (MOCK: a friend reacts a few seconds later).
     Settings › Notifications still decides which kinds arrive (sdNtfAllowed). */
  const AGO_MIN = { m: 1, h: 60, d: 1440, w: 10080 };
  function seedActs() {
    const S = load();
    if (S.actsV === 2) return;
    S.acts = S.acts || {}; S.actSeen = S.actSeen || {};
    if (S.actsV === 1) { seedViral(S); S.actsV = 2; save(); return; }
    let items = [];
    try { items = typeof ntfItems === 'function' ? ntfItems() : []; } catch (e) {}
    items.forEach((it, n) => {
      const m = /^(\d+)([mhdw])$/.exec(it.time || '') || [0, 60, 'm'];
      const at = Date.now() - (+m[1]) * AGO_MIN[m[2]] * 60000;
      const user = it.user || OFFICIAL;
      const act = { id: 'n' + n, at, kind: it.type, album: it.album || '', quote: it.quote || '',
        text: it.type === 'milestone' ? (it.subj || 'Your review') + ' ' + (it.link || 'of') : (it.text || '') , tail: it.tail || '' };
      (S.acts[user] = S.acts[user] || []).push(act);
      if (!it.unread) S.actSeen[act.id] = 1;
    });
    seedViral(S);
    S.actsV = 2;
    save();
  }
  /* RECENT ACTIVITY (Eric 12-03: "take out the dm bubbles … update that
     spindeck updates thing to be above messages and rename it to recent
     activity … a music note … instead of a chat … batch updates on your
     recent activity, like if your post goes viral it tells u there").
     The Spindeck chat is gone. Every activity (likes, replies, follows, story
     likes, milestones) lands in ONE feed above Messages, BATCHED: same kind on
     the same album in the same window (today / this week / earlier) is one
     card ("velvetblast and 3 others liked your review of Loveless"). Reach
     updates ('viral' / 'rising', from OFFICIAL) are cards of their own with
     numbers. Friend chats are conversation only now. MOCK numbers. */
  function seedViral(S) {
    const H = 36e5;
    (S.acts[OFFICIAL] = S.acts[OFFICIAL] || []).push(
      { id: 'v1', at: Date.now() - 2 * H, kind: 'viral', album: 'Punisher', stats: { likes: 1240, views: 18300, replies: 86, shares: 41 } },
      { id: 'v2', at: Date.now() - 3 * 24 * H, kind: 'rising', album: 'Blonde', stats: { likes: 212, views: 3400, replies: 14 } });
    S.actSeen.v2 = 1;
  }
  const ACTIVITY = '__activity';
  const kindOf = a => a.kind === 'viral' || a.kind === 'rising' ? 'milestone' : a.kind === 'storylike' ? 'like' : a.kind;
  const actsOf = user => {
    seedActs();
    return ((load().acts || {})[user] || []).filter(a => !window.sdNtfAllowed || window.sdNtfAllowed({ type: kindOf(a) }));
  };
  function allActs() {
    seedActs();
    const out = [];
    Object.keys(load().acts || {}).forEach(u => actsOf(u).forEach(a => out.push(Object.assign({ user: u }, a))));
    return out.sort((x, y) => y.at - x.at);
  }
  const SOLO = { viral: 1, rising: 1, milestone: 1 };
  function batches() {
    const groups = new Map();
    allActs().forEach(a => {
      const h = (Date.now() - a.at) / 36e5, bucket = h < 24 ? 0 : h < 168 ? 1 : 2;
      const key = SOLO[a.kind] ? a.id : bucket + '|' + a.kind + '|' + (a.kind === 'follow' ? '' : a.album);
      let g = groups.get(key);
      if (!g) groups.set(key, g = { key, bucket, kind: a.kind, album: a.album, image: a.image, artist: a.artist, at: a.at, acts: [] });
      if (!g.image && a.image) g.image = a.image;
      g.acts.push(a);
    });
    return [...groups.values()];   // newest first: allActs is sorted
  }
  const actUnseen = () => { const seen = load().actSeen || {}; return allActs().filter(a => !seen[a.id]).length; };
  function markActsSeen() {
    const S = load(); S.actSeen = S.actSeen || {};
    allActs().forEach(a => { S.actSeen[a.id] = 1; });
    save(); paintBadge();
  }
  const viewOf = user => threadOf(user).slice().sort((x, y) => x.at - y.at);
  // everyone with a chat: friends, then anyone you've written to
  function people() {
    const fs = friends().map(f => f.user), extra = Object.keys(load().threads || {}).filter(u => !fs.includes(u) && u !== OFFICIAL);
    return fs.concat(extra);
  }
  window.sdDmActivity = function (user, act) {
    const S = load();
    seedActs();
    act.id = 'l' + Date.now() + Math.floor(Math.random() * 1e3);
    act.at = Date.now();
    (S.acts[user] = S.acts[user] || []).push(act);
    if (OV && CUR === ACTIVITY) S.actSeen[act.id] = 1;
    save();
    paintBadge();
    if (!OV) return;
    paintInbox();
    if (CUR === ACTIVITY) paintActivity(true);
  };
  const ACT_ICON = {
    like: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>',
    comment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20.5 11.6a8 8 0 0 1-8.6 8 9 9 0 0 1-3.2-.6L3.5 20.5l1.7-4.4a7.9 7.9 0 0 1-1.7-4.5 8 8 0 0 1 8.6-8 8 8 0 0 1 8.4 8Z"/></svg>',
    follow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="8" r="4"/><path d="M3 20a7 7 0 0 1 14 0M19 8v6M16 11h6"/></svg>',
    milestone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/></svg>'
  };
  ACT_ICON.viral = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.5 2.5c.6 3.2-1 5-2.5 6.6C8.6 10.6 7 12.3 7 15a5 5 0 0 0 10 0c0-1.6-.6-3-1.4-4.1-.2 1.2-.9 2.1-1.9 2.4.6-2.9-.2-6.9-1.2-10.8z"/></svg>';
  ACT_ICON.rising = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>';
  const NOTE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>';
  const isKo = () => !!(window.sdLang && window.sdLang.get() === 'ko');
  const KO_TAIL = { 'passed 100 upvotes': '추천 100개를 넘었어요', 'is the top review this week': '이번 주 인기 리뷰예요' };
  const num = n => n >= 10000 ? (n / 1000).toFixed(0) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(n);
  function whoOf(g) {   // unique people, newest first
    const us = [...new Set(g.acts.map(a => a.user))];
    const b = u => `<b>${esc(u)}</b>`;
    if (isKo()) return us.length === 1 ? b(us[0]) + '님이' : `${b(us[0])}님 외 ${us.length - 1}명이`;
    if (us.length === 1) return b(us[0]);
    if (us.length === 2) return b(us[0]) + ' and ' + b(us[1]);
    return `${b(us[0])}, ${b(us[1])} and ${us.length - 2} other${us.length === 3 ? '' : 's'}`;
  }
  // one line of a batch, HTML (names / albums bold)
  function batchText(g) {
    const A = `<b>${esc(g.album)}</b>`, a = g.acts[0], ko = isKo();
    if (g.kind === 'viral') return ko ? `${A} 리뷰가 화제예요` : `Your review of ${A} is going viral`;
    if (g.kind === 'rising') return ko ? `${A} 리뷰가 주목받고 있어요` : `Your review of ${A} is picking up`;
    if (g.kind === 'milestone') return ko ? `${A} 리뷰가 ${esc(KO_TAIL[a.tail] || a.tail || '')}` : `${esc(a.text || 'Your review of')} ${A} ${esc(a.tail || '')}`;
    const W = whoOf(g);
    if (g.kind === 'follow') return ko ? `${W} 회원님을 팔로우하기 시작했어요` : `${W} started following you`;
    if (g.kind === 'storylike') return ko ? `${W} 회원님의 스토리를 좋아해요` : `${W} liked your story`;
    if (g.kind === 'comment') return ko ? `${W} ${A} 리뷰에 답글을 남겼어요` : `${W} replied to your review of ${A}`;
    return ko ? `${W} ${A} 리뷰를 좋아해요` : `${W} liked your review of ${A}`;
  }
  const plain = h => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  function batchHtml(g) {
    const arc = window.ARCHIVE || [], rec = g.album ? arc.find(x => x.album === g.album) : null;
    const img = g.image || (rec && rec.image) || '', seen = load().actSeen || {};
    const unread = g.acts.some(a => !seen[a.id]), reach = g.kind === 'viral' || g.kind === 'rising';
    const us = [...new Set(g.acts.map(a => a.user))].filter(u => u !== OFFICIAL);
    const lead = us.length && !SOLO[g.kind]
      ? `<span class="sd-ra-faces${us.length > 1 ? ' is-two' : ''}">${us.slice(0, 2).map(u => `<span class="sd-dm-av" data-prof="${esc(u)}" style="background-image:url('${esc(face(u))}')"></span>`).join('')}<span class="sd-ra-kind sd-ra-kind--${g.kind === 'storylike' ? 'like' : g.kind}">${ACT_ICON[g.kind === 'storylike' ? 'like' : g.kind] || ''}</span></span>`
      : `<span class="sd-ra-tile sd-ra-tile--${g.kind}">${ACT_ICON[g.kind] || NOTE_ICON}</span>`;
    const st = g.acts[0].stats, ko = isKo();
    const stats = reach && st ? `<span class="sd-ra-stats">${[
      ['likes', ko ? '좋아요' : 'likes'], ['views', ko ? '조회' : 'views'], ['replies', ko ? '답글' : 'replies'], ['shares', ko ? '공유' : 'shares']
    ].filter(([k]) => st[k]).map(([k, w]) => `<span><b>${num(st[k])}</b>${w}</span>`).join('')}</span>` : '';
    const q = g.kind === 'comment' ? g.acts.find(a => a.quote) : null;
    const one = g.kind === 'follow' && us.length === 1 ? us[0] : '';
    const followed = one && !!(load().followBack || {})[one];
    return `<div class="sd-ra-card${reach ? ' is-reach sd-ra-card--' + g.kind : ''}${unread ? ' is-unread' : ''}">
      <div class="sd-ra-main">
        ${lead}
        <span class="sd-ra-tx">${batchText(g)} <i>${ago(g.at)}</i></span>
        ${img ? `<button class="sd-dm-actimg" data-alb="${esc(g.album)}" data-art="${esc((rec && rec.artist) || g.artist || '')}" style="background-image:url('${esc(img)}')" aria-label="Open ${esc(g.album)}"></button>` : ''}
        ${one ? `<button class="sd-dm-followback${followed ? ' on' : ''}" data-act="followback" data-fu="${esc(one)}">${followed ? (ko ? '팔로잉' : 'Following') : (ko ? '맞팔로우' : 'Follow back')}</button>` : ''}
      </div>
      ${stats}
      ${q ? `<span class="sd-ra-quote">“${esc(q.quote)}”</span>` : ''}
    </div>`;
  }
  function activityHtml() {
    const bs = batches(), ko = isKo();
    const LBL = ko ? ['오늘', '이번 주', '이전'] : ['Today', 'This week', 'Earlier'];
    let out = '', last = -1;
    bs.forEach(g => {
      if (g.bucket !== last) { out += `<div class="sd-dm-lbl sd-ra-when">${LBL[g.bucket]}</div>`; last = g.bucket; }
      out += batchHtml(g);
    });
    return `
      <header class="sd-dm-hd">
        <button class="sd-dm-ic" data-act="thread-back" aria-label="Back">${I.back}</button>
        <span class="sd-dm-title">${ko ? '최근 활동' : 'Recent activity'}</span>
        <span class="sd-dm-ic"></span>
      </header>
      <div class="sd-ra-list">${out || `<div class="sd-dm-empty">${ko ? '아직 활동이 없어요.' : 'Nothing yet. Post a review and it shows up here.'}</div>`}</div>`;
  }
  function activityRowHtml() {
    const bs = batches(), un = actUnseen(), ko = isKo();
    const line = bs.length ? plain(batchText(bs[0])) + ' · ' + ago(bs[0].at) : (ko ? '새 활동이 없어요' : "You're all caught up");
    return `<button class="sd-dm-row sd-ra-row${un ? ' is-unread' : ''}" data-act="activity">
      <span class="sd-ra-ico">${NOTE_ICON}</span>
      <span class="sd-dm-rowtx"><b>${ko ? '최근 활동' : 'Recent activity'}</b><i>${esc(line)}</i></span>
      ${un ? `<span class="sd-ra-n">${un}</span>` : ''}
    </button>`;
  }
  /* MOCK reactions to what you post: a friend likes your review / story a few
     seconds later, and now and then one replies. */
  const REPLY_LINES = ['ok this review is so real', 'wait i need to listen to this again', 'hot take but i agree', 'the way you put that 😭', 'this is going straight on my list'];
  function reactLater(kind, title, image) {
    const fs = friends().map(f => f.user); if (!fs.length) return;
    const who = fs[Math.floor(Math.random() * fs.length)];
    setTimeout(() => window.sdDmActivity(who, kind === 'story'
      ? { kind: 'storylike', album: title, image }
      : { kind: 'like', text: 'liked your review of', album: title, image }), 6000 + Math.random() * 4000);
    if (kind === 'review' && Math.random() < 0.6) {
      const other = fs[Math.floor(Math.random() * fs.length)];
      setTimeout(() => window.sdDmActivity(other, { kind: 'comment', text: 'replied to your review of', album: title, image,
        quote: REPLY_LINES[Math.floor(Math.random() * REPLY_LINES.length)] }), 16000 + Math.random() * 8000);
    }
    // the reach update: half a minute on, the review is picking up (MOCK numbers)
    if (kind === 'review') setTimeout(() => window.sdDmActivity(OFFICIAL, { kind: 'rising', album: title, image,
      stats: { likes: 18 + Math.floor(Math.random() * 40), views: 300 + Math.floor(Math.random() * 900), replies: 2 + Math.floor(Math.random() * 6) } }), 30000 + Math.random() * 10000);
  }
  window.sdDmReactLater = reactLater;
  (function hookPosts() {
    const f = window.commitLog;
    if (typeof f !== 'function' || f._dm) return;
    const w = function () {
      const before = window._myFeedPost;
      const out = f.apply(this, arguments);
      const p = window._myFeedPost;
      if (p && p !== before) reactLater('review', p.album, p.image);
      return out;
    };
    w._dm = true; window.commitLog = w;
  })();

  const unreadOf = user => {
    const t = threadOf(user), S = load();
    return Math.max(0, t.length - (S.read[user] || 0));
  };
  function markRead(user) {
    const S = load(); S.read[user] = threadOf(user).length;
    save(); paintBadge();
  }
  function paintBadge() {
    const n = people().reduce((s, u) => s + (unreadOf(u) ? 1 : 0), 0) + (actUnseen() ? 1 : 0);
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
    const fs = people().map(user => ({ user }));
    const rows = fs.map(f => ({ f, t: viewOf(f.user) }))
      .filter(x => !q || x.f.user.toLowerCase().includes(q))
      .sort((a, b) => ((b.t[b.t.length - 1] || {}).at || 0) - ((a.t[a.t.length - 1] || {}).at || 0));
    return rows.map(({ f, t }) => {
      const last = t[t.length - 1], un = unreadOf(f.user) > 0;
      if (!last) return '';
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
        <div class="sd-dm-list">
          <div class="sd-ra-slot"></div>
          <div class="sd-dm-lbl">Messages</div>
          <div class="sd-dm-chats"></div>
        </div>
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
      <section class="sd-dm-view sd-dm-thread" aria-hidden="true"></section>
      <section class="sd-dm-view sd-dm-activity" aria-hidden="true"></section>`;
  }

  /* THE BENTO CARD (Eric 12-01: "use the old bento design … with the cd and the
     description in the box"). The compact home bento as one SVG, the same
     geometry share.js draws on its canvas (BENTO_* there, 689×638 units): the
     stepped shell filled with the cover's colour (computeAlbumColors →
     box1color, painted after render by `tintBentos`), the cover top-left, the
     CD in the bottom-right notch, the pill's arrow top-right, and the info
     strip under the cover. The tall right column carries the sender's rating
     (score over vertical discs), or the year / "Artist". */
  /* FRIENDS ON IT (Eric 12-01: "in that extra album spot … the users reviews
     from friends, the large number score at the bottom and the other friends'
     bubbles stacked vertically with the + number at the top"). Friends'
     ratings for this album (or, for an artist, any of their albums) from
     FRIEND_ACTIVITY; when none of them reviewed it, seeded from the album's
     own listeners (wallFriendsFor) with seeded ratings — stable, never rolled. */
  function friendsOn(o) {
    const src = window.FRIEND_ACTIVITY || [];
    const hit = o.artistOnly ? f => f.artist === o.artist : f => f.album === o.title && f.artist === o.artist;
    const rated = new Map();
    src.forEach(f => { if (f && f.user && +f.rating > 0 && hit(f) && !rated.has(f.user)) rated.set(f.user, +f.rating); });
    const rnd = rng('dmf::' + o.title + '::' + o.artist);
    // the faces: who rated it first, then the friends who listened (seeded)
    let more = [];
    try { if (!o.artistOnly && typeof wallFriendsFor === 'function') more = wallFriendsFor({ album: o.title, artist: o.artist }).listened; } catch (e) {}
    if (more.length < 3) more = more.concat(friends().map(f => f.user).sort(() => rnd() - .5).slice(0, 3 + Math.floor(rnd() * 5)));
    const users = [...new Set([...rated.keys(), ...more])];
    let vals = [...rated.values()];
    if (!vals.length) vals = users.slice(0, 4).map(() => Math.round((3 + rnd() * 2) * 2) / 2);
    const avg = vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : 0;
    return { users, avg };
  }
  const fmt1 = r => (+r).toFixed(1);
  /* the album's overall average (ARCHIVE's rating; an artist = the mean of
     their albums on the shelf); 0 → the column falls back to friends' mean */
  function overallOf(title, artist, isArtist) {
    const arc = window.ARCHIVE || [];
    if (isArtist) {
      const rs = arc.filter(a => a.artist === title && +a.rating > 0).map(a => +a.rating);
      return rs.length ? rs.reduce((x, y) => x + y, 0) / rs.length : 0;
    }
    const a = arc.find(x => x.album === title && x.artist === artist);
    return a && +a.rating > 0 ? +a.rating : 0;
  }
  /* whoever sent the card and their rating: you (your face, your rating if
     any) or the friend — their own rating if the card carries one, else
     seeded from friend + album (MOCK, stable) */
  function senderOf(m, user, key) {
    if (m.me) {
      let pic = '';
      try { pic = (typeof P !== 'undefined' && P.pic) || ''; } catch (e) {}
      const r = m.album ? +m.album.mine || 0 : 0;
      return r ? { face: pic || face('you'), rating: r } : null;
    }
    const own = m.album && +m.album.mine;
    if (own) return { face: face(user), rating: own };
    const rnd = rng('dms::' + user + '::' + key);
    return { face: face(user), rating: Math.round((3 + rnd() * 2) * 2) / 2 };
  }
  let BENTO_N = 0;
  /* Geometry (12-01 round 2, Eric): the shell is redrawn for DMs — the pill
     corner is now a SQUARE button (Listen later; a heart for an artist), the
     right column starts under it, is the shell's own colour (no inset panel),
     and the strip under the cover is taller (BH grows the card, the CD notch
     follows the bottom). Units are the bento's 689-wide viewBox. */
  const BW = 689, BH = 676, COL_T = 87.5;   // round 6: the corner notch is the old pill-height one again (was 152, a square)
  const BENTO_SHELL = `M518.5 0.5H20.5C9.4543 0.5 0.5 9.4543 0.5 20.5V${BH - 20.5}C0.5 ${BH - 9.45} 9.4543 ${BH - 0.5} 20.5 ${BH - 0.5}H518.5C529.546 ${BH - 0.5} 538.5 ${BH - 9.45} 538.5 ${BH - 20.5}V${BH - 29}C538.5 ${BH - 67.66} 569.84 ${BH - 99} 608.5 ${BH - 99}H668.5C679.546 ${BH - 99} 688.5 ${BH - 107.95} 688.5 ${BH - 119}V${COL_T + 20}C688.5 ${COL_T + 8.95} 679.546 ${COL_T} 668.5 ${COL_T}H558.5C547.454 ${COL_T} 538.5 ${COL_T - 8.95} 538.5 ${COL_T - 20}V20.5C538.5 9.45431 529.546 0.5 518.5 0.5Z`;
  const CD_Y = BH - 24;
  function bentoHtml(o) {   // o: { img, title, sub, year, side, friends, corner }
    const id = 'sddmb' + (++BENTO_N), img = esc(o.img || '');
    /* the column, top → bottom: +N, friends' faces stacked (white rings, like
       Trending's friends row), their average score big at the bottom */
    let col = '', clips = '';
    const F = o.friends, cx = 613.5;
    /* round 4 (Eric 12-01), bottom → top: the OVERALL score in white, its
       baseline on the cover's bottom edge, "OVERALL" over it; above that the
       rating of whoever sent it (their face + gold score); then the friends'
       faces, stacked tighter and smaller, with +N on top. */
    /* round 5 (Eric 12-01): each score is a big number with its word UNDER it,
       ~4px apart on screen (GAP ≈ 4px at the card's usual width) — OVERALL at
       the bottom (label baseline on the cover's bottom edge), the sender's
       score above it the same way over "FRIEND". */
    if (F && F.users.length) {
      const LB_CAP = 14, SC_CAP = 42, GAP = 17.5, BLOCK_GAP = 24;   // GAP: ~4px on screen, +3px (round 6)
      const block = (base, val, word, cls) =>     // base = the word's baseline; returns the number's top
        `<text x="${cx}" y="${base}" class="lb">${word}</text><text x="${cx}" y="${base - LB_CAP - GAP}" class="${cls}">${val}</text>`;
      let base = 534.5;
      let ceil = base - LB_CAP - GAP - SC_CAP - 26; // everything above stacks up from here
      if (o.sender && o.sender.rating) {
        base = base - LB_CAP - GAP - SC_CAP - BLOCK_GAP;
        col += block(base, fmt1(o.sender.rating), 'FRIEND', 'sc fr');
        ceil = base - LB_CAP - GAP - SC_CAP - 26;
      }
      const shown = F.users.slice(0, 4), more = F.users.length - shown.length;
      const R = 33, ring = R + 3, step = 34;
      const lastCy = ceil - ring, firstCy = lastCy - (shown.length - 1) * step;
      if (more > 0) col += `<text x="${cx}" y="${firstCy - ring - 10}" class="pl">+${more}</text>`;
      shown.forEach((u, i) => {
        const cy = firstCy + i * step;
        clips += `<clipPath id="${id}f${i}"><circle cx="${cx}" cy="${cy}" r="${R}"/></clipPath>`;
        col += `<circle cx="${cx}" cy="${cy}" r="${ring}" class="sh"/><image href="${esc(face(u))}" x="${cx - R}" y="${cy - R}" width="${R * 2}" height="${R * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}f${i})"/><circle cx="${cx}" cy="${cy}" r="${R + 0.5}" class="ring"/>`;
      });
      const ov = +o.overall || F.avg;
      col += block(534.5, ov.toFixed(1), 'OVERALL', 'sc');
    } else if (o.side) {
      const my = (COL_T + BH - 119) / 2;
      col = `<text x="${cx}" y="${my}" class="sd" transform="rotate(-90 ${cx} ${my})">${esc(o.side)}</text>`;
    }
    return `<span class="sd-dm-bento" style="aspect-ratio:${BW} / ${BH}">
      <svg viewBox="0 0 ${BW} ${BH}" aria-hidden="true">
        <defs>
          <clipPath id="${id}a"><path d="M20.5 0.5H518.5C529.5 0.5 538 9.5 538 20.5V514.5C538 525.5 529.5 534.5 518.5 534.5H0.5V20.5C0.5 9.5 9.5 0.5 20.5 0.5Z"/></clipPath>
          <clipPath id="${id}c"><circle cx="615.5" cy="${CD_Y}" r="55"/></clipPath>${clips}
          <clipPath id="${id}k"><path d="${BENTO_SHELL}"/></clipPath>
          <filter id="${id}b" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="70"/></filter>
        </defs>
        <path d="${BENTO_SHELL}" class="sh"/>
        <g clip-path="url(#${id}k)"><image href="${img}" x="-120" y="-120" width="${BW + 240}" height="${BH + 240}" preserveAspectRatio="xMidYMid slice" filter="url(#${id}b)" class="bgi"/><rect width="${BW}" height="${BH}" class="bgt"/></g>
        <image href="${img}" x="0.5" y="0.5" width="538" height="534" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}a)"/>
        ${col}
        <circle cx="615.5" cy="${CD_Y}" r="55" class="sh cd"/>
        <image href="${img}" x="560.5" y="${CD_Y - 55}" width="110" height="110" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id}c)" class="cdi"/>
        <circle cx="615.5" cy="${CD_Y}" r="9.5" class="hole"/>
        <circle cx="615.5" cy="${CD_Y}" r="60" class="cdhit"/>
      </svg>
      ${o.corner || ''}
      <span class="sd-dm-bento-strip" style="top:${534.5 / BH * 100}%;height:${(BH - 534.5) / BH * 100}%"><b>${esc(o.title)}</b><i><span>${esc(o.sub)}</span>${o.year ? `<span>${esc(o.year)}</span>` : ''}</i></span>
    </span>`;
  }
  /* the corner button: Listen later for an album, Favorite for an artist —
     the same drafts the album page and review sheet use (writeDraftFlag) */
  const ICO = k => { try { return (SD_ICONS && SD_ICONS[k]) || ''; } catch (e) { return ''; } };
  function cornerHtml(kind, title, artist) {
    /* round 7 (Eric 12-01): an album carries Listen later AND the like heart
       side by side; an artist just the heart */
    let d = {};
    try { d = logDrafts()[logKey(kind === 'artist' ? { title, isArtist: true } : { title, subtitle: artist })] || {}; } catch (e) {}
    const btn = k => `<span class="sd-dm-corner${d[k] ? ' on' : ''}" role="button" tabindex="0" data-flag="${k}" data-kind="${kind}" aria-label="${k === 'later' ? 'Listen later' : 'Like'}">${ICO(k === 'later' ? 'clock' : 'heart')}</span>`;
    return `<span class="sd-dm-corners">${kind === 'artist' ? '' : btn('later')}${btn('fav')}</span>`;
  }
  /* paint each new bento's shell in its cover's colour (same as home's bento) */
  function tintBentos(root) {
    if (!root || typeof computeAlbumColors !== 'function') return;
    root.querySelectorAll('.sd-dm-bento:not([data-tint])').forEach(b => {
      b.dataset.tint = '1';
      const im = b.querySelector('image'); if (!im) return;
      computeAlbumColors(im.getAttribute('href')).then(c => { if (c && c.box1color) b.style.setProperty('--dm-b', c.box1color); }).catch(() => {});
    });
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
      const rate = A.mine ? `<span class="sd-dm-rate"><em>${who} rated it ${fmt(A.mine)}</em></span>` : '';
      const words = A.text ? `<q class="sd-dm-quote">${esc(A.text)}</q>` : '';
      const rev = A.review ? `<span class="sd-dm-rev"><em>@${esc(A.review.by)}'s review${A.review.rating ? ` · <b>${fmt(A.review.rating)}</b>` : ''}</em>${A.review.text ? `<q class="sd-dm-quote">${esc(A.review.text)}</q>` : ''}</span>` : '';
      return `${gap}<div class="${cls}"><button class="sd-dm-alb" data-alb="${esc(A.title)}" data-art="${esc(A.artist)}" data-dz="${+A.deezerId || ''}">
        ${bentoHtml({ img: A.image, title: A.title, sub: A.artist, year: A.year, side: A.year ? String(A.year) : 'Album', friends: friendsOn({ title: A.title, artist: A.artist }), overall: overallOf(A.title, A.artist), sender: senderOf(m, CUR, A.title + '::' + A.artist), corner: cornerHtml('album', A.title, A.artist) })}${rate}${words}${rev}</button></div>`;
    }
    if (m.artist) {
      return `${gap}<div class="${cls}"><button class="sd-dm-alb sd-dm-art" data-artist="${esc(m.artist.name)}" data-dz="${+m.artist.artistId || ''}">
        ${bentoHtml({ img: m.artist.image, title: m.artist.name, sub: 'Artist', side: 'Artist', friends: friendsOn({ title: m.artist.name, artist: m.artist.name, artistOnly: true }), overall: overallOf(m.artist.name, '', true), sender: senderOf(m, CUR, m.artist.name), corner: cornerHtml('artist', m.artist.name) })}</button></div>`;
    }
    return `${gap}<div class="${cls}"><span class="sd-dm-bub">${esc(m.text)}</span></div>`;
  }
  function threadHtml(user) {
    const t = viewOf(user), official = user === OFFICIAL;
    return `
      <header class="sd-dm-hd">
        <button class="sd-dm-ic" data-act="thread-back" aria-label="Back">${I.back}</button>
        <button class="sd-dm-who" data-act="profile"><span class="sd-dm-av" style="background-image:url('${esc(face(user))}')"></span><span><b>${esc(official ? 'Spindeck' : user)}</b><i>${official ? 'Official · updates about your reviews' : 'Tap to see profile'}</i></span></button>
        <span class="sd-dm-ic"></span>
      </header>
      <div class="sd-dm-msgs">
        <div class="sd-dm-intro"><span class="sd-dm-av big" style="background-image:url('${esc(face(user))}')"></span><b>${esc(official ? 'Spindeck' : user)}</b><i>${official ? 'Updates about your reviews' : friends().some(f => f.user === user) ? "You're friends on Spindeck" : 'Interacted with your reviews'}</i></div>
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
    OV.querySelector('.sd-dm-inbox .sd-ra-slot').innerHTML = q ? '' : activityRowHtml();
    OV.querySelector('.sd-dm-inbox .sd-dm-chats').innerHTML = inboxHtml(q);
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
    tintBentos(th);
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
  function paintActivity(fresh) {
    const v = OV && OV.querySelector('.sd-dm-activity'); if (!v) return;
    const top = fresh ? 0 : (v.querySelector('.sd-ra-list') || {}).scrollTop || 0;
    v.innerHTML = activityHtml();
    const l = v.querySelector('.sd-ra-list'); if (l) l.scrollTop = top;
    if (fresh && l && l.querySelector('.sd-ra-card')) l.querySelector('.sd-ra-card').classList.add('is-new');
  }
  function openActivity() {
    CUR = ACTIVITY;
    paintActivity(false);
    show('activity');
    markActsSeen();
    paintInbox();
  }
  function appendMsg(user, m) {
    const t = threadOf(user);
    t.push(m);
    if (user === CUR) markRead(user);
    save();
    if (!OV || user !== CUR) { paintBadge(); return; }
    rerenderThread(user);
    paintInbox();
  }
  function rerenderThread(user) {
    const box = OV && OV.querySelector('.sd-dm-msgs'); if (!box) return;
    const v = viewOf(user);
    // re-render the messages so the bubble tails regroup
    box.innerHTML = box.querySelector('.sd-dm-intro').outerHTML + v.map((x, i) => bubbleHtml(x, i, v)).join('');
    const last = box.lastElementChild; if (last) last.classList.add('is-new');
    tintBentos(box);
    scrollEnd(true);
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
        const r = rng(user + ':' + threadOf(user).length), pool = user === OFFICIAL ? OFFICIAL_REPLIES : REPLIES;
        appendMsg(user, { me: false, at: Date.now(), text: pool[Math.floor(r() * pool.length)] });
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
  /* BACK INTO THE DMS (Eric 12-01: "the back button on clicking on an album in
     the dms isnt taking u back to dms"). Swipe's pattern (doomscroll.js
     sdDoomOpenAlbum): note backStack's depth and the open thread before the
     album / artist page opens; when Back unwinds the stack to that depth, the
     DMs come back on that thread. A nav-tab tap drops it. */
  let RESUME = null;
  function remember() {
    RESUME = { user: CUR, depth: typeof backStack !== 'undefined' ? backStack.length : 0 };
    const f = window.sdNavTab;
    if (typeof f === 'function' && !f._dm) {
      const w = function () { RESUME = null; return f.apply(this, arguments); };
      w._dm = true; window.sdNavTab = w;
    }
  }
  function reopen(st, tries) {
    // the screen Back restored (it may still be rendering): the visible phone screen
    const host = [...document.querySelectorAll('.app-screen')].find(e => e.offsetParent !== null && e.getBoundingClientRect().width);
    if (!host) { if (tries < 30) setTimeout(() => reopen(st, tries + 1), 60); return; }
    window.sdDmOpen(host.querySelector('.v3-bubble--dm') || host);
    if (st.user === ACTIVITY) openActivity(); else if (st.user) openThread(st.user);
  }
  const _goBack = window.goBack;
  if (typeof _goBack === 'function') {
    window.goBack = function () {
      const out = _goBack.apply(this, arguments);
      const st = RESUME;
      if (st && typeof backStack !== 'undefined' && backStack.length <= st.depth) {
        RESUME = null;
        setTimeout(() => reopen(st, 0), 0);
      }
      return out;
    };
  }
  function swipeAlbum(o) {
    const go = rec => { if (!rec) return; close(); window.sdDoomOpenWith(rec); };
    if (o.artistOnly) {
      const best = (window.ARCHIVE || []).filter(a => a.artist === o.artistOnly).sort((a, b) => (b.reviewCount || 0) - (a.reviewCount || 0))[0];
      if (best) go(best); else openArtistAny(o.artistOnly, 0);
      return;
    }
    const have = typeof albumByTitle === 'function' ? albumByTitle(o.title, o.artist) : null;
    if (have) { go(have); return; }
    if (typeof dz !== 'function' || typeof dzRecord !== 'function') return;
    const find = o.dz ? dz('album/' + o.dz)
      : dz('search/album?limit=10&q=' + encodeURIComponent('artist:"' + o.artist + '" album:"' + o.title + '"'))
          .then(r => ((r && r.data) || []).find(x => String(x.title).toLowerCase() === String(o.title).toLowerCase()) || ((r && r.data) || [])[0]);
    find.then(al => {
      if (!al || al.error) return;
      const rec = dzRecord(al, al.artist);
      adopt([rec]);
      go(albumByTitle(rec.album, rec.artist) || rec);
    }).catch(() => {});
  }
  function openAlbumAny(title, artist, dzId) {
    remember();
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
    remember();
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
      const cn = e.target.closest('.sd-dm-corner');
      if (cn && alb) {
        /* the corner: Listen later (album) / Favorite (artist), no navigation */
        const on = !cn.classList.contains('on'), artist = cn.dataset.kind === 'artist';
        const im = alb.querySelector('image'), img = im ? im.getAttribute('href') : '';
        try {
          writeDraftFlag(artist ? { title: alb.dataset.artist, isArtist: true, image: img }
                                : { title: alb.dataset.alb, subtitle: alb.dataset.art, image: img }, cn.dataset.flag, on);
        } catch (err) {}
        OV.querySelectorAll('.sd-dm-alb').forEach(x => {   // every copy of this card follows
          if (artist ? x.dataset.artist === alb.dataset.artist : (x.dataset.alb === alb.dataset.alb && x.dataset.art === alb.dataset.art))
            x.querySelectorAll(`.sd-dm-corner[data-flag="${cn.dataset.flag}"]`).forEach(c => c.classList.toggle('on', on));
        });
        buzz();
        return;
      }
      /* THE CD → Swipe on Trending, this album first, its preview playing
         (12-01). An artist card plays their most-reviewed album. */
      if (alb && e.target.closest('.cdhit') && typeof window.sdDoomOpenWith === 'function') {
        if (window.sdDoomUnlock) window.sdDoomUnlock();             // inside the tap, for iOS
        buzz();
        swipeAlbum(alb.dataset.artist ? { artistOnly: alb.dataset.artist } : { title: alb.dataset.alb, artist: alb.dataset.art, dz: +alb.dataset.dz || 0 });
        return;
      }
      const pf = e.target.closest('[data-prof]');
      if (pf) { const who = pf.dataset.prof; close(); if (window.openFriendProfile) openFriendProfile(who); return; }
      const ai = e.target.closest('.sd-dm-actimg');
      if (ai) { openAlbumAny(ai.dataset.alb, ai.dataset.art, 0); return; }
      if (alb && alb.dataset.artist) { openArtistAny(alb.dataset.artist, +alb.dataset.dz || 0); return; }
      if (alb) { openAlbumAny(alb.dataset.alb, alb.dataset.art, +alb.dataset.dz || 0); return; }
      if (a) {
        const act = a.dataset.act;
        if (act === 'close') close();
        else if (act === 'new') show('new');
        else if (act === 'activity') openActivity();
        else if (act === 'new-back' || act === 'thread-back') { CUR = null; clearTimeout(typingT); show('inbox'); paintInbox(); }
        else if (act === 'profile' && CUR && CUR !== OFFICIAL && CUR !== ACTIVITY) { const who = CUR; close(); if (window.openFriendProfile) openFriendProfile(who); }
        else if (act === 'followback') {
          const who = a.dataset.fu || CUR; if (!who) return;
          const S = load(); S.followBack = S.followBack || {};
          S.followBack[who] = !S.followBack[who]; save(); buzz();
          const ko = isKo();
          OV.querySelectorAll(`.sd-dm-followback[data-fu="${who}"]`).forEach(b => { b.classList.toggle('on', !!S.followBack[who]); b.textContent = S.followBack[who] ? (ko ? '팔로잉' : 'Following') : (ko ? '맞팔로우' : 'Follow back'); });
        }
        return;
      }
      /* STORIES (12-01, stories.js): a face in the row opens that friend's
         story (or yours / the add picker); no story → the thread, as before */
      const sf = e.target.closest('[data-st]');
      if (sf) { if (!(window.sdStoryTap && window.sdStoryTap(sf, OV, e))) openThread(sf.dataset.st); return; }
      if (u) openThread(u.dataset.u);
    });
    OV.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    requestAnimationFrame(() => OV && OV.classList.add('open'));
  };

  /* For the share sheet (share.js): the friends to send to, and the send.
     `card` is the job's dm payload — { album: {…} } or { artist: {…} }. */
  window.sdDmOpenAlbumAny = openAlbumAny;     // stories.js: a story's title opens the album / artist
  window.sdDmOpenArtistAny = openArtistAny;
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
