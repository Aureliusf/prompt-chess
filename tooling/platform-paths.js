import fs from 'fs';
import os from 'os';
import path from 'path';

export function getHomeDir(env = process.env) {
  return env.HOME || os.homedir() || '/tmp';
}

export function getConfigRoot({ env = process.env, platform = process.platform, homeDir = getHomeDir(env) } = {}) {
  const xdg = env.XDG_CONFIG_HOME;
  if (xdg && String(xdg).trim()) {
    return path.resolve(String(xdg).trim());
  }

  if (platform === 'linux' || platform === 'darwin') {
    return path.join(homeDir, '.config');
  }

  return path.join(homeDir, '.config');
}

export function getCacheRoot({ env = process.env, platform = process.platform, homeDir = getHomeDir(env) } = {}) {
  const xdg = env.XDG_CACHE_HOME;
  if (xdg && String(xdg).trim()) {
    return path.resolve(String(xdg).trim());
  }

  if (platform === 'linux' || platform === 'darwin') {
    return path.join(homeDir, '.cache');
  }

  return path.join(homeDir, '.cache');
}

export function isDirectoryWritable(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

export function resolveWritableDir(preferredDir, fallbackSubdir) {
  if (isDirectoryWritable(preferredDir)) {
    return preferredDir;
  }

  const fallback = path.join(os.tmpdir(), fallbackSubdir);
  fs.mkdirSync(fallback, { recursive: true });
  return fallback;
}

export function getPromptChessConfigPath({ env = process.env, platform = process.platform } = {}) {
  const configRoot = getConfigRoot({ env, platform });
  const preferredDir = path.join(configRoot, 'prompt-chess-opencode');
  const configDir = resolveWritableDir(preferredDir, 'prompt-chess-opencode-config');
  return path.join(configDir, 'config.json');
}

export function getOverlayCacheDir({ env = process.env, platform = process.platform } = {}) {
  if (env.PROMPT_CHESS_OVERLAY_CACHE_DIR && String(env.PROMPT_CHESS_OVERLAY_CACHE_DIR).trim()) {
    return resolveWritableDir(path.resolve(String(env.PROMPT_CHESS_OVERLAY_CACHE_DIR).trim()), 'prompt-chess-opencode-cache');
  }

  const cacheRoot = getCacheRoot({ env, platform });
  const preferredDir = path.join(cacheRoot, 'prompt-chess-opencode');
  return resolveWritableDir(preferredDir, 'prompt-chess-opencode-cache');
}
