#!/usr/bin/env node
import React, { useState, useEffect, useCallback, useRef, createElement } from 'react';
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
    cursorTarget: chalk.bgRgb(0, 130, 170),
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
    cursorTarget: chalk.bgRgb(60, 180, 210),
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
    cursorTarget: chalk.bgCyan,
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

const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000
};

function evaluatePosition(game, includeMobility = false) {
  const board = game.board();
  let score = 0;

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (!piece) continue;
      const value = PIECE_VALUES[piece.type] || 0;
      score += piece.color === 'b' ? value : -value;
    }
  }

  if (includeMobility) {
    const mobility = game.moves().length;
    score += game.turn() === 'b' ? mobility * 2 : -mobility * 2;
  }
  return score;
}

function minimax(game, depth, alpha, beta, maximizing) {
  if (depth === 0 || game.isGameOver()) {
    if (game.isCheckmate()) {
      return game.turn() === 'b' ? -999999 : 999999;
    }
    if (game.isDraw()) return 0;
    return evaluatePosition(game);
  }

  const moves = game.moves({ verbose: true });
  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      game.move(move);
      const value = minimax(game, depth - 1, alpha, beta, false);
      game.undo();
      if (value > best) best = value;
      if (value > alpha) alpha = value;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const move of moves) {
    game.move(move);
    const value = minimax(game, depth - 1, alpha, beta, true);
    game.undo();
    if (value < best) best = value;
    if (value < beta) beta = value;
    if (beta <= alpha) break;
  }
  return best;
}

function chooseAIMove(game) {
  const legalMoves = game.moves({ verbose: true });
  if (legalMoves.length === 0) return null;

  // Add occasional randomness to keep the engine around casual strength.
  if (Math.random() < 0.18) {
    return legalMoves[Math.floor(Math.random() * legalMoves.length)];
  }

  const scored = legalMoves.map(move => {
    game.move(move);
    const base = minimax(game, 2, -Infinity, Infinity, false);
    game.undo();
    const noise = Math.floor((Math.random() * 101) - 50);
    return { move, score: base + noise };
  });

  scored.sort((a, b) => b.score - a.score);
  const topChoices = scored.slice(0, Math.min(3, scored.length));
  return topChoices[Math.floor(Math.random() * topChoices.length)].move;
}

