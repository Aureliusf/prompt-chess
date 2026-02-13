import fs from 'fs';
import path from 'path';

export function resolveBinaryPath(name, { envVar, env = process.env, repoCandidates = [], pathLookup } = {}) {
  if (envVar && env[envVar]) {
    return path.resolve(String(env[envVar]));
  }

  for (const candidate of repoCandidates) {
    if (!candidate) continue;
    const resolved = path.resolve(candidate);
    if (fs.existsSync(resolved)) {
      return resolved;
    }
  }

  if (typeof pathLookup === 'function') {
    const found = pathLookup(name);
    if (found) return found;
  }

  return null;
}

export function mergePluginEntry(config, pluginEntry) {
  const output = config && typeof config === 'object' ? { ...config } : {};
  const list = Array.isArray(output.plugin) ? [...output.plugin] : [];
  if (!list.includes(pluginEntry)) {
    list.push(pluginEntry);
  }
  output.plugin = list;
  return output;
}

export function buildInstallHints({ platform, isNix }) {
  const toolchains = {
    node: [],
    tmux: [],
    opencode: []
  };

  if (isNix) {
    toolchains.node.push('nix profile install nixpkgs#nodejs');
    toolchains.tmux.push('nix profile install nixpkgs#tmux');
    toolchains.opencode.push('nix profile install nixpkgs#opencode');
    toolchains.node.push('nix-shell # uses shell.nix (node, tmux, opencode, prompt-chess plugin)');
    toolchains.tmux.push('nix-shell # uses shell.nix (node, tmux, opencode, prompt-chess plugin)');
    toolchains.opencode.push('nix-shell # uses shell.nix (node, tmux, opencode, prompt-chess plugin)');
  }

  if (platform === 'darwin') {
    toolchains.node.push('brew install node');
    toolchains.tmux.push('brew install tmux');
    toolchains.opencode.push('brew install opencode-ai/tap/opencode');
  } else if (platform === 'linux') {
    toolchains.node.push('sudo apt install -y nodejs npm');
    toolchains.tmux.push('sudo apt install -y tmux');
    toolchains.opencode.push('curl -fsSL https://opencode.ai/install | sh');
    toolchains.node.push('sudo dnf install -y nodejs npm');
    toolchains.tmux.push('sudo dnf install -y tmux');
    toolchains.node.push('sudo pacman -S --needed nodejs npm');
    toolchains.tmux.push('sudo pacman -S --needed tmux');
  }

  return toolchains;
}

export function backupFileIfExists(filePath, timestamp = new Date()) {
  if (!fs.existsSync(filePath)) return null;

  const stamp = timestamp.toISOString().replace(/[:.]/g, '-');
  const backupPath = `${filePath}.bak.${stamp}`;
  fs.copyFileSync(filePath, backupPath);
  return backupPath;
}
