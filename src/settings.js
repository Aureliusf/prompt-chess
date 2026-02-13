// Chess piece symbols (Unicode)
export const PIECES = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
};

export const SQUARE_WIDTH = 7;
export const SQUARE_HEIGHT_RATIO = 0.5;
export const SQUARE_HEIGHT = Math.max(
  3,
  Math.floor((Math.round(SQUARE_WIDTH * SQUARE_HEIGHT_RATIO) - 1) / 2) * 2 + 1
);
export const LARGE_PIECE_ART_MIN_WIDTH = 7;
export const LARGE_PIECE_ART_MIN_HEIGHT = 3;

// Theme definitions
export const THEMES = {
  dark: {
    lightSquare: '\x1b[48;2;60;60;60m     \x1b[0m',
    darkSquare: '\x1b[48;2;40;40;40m     \x1b[0m',
    lightSquarePiece: (text) => `\x1b[48;2;60;60;60m${text}\x1b[0m`,
    darkSquarePiece: (text) => `\x1b[48;2;40;40;40m${text}\x1b[0m`,
    selected: (text) => `\x1b[48;2;80;80;120m${text}\x1b[0m`,
    possibleMove: (text) => `\x1b[48;2;60;80;60m${text}\x1b[0m`,
    lastMove: (text) => `\x1b[48;2;80;60;60m${text}\x1b[0m`,
    cursor: (text) => `\x1b[48;2;100;100;140m${text}\x1b[0m`,
    cursorTarget: (text) => `\x1b[48;2;0;130;170m${text}\x1b[0m`,
    text: (text) => `\x1b[37m${text}\x1b[0m`,
    highlight: (text) => `\x1b[36m${text}\x1b[0m`
  },
  light: {
    lightSquare: '\x1b[48;2;220;220;200m     \x1b[0m',
    darkSquare: '\x1b[48;2;140;110;90m     \x1b[0m',
    lightSquarePiece: (text) => `\x1b[48;2;220;220;200m${text}\x1b[0m`,
    darkSquarePiece: (text) => `\x1b[48;2;140;110;90m${text}\x1b[0m`,
    selected: (text) => `\x1b[48;2;180;180;220m${text}\x1b[0m`,
    possibleMove: (text) => `\x1b[48;2;160;200;160m${text}\x1b[0m`,
    lastMove: (text) => `\x1b[48;2;220;180;160m${text}\x1b[0m`,
    cursor: (text) => `\x1b[48;2;200;200;240m${text}\x1b[0m`,
    cursorTarget: (text) => `\x1b[48;2;60;180;210m${text}\x1b[0m`,
    text: (text) => `\x1b[30m${text}\x1b[0m`,
    highlight: (text) => `\x1b[34m${text}\x1b[0m`
  },
  classic: {
    lightSquare: '\x1b[47m     \x1b[0m',
    darkSquare: '\x1b[40m     \x1b[0m',
    lightSquarePiece: (text) => `\x1b[47m${text}\x1b[0m`,
    darkSquarePiece: (text) => `\x1b[40m${text}\x1b[0m`,
    selected: (text) => `\x1b[44m${text}\x1b[0m`,
    possibleMove: (text) => `\x1b[42m${text}\x1b[0m`,
    lastMove: (text) => `\x1b[43m${text}\x1b[0m`,
    cursor: (text) => `\x1b[45m${text}\x1b[0m`,
    cursorTarget: (text) => `\x1b[46m${text}\x1b[0m`,
    text: (text) => `\x1b[37m${text}\x1b[0m`,
    highlight: (text) => `\x1b[36m${text}\x1b[0m`
  }
};
