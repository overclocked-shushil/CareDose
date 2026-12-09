import { existsSync } from 'node:fs';
import { execFileSync, spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const isWin = process.platform === 'win32';
const venvPython = path.join(dir, '.venv', isWin ? 'Scripts' : 'bin', isWin ? 'python.exe' : 'python');

function resolvePythonExecutable() {
  if (process.env.PYTHON && existsSync(process.env.PYTHON)) {
    return process.env.PYTHON;
  }

  if (existsSync(venvPython)) {
    return venvPython;
  }

  if (isWin) {
    try {
      const pyList = execFileSync('py', ['-0p'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      });
      for (const line of pyList.split(/\r?\n/)) {
        const match = line.match(/^\s*-V:\S+(?:\s+\*)?\s+(.+?)\s*$/);
        if (match) {
          const candidate = match[1].trim();
          if (candidate && existsSync(candidate)) {
            return candidate;
          }
        }
      }
    } catch {
      // Fall through to PATH lookup.
    }

    try {
      const candidates = execFileSync('where.exe', ['python'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line && !line.includes('WindowsApps') && existsSync(line));
      if (candidates.length > 0) {
        return candidates[0];
      }
    } catch {
      // No real python.exe found on PATH.
    }

    throw new Error(
      'Unable to locate a valid Python executable (.venv, py launcher, or PATH). Set PYTHON or create services/slm-inference/.venv.',
    );
  }

  try {
    const posixPy = execFileSync('which', ['python3'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (posixPy && existsSync(posixPy)) {
      return posixPy;
    }
  } catch {
    // Fall through to error.
  }

  throw new Error('Unable to locate a valid Python 3 executable.');
}

const pythonCmd = resolvePythonExecutable();
console.log(`[slm-inference] Using Python: ${pythonCmd}`);

const isTest = process.argv.includes('--test');
const port = process.env.SLM_INFERENCE_PORT ?? '8081';

const args = isTest
  ? ['-m', 'pytest', '-q']
  : ['-m', 'uvicorn', 'app:app', '--host', '127.0.0.1', '--port', port];

const child = spawn(pythonCmd, args, {
  cwd: dir,
  stdio: 'inherit',
  env: {
    ...process.env,
    PYTHONUNBUFFERED: '1',
  },
});

const shutdown = (signal) => {
  if (!child.killed) {
    child.kill(signal);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

child.on('exit', (code) => {
  process.exit(code ?? 0);
});
