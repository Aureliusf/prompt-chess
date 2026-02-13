import { spawn } from 'child_process';
import { loadConfig, isRepoEnabled } from './config.js';
import { getOverlayAction, getSessionId, getRepoPath } from './events.js';

const DEBOUNCE_MS = 350;

function logger(client) {
  const sink = client?.app?.log;
  if (typeof sink === 'function') {
    return (...args) => sink(args.map((part) => String(part)).join(' '));
  }
  return (...args) => console.log('[prompt-chess-overlay]', ...args);
}

function warnOnceFactory(client) {
  const seen = new Set();
  return async (key, message) => {
    if (seen.has(key)) return;
    seen.add(key);

    try {
      if (client?.tui?.showToast) {
        await client.tui.showToast({
          title: 'Prompt Chess Overlay',
          message,
          variant: 'warning'
        });
      }
    } catch {
      // Best effort warning.
    }
  };
}

function runOverlay(action, sessionId, repoPath) {
  return new Promise((resolve) => {
    const overlayCmd = process.env.PROMPT_CHESS_OVERLAY_CMD || 'prompt-chess-overlay';
    const child = spawn(overlayCmd, [action, '--session', String(sessionId), '--repo', String(repoPath)], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: process.env
    });

    let out = '';
    let err = '';

    child.stdout.on('data', (chunk) => {
      out += chunk.toString();
    });

    child.stderr.on('data', (chunk) => {
      err += chunk.toString();
    });

    child.on('error', (error) => {
      resolve({
        ok: false,
        code: -1,
        output: '',
        error: error.message
      });
    });

    child.on('close', (code) => {
      resolve({
        ok: code === 0,
        code,
        output: out.trim(),
        error: err.trim()
      });
    });
  });
}

export function promptChessOverlayPlugin({ client }) {
  const log = logger(client);
  const warnOnce = warnOnceFactory(client);
  let timer = null;
  let pendingAction = null;

  async function flushAction() {
    if (!pendingAction) return;

    const { action, event } = pendingAction;
    pendingAction = null;

    const repoPath = getRepoPath(event);
    const config = loadConfig();

    if (!isRepoEnabled(repoPath, config)) {
      log('overlay disabled by config for repo', repoPath);
      return;
    }

    if (!process.env.TMUX) {
      await warnOnce('no-tmux', 'tmux is required for on-top overlay. Start OpenCode in tmux to enable Prompt Chess popup.');
      return;
    }

    const sessionId = getSessionId(event);
    const result = await runOverlay(action, sessionId, repoPath);
    if (!result.ok) {
      log(`overlay ${action} failed`, result.error || result.output || `code=${result.code}`);
      if (result.code === -1) {
        await warnOnce(
          'overlay-missing',
          'prompt-chess-overlay command not found. Set PROMPT_CHESS_OVERLAY_CMD to an absolute path for your local repo, e.g. <repo>/bin/prompt-chess-overlay.'
        );
      }
      return;
    }

    log(`overlay ${action}`, result.output || 'ok');
  }

  function schedule(action, event) {
    pendingAction = { action, event };
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      void flushAction();
    }, DEBOUNCE_MS);
  }

  return {
    event: async ({ event }) => {
      const action = getOverlayAction(event);
      if (!action) return;
      schedule(action, event);
    }
  };
}

export const PromptChessOverlayPlugin = promptChessOverlayPlugin;
export default promptChessOverlayPlugin;
