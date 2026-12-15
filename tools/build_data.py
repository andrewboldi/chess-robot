#!/usr/bin/env python3
"""Build data/dec10.json for the site's game, placement and timing figures from the 10 December run logs.

Source: chess-bot pull request #620, dec10_games/logs/out/game1210?.log (the closed-loop runner's console logs).
Usage: build_data.py [path/to/dec10_games/logs/out]
Counting rules follow the paper's appendix "The 10 December games in detail":
  arm moves  = "PLY n SAN: loop in N s" lines (30)
  closes     = "grasp check:" lines (50: 37 held, 13 missed)
  placements = "hop A -> B (p): done in N s; seen [x, y] mm" lines (31)
The game records are copied from the same appendix (python-chess replay of every run's start position and moves).
"""
import json, re, sys, pathlib, statistics as st, math

LOGS = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else
                    pathlib.Path.home() / '.cache/claude-scratch/main/appx/repo/dec10_games/logs/out')
OUT = pathlib.Path(__file__).resolve().parent.parent / 'data' / 'dec10.json'

# Run start times (PST) and how each launch ended (paper, app:dec10 "Runs"; dec10_games/README.md).
RUNS = {
 'b': ('07:16', 1, 'Ended while leaving home; nothing moved.'),
 'c': ('07:33', 1, 'Stopped by the person.'),
 'd': ('07:37', 1, 'Stopped by the person.'),
 'e': ('07:48', 1, 'No recorded reason (killed or relaunched).'),
 'f': ('07:54', 1, 'No recorded reason (killed or relaunched).'),
 'g': ('07:57', 1, 'Qxh2# refused by the loop’s floor (board top + 4 mm on every step).'),
 'h': ('08:12', 1, 'Qxh2# stopped at the 4 mm floor on targets (target 2.4 mm above the board).'),
 'i': ('08:15', 1, 'Qxh2# stopped at the 50 mm cap on the declared offset.'),
 'j': ('08:19', 1, 'Checkmate, 11...Qxh2#.'),
 'k': ('08:43', 2, 'Stopped by the person.'),
 'l': ('08:56', 2, 'Rb8: no piece seen from the hover.'),
 'm': ('09:05', 2, 'Rb8: no piece seen from the hover.'),
 'n': ('09:09', 2, 'No recorded reason (killed or relaunched).'),
 'o': ('09:22', 2, 'Bxf6, the reply to a misread move, failed the grasp check nine times.'),
 'p': ('09:42', 2, 'Stopped by the person.'),
 'q': ('09:47', 2, 'Bxd1 refused by the runner’s hover floor.'),
 'r': ('09:51', 2, 'Servo bus read error (no status packet); the person ended the game.'),
}

# Full game records (paper, app:dec10 "Full game records"). Black is the arm.
GAME1 = 'Nf3 c5 d4 Nf6 dxc5 Nc6 Bg5 Ne4 Nbd2 Qa5 e3 d5 Bd3 Nxg5 Nxg5 h6 O-O hxg5 Nb3 Qc7 Nd4 Qxh2#'.split()
GAME2 = ('Nf3 c5 c4 Nc6 g3 Nf6 Bg2 Na5 d3 g6 O-O a6 Bg5 d6 Bxf6 exf6 Qa4+ Bd7 Qc2 Bh6 Nc3 Rb8 e4 b6 Nd5 O-O '
         'a3 Bg7 b4 Nb7 d4 Re8 bxc5 bxc5 dxc5 Nxc5 Rad1 Ba4 Qc1 Bxd1').split()
# White moves entered in the start position of a relaunch, not read by the camera (paper, app:dec10).
ENTERED = {(1, 1), (1, 8), (2, 19), (2, 20)}
# People handling the robot's pieces during its turn (BRIEF_COMMON facts, checked frame by frame in the wrist and
# diagonal videos, 2026-12-14). Keyed by (run, Black move SAN as the engine gave it in that run).
HANDS = {
 ('d', 'Qa5'): 'The queen fell over after the arm set it down; a person stood it up on a5. The grasp check had passed.',
 ('i', 'Qxh2#'): 'After a close the grasp check called a miss, the jaws opened and the queen fell; a hand stood it back up. This launch then stopped at the 50 mm offset cap.',
 ('k', 'a6'): 'After a missed close, a hand stood the pawn back up; the retry held.',
 ('n', 'O-O'): 'After missed closes, a hand stood the king (about 485 s) and then the rook (about 564 s) back up; the arm then made both hops.',
 ('o', 'Nxc5'): 'A person took the captured white pawn out of the jaws as the arm carried it off the board.',
 ('g', 'hxg5'): 'As the arm set the captured knight down on the table, a hand pinched a captured piece beside the jaws.',
}
# Which runs' moves the hand in HANDS refers to (kind: 'righted' or 'captured').
HAND_KIND = {('d', 'Qa5'): 'righted', ('i', 'Qxh2#'): 'righted', ('k', 'a6'): 'righted', ('n', 'O-O'): 'righted2',
             ('o', 'Nxc5'): 'captured', ('g', 'hxg5'): 'captured'}

