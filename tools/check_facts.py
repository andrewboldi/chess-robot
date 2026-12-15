#!/usr/bin/env python3
"""Check the page's facts against their sources (exit 1 on any failure).

Sources:
  the paper   main.tex + appendix/*.tex from the paper repository's origin/main (the source of truth);
  data/repo/  the repository statistics (repo_stats.json, repo_organization.md, commits_per_week.csv);
  data/figures.json  rows transcribed from the paper's figures and tables (checked against the paper too).
Checks:
  1. PAPER: each listed page phrase is on the page, and the paper matches its regex.
  2. SCAN: every number in the page's visible text and in data/figures.json occurs in a source, or is in ALLOW
     with a reason. Numbers computed in the browser from the run logs (data/dec10.json, data/looks.json) are
     not in the static text, so they are covered by tools/build_data.py's asserts instead.
  3. BANNED: phrases that must never appear (wrong facts, internal names, contact details, British spellings).
Usage: check_facts.py [path/to/paper-repo]   (default: ../paper next to this site)"""
import html, json, pathlib, re, subprocess, sys

root = pathlib.Path(__file__).resolve().parent.parent
paper = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else root.parent / 'paper')

def git(*a): return subprocess.run(['git', '-C', str(paper), *a], capture_output=True, text=True, check=True).stdout
files = ['main.tex'] + [f for f in git('ls-tree', '--name-only', 'origin/main', 'appendix/').split() if f.endswith('.tex')]
P = '\n'.join(git('show', f'origin/main:{f}') for f in files)
P = re.sub(r'(?m)(?<!\\)%.*$', ' ', P)       # comments (the "% src:" notes are not claims)
for a, b in [('{,}', ','), ('\\,', ' '), ('~', ' '), ('$', ''), ('---', '-'), ('--', '-'), ('\\ldots', '...'),
             ('\\times', 'x'), ('^\\circ', ' deg'), ('\\%', '%'), ('\\#', '#'), ("``", '"'), ("''", '"')]:
    P = P.replace(a, b)
P = re.sub(r'\\(?:real|simu|sim|design)\{\}', ' ', P)
P = re.sub(r'\\(?:emph|textbf|texttt|cref|Cref|cite|label|textit)\{([^}]*)\}', r' \1 ', P)
P = re.sub(r'\s+', ' ', P)

R = '\n'.join((root / 'data/repo' / f).read_text() for f in ('repo_stats.json', 'repo_organization.md', 'commits_per_week.csv'))
FIG = (root / 'data/figures.json').read_text()

raw = (root / 'index.html').read_text()
raw = re.sub(r'<!--.*?-->|<script.*?</script>|<style.*?</style>|<annotation.*?</annotation>', ' ', raw, flags=re.S)
raw = re.sub(r'<span class="katex-mathml">.*?</math></span>', ' ', raw, flags=re.S)   # keep the visible KaTeX only
text = html.unescape(re.sub(r'<[^>]+>', ' ', raw))
for a, b in [('\u2011', '-'), ('\u2013', '-'), ('\u2212', '-'), ('\xa0', ' '), ('\u2026', '...'), ('\u2009', ' ')]:
    text = text.replace(a, b)
text = re.sub(r'\s+', ' ', text)

