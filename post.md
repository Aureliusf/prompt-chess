# Prompt-chess | Productive time in between inference calls

*How a 50-day chess.com streak, terminal obsession, and too much time waiting for AI led to a chess OpenCode plugin*

---

## The Streak

It started innocently enough. A 50-day streak on chess.com doing daily puzzles. Just a way to fill five minutes. Then came the 1-minute blitz games "quick breaks" that turned into "just one more to recover that lost Elo."

My rank? Around 200. Which, if you don't play chess, means I'm enthusiastically mediocre. I blunder queens. I panic in time trouble. I play the King's Gambit because it looks cool and promptly lose because I don't actually know the theory.

But I kept coming back. There's something addictive about chess. The clarity of it, the way it demands complete attention for just a few minutes. It is the perfect antidote to the fractured attention of modern life.

## The Dead Time Problem

Around the same time, I started using AI coding agents more heavily. OpenCode and Claude Code like tools that promise to "just handle it" while you wait. And wait. And wait some more.

You know the rhythm: you write a prompt, hit enter, and... cursor blink. Thirty seconds. A minute. Sometimes three minutes if it's a complex refactor. You check Twitter (bad), scroll Reddit (worse), or stare blankly at the terminal (honest, but boring).

This waiting time for inference is the main time I do 1 minute blitz, but the change is massive. Changing from nice color-coordinated terminal keyboard focused interface to a web based chess site and using the mouse.

I had tried other chess TUIs but combining the new capabilities of the latest models and some time I had, I decided to create my own chess TUI and add it close to opencode so it woould automatically start a 60 second blitz game when waiting for LLM responses.


## Commit 1: The Hack (6ceebb4)

The idea was stupid. I knew it was stupid. That's why I loved it.

What if I could play chess *in the terminal*? Not switching to a browser, not opening an app; just right there, in the same window where I'm already working. A quick blitz game that starts and ends between AI responses.

Instead of opening a new terminal and start coding or prompting away I delegated the whole structure and code to my OpenClaw instance, Paquita.

It did something:

```javascript
// The original index.js - a glorious 400-line wall of code
import React, { useState, useEffect } from 'react';
import { render, Text, Box, useInput } from 'ink';
import { Chess } from 'chess.js';
// ... 380 more lines of game logic, UI, state management, and prayers
```

It was ugly. It had bugs. The Unicode chess pieces didn't align properly on every terminal. But you know what? *It worked.* I could play chess while waiting for AI.

## Commit 2: The Growing Pains (4faa079)

The monolith started fighting back. Every feature I wanted to add; blitz mode, themes, better AI; meant hunting through 400 lines of tightly coupled code. I'd change the timer logic and accidentally break the move validation. I'd add a new theme and break the board rendering.

So I did what agents do best, refactoring. The commit message says it all: "Split monolithic index.js into components"

```bash
git show 4faa079 --stat
 src/
 ├── components/
 │   ├── Board.js        # The 8x8 grid
 │   ├── Piece.js        # Individual squares
 │   ├── StatusBar.js    # Timer, turn indicator
 │   └── AIPlayer.js     # The chess.js engine wrapper
 ├── hooks/
 │   └── useGameState.js # All the chess logic
 └── utils/
     └── themes.js       # Dark, light, classic
```

Twenty-four files changed. Zero new features. Just organization.

## The Polish Phase: Death by a Thousand Papercuts

What followed was a blur of tiny commits that no user will ever notice but that made the difference between "cool hack" and "actual tool I use daily."

**adf1c07**: *"fix: align board by using letter notation instead of unicode pieces"*

Unicode chess pieces look great—♔♕♖♗♘♙—until you realize they have different widths in different terminals. On iTerm, the king is full-width. On VS Code's terminal, it's not. The board looked like a modern art piece.

The fix? Abandon Unicode entirely and use letters (K, Q, R, B, N, P). It hurt my aesthetic soul, but it *worked everywhere.* Sometimes the boring solution is the right solution.

**9c5ebff**: *"feat: add visible cursor and vim motions (hjkl)"*

Originally, you moved the cursor with arrow keys. Fine, right? Except terminal-based tools often swallow or misinterpret arrow key sequences. And vim users instinctively reach for hjkl anyway.

Adding vim motions wasn't hard. It was five lines of code. But it made the tool feel *right.* Like it belonged in the terminal ecosystem, not like a browser game awkwardly shoved into a terminal window.

**43ad386**: *"Touch ups for styling"*

I made some manual changes here tweaking the Chalk color codes, adjusting spacing, making the dark theme actually dark (instead of "slightly less white"), and obsessing over whether the selected square should be cyan or magenta.


## Commit 3: The Ambition (55e91a2)

I had a working chess game that looked okay in the terminal. You could play against the AI. You could set a timer. You could choose themes. It was *fine.*
But it was missing the main use case, I wanted the chess to *appear automatically* when OpenCode was working, and disappear when it was done. Like a helpful ghost that knows when you need a distraction.


The commit: *"Added reproducible OpenCode overlay wizard with OS/Nix path detection and docs cleanup"*

This was the big swing. I built:

1. **A tmux popup controller** (`bin/prompt-chess-overlay`) that watches OpenCode's process state
2. **A setup wizard** (`bin/setup-opencode-overlay`) that detects your OS, finds OpenCode's config directories, and wires everything together
3. **Path detection logic** that works on macOS, Linux, and Nix setups without hardcoding `~/.config` everywhere
4. **Documentation** that explains how it all works

