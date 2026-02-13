import fs from 'fs';
import path from 'path';
import os from 'os';
import { PIECES } from './settings.js';

const STATE_DIR = path.join(os.homedir(), '.prompt-chess');
const STATE_FILE = path.join(STATE_DIR, 'game-state.json');

export async function saveGameState(state) {
  try {
    if (!fs.existsSync(STATE_DIR)) {
      fs.mkdirSync(STATE_DIR, { recursive: true });
    }
    await fs.promises.writeFile(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (e) {
    console.error('Failed to save game state:', e.message);
  }
}

export function saveGameStateSync(state) {
  try {
    if (!fs.existsSync(STATE_DIR)) {
      fs.mkdirSync(STATE_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  } catch (e) {
    console.error('Failed to save game state:', e.message);
  }
}

export function loadGameState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    }
  } catch (e) {
    console.error('Failed to load game state:', e.message);
  }
  return null;
}

export function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function buildPieceArt(piece) {
  if (!piece) return null;
  const glyph = PIECES[piece.color][piece.type];
  return [
    '╭───╮',
    `│ ${glyph} │`,
    '╰───╯'
  ];
}

export function getSquare(row, col) {
  if (row < 0 || row > 7 || col < 0 || col > 7) {
    throw new Error(`Invalid board coordinates: row=${row}, col=${col}`);
  }
  const files = 'abcdefgh';
  const ranks = '87654321';
  return files[col] + ranks[row];
}