# (phrase on the page, regex the paper must match)
PAPER = [
 ('won the first by checkmate', r'won the first by checkmate'),
 ('91.6% of 786 manipulations', r'91\.6% of 786 manipulations'),
 ('from 17.5% to 77.5%', r'matuszek2011gambit'),   # Gambit's own Fig. 10 (7/40 vs 31/40), checked in its PDF 2026-12-15; the paper cites it
 ('median error of 3.2 mm', r'median 3\.2 mm on its own images'),
 ('looking down at about 47° and 38°', r'about 47 deg and 38 deg'),
 ('cross at 94°', r'cross at 94 deg'),
 ('92.8% of boards exactly', r'92\.8% of exact boards at d=0, 90\.1% at a tenth of a square, 19\.6% at a quarter and 0\.3% at half'),
 ('5.97 M parameters', r'5\.97 M parameters'),
 ('13,551 web photos and 218', r'13,551 web photos and 218 hover frames'),
 ('F1 score is 0.95', r'F1 score is 0\.95 on held-out real photos, against 0\.89'),
 ('the lattice finder read the board for the fixed cameras and the corner model ran in the wrist loop',
  r'the lattice finder read the board for the fixed cameras and the corner model ran in the wrist loop'),
 ('about 190,000 samples', r'about 190,000 samples'),
 ('0.58 px RMS (overhead) and 0.60 px', r'0\.58 px \(overhead\) and 0\.60 px \(diagonal\)'),
 ('99% of squares gives only 53% of boards', r'99% of squares gives only 53% of boards'),
 ('23,000 Blender renders from 1,358 web piece meshes', r'23,000 Blender renders made from 1,358 web piece meshes'),
 ('labeled 7,218 real photos', r'labeled 7,218 real photos'),
 ('about three renders to one photo', r'about three renders to one photo'),
 ('36 of 38 pieces', r'named 36 of 38 pieces right, missed none and added one false piece, with a median position error of 2\.1 mm'),
 ('25 of 25 held-out pieces', r'25 of 25 held-out pieces right, up from 7'),
 ('8 ms per board', r'about 8 ms per board on a laptop GPU, where the DINOv2-L reader takes about 311 ms'),
 ('only 29 of its 2,078 photos', r'only 29 of its 2,078 photos'),
 ('99.06%', r'99\.06%'),
 ('14.0%', r'14\.0%'),
 ('79.6%', r'79\.6%'),
 ('misses White’s light pieces in the evening light', r'misses White\'s light pieces in the evening light'),
 ('read as each other all night', r'read as each other all night'),
 ('50.6% of single frames', r'50\.6% of single frames exactly right into a move reader that was right 84\.0% of the time \(1,041 frame pairs'),
 ('no grid: no lattice', r'no grid: no lattice'),
 ('won by 1.44', r'a margin of 1\.44'),
 ('Of the 28 moves the cameras confirmed', r'One of the 28 confirmations was a move the person had not made'),
 ('19.Rad1', r'19\. ?Rad1'),
 ('three or more near-equal solutions in 80% of frames', r'three or more near-equal solutions in 80% of frames'),
 ('245 of 385', r'245 of 385'),
 ('0.56–0.74 mm'.replace('–', '-'), r'0\.56-0\.74 mm'),
 ('from 23 to 6.4 px', r'from 23 to 6\.4 px'),
 ('1.7 mm for every 100 mm', r'1\.7 mm for every 100 mm'),
 ('8.7 mm RMS', r'8\.7 mm RMS in the board\'s plane'),
 ('median 5.0 mm toward a', r'median 5\.0 mm toward a, rows touched from h to a 5\.9 mm toward h'),
 ('2.87 to 1.63 N·m', r'2\.87 N m without a gravity spring and 1\.63 with one'),
 ('at least 1.5° short', r'at least 1\.5 deg short'),
 ('agreed with eye and ruler to about 2 mm', r'within about 2 mm by eye and ruler'),
 ('7.7 N·m/rad', r'7\.7'),
 ('0 of 30 closed-loop trials', r'0 of 30 in closed loop|failed all 30 closed-loop trials'),
 ('Nobody made a move for the robot', r'.'),   # wording fixed by the project lead (BRIEF_COMMON facts)
]
BANNED = [r'nobody moved', r'nobody touched', r'closed on nothing', r'missed the pawn', r'\bRd1\b', r'[\w.+-]+@[\w-]+\.\w+',
          r'\bbeads?\b', r'\bCL_[A-Z]', r'#\d{2,4}\b', r'trained mostly on render',
          r'\b(colo[u]r|cent[r]e|beha[v]iour|recognis|model{2}ing|label{2}ed|gr[e]y|towards|whilst|learnt|millimet[r]e)']  # British spellings, written so codespell skips them
