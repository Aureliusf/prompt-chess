#!/usr/bin/env node
import React, { useState, useEffect, useCallback, createElement } from 'react';
import { render, Box, Text, useInput, useApp } from 'ink';
import { Chess } from 'chess.js';
import fs from 'fs';
import path from 'path';
import os from 'os';
import chalk from 'chalk';

// Game state file
const STATE_DIR = path.join(os.homedir(), '.prompt-chess');
const STATE_FILE = path.join(STATE_DIR, 'game-state.json');

// Chess piece symbols (Unicode)
const PIECES = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
};

// Theme definitions
const THEMES = {
  dark: {
    lightSquare: chalk.bgRgb(60, 60, 60)('     '),
    darkSquare: chalk.bgRgb(40, 40, 40)('     '),
    lightSquarePiece: chalk.bgRgb(60, 60, 60),
    darkSquarePiece: chalk.bgRgb(40, 40, 40),
    selected: chalk.bgRgb(80, 80, 120),
    possibleMove: chalk.bgRgb(60, 80, 60),
    lastMove: chalk.bgRgb(80, 60, 60),
    cursor: chalk.bgRgb(100, 100, 140),
    text: chalk.white,
    highlight: chalk.cyan
  },
  light: {
    lightSquare: chalk.bgRgb(220, 220, 200)('     '),
    darkSquare: chalk.bgRgb(140, 110, 90)('     '),
    lightSquarePiece: chalk.bgRgb(220, 220, 200),
    darkSquarePiece: chalk.bgRgb(140, 110, 90),
    selected: chalk.bgRgb(180, 180, 220),
    possibleMove: chalk.bgRgb(160, 200, 160),
    lastMove: chalk.bgRgb(220, 180, 160),
    cursor: chalk.bgRgb(200, 200, 240),
    text: chalk.black,
    highlight: chalk.blue
  },
  classic: {
    lightSquare: chalk.bgWhite('     '),
    darkSquare: chalk.bgBlack('     '),
    lightSquarePiece: chalk.bgWhite,
    darkSquarePiece: chalk.bgBlack,
    selected: chalk.bgBlue,
    possibleMove: chalk.bgGreen,
    lastMove: chalk.bgYellow,
    cursor: chalk.bgMagenta,
    text: chalk.white,
    highlight: chalk.cyan
  }
};

// Save game state
function saveGameState(state) {
  try {
    if (!fs.existsSync(STATE_DIR)) {
      fs.mkdirSync(STATE_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (e) {
    // Silent fail - game continues without persistence
  }
}

// Load game state
function loadGameState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    }
  } catch (e) {
    // Return null to start fresh
  }
  return null;
}

