const PIECE_VALUES = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000
};

export function evaluatePosition(game, aiColor, includeMobility = false) {
  const board = game.board();
  let score = 0;

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (!piece) continue;
      const value = PIECE_VALUES[piece.type] || 0;
      score += piece.color === aiColor ? value : -value;
    }
  }

  if (includeMobility) {
    const mobility = game.moves().length;
    score += game.turn() === aiColor ? mobility * 2 : -mobility * 2;
  }
  return score;
}

function minimax(game, depth, alpha, beta, maximizing, aiColor) {
  if (depth === 0 || game.isGameOver()) {
    if (game.isCheckmate()) {
      return game.turn() === aiColor ? -999999 : 999999;
    }
    if (game.isDraw()) return 0;
    return evaluatePosition(game, aiColor);
  }

  const moves = game.moves({ verbose: true });
  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      game.move(move);
      const value = minimax(game, depth - 1, alpha, beta, false, aiColor);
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
    const value = minimax(game, depth - 1, alpha, beta, true, aiColor);
    game.undo();
    if (value < best) best = value;
    if (value < beta) beta = value;
    if (beta <= alpha) break;
  }
  return best;
}

export function chooseAIMove(game, aiColor = 'b') {
  const legalMoves = game.moves({ verbose: true });
  if (legalMoves.length === 0) return null;

  // Occasional randomness for casual play (5% chance)
  if (Math.random() < 0.05) {
    return legalMoves[Math.floor(Math.random() * legalMoves.length)];
  }

  const isMaximizing = game.turn() === aiColor;
  const scored = legalMoves.map(move => {
    game.move(move);
    const base = minimax(game, 2, -Infinity, Infinity, !isMaximizing, aiColor);
    game.undo();
    // Small noise to avoid deterministic play (+/- 10, less than pawn value)
    const noise = Math.floor((Math.random() * 21) - 10);
    return { move, score: base + noise };
  });

  scored.sort((a, b) => isMaximizing ? b.score - a.score : a.score - b.score);
  const topChoices = scored.slice(0, Math.min(3, scored.length));
  return topChoices[Math.floor(Math.random() * topChoices.length)].move;
}