attempts = []   # chronological: one entry per ENGINE plays line
for r in sorted(RUNS):
    f = LOGS / f'game1210{r}.log'
    cur = None
    for line in f.read_text(errors='replace').splitlines():
        m = re.match(r'ENGINE plays (\S+) \((\w+)\)', line)
        if m:
            cur = dict(run=r, san=m.group(1), uci=m.group(2), checks=[], hops=[], loop=None, result=None)
            attempts.append(cur); continue
        if cur is None: continue
        m = re.match(r'grasp check: (held|MISSED): the jaw stopped (?:only )?([\d.]+) deg', line)
        if m:
            cur['checks'].append(dict(held=m.group(1) == 'held', deg=float(m.group(2)))); continue
        m = re.match(r'\s*hop (\w+) -> (\w+) \((\w)\): done in ([\d.]+) s(?:; seen \[(-?[\d.]+), (-?[\d.]+)\] mm)?', line)
        if m:
            h = dict(frm=m.group(1), to=m.group(2), piece=m.group(3), s=float(m.group(4)))
            if m.group(5): h['seen'] = [float(m.group(5)), float(m.group(6))]
            cur['hops'].append(h); continue
        m = re.match(r'PLY \d+ (\S+): loop in ([\d.]+) s', line)
        if m:
            cur['loop'] = float(m.group(2)); cur['result'] = 'made'; continue
        m = re.match(r'PLY \d+ (\S+): (?:hand in|FAILED)', line)
        if m and cur['result'] is None:
            cur['result'] = 'failed'

# Assign attempts to the Black moves of the two games, in order. Run j's log writes Qh2# (run i had already carried
# the h2 pawn to the table); run o's Bxf6 answered the misread 19.Nxf6+ and is not in the game record.
def norm(s): return {'Qh2#': 'Qxh2#'}.get(s, s)
games = []
for g, rec in ((1, GAME1), (2, GAME2)):
    moves = []
    for i, san in enumerate(rec):
        num, white = i // 2 + 1, i % 2 == 0
        mv = dict(n=num, side='w' if white else 'b', san=san)
        if white:
            mv['how'] = 'entered' if (g, num) in ENTERED else 'seen'
        moves.append(mv)
    games.append(dict(game=g, moves=moves))
black = [(gi, mi) for gi, G in enumerate(games) for mi, m in enumerate(G['moves']) if m['side'] == 'b']
bi = 0; phantom = None
for a in attempts:
    if a['run'] == 'b': continue                       # launch b ended before its first move
    gi, mi = black[bi]
    target = games[gi]['moves'][mi]
    if a['run'] == 'o' and a['san'] == 'Bxf6':
        phantom = a; continue
    assert norm(a['san']) == target['san'], (a['run'], a['san'], target['san'])
    target.setdefault('attempts', []).append(a)
    if a['result'] == 'made':
        bi += 1
# the phantom: 19.Nxf6+ (never played) answered by 19...Bxf6 (not made); kept beside move 19 of game 2
games[1]['phantom'] = dict(white='Nxf6+', black='Bxf6', attempt=phantom,
                           note='The person played 19.Rad1. Both board cameras then lost the grid, and on reads that held no pieces the only legal capture, 19.Nxf6+, won by the margin then in use. The engine answered 19...Bxf6; the arm closed nine times on f6 with the knight’s jaw setting. The piece there was Black’s own pawn; the grasp check called all nine closes misses (the jaw stopped 0.3–0.5° short of the knight setting, under the 1.5° it requires), yet the wrist video shows the pawn lifted in the three closes it covers. Run p restarted from the true position after 19.Rad1.')
for G in games:
    for m in G['moves']:
        for a in m.get('attempts', []):
            k = (a['run'], a['san'])
            if k in HANDS: a['hand'] = HANDS[k]; a['hand_kind'] = HAND_KIND[k]

