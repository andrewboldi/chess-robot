#!/usr/bin/env python3
"""Check every number on the page against the facts ledger (deck/facts.tex) and the paper (paper/main.tex + paper/appendix/*.tex).
1. CLAIMS: page text must contain `page`; facts.tex must have a line with all `facts` regexes AND the status word.
2. PAPER: page text must contain `page`; the paper's text (LaTeX lightly stripped) must match the regex.
   The paper is the source of truth for the story and the Dec 10 numbers (revision of 2026-12-14).
3. SCAN: every numeric token in the visible page text, and in the chart data of budget.js, must occur as a token
   in facts.tex or the paper, or be in ALLOW (with a reason).
4. BANNED: phrases that overclaim or leak internals must not be on the page.
Usage: check_facts.py [facts.tex] [main.tex]   (exit 1 on any failure)"""
import re, sys, html, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
facts_p = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else root.parent / 'chess_robot_presentation/deck/facts.tex')
paper_p = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else root.parent / 'paper/main.tex')
facts = [l for l in facts_p.read_text().splitlines() if l.startswith('%')]
P = paper_p.read_text() + '\n' + '\n'.join(f.read_text() for f in sorted((paper_p.parent / 'appendix').glob('*.tex')))  # appendix chapters split out on 2026-12-14
P = re.sub(r'(?m)^%.*$', ' ', P)
for a, b in [('{,}', ','), ('\\,', ' '), ('~', ' '), ('$', ''), ('---', '-'), ('--', '-'), ('\\ldots', '...'), ('\\times', 'x'), ('^\\circ', ' deg'), ('\\%', '%'), ('\\#', '#')]:
    P = P.replace(a, b)
