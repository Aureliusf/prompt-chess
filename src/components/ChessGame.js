import React, { useState, useEffect, useCallback, createElement, useRef } from 'react';
import { Box, Text, useInput, useApp } from 'ink';
import { Chess } from 'chess.js';
import { SQUARE_WIDTH, SQUARE_HEIGHT, LARGE_PIECE_ART_MIN_WIDTH, LARGE_PIECE_ART_MIN_HEIGHT, THEMES, PIECES } from '../settings.js';
import { saveGameState, saveGameStateSync, loadGameState, formatTime, buildPieceArt, getSquare } from '../utils.js';
import { chooseAIMove } from '../ai.js';

export default function ChessGame({ mode = 'classic', themeName = 'dark', timeMinutes = 5, opponent = 'ai', onExit }) {
  const { exit } = useApp();
  const [game] = useState(() => new Chess());
  const [board, setBoard] = useState(game.board());
  const [cursor, setCursor] = useState({ row: 6, col: 4 });
  const [selected, setSelected] = useState(null);
  const [possibleMoves, setPossibleMoves] = useState([]);
  const [message, setMessage] = useState('');
  const [gameOver, setGameOver] = useState(false);
  const [winner, setWinner] = useState(null);
  const [lastMove, setLastMove] = useState(null);
  const [aiThinking, setAiThinking] = useState(false);

  const [whiteTime, setWhiteTime] = useState(mode === 'blitz' ? timeMinutes * 60 : null);
  const [blackTime, setBlackTime] = useState(mode === 'blitz' ? timeMinutes * 60 : null);
  const [activeTimer, setActiveTimer] = useState('w');
  const lastMoveRef = useRef(lastMove);
  const gameOverRef = useRef(gameOver);

  const theme = THEMES[themeName] || THEMES.dark;
  const vsAI = opponent === 'ai';
  const aiColor = 'b';

  useEffect(() => {
    lastMoveRef.current = lastMove;
    gameOverRef.current = gameOver;
  }, [lastMove, gameOver]);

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

  useEffect(() => {
    if (!gameOver) {
      saveGameState({
        fen: game.fen(),
        lastMove,
        timestamp: Date.now()
      });
    }
  }, [board, lastMove, gameOver]);

  useEffect(() => {
    const persistOnSignal = () => {
      if (gameOverRef.current) return;
      saveGameStateSync({
        fen: game.fen(),
        lastMove: lastMoveRef.current,
        timestamp: Date.now()
      });
    };

    process.on('SIGTERM', persistOnSignal);
    process.on('SIGHUP', persistOnSignal);

    return () => {
      process.off('SIGTERM', persistOnSignal);
      process.off('SIGHUP', persistOnSignal);
    };
  }, [game]);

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

  const handleMove = useCallback((from, to) => {
    try {
      const move = game.move({ from, to, promotion: 'q' });
      if (move) {
        setBoard(game.board());
        setLastMove({ from, to });
        setActiveTimer(game.turn() === 'w' ? 'w' : 'b');
        setMessage(`${move.san}`);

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
    setAiThinking(false);
  }, []);

  useEffect(() => {
    if (!vsAI || gameOver || game.turn() !== aiColor) return;

    setAiThinking(true);
    // Use setTimeout to allow UI to render "thinking" state before blocking
    const timer = setTimeout(() => {
      const aiMove = chooseAIMove(game, aiColor);
      if (!aiMove) {
        setAiThinking(false);
        return;
      }

      const moved = handleMove(aiMove.from, aiMove.to);
      if (!moved) {
        setMessage('AI move failed');
      }
      setAiThinking(false);
    }, 50);

    return () => clearTimeout(timer);
  }, [vsAI, gameOver, aiColor, game, handleMove, board]);

  useInput((input, key) => {
    if (gameOver) {
      if (key.return) {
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

    if (key.return) {
      const square = getSquare(cursor.row, cursor.col);

      if (selected) {
        if (handleMove(selected, square)) {
          setSelected(null);
          setPossibleMoves([]);
        } else if (selected === square) {
          setSelected(null);
          setPossibleMoves([]);
        } else {
          const piece = game.get(square);
          if (piece && piece.color === game.turn()) {
            setSelected(square);
            setPossibleMoves(game.moves({ square, verbose: true }).map(m => m.to));
          }
        }
      } else {
        const piece = game.get(square);
        if (piece && piece.color === game.turn()) {
          setSelected(square);
          setPossibleMoves(game.moves({ square, verbose: true }).map(m => m.to));
        }
      }
    }

    if (key.escape) {
      setSelected(null);
      setPossibleMoves([]);
    }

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
  });

  const renderBoard = () => {
    const rows = [];
    const useLargePieceArt = SQUARE_WIDTH >= LARGE_PIECE_ART_MIN_WIDTH && SQUARE_HEIGHT >= LARGE_PIECE_ART_MIN_HEIGHT;

    for (let row = 0; row < 8; row++) {
      for (let line = 0; line < SQUARE_HEIGHT; line++) {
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

          let cellLine = ' '.repeat(SQUARE_WIDTH);
          if (piece && useLargePieceArt) {
            const art = buildPieceArt(piece);
            const topPadding = Math.floor((SQUARE_HEIGHT - art.length) / 2);
            const artLineIndex = line - topPadding;
            if (artLineIndex >= 0 && artLineIndex < art.length) {
              const artLine = art[artLineIndex];
              const leftPadding = Math.floor((SQUARE_WIDTH - artLine.length) / 2);
              cellLine = `${' '.repeat(leftPadding)}${artLine}${' '.repeat(SQUARE_WIDTH - leftPadding - artLine.length)}`;
            }
          } else {
            const isPieceLine = line === Math.floor(SQUARE_HEIGHT / 2);
            const pieceChar = isPieceLine && piece ? PIECES[piece.color][piece.type] : ' ';
            const sidePadding = Math.floor((SQUARE_WIDTH - 1) / 2);
            cellLine = `${' '.repeat(sidePadding)}${pieceChar}${' '.repeat(SQUARE_WIDTH - 1 - sidePadding)}`;
          }

          rowSquares += bgStyle(cellLine);
        }

        const rankLabel = line === Math.floor(SQUARE_HEIGHT / 2) ? `${8 - row} ` : '  ';
        rows.push(
          createElement(Box, { key: `${row}-${line}`, flexDirection: 'row' },
            createElement(Text, { width: 3 }, theme.text(rankLabel)),
            createElement(Text, null, rowSquares)
          )
        );
      }
    }

    return rows;
  };

  const elements = [];

  elements.push(
    createElement(Box, { key: 'header', marginBottom: 1 },
      createElement(Text, { bold: true, color: 'cyan' },
        `♔ Prompt Chess ${mode === 'blitz' ? `- Blitz (${timeMinutes}min)` : '- Classic'}`
      )
    )
  );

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

  elements.push(
    createElement(Box, { key: 'board', flexDirection: 'column', borderStyle: 'single', padding: 1 },
      ...renderBoard(),
      createElement(Box, { flexDirection: 'row' },
        createElement(Text, null, theme.text('  ')),
        ...['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((f) =>
          createElement(Text, { key: f }, theme.text(`${' '.repeat(Math.floor((SQUARE_WIDTH - 1) / 2))}${f}${' '.repeat(Math.ceil((SQUARE_WIDTH - 1) / 2))}`))
        )
      )
    )
  );

  elements.push(
    createElement(Box, { key: 'status', marginTop: 1 },
      createElement(Text, { color: 'yellow' }, message)
    )
  );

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

  elements.push(
    createElement(Box, { key: 'help', marginTop: 1, flexDirection: 'column' },
      createElement(Text, { dimColor: true }, 'Controls: ↑↓←→ or hjkl move cursor | Enter select/move | U undo | N new | Q quit'),
      createElement(Text, { dimColor: true }, `Cursor: ${getSquare(cursor.row, cursor.col)} | Selected: ${selected || '-'}`)
    )
  );

  return createElement(Box, { flexDirection: 'column', padding: 1 }, ...elements);
}
