import fs from 'fs';
import path from 'path';
import { getPromptChessConfigPath } from '../../tooling/platform-paths.js';

export const DEFAULT_CONFIG = {
  enabledByDefault: true,
  repoAllowlist: [],
  repoDenylist: []
};

function normalizeArray(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => String(item || '').trim())
    .filter(Boolean)
    .map((item) => path.resolve(item));
}

export function resolveConfigPath() {
  if (process.env.PROMPT_CHESS_CONFIG_PATH && String(process.env.PROMPT_CHESS_CONFIG_PATH).trim()) {
    return path.resolve(String(process.env.PROMPT_CHESS_CONFIG_PATH).trim());
  }

  return getPromptChessConfigPath();
}

export function loadConfig(filePath = resolveConfigPath()) {
  try {
    if (!fs.existsSync(filePath)) {
      return DEFAULT_CONFIG;
    }

    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return {
      enabledByDefault: parsed.enabledByDefault !== false,
      repoAllowlist: normalizeArray(parsed.repoAllowlist),
      repoDenylist: normalizeArray(parsed.repoDenylist)
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function isRepoEnabled(repoPath, config = DEFAULT_CONFIG) {
  const resolvedRepo = path.resolve(repoPath || process.cwd());
  const denied = config.repoDenylist.some((prefix) => resolvedRepo === prefix || resolvedRepo.startsWith(`${prefix}${path.sep}`));
  if (denied) return false;

  if (config.repoAllowlist.length > 0) {
    return config.repoAllowlist.some((prefix) => resolvedRepo === prefix || resolvedRepo.startsWith(`${prefix}${path.sep}`));
  }

  return config.enabledByDefault !== false;
}