P = re.sub(r'\\(?:real|simu|design)\{\}', ' ', P)
P = re.sub(r'\\(?:emph|textbf|texttt|cref|Cref|cite|label)\{([^}]*)\}', r' \1 ', P)
P = re.sub(r'\s+', ' ', P)
raw = (root / 'index.html').read_text()
raw = re.sub(r'<!--.*?-->|<script.*?</script>|<style.*?</style>', ' ', raw, flags=re.S)
text = html.unescape(re.sub(r'<[^>]+>', ' ', raw)).replace('\u2011', '-').replace('\u2013', '-').replace('\u2212', '-').replace('\xa0', ' ').replace('\u2026', '...')
text = re.sub(r'\s+', ' ', text)
# (page substring, [regexes that must all match one facts line], status regex that line must contain)
CLAIMS = [
 ('6.0 mm', [r'^% 6\.0 ', r'min 1\.1, max 21\.9'], r'real'),
 ('25 of 31', [r'^% 25 ', r'within 10 mm'], r'real'),
 ('37 / 50', [r'^% 37 ', r'held'], r'real'),
 ('80 s', [r'^% 80 ', r'median s per arm move'], r'real'),
 ('6.1 mm', [r'^% 27 ', r'6\.1 mm'], r'real'),
 ('Stockfish at Elo 1500', [r'^% 1500 '], r'real'),
 ('16 of 18', [r'^% 16 ', r'of 18 held'], r'sim'),
 ('13 of 18', [r'^% 13 ', r'of 18 held, open loop'], r'sim'),
 ('0.7 mm vs 5.0 mm', [r'^% 0\.7 ', r'closed loop'], r'sim'),
 ('3-5 MPa', [r'^% 3 5 45 ', r'MPa'], r'analysis'),
 ('99.1%', [r'^% 99\.1 '], r'real data'),
 ('14.0%', [r'^% 14\.0 '], r'real data'),
 ('97% of pieces', [r'^% 97 '], r'real'),
 ('33% before)', [r'^% 33 '], r'real'),
 ('24 of 64', [r'^% 24 26 '], r'sim'),
 ('+140 mm', [r'^% 140 150 '], r'design'),
 ('+150 mm', [r'^% 140 150 '], r'design'),
 ('Printed Dec 2-3', [r'^% 2 3 +\| built'], r'real'),
 ('260 mm', [r'^% 260 '], r'real\+sim'),
 ('below about -20', [r'^% 20 '], r'real'),
 ('20-50 mm at the gripper', [r'^% 2 6 20 50 '], r'real'),
 ('100× stiffer', [r'^% 100 '], r'real vs sim'),
 ('42 mm', [r'^% 42 ', r'square size'], r'real'),
 ('57 mm', [r'^% 57 '], r'.'),
]
# (page substring, regex that must match the paper's text). Every Dec 10 and story claim traces here.
PAPER = [
 ('won the first by checkmate', r'won the first by checkmate'),
 ('two games against a person', r'two games against a person'),
 ('1 of 2', r'played two games against a person and won the first'),
 ('checkmate on Black\'s 11th move', r"11\.\.\. ?Qxh2#: Black's 11th move"),
 ('30 of 32', r'30 of the 32 moves its engine chose'),
 ('All 30 of the arm\'s moves were made by the arm', r'the wrist loop made every arm move'),
 ('nobody moved a piece for the robot', r'nobody moved a piece for the robot'),
 ('17 launches for two games', r'17 launches'),
 ('17 program launches', r'over 17 program launches'),
 ('restarted the program from the position on the board', r'Stopped runs were relaunched from the position reached'),
 ('Four of White\'s moves were typed in at a restart', r'Four more were entered in the start position of a relaunch'),
 ('four more were typed in', r'Four more were entered in the start position of a relaunch'),
 ('The mate took four launches', r'the mate took four launches: safety limits refused it three times, and the fourth, with the floors switched off, made it'),
 ('motor-protection guards stayed on', r'The motor-protection guards \(joint limits, stall guard, wrist-roll limit\) stayed on'),
 ('8 of White\'s 35 legal replies', r"8 of White's 35 legal replies would have stopped it"),
 ('left a one-move mate threat unanswered', r'White left a one-move threat unanswered'),
 ('missed the knight on f6 nine times', r'nine missed closes on the f6 knight for 19... ?Bxf6'),
 ('withdrew 19. Nxf6+ and played 19. Rd1', r"White's 19\. Nxf6\+ withdrawn and replaced by 19\. Rd1"),
 ('a height floor refused every path to 20... Bxd1', r'a floor refused every path to 20... ?Bxd1'),
 ('ended the game at move 20', r'The person ended game 2 at move 20'),
 ('28 of the person\'s moves', r"28 of the person's moves"),
 ('agreed with eye and ruler to about 2 mm', r'agreed with eye and ruler to about 2 mm on 6 December but was not checked on 10 December'),
 ('91.6% of 786 manipulations', r'91\.6% of 786 manipulations'),
 ('about $18,000', r'about \\?18,000'),
 ('from 17.5% to 77.5%', r'from 17\.5% to 77\.5%'),
 ('a median 3.2 mm', r'median error of 3\.2 mm'),
 ('a tail to 10 mm', r'5\.8 at the 90th percentile, 10\.0 at most'),
 ('the error reached 50 mm', r'17-50 mm too high'),
 ('about 2-3 mm', r'a grasp tolerates about 2-3 mm'),
 ('off by 3 to 50 mm', r'3 to 50 mm from where the arm\'s own model put it'),
 ('28 of 31 pieces landed away from the robot', r'28 of 31 away from the robot'),
 ('within 1.6 mm of a correction we had set by hand, reversed', r'the mean offset lies within 1\.6 mm of its exact reverse'),
 ('the median error is 3.7 mm', r'about which the median error is 3\.7 mm'),
 ('2.87 to 1.63 N·m', r'from 2\.87 to 1\.63 N m, against the servo\'s 2\.94 N m stall'),
 ('squares up to about 30 mm', r'only on squares up to about 30 mm'),
 ('at least 1.5° short', r'at least 1\.5 deg short'),
 ('up to twice', r'up to twice'),
 ('one second per move', r'1 s per move'),
 ('0 stops came from choosing a move', r'Choosing a move & 0'),
 ('7,221 more real images', r'7,221 further real images'),
 ('79% success on moved boards, against 0%', r'kept 79% success on moved boards, against 0% from the nominal pose'),
 ('87% on offline checks', r'87% offline stage accuracy'),
 ('0 of 30', r'completed 0 of 30 closed-loop trials \(a scripted expert: 8 of 8\)'),
 ('success reached only 22% after 165,000 training updates', r'316 demonstrations reach 22% only after 165k updates, against our 6,400'),
 ('even with 10,000 demonstrations', r'even with 10,000 demonstrations'),
 ('21 mm registration error', r'measured a 21 mm registration error'),
 ('27 mm squares', r'27\.25 mm squares'),
 ('13 mm off its square\'s center missed', r'a blind pick of a bishop 13 mm off its square\'s cent(re|er) missed'),
 ('from about 7 to 2 mm', r'from about 7 to 2 mm'),
 ('14 of 14 grasps held', r'14 of 14 grasps held'),
 ('reached move 14', r'first game to move 14'),
 ('missed the king in 4 of 4', r'missed the king in 4 of 4 grasps'),
 ('eight boards at once', r'carries one arm past eight boards'),
 ('never built or run', r'design only, never built or run'),
 ('135 looks', r'over 135 looks'),
 ('08:19 PST', r'.'),  # time from the logged run id 20261210_081914 (motion.json); not in the paper
]
BANNED = ['#610', '0 by hand', 'pull request', 'run 2026', 'CL_', '1,000-game', 'checkmated its human opponent', 'world\'s strongest']
ALLOW = {  # numeric tokens that are not measurements
 '2026': 'year', '180': 'course', '280': 'course', '280a': 'course', '101': 'SO-101 model name', '0.5': 'pi0.5 name',
 '11': 'YOLO11 / move number', '19': 'move number 19 / 08:19', '20': 'move number', '08': 'time 08:19', '06': 'time 06:30',
 '09': 'time 09:49', '49': 'time 09:49', '30': 'time 06:30', '01': 'step number', '02': 'step', '03': 'step', '04': 'step', '05': 'step',
 '165,000': 'the paper writes 165k updates', '1': 'counts', '2': 'counts', '0': 'zero', '35': 'reach-grid size (facts: 35 45 50 57)', '45': 'reach-grid size', '50': 'reach-grid size',
}
def on_page(s): return s.lower() in text.lower()
fails = []
for page, regs, status in CLAIMS:
    if not on_page(page): fails.append(f'CLAIM text not on page: {page!r}'); continue
    ok = any(all(re.search(r, l) for r in regs) and re.search(status, l) for l in facts)
    print(('ok   facts ' if ok else 'FAIL facts ') + page)
    if not ok: fails.append(f'no facts line {regs} with status /{status}/ for {page!r}')
