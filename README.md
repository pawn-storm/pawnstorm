# Pawnstorm

A browser chess game built by AI agents. Phase 1: play against Stockfish running in your browser.
Phase 2: play against other people.

**Play:** https://pawn-storm.github.io/pawnstorm/

## How it's built

This repository is a trial of [OpenHands](https://github.com/OpenHands/OpenHands) agents as a
software factory. A product owner writes stories as GitHub issues. Agents triage them, implement
them, review the pull requests, test the game in a real browser, and merge when every check
passes. Each merge deploys to GitHub Pages.

[AGENTS.md](AGENTS.md) has the commands and rules the agents follow.

## Develop

```sh
npm ci
npm run dev
```

Then open http://localhost:5173/pawnstorm/.

## Licence

GPL-3.0-or-later. Stockfish, the engine, is GPL-licensed.