# Positions after every ply (python-chess), for the board in the game figure. Also replays both records legally.
import chess
for G in games:
    b = chess.Board()
    for i, m in enumerate(G['moves']):
        if G['game'] == 2 and m['n'] == 19 and m['side'] == 'w':
            p = b.copy(); mv = p.parse_san('Nxf6+'); G['phantom']['uci_w'] = mv.uci(); p.push(mv)
            G['phantom']['fen_w'] = p.board_fen(); mv = p.parse_san('Bxf6'); G['phantom']['uci_b'] = mv.uci()
            p.push(mv); G['phantom']['fen_b'] = p.board_fen()
        mv = b.parse_san(m['san']); m['uci'] = mv.uci(); b.push(mv); m['fen'] = b.board_fen()
    G['result'] = '0-1, checkmate' if b.is_checkmate() else 'unfinished'

# Summary numbers, recomputed (they must equal the paper's).
made = [a for a in attempts if a['result'] == 'made']
checks = [c for a in attempts for c in a['checks']]
seen = [(a['run'], a['san'], h) for a in attempts for h in a['hops'] if 'seen' in h]
d = [math.hypot(*h['seen']) for _, _, h in seen]
mx = st.mean(h['seen'][0] for *_, h in seen); my = st.mean(h['seen'][1] for *_, h in seen)
summary = dict(arm_moves=len(made), closes=len(checks), held=sum(c['held'] for c in checks), placements=len(seen),
               median_mm=round(st.median(d), 1), min_mm=round(min(d), 1), max_mm=round(max(d), 1),
               within10=sum(x <= 10 for x in d), mean_offset=[round(mx, 1), round(my, 1)],
               median_loop_s=round(st.median(a['loop'] for a in made), 1),
               launches=len(RUNS))
assert summary['arm_moves'] == 30 and summary['closes'] == 50 and summary['held'] == 37 and summary['placements'] == 31, summary
runs = [dict(run=r, start=v[0], game=v[1], end=v[2]) for r, v in sorted(RUNS.items())]
OUT.parent.mkdir(exist_ok=True)
OUT.write_text(json.dumps(dict(source='chess-bot PR #620, dec10_games/logs/out (game1210?.log)', summary=summary,
                               runs=runs, games=games), separators=(',', ':')))
print(json.dumps(summary)); print('wrote', OUT, OUT.stat().st_size, 'bytes')

# ---- data/looks.json: every wrist look with a board field (paper, perception chapter, Figure "wrist looks";
# same rules as figures/src/appendix/perception/wrist_looks.py: track_fallback counts as track, the rare
# "phase" and "few" solvers are left out of the figure but kept here with their own mode).
def square(x, y):
    f, r = math.floor((x + 168) / 42), math.floor((y + 168) / 42)
    return 'abcdefgh'[f] + str(r + 1) if 0 <= f < 8 and 0 <= r < 8 else 'off'

looks = []
for f in sorted(LOGS.glob('game1210*/looks.jsonl')):
    run = f.parent.name[-1]
    for line in open(f):
        d = json.loads(line)
        if 'board' not in d:
            continue
        sq = square(*d['cmd_mm'][:2]) if d.get('cmd_mm') else '?'
        if d['board']:
            mode = 'track' if d.get('mode') == 'track_fallback' else d.get('mode')
            looks.append(dict(r=run, tag=d['tag'], m=mode, n=d['n'], z=round(st.median(c[2] for c in d['cams_mm']), 1),
                              s=d['spread_mm'], px=d.get('rms_px'), sq=sq))
        else:
            looks.append(dict(r=run, tag=d['tag'], m=None, n=len(d['corners_det']),
                              z=round(1000 * d.get('T_cam_fk', d['T_cam_pred'])[2][3], 1), sq=sq))
cnt = {k: sum(1 for x in looks if x['m'] == k) for k in ('lattice', 'track', 'prior', None)}
assert len(looks) == 443 and cnt == {'lattice': 85, 'track': 245, 'prior': 52, None: 58}, (len(looks), cnt)
for k in ('lattice', 'track', 'prior'):
    s = [x for x in looks if x['m'] == k]
    print(k, len(s), 'corners', st.median(x['n'] for x in s), 'height', round(st.median(x['z'] for x in s)),
          'spread', round(st.median(x['s'] for x in s), 2))
LOUT = OUT.parent / 'looks.json'
LOUT.write_text(json.dumps(dict(source='chess-bot PR #620, dec10_games/logs/out/game1210*/looks.jsonl', looks=looks),
                           separators=(',', ':')))
print('wrote', LOUT, LOUT.stat().st_size, 'bytes')
