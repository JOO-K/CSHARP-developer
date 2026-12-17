/* ══ KOREAN UI (csharpdeveloper, Eric 2026-12-01: "add korean language support
   so the reviews can be in english but the ui and everything else should be in
   korean … the essentials … put this toggle into the patch notes page … use
   accurate language as to how korean ui apps would use").

   HOW: the app's markup is hundreds of English templates, so instead of
   threading a t() through all of them this layer translates the RENDERED
   interface. With Korean on, a MutationObserver walks every text node and
   placeholder / aria-label / title inside the phone screen (.app-screen) and
   swaps EXACT interface strings (KO) and a few patterns (RULES: counts, times,
   "View all 49 songs"…). Anything that isn't an exact UI string — reviews,
   comments, chat, album / artist / song titles, names — stays as written, and
   the elements that hold those are skipped outright (SKIP), so a song called
   "Home" never becomes 홈. Switching back restores every node it changed.
   Copy follows Korean app conventions (Melon / Watcha / Instagram KR): short
   nouns for tabs and buttons, 해요-체 for messages, 들었어요 / 나중에 듣기,
   팔로잉 / 팔로워 / 맞팔로우, 시간·분 전, 만-units for big counts.
   Hangul renders in Pretendard (what most Korean apps ship), mapped into the
   'DM Sans' / 'SUSE Mono' families with a Hangul-only unicode-range, so every
   existing font stack picks it up without a single rule changing.
   sdLang.get() / sdLang.set('en' | 'ko'); sdT(key, en) for strings drawn on a
   canvas or built in JS that the DOM pass can't reach (the share card). */