// Chess Game Component
function ChessGame({ mode = 'classic', themeName = 'dark', timeMinutes = 5, opponent = 'ai', onExit }) {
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
  const [aiThinking, setAiThinking] = useState(false);
  const aiTimerRef = useRef(null);
  const aiRequestIdRef = useRef(0);
  
  // Timer state for blitz mode
  const [whiteTime, setWhiteTime] = useState(mode === 'blitz' ? timeMinutes * 60 : null);
  const [blackTime, setBlackTime] = useState(mode === 'blitz' ? timeMinutes * 60 : null);
  const [activeTimer, setActiveTimer] = useState('w');
  
  // Theme
  const theme = THEMES[themeName] || THEMES.dark;
  const vsAI = opponent === 'ai';
  const aiColor = 'b';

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

  const cancelPendingAI = useCallback(() => {
    aiRequestIdRef.current += 1;
    if (aiTimerRef.current) {
      clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    setAiThinking(false);
  }, []);

  // AI move (plays Black)
  useEffect(() => {
    if (!vsAI || gameOver || aiThinking || game.turn() !== aiColor) return;

    const requestId = aiRequestIdRef.current + 1;
    aiRequestIdRef.current = requestId;
    setAiThinking(true);

    const timer = setTimeout(() => {
      if (requestId !== aiRequestIdRef.current) return;
      if (game.turn() !== aiColor || gameOver || !vsAI) {
        setAiThinking(false);
        return;
      }

      const aiMove = chooseAIMove(game);
      if (!aiMove) {
        setAiThinking(false);
        return;
      }

      const moved = handleMove(aiMove.from, aiMove.to);
      if (!moved) {
        setMessage('AI move failed');
      }
      setAiThinking(false);
    }, 350);

    aiTimerRef.current = timer;
    return () => {
      clearTimeout(timer);
      if (aiTimerRef.current === timer) aiTimerRef.current = null;
    };
  }, [vsAI, gameOver, aiThinking, aiColor, game, handleMove, board]);

  // Input handling
  useInput((input, key) => {
    if (gameOver) {
      if (key.return) {
        // New game
        cancelPendingAI();
        game.reset();
        setBoard(game.board());
        setSelected(null);
        setPossibleMoves([]);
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

    if (aiThinking || (vsAI && game.turn() === aiColor)) {
      if (input === 'q') {
        exit();
        if (onExit) onExit();
      }
      if (input === 'n') {
        cancelPendingAI();
        game.reset();
        setBoard(game.board());
        setSelected(null);
        setPossibleMoves([]);
        setGameOver(false);
        setWinner(null);
        setLastMove(null);
        setMessage('New game');
        setWhiteTime(mode === 'blitz' ? timeMinutes * 60 : null);
        setBlackTime(mode === 'blitz' ? timeMinutes * 60 : null);
        setActiveTimer('w');
      }
      if (input === 'u') {
        cancelPendingAI();
        game.undo();
        if (vsAI) game.undo();
        setBoard(game.board());
        setSelected(null);
        setPossibleMoves([]);
        setMessage(vsAI ? 'Moves undone' : 'Move undone');
        setActiveTimer(game.turn() === 'w' ? 'w' : 'b');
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
      cancelPendingAI();
      game.reset();
      setBoard(game.board());
      setSelected(null);
      setPossibleMoves([]);
      setGameOver(false);
      setWinner(null);
      setLastMove(null);
      setMessage('New game');
      setWhiteTime(mode === 'blitz' ? timeMinutes * 60 : null);
      setBlackTime(mode === 'blitz' ? timeMinutes * 60 : null);
      setActiveTimer('w');
    }

    // Undo
    if (input === 'u') {
      cancelPendingAI();
      game.undo();
      if (vsAI) game.undo();
      setBoard(game.board());
      setSelected(null);
      setPossibleMoves([]);
      setMessage(vsAI ? 'Moves undone' : 'Move undone');
      setActiveTimer(game.turn() === 'w' ? 'w' : 'b');
    }
  });

  useEffect(() => {
    return () => {
      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
    };
  }, []);

  // Render the board
  const renderBoard = () => {
    const rows = [];
    
    for (let row = 0; row < 8; row++) {
      let rowSquares = '';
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
        if (isCursor) bgStyle = selected ? theme.cursorTarget : theme.cursor;
        
        // Keep every square at a fixed 3-character width.
        // This avoids board drift from per-cell layout differences in Ink.
        const pieceChar = piece ? PIECES[piece.color][piece.type] : ' ';
        rowSquares += bgStyle(` ${pieceChar} `);
      }
      rows.push(
        createElement(Box, { key: row, flexDirection: 'row' },
          createElement(Text, { width: 3 }, theme.text(`${8 - row} `)),
          createElement(Text, null, rowSquares)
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
      vsAI && createElement(Text, { color: 'cyan' }, ' (You vs AI)'),
      aiThinking && createElement(Text, { color: 'yellow' }, ' - AI thinking...'),
      game.isCheck() && createElement(Text, { color: 'red' }, ' - CHECK!')
    )
  );
  
  // Board
  elements.push(
    createElement(Box, { key: 'board', flexDirection: 'column', borderStyle: 'single', padding: 1 },
      ...renderBoard(),
      createElement(Box, { flexDirection: 'row' },
        createElement(Text, null, theme.text('  ')),
        ...['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((f) =>
          createElement(Text, { key: f }, theme.text(` ${f} `))
        )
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