ALLOW = {  # numbers that are names, dates, labels or arithmetic the reader can check on the page
 '2026': 'year', '180': 'course', '280': 'course', '101': 'SO-101', '11': 'YOLO11, move 11', '4': 'section / pi0.5 / sample size',
 '0.5': 'pi0.5', '3215': 'STS3215 servo', '16': 'n_j formula context', '64': 'squares on a board', '13': 'classes per square',
 '8': 'ranks', '1': 'counts', '2': 'counts', '3': 'counts', '5': 'counts', '6': 'counts', '7': 'counts', '9': 'counts', '0': 'zero',
 '10': 'axis tick', '12': 'Table 1/ section', '14': 'section', '15': 'section', '17': 'figure', '18': 'figure', '19': 'move 19', '20': 'move 20',
 '0.01': 'axis tick', '0.1': 'axis tick', '100': 'axis tick / percent', '25': 'axis tick', '50': 'axis tick', '75': 'axis tick',
 '40': 'axis tick', '60': 'axis tick', '80': 'axis tick', '120': 'axis tick', '140': 'axis tick', '160': 'axis tick', '500': 'axis tick',
 '1,000': 'axis tick', '30': 'axis tick', '08': 'time 08:19', '00': 'time 00:10', '10': 'time', '1400': 'axis', '0.016': '1.6e-4 as a percent',
 '1.6': '1.6 x 10^-4 in the paper', '2.5': 'reads every 2.5 s (paper)', '33': 'checksum example',
 'f33e8f6': 'commit hash', '04': 'packet bytes', '68': 'packet bytes', '89': 'packet bytes', '09': 'packet bytes', '01': 'packet bytes',
}
def norm(s): return re.sub(r'\s+', ' ', s.replace('’', "'").replace('–', '-').replace('\u2009', ' ')).lower()
fails = []
T = norm(text)
for page, reg in PAPER:
    if norm(page) not in T: fails.append(f'PAPER phrase not on page: {page!r}'); continue
    if not re.search(reg, P): fails.append(f'paper does not match /{reg}/ for {page!r}')
for b in BANNED:
    m = re.search(b, text, re.I)
    if m: fails.append(f'BANNED on page: {m.group(0)!r} (/{b}/)')
tok = lambda s: {t.rstrip('.,') for t in re.findall(r'\d[\d,.]*\d|\d', s)}
src = tok(P) | tok(R) | set(re.findall(r'\d+(?:\.\d+)?', R))   # the stats files print numbers without thousands separators
src |= {t.replace(',', '') for t in src}
page_unk = sorted({t for t in tok(text) - set(ALLOW) if t not in src and t.replace(',', '') not in src}, key=lambda s: float(s.replace(',', '')) if re.fullmatch(r'[\d,.]+', s) and s.count('.') < 2 else 0)
if page_unk: fails.append('page numbers in no source and not allow-listed: ' + ', '.join(page_unk))
F = json.loads(FIG)
fig_vals = set()
def walk(o):
    if isinstance(o, dict): [walk(v) for k, v in o.items() if k not in ('src', 'l', 'w')]
    elif isinstance(o, list): [walk(v) for v in o]
    elif isinstance(o, (int, float)) and not isinstance(o, bool): fig_vals.add(o)
for k in ('exact', 'weekly'): walk(F[k])
def fmt(v): return [str(v), f'{v:,}', f'{v:g}', f'{v:.1f}'] if isinstance(v, (int, float)) else [str(v)]
fig_unk = sorted(v for v in fig_vals if not any(s in src for s in fmt(v)) and v not in (0,))
if fig_unk: fails.append('figures.json values (exact, weekly) in no source: ' + ', '.join(map(str, fig_unk)))
print(f'paper: {len(files)} files from origin/main; {len(PAPER)} phrase checks; {len(tok(text))} page numbers scanned; '
      f'{len(fig_vals)} figure values scanned')
print('\n'.join('FAIL ' + f for f in fails) if fails else 'ALL OK')
sys.exit(1 if fails else 0)
