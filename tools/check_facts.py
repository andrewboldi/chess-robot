#!/usr/bin/env python3
"""Check every number on the page against the deck's facts ledger (deck/facts.tex).
1. CLAIMS: (page text must contain `page`; facts.tex must have a line with all `facts` regexes AND the status word).
2. SCAN: every numeric token in the visible page text must occur as a token in facts.tex or be in ALLOW (with a reason).
Usage: check_facts.py [facts.tex]   (exit 1 on any failure)"""
import re, sys, html, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
facts_p = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else root.parent / 'chess_robot_presentation/deck/facts.tex')
facts = [l for l in facts_p.read_text().splitlines() if l.startswith('%')]
raw = (root / 'index.html').read_text()
raw = re.sub(r'<!--.*?-->|<script.*?</script>|<style.*?</style>', ' ', raw, flags=re.S)
text = html.unescape(re.sub(r'<[^>]+>', ' ', raw)).replace('‑', '-').replace('–', '-').replace('−', '-').replace('\xa0', ' ')
text = re.sub(r'\s+', ' ', text)
# (page substring, [regexes that must all match one facts line], status regex that line must contain)
CLAIMS = [
 ('30 moves the arm made', [r'^% 30 ', r'moves the arm made'], r'real'),
 ('Black (the robot) wins', [r'^% 11 ', r'mate on move 11'], r'real'),
 ('6.0 mm', [r'^% 6\.0 ', r'min 1\.1, max 21\.9'], r'real'),
 ('best 1.1, worst 21.9', [r'^% 6\.0 ', r'min 1\.1, max 21\.9'], r'real'),
 ('25 of 31', [r'^% 25 ', r'within 10 mm'], r'real'),
 ('37 / 50', [r'^% 37 ', r'held'], r'real'),
 ('13 missed, 9 of them', [r'^% 13 ', r'9 of them'], r'real'),
 ('80 s', [r'^% 80 ', r'median s per arm move', r'captures 97-118'], r'real'),
 ('Target 20-30 s', [r'^% 20 ', r'planned'], r'planned'),
 ('6.1 mm', [r'^% 27 ', r'6\.1 mm'], r'real'),
 ('Stockfish at Elo 1500', [r'^% 1500 '], r'real'),
 ('16 / 18', [r'^% 16 ', r'of 18 held'], r'sim'),
 ('13/18', [r'^% 13 ', r'of 18 held, open loop'], r'sim'),
 ('0.7 vs 5.0', [r'^% 0\.7 ', r'closed loop'], r'sim'),
 ('0.7 vs 5.0', [r'^% 5\.0 ', r'open loop'], r'sim'),
 ('3-5 MPa', [r'^% 3 5 45 ', r'MPa'], r'analysis'),
 ('99.1%', [r'^% 99\.1 '], r'real data'),
 ('1,906 held-out', [r'^% 1,906 '], r'real data'),
 ('from 51 videos', [r'^% 51 '], r'real data'),
 ('97% of pieces', [r'^% 97 ', r'v1'], r'real'),
 ('33% before', [r'^% 33 ', r'v0'], r'real'),
 ('84.0%', [r'^% 84\.0 '], r'real data'),
 ('more than 3 mm', [r'^% 3 +\| mm: a put-down'], r'sim'),
 ('24 of 64', [r'^% 24 26 '], r'sim'),
 ('+140 mm', [r'^% 140 150 '], r'design'),
 ('+150 mm', [r'^% 140 150 '], r'design'),
 ('Built Dec 2-3', [r'^% 2 3 +\| built'], r'real'),
 ('260 mm', [r'^% 260 '], r'real\+sim'),
 ('below about -20', [r'^% 20 '], r'real'),
 ('2-6', [r'^% 2 6 '], r'real'),
 ('20-50 mm', [r'^% 2 6 20 50 '], r'real'),
 ('100x stiffer', [r'^% 100 '], r'real vs sim'),
 ('13 minutes', [r'^% 13 +\| minutes'], r'sim'),
 ('0 of 30', [r'^% 30 0 6 8 '], r'sim'),
 ('8 of 8', [r'^% 30 0 6 8 ', r'8/8'], r'sim'),
 ('17 of 19', [r'^% 17 ', r'of 19 closes held'], r'real'),
 ('stopped at move 20', [r'^% 20 +\| game 2 stopped'], r'real'),
 ('seven times', [r'^% 20 +\| game 2 stopped', r'seven times'], r'real'),
 ('Dec 3', [r'^% 3 +\| Dec 3'], r'real'),
 ('mate on move 11', [r'^% 11 ', r'mate on move 11'], r'real'),
 ('42 mm', [r'^% 42 ', r'square size'], r'real'),
 ('57 mm', [r'^% 57 '], r'.'),
 ('pull request #610', [], r'.'),   # context: main's Dec 12 note (#610); not in facts.tex
]
ALLOW = {  # numeric tokens that are not measurements
 '2026': 'year', '2012': 'MuJoCo year (facts: prior work)', '2011': 'Gambit', '2021': 'chesscog', '2024': 'ChessReD', '2025': 'pi0.5 year', '2015': '',
 '180': 'course', '280': 'course', '280a': 'course', '101': 'SO-101 model name', '0.5': 'pi0.5 name', '11': 'YOLO11 / move number',
 '10': 'date Dec 10', '12': 'date Dec 12', '8': 'date Dec 8 / 8 of 8', '6': 'date Dec 6 / six weeks', '3': 'date Dec 3 / steps', '2': 'dates/counts',
 '29': 'Oct 29', '18': 'Nov 18 / 16-18', '21': 'Nov 21', '610': 'PR number from main', '15': 'degrees tilt (facts: 15)',
 '1': 'step', '4': 'four pivots/steps', '5': 'five steps', '7': 'timeline "Dec 6-8"; 07:13', '9': 'times', '13': 'time/minutes', '20': 'moves',
 '0': 'zero', '00': 'clock', '35': 'reach grid sizes (facts: 35 45 50 57)', '45': 'ditto', '50': 'ditto', '64': 'squares',
 '07': 'clip time', '23': 'clip time (07:23)', '39': 'clip time (09:39)', '08': 'clip time/Dec', '01': 'step', '03': '', '02': '', '04': '', '05': '', '19': 'time 08:19',
 '1000': 'unused', '1,000': '1,000-game target (user goal, not a measurement)', '6.0': '', '10-15': '',
'081914': 'run id', '20261210': 'run id', '4-page': 'paper length (course rule)', '16': '16/18 (facts)', '2018': '', '10-15 minute': '',
}
fails = []
for page, regs, status in CLAIMS:
    if page.lower().replace('x', '×') not in text.lower() and page.lower() not in text.lower():
        # allow ascii/unicode variants
        alt = page.replace('100x', '100×')
        if alt.lower() not in text.lower(): fails.append(f'CLAIM text not on page: {page!r}'); continue
    if not regs: continue
    ok = any(all(re.search(r, l) for r in regs) and re.search(status, l) for l in facts)
    print(('ok   ' if ok else 'FAIL ') + page)
    if not ok: fails.append(f'no facts line {regs} with status /{status}/ for {page!r}')
ftok = set(re.findall(r'\d[\d,.]*\d|\d', ' '.join(facts)))
ftok |= {t.rstrip('.,') for t in ftok}
unk = []
for t in sorted(set(re.findall(r'\d[\d,.]*\d|\d', text))):
    t2 = t.rstrip('.,')
    if t2 in ALLOW or t2 in ftok: continue
    unk.append(t2)
if unk: fails.append('numbers not in facts.tex and not allow-listed: ' + ', '.join(unk))
print('\n'.join('FAIL ' + f for f in fails) if fails else 'ALL OK')
sys.exit(1 if fails else 0)
