# How the chess-bot repository is organized

Repository: https://github.com/flhkl1/chess-bot (public, default branch `main`).
Snapshot: main at commit `f33e8f643e`, 2026-12-15 00:09 PST. Every line count below is cloc "code" lines
(blank lines and comments excluded) over hand-written source and documentation files only, as defined in `README.md`
and reproduced by `repo_stats.py` (key `loc.by_top_folder` and `loc.by_second_level_folder` in `repo_stats.json`).
Folders that hold data rather than code show their file count and size instead, because their code is zero by construction.

The project: an SO-101 robot arm that plays physical chess. A camera reads the board, a Stockfish engine picks the
move, and an inverse-kinematics (IK) planner checked against a MuJoCo physics model moves the piece. Almost all
code is Python. Total counted: 165,590 code lines in 1,821 files (157,178 without exact duplicate files).

## Top-level folders on main

| Folder | What it holds | Code lines (files) | System part |
|---|---|---|---|
| `src/` | The original package tree: board and piece recognition, the SO-101 robot model and calibration, the wrist closed loop, the pi0.5 VLA pipeline, game loop. Also 165 STL and 7 PLY meshes (not counted). | 65,482 (719) | perception, robot model, VLA (mixed, see below) |
| `ik_chess/` | The IK-only chess player: planner, MuJoCo scene, arbiter for the FIDE rules, real-arm runner, property tests, and 3D viewer. No learned policy. | 55,232 (576) | kinematics and planning, simulation, real-robot driver |
| `night_1208/` | Snapshot of the Dec 8 evening game against Stockfish on the real long arm: a copy of the closed-loop code ("yuan_closed_loop"), the remote control web panel, logs, and incident reports. | 16,079 (92) | real-robot game runner, closed-loop perception |
| `hardware/` | The print kit for the long arm (STL, 3MF, STEP, manuals, build scripts) and the "simul" rail design (conduit rail, trucks, manual builder scripts). 238.6 MB of CAD and images, small script/Markdown part. | 8,077 (138) | hardware print kit, rail design |
| `docs/` | Design notes and reports: calibration, board surface, FIDE compliance, anti-tip analysis, the agent channel with the other team, the rail build guide (`docs/simul_rail/`). | 5,740 (63) | docs |
| `tools/` | Developer tools: a 3D trace viewer, the rail render pipeline, the label UI for annotating uncertain squares, local CI helpers. | 3,917 (28) | tooling (visualization, labeling, CI) |
| `tests/` | 53 pytest files for the `src/` code (board geometry, carriage driver, commands, ACT grasp, CI budgets, Colab guard). | 3,432 (53) | tests |
| `scripts/` | Run scripts for the long arm (`long_arm/`) and the Nov 21 stock-arm rig (`nov21/`). | 2,913 (48) | real-robot driver and operations |
| `calib/` | Committed calibration files (camera intrinsics, board model, hand-eye samples, LeRobot motor calibration) and the scripts that produced them (`main42/`). 110.9 MB, mostly PNG and JPG. | 1,927 (69) | calibration |
| `.github/` | GitHub Actions workflows: `tests.yml` (merge gate), `ci-run.yml`, `heavy.yml`, `slow.yml`, `jitter.yml`, `beads.yml`. | 787 (8) | CI |
| (root files) | `README.md`, `CONTRIBUTING.md`, `AGENTS.md`, `CLAUDE.md`, `PLAN.md`, `IDEAS.md`, `RESULTS.md` (excluded, generated log), `pyproject.toml`, `conftest.py`. | 673 (8) | docs, project configuration |
| `ci/` | Test-tier machinery for issue #167: fast, slow, and heavy tiers, runtime and memory budgets, determinism (jitter) report, per-file test lists. | 670 (7) | CI |
| `subprojects/` | Specification pages for planned or superseded subprojects: IK teaches the VLA, knocked-piece recovery, piece recognition. Markdown only. | 546 (6) | docs, VLA experiments |
| `setup/` | Shell environment files for Linux, Mac, and the long-arm guard; wheel and torch download helpers. | 115 (6) | environment setup |
| `dataset/` | Piece-recognition image dataset: 17,091 JPG plus manifests and a data card. 17,133 files, 2,847 MB. | data (excluded) | perception data |
| `runs/` | Logs, frames, and videos from real-robot runs. 2,793 files, 873.7 MB. | data (excluded) | real-robot evidence |
| `results/` | Experiment outputs: IK evaluation pickles and logs, perception reports, structural analysis, print-kit checks. 1,698 files, 835.1 MB. | data (excluded) | simulation and perception results |
| `dec10_games/` | Game logs from the Dec 10 real-robot session (JSONL traces). 174 files, 25.7 MB. | data (excluded) | real-robot evidence |
| `out/` | A few generated output images. 7 files, 1.1 MB. | data (excluded) | misc |
| `weights/` | Pointers to model weights (three text files; weights themselves live elsewhere). | data (excluded) | perception, VLA |
| `.beads/` | Export of the team's `bd` issue tracker (JSON). | data (excluded) | project tracking |
| `teleop_long_clips.jsonl` | A 2 MB log of joint-limit clamping events (requested vs. sent angle) from long-arm teleoperation (single file at root). | data (excluded) | real-robot evidence |

## Important second-level folders

### `src/` (65,482 code lines)

