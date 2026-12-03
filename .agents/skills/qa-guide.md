---
name: qa-guide
description: How to QA a Pawnstorm pull request in a real browser
triggers:
  - /qa-changes
---

# QA guide for Pawnstorm

## Setup

1. `npm ci`
2. `npm run build && npm run preview -- --port 4173 --strictPort`
3. Open http://localhost:4173/pawnstorm/

Test the production build, not the dev server.

## Every pull request

- The page loads with no errors in the browser console.
- Check at desktop (1280×800) and phone (390×844) sizes: no sideways scrolling, the whole board
  visible.
- Go through each acceptance criterion in the linked issue as a player would. In the report, quote
  each criterion with PASS or FAIL and its evidence: the exact steps and what you saw. Take
  screenshots and look at them yourself, then describe them; GitHub's API cannot attach images.
- Regression: the board still shows the correct position, and features already on the live site
  (https://pawn-storm.github.io/pawnstorm/) still work.
- A criterion that cites an `npm run measure:*` command is verified by running that command
  against the preview build (`http://localhost:4173/pawnstorm/`); put its numbers in the report.

## Test hooks

- Squares: `[data-square="e2"]`. Pieces: `[data-piece="wP"]`.
- Elements with `data-testid` attributes, listed in the pull request when new ones are added.
- `?engine=test` makes the engine reply quickly and repeatably; `data-testid="engine-status"`
  shows its state; `window.pawnstormEngine.getBestMove(fen)` asks for a move.

## Verdict

PASS only when every acceptance criterion passes at both sizes. Otherwise FAIL, or PARTIAL when
something could not be tested, naming each criterion that failed or was not tested and why.