for page, reg in PAPER:
    if not on_page(page): fails.append(f'PAPER claim text not on page: {page!r}'); continue
    ok = re.search(reg, P) is not None
    print(('ok   paper ' if ok else 'FAIL paper ') + page)
    if not ok: fails.append(f'paper does not match /{reg}/ for {page!r}')
for b in BANNED:
    if b.lower() in text.lower(): fails.append(f'BANNED phrase on page: {b!r}')
src_tok = set(re.findall(r'\d[\d,.]*\d|\d', ' '.join(facts) + ' ' + P))
src_tok |= {t.rstrip('.,') for t in src_tok}
js = (root / 'budget.js').read_text()
chart = js[js.index('const groups'):js.index('const el =')]
chart_nums = re.findall(r'(?<![\w.#])\d+(?:\.\d+)?(?![\w])', re.sub(r"'[^']*'", ' ', chart))
unk = sorted({t.rstrip('.,') for t in re.findall(r'\d[\d,.]*\d|\d', text)} - set(ALLOW) - src_tok)
if unk: fails.append('page numbers not in facts.tex or the paper, and not allow-listed: ' + ', '.join(unk))
cunk = sorted(set(chart_nums) - src_tok)
if cunk: fails.append('chart numbers in budget.js not in the paper: ' + ', '.join(cunk))
print(f'scanned {len(set(re.findall(r"\d[\d,.]*\d|\d", text)))} page tokens, {len(set(chart_nums))} chart values')
print('\n'.join('FAIL ' + f for f in fails) if fails else 'ALL OK')
sys.exit(1 if fails else 0)
