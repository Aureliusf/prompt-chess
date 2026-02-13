#!/usr/bin/env node
import React, { createElement } from 'react';
import { render } from 'ink';
import ChessGame from './src/components/ChessGame.js';

// Parse command line arguments
const args = process.argv.slice(2);
let mode = 'classic';
let theme = 'dark';
let timeMinutes = 5;
let opponent = 'ai';

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--mode' || args[i] === '-m') {
    mode = args[i + 1];
    i++;
  }
  if (args[i] === '--theme' || args[i] === '-t') {
    theme = args[i + 1];
    i++;
  }
  if (args[i] === '--time' || args[i] === '-T') {
    timeMinutes = parseInt(args[i + 1], 10);
    i++;
  }
  if (args[i] === '--help' || args[i] === '-h') {
    console.log(`
Prompt Chess - Terminal Chess Game

Usage: prompt-chess [options]

Options:
  -m, --mode <classic|blitz>   Game mode (default: classic)
  -t, --theme <dark|light|classic>  Theme (default: dark)
  -T, --time <minutes>         Blitz time in minutes (default: 5)
  -o, --opponent <ai|human>    Opponent type (default: ai)
  -h, --help                   Show this help

Controls:
  Arrow keys / hjkl   Move cursor
  Enter               Select piece / Make move
  Escape              Cancel selection
  U                   Undo last move
  N                   New game
  Q                   Quit

Examples:
  prompt-chess                    # Classic mode, dark theme
  prompt-chess -o ai              # Play as White vs ~1000 Elo AI
  prompt-chess -o human           # Two-player local game
  prompt-chess -m blitz -T 3      # 3-minute blitz
  prompt-chess -t light           # Light theme
    `);
    process.exit(0);
  }
  if (args[i] === '--opponent' || args[i] === '-o') {
    opponent = args[i + 1];
    i++;
  }
}

// Render the app
render(createElement(ChessGame, { mode, themeName: theme, timeMinutes, opponent }));