// Format time for display
function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Chess Game Component
function ChessGame({ mode = 'classic', themeName = 'dark', timeMinutes = 5, onExit }) {
  const { exit } = useApp();
  const [game] = useState(() => new Chess());
  const [board, setBoard] = useState(game.board());
  const [cursor, setCursor] = useState({ row: 6, col: 4 }); // Start at e2
  const [selected, setSelected] = useState(null);
  const [possibleMoves, setPossibleMoves] = useState([]);
  const [message, setMessage] = useState('');
  const [gameOver, setGameOver] = useState(false);
  const [winner, setWinner] = useState(null);
  const [lastMove, setLastMove] = useState(null);
  
  // Timer state for blitz mode
  const [whiteTime, setWhiteTime] = useState(mode === 'blitz' ? timeMinutes * 60 : null);
  const [blackTime, setBlackTime] = useState(mode === 'blitz' ? timeMinutes * 60 : null);
  const [activeTimer, setActiveTimer] = useState('w');
  
  // Theme
  const theme = THEMES[themeName] || THEMES.dark;

  // Load saved game on mount
  useEffect(() => {
    const saved = loadGameState();
    if (saved && saved.fen) {
      try {
        game.load(saved.fen);
        setBoard(game.board());
        if (saved.lastMove) setLastMove(saved.lastMove);
        setMessage('Game restored');
      } catch (e) {
        // Invalid FEN, start fresh
      }
    }
  }, []);

  // Save game on changes
  useEffect(() => {
    if (!gameOver) {
      saveGameState({
        fen: game.fen(),
        lastMove,
        timestamp: Date.now()
      });
    }
  }, [board, lastMove, gameOver]);

  // Timer for blitz mode
  useEffect(() => {
    if (mode !== 'blitz' || gameOver) return;
    
    const timer = setInterval(() => {
      if (activeTimer === 'w') {
        setWhiteTime(t => {
          if (t <= 1) {
            setGameOver(true);
            setWinner('b');
            return 0;
          }
          return t - 1;
        });
      } else {
        setBlackTime(t => {
          if (t <= 1) {
            setGameOver(true);
            setWinner('w');
            return 0;
          }
          return t - 1;
        });
      }
    }, 1000);
    
    return () => clearInterval(timer);
  }, [mode, activeTimer, gameOver]);

  // Get square notation from row/col
  const getSquare = (row, col) => {
    const files = 'abcdefgh';
    const ranks = '87654321';
    return files[col] + ranks[row];
  };

  // Handle piece movement
  const handleMove = useCallback((from, to) => {
    try {
      const move = game.move({ from, to, promotion: 'q' });
      if (move) {
        setBoard(game.board());
        setLastMove({ from, to });
        setActiveTimer(game.turn() === 'w' ? 'w' : 'b');
        setMessage(`${move.san}`);
        
        // Check for game end
        if (game.isCheckmate()) {
          setGameOver(true);
          setWinner(game.turn() === 'w' ? 'b' : 'w');
          setMessage(`Checkmate! ${game.turn() === 'w' ? 'Black' : 'White'} wins!`);
        } else if (game.isDraw()) {
          setGameOver(true);
          setWinner('draw');
          setMessage('Game drawn!');
        } else if (game.isCheck()) {
          setMessage(`${move.san} - Check!`);
        }
        
        return true;
      }
    } catch (e) {
      setMessage('Invalid move');
    }
    return false;
  }, [game]);

  // Input handling
  useInput((input, key) => {
    if (gameOver) {
      if (key.return) {
        // New game
        game.reset();
        setBoard(game.board());
        setGameOver(false);
        setWinner(null);
        setLastMove(null);
        setMessage('New game started');
        setWhiteTime(mode === 'blitz' ? timeMinutes * 60 : null);
        setBlackTime(mode === 'blitz' ? timeMinutes * 60 : null);
        setActiveTimer('w');
      }
      if (key.escape || input === 'q') {
        exit();
        if (onExit) onExit();
      }
      return;
    }

    // Arrow key and vim motion movement
    if (key.upArrow || input === 'k') {
      setCursor(c => ({ ...c, row: Math.max(0, c.row - 1) }));
    }
    if (key.downArrow || input === 'j') {
      setCursor(c => ({ ...c, row: Math.min(7, c.row + 1) }));
    }
    if (key.leftArrow || input === 'h') {
      setCursor(c => ({ ...c, col: Math.max(0, c.col - 1) }));
    }
    if (key.rightArrow || input === 'l') {
      setCursor(c => ({ ...c, col: Math.min(7, c.col + 1) }));
    }

    // Selection/Deselection
    if (key.return) {
      const square = getSquare(cursor.row, cursor.col);
      
      if (selected) {
        // Try to move
        if (handleMove(selected, square)) {
          setSelected(null);
          setPossibleMoves([]);
        } else if (selected === square) {
          // Deselect
          setSelected(null);
          setPossibleMoves([]);
        } else {
          // Select new piece if it's the current player's piece
          const piece = game.get(square);
          if (piece && piece.color === game.turn()) {
            setSelected(square);
            setPossibleMoves(game.moves({ square, verbose: true }).map(m => m.to));
          }
        }
      } else {
        // Select piece
        const piece = game.get(square);
        if (piece && piece.color === game.turn()) {
          setSelected(square);
          setPossibleMoves(game.moves({ square, verbose: true }).map(m => m.to));
        }
      }
    }

    // Cancel selection
    if (key.escape) {
      setSelected(null);
      setPossibleMoves([]);
    }

    // Quit
    if (input === 'q') {
      exit();
      if (onExit) onExit();
    }

    // New game
    if (input === 'n') {
      game.reset();
      setBoard(game.board());
      setLastMove(null);
      setMessage('New game');
      setWhiteTime(mode === 'blitz' ? timeMinutes * 60 : null);
      setBlackTime(mode === 'blitz' ? timeMinutes * 60 : null);
      setActiveTimer('w');
    }

    // Undo
    if (input === 'u') {
      game.undo();
      setBoard(game.board());
      setMessage('Move undone');
      setActiveTimer(game.turn() === 'w' ? 'w' : 'b');
    }
  });

  // Render the board
  const renderBoard = () => {
    const rows = [];
    
    for (let row = 0; row < 8; row++) {
      const rowSquares = [];
      for (let col = 0; col < 8; col++) {
        const square = getSquare(row, col);
        const piece = board[row][col];
        const isLight = (row + col) % 2 === 0;
        const isSelected = selected === square;
        const isPossibleMove = possibleMoves.includes(square);
        const isLastMove = lastMove && (lastMove.from === square || lastMove.to === square);
        const isCursor = cursor.row === row && cursor.col === col;
        
        let bgStyle = isLight ? theme.lightSquarePiece : theme.darkSquarePiece;
        if (isSelected) bgStyle = theme.selected;
        else if (isPossibleMove) bgStyle = theme.possibleMove;
        else if (isLastMove) bgStyle = theme.lastMove;
        else if (isCursor) bgStyle = theme.cursor;
        
        const pieceChar = piece ? PIECES[piece.color][piece.type] : ' ';
        const display = bgStyle(` ${pieceChar} `);
        
        rowSquares.push(
          createElement(Text, { key: square }, display)
        );
        // Add spacing between squares
        if (col < 7) {
          rowSquares.push(
            createElement(Text, { key: `${square}-gap` }, ' ')
          );
        }
      }
      rows.push(
        createElement(Box, { key: row, flexDirection: 'row' },
          createElement(Text, { width: 3 }, theme.text(`${8 - row} `)),
          ...rowSquares
        )
      );
    }
    
    return rows;
  };

  // Build UI elements without JSX
  const elements = [];
  
  // Header
  elements.push(
    createElement(Box, { key: 'header', marginBottom: 1 },
      createElement(Text, { bold: true, color: 'cyan' },
        `♔ Prompt Chess ${mode === 'blitz' ? `- Blitz (${timeMinutes}min)` : '- Classic'}`
      )
    )
  );
  
  // Timers (Blitz mode)
  if (mode === 'blitz') {
    elements.push(
      createElement(Box, { key: 'timers', flexDirection: 'row', marginBottom: 1 },
        createElement(Box, { width: 20 },
          createElement(Text, { color: activeTimer === 'w' ? 'green' : 'white' },
            `White: ${formatTime(whiteTime)}`
          )
        ),
        createElement(Box, { width: 20 },
          createElement(Text, { color: activeTimer === 'b' ? 'green' : 'white' },
            `Black: ${formatTime(blackTime)}`
          )
        )
      )
    );
  }
  
  // Turn indicator
  elements.push(
    createElement(Box, { key: 'turn', marginBottom: 1 },
      createElement(Text, null, 'Turn: '),
      createElement(Text, { bold: true, color: game.turn() === 'w' ? 'white' : 'gray' },
        game.turn() === 'w' ? 'White' : 'Black'
      ),
      game.isCheck() && createElement(Text, { color: 'red' }, ' - CHECK!')
    )
  );
  
  // Board
  elements.push(
    createElement(Box, { key: 'board', flexDirection: 'column', borderStyle: 'single', padding: 1 },
      ...renderBoard(),
      createElement(Box, { flexDirection: 'row' },
        createElement(Text, null, theme.text('  ')),
        ...['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((f, idx) => [
          createElement(Text, { key: f }, theme.text(` ${f} `)),
          idx < 7 ? createElement(Text, { key: `${f}-gap` }, ' ') : null
        ]).flat().filter(Boolean)
      )
    )
  );
  
  // Status
  elements.push(
    createElement(Box, { key: 'status', marginTop: 1 },
      createElement(Text, { color: 'yellow' }, message)
    )
  );
  
  // Game Over overlay
  if (gameOver) {
    elements.push(
      createElement(Box, { key: 'gameover', flexDirection: 'column', marginTop: 1, borderStyle: 'double', padding: 1 },
        createElement(Text, { bold: true, color: 'green' },
          `🎉 Game Over! ${winner === 'draw' ? 'Draw!' : `${winner === 'w' ? 'White' : 'Black'} wins!`}`
        ),
        createElement(Text, null, 'Press Enter for new game, Q to quit')
      )
    );
  }
  
  // Help
  elements.push(
    createElement(Box, { key: 'help', marginTop: 1, flexDirection: 'column' },
      createElement(Text, { dimColor: true }, 'Controls: ↑↓←→ or hjkl move cursor | Enter select/move | U undo | N new | Q quit'),
      createElement(Text, { dimColor: true }, `Cursor: ${getSquare(cursor.row, cursor.col)} | Selected: ${selected || '-'}`)
    )
  );
  
  return createElement(Box, { flexDirection: 'column', padding: 1 }, ...elements);
}

// Parse command line arguments
const args = process.argv.slice(2);
let mode = 'classic';
let theme = 'dark';
let timeMinutes = 5;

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
  prompt-chess -m blitz -T 3      # 3-minute blitz
  prompt-chess -t light           # Light theme
    `);
    process.exit(0);
  }
}

// Render the app
render(createElement(ChessGame, { mode, themeName: theme, timeMinutes }));
