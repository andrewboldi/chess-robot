# Repository statistics for flhkl1/chess-bot: method and caveats

Repo: https://github.com/flhkl1/chess-bot (public, default branch `main`).
Numbers are in `repo_stats.json` (each has a `how` string), produced by `repo_stats.py`.
`repo_organization.md` is the folder map; `commits_per_week.csv` feeds the weekly chart.

Rerun: `python3 repo_stats.py` (needs `gh` signed in, `git`, `/usr/bin/cloc`, `bd`). It uses `--offline` to reuse the
cached GraphQL dumps in `cache/` and `--keep` to keep the extracted code tree in `extract/` (otherwise deleted at the end).
The snapshot in the JSON is main at the commit named in `main_head_sha`; PR, issue, and run counts keep growing.

## Method

- **Clone.** Lean blob-less clone (`git clone --filter=blob:none --no-checkout`); only refs and commits are local.
  `git rev-list --count` gives main's commit count; `git rev-list --count --remotes=origin` gives commits reachable from every
  current remote branch.
- **GitHub API.** GraphQL, 100 items per page, for all PRs, all issues, and main's commit history; REST only for the file tree
  (one call) and Actions `total_count` values.
- **Lines of code.** The file list comes from the Git tree API for main's head. Files with extensions `.py .sh .js .html .css .yml .yaml
  .toml .xml .urdf .md` outside the excluded folders are fetched as blobs and counted with cloc (`--by-file`, uniqueness check off, so
  copies count). The extracted tree lives under this folder (never /tmp) and is deleted after the run.
- **Contributors.** Distinct GitHub logins among PR authors and main-commit authors. Only counts are stored.
- **Beads.** `bd --readonly --sandbox list --all --limit 0 --json` in a local checkout that has `.beads`. Nothing was created or changed.

## What is excluded from the line counts, and why

- Folders `dataset/` (17k labeled JPG), `runs/` and `dec10_games/` (real-robot logs, frames, videos), `results/` (pickles, plots,
  generated HTML reports), `out/`, `weights/`, `.beads/` (tracker export). They are data or generated output, not source.
- `RESULTS.md` (298 KB), a generated experiment log, not hand-written prose.
- By extension: images, meshes and CAD (STL, 3MF, STEP, GLB, PLY), models and arrays (PT, PKL, NPZ), JSON, JSONL, CSV and log data,
  PDFs, video, bytecode, and the six `.ipynb` notebooks (their outputs would inflate counts).
- Vendored or third-party code: none found on main (no `vendor`, `third_party`, `node_modules`, or minified files). The Kripner
  VLA code the policy scripts call is a separate checkout, not in the repo.
- The counted total includes Markdown (about 10.4k code lines), so the JSON gives both; `code_excluding_markdown` is the
  source-only figure. cloc counts every non-blank, non-comment line of Markdown as "code".
- `night_1208/` is a snapshot containing copies of other folders: 60 files with 8,412 code lines are byte-identical copies of files
  elsewhere (`loc.exact_duplicate_files`), and more are near-copies. The totals include them; `code_lines_without_exact_duplicates`
  removes the exact ones.

## Caveats

- **Commits on main.** 2,791 commits are reachable from main, 644 of them merge commits, so 2,147 are authored commits.
  Main's own first-parent history has only 256 steps: 189 branch merges and 67 commits made directly on main (squash merges
  included). Branches were mostly merged with merge commits, not squashed, so their individual commits are on main. Some of
  the 313 merged PRs were merged into other PR branches (stacked PRs) rather than into main. The weekly peak (week of Nov 16,
  1,386 commits, as in commits_per_week.csv) counts commits authored that week that are now on main, most of which arrived through merges.
- **Two PR commit figures.** The sum of per-PR commit counts (5,908 over all 389 PRs, open, merged, and closed) counts commits that
  were rebased, squashed, or never merged, and commits can appear in more than one PR. It is not comparable to the main count.
- **Changes.** Do not sum per-commit additions over every commit on main: each merge commit's diff re-counts its branch
  (that sum, 15.95M, is kept in the JSON only as a warning). Counted once, main received +3.25M/-43k lines in 256 first-parent
  steps; its 2,147 authored commits add +3.35M/-84k. Merged PRs add +5.07M/-72k (PRs into other branches included). All of
  these include text data files (JSON, CSV, logs), so they are not code size; quote cloc's line counts for that.
  `git log --shortstat` was not run: it needs every blob, and the repo's 4 GB of blobs do not fit on this machine's disk. The main
  figures use GitHub's per-commit `additions`, `deletions`, and `changedFilesIfAvailable` (diff against the first parent), which are
  the same quantities. `changedFiles` sums count a file once per PR or commit that touched it, so they are not distinct files.
- **Branches.** 61 current remote branches; 377 distinct PR head-branch names (includes branches that were deleted after merging).
- **Draft.** 34 of the 46 open PRs are drafts; 64 PRs are drafts in any state (the flag stays on closed drafts).
- **Issues.** The 242 issues exclude PRs (GitHub numbers them in one shared sequence). Both teams' agents open and close issues,
  so counts reflect agent activity as much as human activity.
- **Beads.** 747 beads, 437 closed. `bd stats` shows 5 blocked; listing by status shows 38 `blocked` and 18 `deferred`, so state
  which definition you use. The number is a local tracker snapshot and is not in the GitHub repo, apart from the `.beads` export.
- **Contributors.** 5 distinct GitHub accounts (4 PR authors, 4 main-commit authors). Commits whose author is not linked to an
  account (2 distinct names) are counted separately and not as accounts. Co-Authored-By trailers are ignored.
- **Actions runs.** 3,797 total, of which 2,096 are the `beads` workflow, a lightweight PR check. Eight workflow definitions have runs
  but only six workflow files exist on main now (`profile-temp` and `run` are not on main now).
- **Test functions.** Counted by regex `def test_` at line start (including methods), so parametrized tests count once and
  helper functions named `test_*` count too. Test files by folder are in the JSON.
- **Repo size.** `diskUsage` is GitHub's packed size of all history (about 4.1 GB); the main tree is 5.0 GB uncompressed across
  25,311 files, 2.8 GB of it under `dataset/`.
- **Time span.** First commit 2026-11-06 20:03 PST, last 2026-12-14 19:43 PST on main, 38.0 days. Weeks in the CSV start on Monday
  in Pacific time; the first and last rows are partial weeks. Commits are counted by committer date.