(function () {
  const KEY = 'sd-lang';
  let LANG = 'en';
  try { LANG = localStorage.getItem(KEY) === 'ko' ? 'ko' : 'en'; } catch (e) {}

  const KO = {
    // navigation + header
    'Home': '홈', 'Search': '검색', 'Trending': '트렌딩', 'Profile': '프로필', 'Messages': '메시지',
    'Settings': '설정', 'Patch notes': '업데이트 노트', 'Back': '뒤로', 'back 2 top': '맨 위로',
    'Write a review': '리뷰 쓰기', 'Coming soon': '준비 중', 'Close': '닫기', 'Cancel': '취소',
    // home feed
    'Friends': '친구', 'Popular': '인기', 'Your reviews': '내 리뷰', 'Live': '라이브', 'Import': '가져오기',
    "Friends' recent reviews": '친구들의 최근 리뷰',
    // album / artist page
    'Play / pause preview': '미리듣기 재생/일시정지', 'Autoplay music previews': '미리듣기 자동 재생',
    'Favorite': '즐겨찾기', 'Favourite': '즐겨찾기', 'Favorites': '즐겨찾기', 'Like': '좋아요',
    'Preview': '미리듣기', 'Preview their albums': '앨범 미리듣기', 'Share': '공유', 'Share artist': '아티스트 공유',
    'Share album': '앨범 공유', 'Share your review': '내 리뷰 공유', 'Share this album': '이 앨범 공유',
    'Upvote review': '리뷰 추천', 'Write a comment': '댓글 달기', 'Write a comment…': '댓글 달기…',
    'Listened': '들었어요', 'Listen later': '나중에 듣기', 'Later': '나중에',
    'Open in Spotify': 'Spotify에서 열기', 'Open in Apple Music': 'Apple Music에서 열기',
    'Open in Deezer': 'Deezer에서 열기', 'Open in YouTube Music': 'YouTube Music에서 열기',
    'Listen on Spotify': 'Spotify에서 듣기', 'Listen on Apple Music': 'Apple Music에서 듣기',
    'Listen on YouTube Music': 'YouTube Music에서 듣기', 'Listen on Deezer': 'Deezer에서 듣기',
    'Produced by': '프로듀서', 'Mixed by': '믹싱', 'Label': '레이블',
    'Rate': '앨범', 'album': '평가하기',                       // the rate circle reads "Rate / album" → 앨범 평가하기
    'Community review': '커뮤니티 평점', 'Song': '곡', 'Songs': '곡', 'Comments': '댓글', 'Rating': '평점',
    'New': '최신', 'Controversial': '논란', 'Show all reviews': '리뷰 모두 보기', 'More like this': '비슷한 앨범',
    'From Wikipedia': '출처: 위키백과', 'Albums': '앨범', 'Album': '앨범', 'Artist': '아티스트', 'Artists': '아티스트',
    'Popular songs': '인기곡', 'View more': '더보기', 'Row': '목록', 'Grid': '그리드',
    'Your review': '내 리뷰', 'Your rating': '내 평점', 'Not rated': '평가 안 함', 'Written review': '작성한 리뷰',
    // profile
    '+ Tag': '+ 태그', 'Edit profile': '프로필 편집', 'Following': '팔로잉', 'Followers': '팔로워',
    'Review score': '리뷰 점수', 'Favourite albums': '좋아하는 앨범', 'Pinned reviews': '고정된 리뷰',
    'Tap to view list': '목록 보기', 'Edit tags': '태그 편집', 'Fav songs': '좋아하는 곡', 'Fav albums': '좋아하는 앨범',
    // search + trending rows
    'New Releases': '최신 발매', 'Popular releases': '인기 신보', 'Start Listening': '바로 듣기',
    'Curated for you': '맞춤 추천', 'Top Albums': '인기 앨범', 'Most played on Deezer': 'Deezer 최다 재생',
    'Genres': '장르', 'Decades': '연대별', 'Events': '이벤트', 'Upcoming events': '다가오는 이벤트',
    'Close search': '검색 닫기', 'Artists, albums, songs': '아티스트, 앨범, 곡 검색', 'Clear search': '검색어 지우기',
    'Album, artist or song': '앨범, 아티스트, 곡 검색', 'Recommended albums': '추천 앨범',
    'JAN': '1월', 'FEB': '2월', 'MAR': '3월', 'APR': '4월', 'MAY': '5월', 'JUN': '6월',
    'JUL': '7월', 'AUG': '8월', 'SEP': '9월', 'OCT': '10월', 'NOV': '11월', 'DEC': '12월',
    // genres
    'Electronic': '일렉트로닉', 'Hip-Hop': '힙합', 'Alternative': '얼터너티브', 'K-Pop': 'K-POP', 'Pop': '팝',
    'Rock': '록', 'Soundtrack': 'OST', 'Indie': '인디', 'Jazz': '재즈', 'Metal': '메탈', 'Punk': '펑크',
    'Folk': '포크', 'Country': '컨트리', 'World': '월드', 'Classical': '클래식', 'Experimental': '익스페리멘탈',
    'Britpop': '브릿팝', 'Soft Rock': '소프트 록',
    // settings
    'Sign out': '로그아웃', 'Appearance': '화면', 'Theme': '테마', 'Dark': '다크', 'Light': '라이트', 'Auto': '시스템',
    'Reduce motion': '동작 줄이기', 'Turns off animations and transitions': '애니메이션과 전환 효과를 꺼요',
    'Connected services': '연결된 서비스', 'Share what you’re listening to': '듣고 있는 음악 공유',
    'People on Spindeck can see what’s playing': 'Spindeck 친구들이 지금 듣는 음악을 볼 수 있어요',
    'Your top tracks': '내 인기 트랙', 'Soon': '곧 지원', 'Your favourite albums': '좋아하는 앨범', 'Connect': '연결',
    'Your most-played albums': '가장 많이 들은 앨범', 'Not available in the prototype yet': '프로토타입에서는 아직 지원하지 않아요',
    'Notifications': '알림', 'New followers': '새 팔로워', 'Review likes & replies': '리뷰 좋아요 및 답글',
    'New releases from artists you follow': '팔로우한 아티스트의 신보', 'Weekly recap': '주간 리캡',
    'Your listening, every Sunday': '매주 일요일, 나의 음악 기록', 'About': '정보', 'Version': '버전',
    'Spindeck 0.20 (prototype)': 'Spindeck 0.20 (프로토타입)', 'Terms of service': '서비스 이용약관',
    'Privacy policy': '개인정보 처리방침',
    // messages
    'Your story': '내 스토리', 'Updates': '소식', 'New message': '새 메시지', 'Close messages': '메시지 닫기',
    'Search friends': '친구 검색', 'Tap to see profile': '프로필 보기', "You're friends on Spindeck": 'Spindeck 친구예요',
    'FRIEND': '친구', 'OVERALL': '전체', 'Message…': '메시지 보내기…', 'Send': '보내기',
    'Official · updates about your reviews': '공식 계정 · 내 리뷰 소식', 'Updates about your reviews': '내 리뷰 소식',
    'Interacted with your reviews': '내 리뷰에 반응했어요', 'Follow back': '맞팔로우', 'Following ': '팔로잉',
    'Listen later (corner)': '나중에 듣기',
    // stories
    'Add to your story': '스토리에 추가', 'Add': '추가', 'Search albums and artists': '앨범, 아티스트 검색',
    'Your reviews (picker)': '내 리뷰', 'Average': '평균', 'community': '커뮤니티', 'avg of albums': '앨범 평균',
    'Post to story': '스토리에 올리기', 'Repost to story': '내 스토리에 리포스트', 'Song reviews': '곡 평가',
    'Story preview': '미리보기', 'Read full review': '리뷰 전체 보기', 'Loading songs…': '곡 불러오는 중…',
    'Repost to your story': '내 스토리에 리포스트', 'Add to story': '스토리에 추가', 'Delete': '삭제',
    'Added to your story': '스토리에 추가했어요', 'Reposted to your story': '스토리에 리포스트했어요',
    'reposted': '리포스트', 'Nothing by that name.': '검색 결과가 없어요.',
    // patch notes
    'Swipe, Lyrics and Player stay dark': '스와이프, 가사, 플레이어는 다크 모드로 유지돼요',
    'Language': '언어', 'Reviews stay in the language they were written in': '리뷰는 작성된 언어 그대로 보여요',
    // share
    'Send to': '보낼 친구', 'Instagram': '인스타그램', 'Tumblr': '텀블러', 'Save image': '이미지 저장',
    'Add a message…': '메시지 추가…', 'Added to your story.': '스토리에 추가했어요.',
    'Reposted to your story.': '스토리에 리포스트했어요.', 'Saved.': '저장했어요.', 'Building your card…': '카드 만드는 중…',
    // the Live tab
    'Latest set': '최신 세트', 'More sets on YouTube ›': 'YouTube에서 더 보기 ›', 'Concerts and events': '공연 및 이벤트',
    'Shows, festivals and club nights near you are coming soon.': '내 주변 공연, 페스티벌, 클럽 이벤트가 곧 추가될 예정이에요.',
    'HÖR BERLIN latest set': 'HÖR BERLIN 최신 세트',
    'Upcoming': '예정', 'Replay': '다시 보기', 'Recent sets': '최근 세트', 'No sets right now.': '지금은 세트가 없어요.',
    // the share card (drawn on a canvas — share.js asks sdT)
    'reviewed': '리뷰를 남겼어요', 'rated': '평가했어요', 'shared by': '공유:', 'shared an album': '앨범을 공유했어요',
    'shared an artist': '아티스트를 공유했어요', 'avg': '평균', 'rating': '평점', 'ratings count': '평가',
    'Top songs': '인기곡', 'TOP SONGS': '인기곡', 'SONG REVIEWS': '곡 평가', 'ALBUMS': '앨범',
    // swipe, lyrics, player
    'For You': '추천', 'Right': '오른쪽', 'Left': '왼쪽', 'Chrono': '발매순', 'Reviews': '리뷰',
    'Move the icons to the other side': '아이콘을 반대쪽으로 옮기기', 'Reviews and comments': '리뷰와 댓글',
    'Seek': '재생 위치', 'Add a review': '리뷰 추가', 'Search artists and albums': '아티스트, 앨범 검색',
    'Search artists, albums and songs': '아티스트, 앨범, 곡 검색',
    'Lyrics': '가사', 'Player': '플레이어', 'Everything': '전체', 'Go to album': '앨범으로 이동', 'Listen now': '지금 듣기',
    'Reply to this comment': '이 댓글에 답글', 'Close comments mode': '가사 모드 닫기',
    'Previews by Deezer': '미리듣기 제공: Deezer', 'Recommended': '추천', 'Close the CD player': 'CD 플레이어 닫기',
    'Review this album': '이 앨범 리뷰하기', 'Pick genres': '장르 선택', 'Searching…': '검색 중…',
    '‹ Results': '‹ 검색 결과', 'No preview for this one': '미리듣기가 없는 앨범이에요', 'Show everything': '전체 보기',
    'ratings': '평가', 'Like (rail)': '좋아요', 'Album ›': '앨범 ›', 'Loading…': '불러오는 중…',
    // the rate & review sheet, review popup, comments
    'Write a review…': '리뷰를 남겨 주세요…', 'only rated songs get logged': '평가한 곡만 기록돼요',
    'Post review': '리뷰 올리기', 'Edit review': '리뷰 수정', 'want to edit review?': '리뷰를 수정할까요?',
    'Changes made': '변경 사항이 있어요', 'Post changes': '변경 사항 올리기', 'Optional': '선택',
    'See more comments': '댓글 더보기', 'Reply': '답글', 'Post': '게시', 'View all comments': '댓글 모두 보기',
    'Delete review?': '리뷰를 삭제할까요?', 'Keep': '유지',
    // login + onboarding prompt
    'Log in as guest': '게스트로 시작하기', 'Do you want to skip onboarding?': '온보딩을 건너뛸까요?',
    'Skip onboarding': '온보딩 건너뛰기', 'No, set me up': '아니요, 설정할게요', 'Skip onboarding?': '온보딩을 건너뛸까요?',
    'Your taps and the screens you visit are recorded (no camera, no mic) so we can see how the app gets used and improve it. By continuing you approve of this recording.':
      '앱 사용 방식을 보고 개선하기 위해 탭과 방문한 화면이 기록돼요(카메라, 마이크는 사용하지 않아요). 계속하면 기록에 동의하는 것으로 간주돼요.',
    'username': '사용자 이름', 'now': '방금',
  };

  // counts: 9,999 and under in full, then 만-units (Korean apps: 1,234 · 2.3만)
  const num = s => {
    let n = parseFloat(s);
    if (/k$/i.test(s)) n *= 1000; else if (/m$/i.test(s)) n *= 1e6;
    if (n < 10000) return Math.round(n).toLocaleString('ko-KR');
    return (n / 10000).toFixed(n < 100000 ? 1 : 0).replace(/\.0$/, '') + '만';
  };
  const UNIT = { m: '분', h: '시간', d: '일', w: '주' };
  const MONTH = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };
  // [pattern, replacement, attrOnly]
  const RULES = [
    [/^(\d+)([mhdw])$/, (m, n, u) => n + UNIT[u]],
    [/^(\d+)([mhdw]) ago$/, (m, n, u) => n + UNIT[u] + ' 전'],
    [/^(\d+)([mhdw]) · reposted$/, (m, n, u) => n + UNIT[u] + ' · 리포스트'],
    [/^(\d+(?:\.\d+)?[km]?) reviews?$/i, (m, n) => '리뷰 ' + num(n) + '개'],
    [/^(\d+(?:\.\d+)?[km]?) ratings?$/i, (m, n) => '평가 ' + num(n) + '개'],
    [/^(\d+(?:\.\d+)?[km]?) comments?$/i, (m, n) => '댓글 ' + num(n) + '개'],
    [/^(\d+) items?$/, (m, n) => n + '개'],
    [/^(\d+) albums?$/, (m, n) => '앨범 ' + n + '개'],
    [/^(\d+(?:\.\d+)?[km])$/i, (m, n) => num(n)],
    [/^View all (\d+) songs$/, (m, n) => n + '곡 모두 보기'],
    [/^View all (\d+) albums$/, (m, n) => '앨범 ' + n + '개 모두 보기'],
    [/^More by (.+)$/, (m, a) => a + '의 다른 앨범'],
    [/^avg (\d\.\d)$/, (m, n) => '평균 ' + n],
    [/^Seen by (\d+)$/, (m, n) => n + '명이 봤어요'],
    [/^Reply to (.+)…$/, (m, u) => u + '님에게 답장…'],
    [/^@(.+)'s review$/, (m, u) => '@' + u + '님의 리뷰'],
    [/^Pick (\d+) genres$/, (m, n) => n + '개 장르 선택'],
    [/^Send separately \((\d+)\)$/, (m, n) => '따로 보내기 (' + n + ')'],
    [/^Sent to (.+?)\.?$/, (m, u) => u + '님에게 보냈어요'],
    [/^Loading (.+) albums…$/, (m, a) => a + ' 앨범 불러오는 중…'],
    [/^Nothing found for “(.+)”\.$/, (m, q) => '“' + q + '”에 대한 결과가 없어요.'],
    [/^(.+) · (\d+) albums?$/, (m, a, n) => a + ' · 앨범 ' + n + '개'],
    [/^Getting live lyrics ready · (\d+)%$/, (m, n) => '실시간 가사 준비 중 · ' + n + '%'],
    [/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})$/, (m, mo, y) => y + '년 ' + MONTH[mo] + '월'],
    [/^(January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}) \/ (\d{4})$/, (m, mo, d, y) => y + '년 ' + (['January','February','March','April','May','June','July','August','September','October','November','December'].indexOf(mo) + 1) + '월 ' + d + '일'],
    [/^HÖR BERLIN · (.+)$/, (m, d) => 'HÖR BERLIN · ' + (tr(d) || d).trim()],
    [/^(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})$/, (m, d, mo, y) => y + '년 ' + MONTH[mo] + '월 ' + d + '일'],
    [/^You: (.+) · (\d+)([mhdw])$/, (m, t, n, u) => '나: ' + t + ' · ' + n + UNIT[u]],
    [/^(.+) · (\d+)([mhdw])$/, (m, t, n, u) => t + ' · ' + n + UNIT[u]],
    [/^Rate (\d)$/, (m, n) => n + '점 주기', true],
    [/^Rate (.+)$/, (m, a) => a + ' 평가하기', true],
    [/^Comments on (.+)$/, (m, a) => a + ' 댓글', true],
    [/^Like (.+)$/, (m, a) => a + ' 좋아요', true],
    [/^Open (.+)$/, (m, a) => a + ' 열기', true],
  ];

  // where the words are someone's: reviews, comments, chat, titles, names, lyrics
  const SKIP = [
    '.v3-rev-text', '.v3-rsp-text', '.v3-fbr-text', '.v3-cmt-text', '.v3-cmt-body', '.sd-dm-bub', '.sd-dm-quote',
    '.sd-st-rev', '.sd-pn-entry', '.cp-wiki', '.qs-quote', '.qs-lyr', '.qs-lines', '.qs-desc',
    '.wb-album', '.wb-artist', '.v3-rev-name', '.v3-rev-record-artist', '.v3-rev-record-album', '.v3-rsp-rec',
    '.ds-link', '.ds-album', '.ds-artist', '.ds-tr-t', '.qs-user', '.qs-link', '.qs-st', '.sd-log-song-title',
    '.v3-song-title', '.v3-blue-album', '.v3-blue-artist', '.v3-ap-t', '.prof-head-at', '.prof-head-name',
    '.prof-fav-name', '.prof-fav-artist', '.set-acct-handle', '.sd-st-alb', '.sd-st-art', '.sd-st-st', '.sd-st-who b',
    '.sd-dm-bento-strip', '.sd-ra-tx b', '.sd-ra-quote', '.sd-dm-rowtx b', '.sd-dm-who b', '.sd-dm-intro b', '.sd-dm-face > span', '.sd-dm-acttx b',
    '.cp-album', '.cp-artist', '.ds-stx b', '.sd-st-ptx b', '.sd-log-album', '.sd-log-artist', '.v3-fbr-name',
    '.sd-share-dm-face > span:last-child', '.sds-r-t', '.sds-r-s', 'textarea', 'input', 'script', 'style'
  ].join(',');
  const ATTRS = ['placeholder', 'aria-label', 'title'];

  function tr(raw, attr) {
    const k = String(raw).replace(/\s+/g, ' ').trim();
    if (!k || !/[A-Za-z]/.test(k)) return null;
    if (Object.prototype.hasOwnProperty.call(KO, k)) return raw.replace(raw.trim(), KO[k]);
    for (const [re, fn, attrOnly] of RULES) {
      if (attrOnly && !attr) continue;
      if (re.test(k)) return raw.replace(raw.trim(), k.replace(re, fn));
    }
    return null;
  }
  const TOUCHED = new Set();                     // text nodes we changed (to put back)
  const ORIG = new WeakMap();
  // interface bits that sit INSIDE a skipped zone (a header row, a badge, your own story's label)
  const ALLOW = '.v3-song-head, .sd-dm-badge, .sd-st-face[data-st="me"] > span:last-child, .sd-share-dm-story > span:last-child';
  const inScope = el => !!(el && el.closest && el.closest('.app-screen') && (el.closest(ALLOW) || !el.closest(SKIP)));
  // a field's own placeholder / label is interface even though its value isn't
  const attrScope = el => /^(INPUT|TEXTAREA)$/.test(el.tagName) ? inScope(el.parentElement) : inScope(el);
  function doText(n) {
    if (!inScope(n.parentElement)) return;
    const t = tr(n.nodeValue);
    if (t == null || t === n.nodeValue) return;
    ORIG.set(n, n.nodeValue); TOUCHED.add(n);
    n.nodeValue = t;
  }
  function doAttrs(el) {
    if (!el.getAttribute || !attrScope(el)) return;
    ATTRS.forEach(a => {
      const v = el.getAttribute(a); if (!v) return;
      const t = tr(v, true); if (t == null || t === v) return;
      el.setAttribute('data-en-' + a, v); el.setAttribute(a, t);
    });
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  function restore() {
    TOUCHED.forEach(n => { if (n.isConnected && ORIG.has(n)) n.nodeValue = ORIG.get(n); });
    TOUCHED.clear();
    document.querySelectorAll('[data-en-placeholder],[data-en-aria-label],[data-en-title]').forEach(el => ATTRS.forEach(a => {
      const v = el.getAttribute('data-en-' + a); if (v != null) { el.setAttribute(a, v); el.removeAttribute('data-en-' + a); }
    }));
  }

  let MO = null, queued = new Set(), raf = 0;
  function flush() {
    raf = 0;
    const list = [...queued]; queued.clear();
    if (MO) MO.disconnect();                     // our own edits must not re-queue
    list.forEach(n => { if (n.isConnected) walk(n); });
    if (MO) MO.observe(document.body, OBS);
    TOUCHED.forEach(n => { if (!n.isConnected) TOUCHED.delete(n); });
  }
  const OBS = { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS };
  function start() {
    if (MO) return;
    MO = new MutationObserver(recs => {
      recs.forEach(r => {
        if (r.type === 'childList') r.addedNodes.forEach(n => queued.add(n));
        else queued.add(r.target);
      });
      if (!raf) raf = requestAnimationFrame(flush);
    });
    walk(document.body);
    MO.observe(document.body, OBS);
  }
  function stop() { if (MO) { MO.disconnect(); MO = null; } queued.clear(); }

  function paintLang() {
    document.documentElement.lang = LANG === 'ko' ? 'ko' : 'en';
    document.documentElement.classList.toggle('sd-ko', LANG === 'ko');
  }
  window.sdLang = {
    get: () => LANG,
    set(l) {
      l = l === 'ko' ? 'ko' : 'en';
      if (l === LANG) return;
      LANG = l;
      try { localStorage.setItem(KEY, l); } catch (e) {}
      paintLang();
      if (l === 'ko') start(); else { stop(); restore(); }
    },
  };
  // strings a canvas or JS draws (the share card): KO[key], else the English
  window.sdT = (key, en) => (LANG === 'ko' && KO[key] != null) ? KO[key] : (en != null ? en : key);

  // Hangul in Pretendard, folded into the families the app already names
  const PRET = 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/woff2/PretendardVariable.woff2';
  const HANGUL = 'U+1100-11FF, U+3130-318F, U+A960-A97F, U+AC00-D7A3, U+D7B0-D7FF, U+3000-303F, U+FF01-FF60';
  const st = document.createElement('style');
  st.textContent = ['DM Sans', 'SUSE Mono', 'Pretendard'].map(f =>
    `@font-face{font-family:'${f}';src:url('${PRET}') format('woff2-variations'),url('${PRET}') format('woff2');font-weight:45 920;font-display:swap;unicode-range:${HANGUL};}`).join('')
    + /* Korean sets tight: the wide tracking on the small caps labels reads as gaps in Hangul */
    'html.sd-ko .v3-rev-community .v3-rev-sec-h, html.sd-ko [class*="-lbl"], html.sd-ko [class*="-hd"], html.sd-ko .wall2-cat, html.sd-ko .v3-song-head > * { letter-spacing: 0 !important; }';
  document.head.appendChild(st);

  paintLang();
  const boot = () => { if (LANG === 'ko') start(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
