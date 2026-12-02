"""THE LIVE TAB'S SETS (csharpdeveloper, 2026-12-01).

Reads HÖR BERLIN's public YouTube feed (RSS, no key) and writes the newest
sets to live.json at the repo root, each with its STATUS read off the watch
page: 'replay' (a finished stream you can watch) or 'upcoming' (scheduled).
app.js (liveFeedHtml) features the newest replay and lists the rest.
⚠ The app does NOT embed them: HÖR's sets carry music-rights claims, so
YouTube refuses embedded playback ("This video is unavailable") even when the
video reports playableInEmbed. Cards open the set on YouTube instead.

Run before a push to refresh:  python tools/live_latest.py
A browser can't read the feed itself (no CORS), so this file is the bridge.
"""
import json, re, sys, urllib.request, urllib.parse, datetime, pathlib

CHANNEL = 'UCmfF7JZv26UUKyRedViGIlw'          # youtube.com/@hoer.berlin
KEEP = 10
UA = {'User-Agent': 'Mozilla/5.0 (spindeck prototype)'}

def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
        return r.read().decode('utf-8')

def status(vid):
    try:
        h = get(f'https://www.youtube.com/watch?v={vid}')
    except Exception:
        return 'unknown'
    if '"isUpcoming":true' in h: return 'upcoming'
    m = re.search(r'"playabilityStatus":\{"status":"([A-Z_]+)"', h)
    return 'replay' if (m and m.group(1) == 'OK') else 'unavailable'

def main():
    xml = get(f'https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL}')
    out = []
    for e in re.findall(r'<entry>(.*?)</entry>', xml, re.S):
        vid = re.search(r'<yt:videoId>([^<]+)', e).group(1)
        title = re.search(r'<title>([^<]+)', e).group(1)
        pub = re.search(r'<published>([^<]+)', e).group(1)
        title = (title.replace('&amp;', '&').replace('&quot;', '"').replace('&#39;', "'"))
        st = status(vid)
        if st == 'unavailable':
            print('skip (unavailable):', vid, title)
            continue
        artist = title.split(' | ')[0].strip()
        date = (title.split(' - ')[-1].strip() if ' - ' in title else '')
        out.append({'id': vid, 'title': title, 'artist': artist, 'date': date, 'published': pub, 'status': st})
        if len(out) >= KEEP:
            break
    data = {'channel': {'name': 'HÖR BERLIN', 'handle': 'hoer.berlin', 'id': CHANNEL},
            'updated': datetime.datetime.utcnow().replace(microsecond=0).isoformat() + 'Z', 'videos': out}
    path = pathlib.Path(__file__).resolve().parent.parent / 'live.json'
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'wrote {len(out)} sets to {path}')

if __name__ == '__main__':
    sys.exit(main())