The path detection alone took an entire evening. OpenCode stores its state in different places depending on how you installed it—npm global, local project, nix, Homebrew. Some systems use `XDG_CONFIG_HOME`, others don't. I wanted a one-command setup that *just worked* regardless of your setup.

```javascript
// From tooling/path-detector.js
function findOpenCodeConfig() {
  const candidates = [
    process.env.XDG_CONFIG_HOME && path.join(process.env.XDG_CONFIG_HOME, 'opencode'),
    path.join(os.homedir(), '.config', 'opencode'),
    path.join(os.homedir(), '.opencode'),
    // nix-darwin special case
    process.env.NIX_USER_PROFILE_DIR && path.join(process.env.NIX_USER_PROFILE_DIR, '...'),
  ].filter(Boolean);
  
  return candidates.find(p => fs.existsSync(p));
}
```

Is this overkill for a chess plugin? Absolutely. But there's a principle at stake: if you're going to do something, do it right. I didn't want users (myself included) to have to figure out where their config files lived. I wanted `npm install && ./bin/setup-opencode-overlay` to Just Work™.

## The Final Tweaks: Shipping Is Harder Than Building

The last few commits were about getting it ready for other humans:

**9b2758c**: *"Changed to 1 min Blitz"*

I realized that 5-minute blitz games were too long for AI wait times. Most OpenCode responses finish in 30-90 seconds. A 1-minute blitz game is the perfect length—you can finish most games in the time it takes AI to generate a complex response.

**9ac84bf**: *"Fixed hitted nix commands for first setup, use shell.nix provided"*

The Nix setup was broken for fresh clones. I spent some time debugging why `nix-shell` wasn't finding node_modules, only to realize I was using the wrong Nix commands in the README. Fixed the docs, added a proper `shell.nix`, and verified it worked on a clean machine.

This is the unglamorous reality of shipping: 90% of the work happens after the "it works on my machine" moment.

## What I Learned

### 1. Constraints Breed Creativity

The terminal is objectively a terrible place to play chess. No graphics. Limited color palette. No mouse (well, you *can* use the mouse, but it's awkward). These constraints forced me to focus on what matters: fast gameplay, clear UI, and not getting in the way.

If I'd built this as a web app, I would have added animations. Sound effects. A fancy 3D board. And it would have been worse, because all of that distracts from the core loop: *wait for AI → play chess → get back to work.*

### 2. The Best Tools Solve Problems You Actually Have

I built Prompt Chess because *I wanted it.* Not because I thought it would be popular. Not because I saw a market opportunity. Just because I was tired of waiting for AI and wished I could play chess instead.

This sounds obvious, but it's easy to forget. We get caught up in "what would users want?" and forget that *we are users.* Build things you want to use. At minimum, you'll have one happy user.


### 3. Side Projects Are Permission to Suck

My 200 rank in 1-minute blitz is objectively bad. I've lost games in 8 moves. I've hung my queen on move 6 more times than I can count. But here's the thing: *I don't care.* I'm not trying to become a chess master. I'm just trying to fill dead time with something better than doomscrolling.

Prompt Chess is the same. It's not the best chess interface. It doesn't have the strongest AI. It won't replace Chess.com or Lichess. But it's *mine,* and it solves *my* problem, and that's enough.

Sometimes "good enough" is the goal.

## The Numbers (Because We All Love Numbers)

- **50 days**: My chess.com puzzle streak when I started this
- **~200**: My 1-minute blitz rank (still climbing, still blundering)
- **12 commits**: From "Paquita's attempt" to shipping the overlay
- **~600 lines**: Total JavaScript (not counting dependencies)
- **3 evenings**: From idea to working prototype
- **2 weeks**: From prototype to "I actually use this daily"
- **1**: Number of people who need to find this useful (me)

## What's Next?

Honestly? Probably nothing. Prompt Chess does what I need it to do. I'll fix bugs if they come up, and I might add PGN export so I can analyze my blitz games later. But the core tool is *done.*

And that's okay. Not every side project needs to become a startup. Not every tool needs a roadmap. Sometimes you build something, use it, and move on.


## Try It, Break It, Improve It

If you use OpenCode or any AI coding agent, give Prompt Chess a shot. It's not going to make you a better developer, but it might make your dead time a little more enjoyable.

```bash
git clone https://github.com/Aureliusf/prompt-chess.git
cd prompt-chess
npm install
./bin/setup-opencode-overlay
./bin/opencode-with-chess
```

Or just run it standalone:

```bash
npm install
npm start
```

Find a bug? Open an issue. Want to improve the AI? PRs welcome. Want to tell me my 200 rank is embarrassing? I've heard worse.

---

## Postscript: On Shipping "Stupid" Ideas

There's a voice in my head (maybe yours too) that says: *"This is dumb. Don't waste time on this. Build something serious."*

That voice is wrong. The stupid ideas are the best ones. They're the ones nobody else is building because everyone else is being "serious." They're the ones that solve real problems in unexpected ways. They're the ones that remind us that software can be *fun.*

Prompt Chess is a stupid idea. A chess plugin for an AI coding agent? Really?

Yeah, really. And I love it.

---

*Written between AI responses, naturally.*

**Repo**: <https://github.com/Aureliusf/prompt-chess>  
**Tech**: React, Ink, chess.js, Chalk  
**Time spent**: Too much  
**Regrets**: Zero