| Folder | What it holds | Code lines (files) | System part |
|---|---|---|---|
| `src/pieces/` | Per-square piece recognition: board corners and homography, ViT classifier, legal-move reader (`rules/`), wrist probe, harvest of labeled frames, `reader2/` (the walk-up reader, measured at about 10% piece-type error on real photos, not wired into the robot runner). | 26,106 (392) | perception and vision |
| `src/robot/` | SO-101 models (URDF/MJCF for stock and long variants in `arms/`), board geometry from two calibrated cameras, ChArUco calibration, scene metrology, carriage and motor drivers, policy runner. 23.7 MB of meshes. | 21,393 (194) | kinematics, calibration, real-robot driver |
| `src/closed_loop/` | Wrist-camera closed loop: the wrist camera measures where the gripper is over the board and corrects the arm by millimeters on the way down. First real-arm runs on 2026-12-06 (4 of 17 attempts were complete pick-and-places, per its README). | 9,059 (39) | closed-loop control, calibration |
| `src/policy/` | pi0.5 VLA pipeline: scripted-expert demos, training notebooks for Colab, evaluation, ACT grasp. Runs Kripner's scripts from a third-party checkout. | 2,718 (29) | VLA experiments |
| `src/board/` | Board corner detection and lattice refinement, with evaluation scripts. | 2,545 (24) | perception and vision |
| `src/ikteach/` | Converts IK-player games into LeRobot datasets ("IK teaches the VLA", issue #91). | 1,557 (25) | VLA experiments |
| `src/data/`, `src/game/`, `src/sim/`, `src/views/`, `src/classifier/`, `src/eval/` | Dataset loaders, the human-vs-Stockfish game script (`play_chess.py`), moved-board simulation, novel-view generation for data, early classifier training, a king-move check. | 717, 179, 444, 385, 311, 68 | mixed: data, game, simulation |

### `ik_chess/` (55,232 code lines)

| Folder | What it holds | Code lines (files) | System part |
|---|---|---|---|
| `ik_chess/real/` | The real-arm player: commands (selfcheck, plan, move, game, touch), board reader, hand-eye calibration fit, bus stress test. Default is a dry run; hardware moves need an explicit confirm. | 17,045 (132) | real-robot driver and game runner |
| `ik_chess/scripts/` | Experiment and analysis scripts for the planner (reach, piece sets, capture stats, board tables). | 15,062 (226) | kinematics and planning, evaluation |
| `ik_chess/ik_chess/` | The core package: `motion.py`, IK (`ik_closed.py`, `ik_numba.py`), `scene.py` (MuJoCo scene), `arbiter.py` (FIDE rules), `player.py`, `reach.py`, `motion_cache.py`, grasp and placement logic. | 13,431 (79) | kinematics and planning, simulation |
| `ik_chess/tests/` | 124 test files for the planner, scene, arbiter, and geometry. | 7,553 (124) | tests |
| `ik_chess/simtest/`, `ik_chess/viewer/`, `ik_chess/docs/` | Property-test harness with random legal positions, a browser viewer, and the status report plus real-robot procedure. | 697, 947, 426 | simulation, docs |

### `hardware/`, `calib/`, `night_1208/`, `tools/`, `scripts/`

| Folder | What it holds | Code lines (files) | System part |
|---|---|---|---|
| `hardware/so101_long_print/` | The long SO-101 print kit (upper arm +140 mm, forearm +150 mm): STL, 3MF, STEP, assembly manual, BOM, print settings, fingertips, leader notes. 208.7 MB. README says the kit is not yet certified print-ready (tracked in issue #138). | 5,226 (99) | hardware print kit |
| `hardware/simul_rail/` | The "simul" rail: a conduit rail with 608-bearing trucks that carries the robot along a 4x8 table; model, parts builder, and a LEGO-style picture manual generator. 29.9 MB. | 2,851 (39) | rail design |
| `docs/simul_rail/` | Written build guide for the rail (72 files, 0.9 MB, mostly JSON manifests). | in `docs/` | rail design, docs |
| `calib/main42/` | Calibration scripts and captures for the 42 mm board rig: side-camera calibration, teach, height tests. 42.4 MB. | 1,919 (68) | calibration |
| `calib/wrist_handeye_auto*`, `calib/lerobot/` | Hand-eye capture images (66 MB) and the committed LeRobot motor calibrations the team shares. | 8 | calibration |
| `night_1208/yuan_closed_loop_src/` | Copy of the closed-loop code (board, closed_loop, perception) as run in the Dec 8 game. | 10,661 (51) | closed-loop perception and control |
| `night_1208/remote_panel/` | Web panel (Firebase Auth and Firestore, outbound-only agent) to start, watch, and stop the robot remotely. | 4,009 (13) | real-robot driver, operations |
| `night_1208/docs/`, `night_1208/logs/` | Incident and timing reports for the game, plus 322 log files. | 150 | real-robot evidence |
| `tools/viewer3d/`, `tools/simul_render/` | Three.js trace viewer and Blender/MuJoCo rail render pipeline. | 1,513, 1,495 | simulation, rail design |
| `tools/label_ui/` | Local labeling UI for uncertain squares (stdlib server, no network). | 527 | perception data |
| `scripts/long_arm/`, `scripts/nov21/` | Run scripts for the long arm and for the Nov 21 stock-arm rig. | 1,769, 1,107 | real-robot operations |

## Caveats on this map

- `night_1208/` is a snapshot, so part of its code duplicates other folders: 60 files (8,412 code lines) are
  byte-identical copies of files at other paths, and more are near-copies. The 157,178 figure removes only exact copies.
- Part labels follow the READMEs and file contents read for this map; folders that mix several concerns (`src/`, `ik_chess/scripts/`) are labeled by their dominant content.
- The `docs/` folder and `ik_chess/docs/` hold reports whose status lines are dated (mostly 2026-11 to 2026-12), so read their dates before quoting their claims.
