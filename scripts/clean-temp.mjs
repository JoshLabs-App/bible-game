#!/usr/bin/env node
/**
 * 构建后轻量临时文件自动清理脚本（外置目录：/Users/you/Desktop/APP/TEMP/BibleGame-TEMP/）
 *
 * 原则：
 * - 严禁误删 artifacts/*-2026-11-17 归档包（已外置到 ../01圣经游戏-本机留存/artifacts/）、根目录双击试玩 .html / .mp4 / .command / .app 与 public/ 游戏资产
 * - 保留：.wrangler、最新 dist / dist-ch33、node_modules
 * - 清理：超过 7 天的临时构建产物（tmp-* / *.tmp / .*.offline.tmp / *.log / 失效 .worktrees / coverage）
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const TEMP_ROOT = path.resolve(ROOT, '../../TEMP/BibleGame-TEMP');
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const daysArg = args.find((a) => a.startsWith('--days='));
const parsedDays = daysArg ? Number(daysArg.slice('--days='.length)) : 7;
const MAX_AGE_DAYS = Number.isFinite(parsedDays) && parsedDays >= 0 ? parsedDays : 7;
const CUTOFF_MS = Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

const PROTECTED_ARTIFACT_RE = /-2026-11-17$/;
const TEMP_FILE_RE = /^(?:npm-debug\.log.*|yarn-error\.log.*|pnpm-debug\.log.*|tmp-.*|\.[0-9a-f-]+\.offline\.tmp|.*\.(?:log|tmp))$/i;
const KEEP_TEMP_ROOT_ENTRIES = new Set(['dist', 'dist-ch33', '.wrangler', 'node_modules', '.cache', '.worktrees']);

const removed = [];

function safeRealpath(p) {
  try {
    return fs.realpathSync(p);
  } catch {
    return null;
  }
}

function removeTarget(targetPath, label) {
  if (dryRun) {
    removed.push(`[dry-run] ${label}`);
    return;
  }
  try {
    fs.rmSync(targetPath, { recursive: true, force: true });
    removed.push(label);
  } catch {
    // 清理脚本不阻断正常构建
  }
}

function getActiveWorktreePaths() {
  const active = new Set();
  try {
    const out = execFileSync('git', ['worktree', 'list', '--porcelain'], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    let currentPath = null;
    let isPrunable = false;
    const flush = () => {
      if (currentPath && !isPrunable) {
        const real = safeRealpath(currentPath);
        active.add(path.resolve(currentPath));
        if (real) active.add(real);
      }
      currentPath = null;
      isPrunable = false;
    };
    for (const line of out.split('\n')) {
      if (line.startsWith('worktree ')) {
        flush();
        currentPath = line.slice('worktree '.length).trim();
      } else if (line.startsWith('prunable')) {
        isPrunable = true;
      } else if (line.trim() === '') {
        flush();
      }
    }
    flush();
  } catch {
    // ignore if git not initialized
  }
  return active;
}

try {
  if (!dryRun) {
    execFileSync('git', ['worktree', 'prune'], { cwd: ROOT, stdio: 'ignore' });
  }
} catch {
  // ignore
}

// 1. 清理超过阈值的非活跃 .worktrees
for (const wtBase of [path.join(ROOT, '.worktrees'), path.join(TEMP_ROOT, '.worktrees')]) {
  const realWt = safeRealpath(wtBase);
  if (!realWt || !fs.existsSync(realWt)) continue;
  const activeWorktrees = getActiveWorktreePaths();
  for (const ent of fs.readdirSync(realWt, { withFileTypes: true })) {
    if (ent.name === '.DS_Store') continue;
    const full = path.join(realWt, ent.name);
    if (activeWorktrees.has(full)) continue;
    try {
      if (fs.lstatSync(full).mtimeMs < CUTOFF_MS) {
        removeTarget(full, `.worktrees/${ent.name}`);
      }
    } catch {
      // ignore
    }
  }
}

// 2. 清理项目根目录与 BibleGame-TEMP 下的过期临时产物（严保根目录 .html/.mp4/.command/.app 与归档包）
for (const scanDir of [ROOT, TEMP_ROOT]) {
  if (!fs.existsSync(scanDir)) continue;
  for (const ent of fs.readdirSync(scanDir, { withFileTypes: true })) {
    if (ent.name === '.DS_Store' || KEEP_TEMP_ROOT_ENTRIES.has(ent.name)) continue;
    const full = path.join(scanDir, ent.name);
    if (ent.name === 'coverage' || ent.name === 'test-results') {
      try {
        if (fs.lstatSync(full).mtimeMs < CUTOFF_MS) {
          removeTarget(full, path.relative(ROOT, full) || ent.name);
        }
      } catch {
        // ignore
      }
      continue;
    }
    if (TEMP_FILE_RE.test(ent.name)) {
      try {
        if (fs.lstatSync(full).mtimeMs < CUTOFF_MS) {
          removeTarget(full, ent.name);
        }
      } catch {
        // ignore
      }
    }
  }
}

// 3. 巡检 artifacts 目录下的临时子项，严格保护 *-2026-11-17 归档包
const artifactsDir = safeRealpath(path.join(ROOT, 'artifacts'));
if (artifactsDir && fs.existsSync(artifactsDir)) {
  for (const ent of fs.readdirSync(artifactsDir, { withFileTypes: true })) {
    if (ent.name === '.DS_Store' || PROTECTED_ARTIFACT_RE.test(ent.name)) continue;
    if (/^(?:tmp-|temp-|scratch-)/i.test(ent.name) || TEMP_FILE_RE.test(ent.name)) {
      const full = path.join(artifactsDir, ent.name);
      try {
        if (fs.lstatSync(full).mtimeMs < CUTOFF_MS) {
          removeTarget(full, `artifacts/${ent.name}`);
        }
      } catch {
        // ignore
      }
    }
  }
}

if (removed.length > 0) {
  console.log(`🧹 clean-temp: cleaned ${removed.length} item(s): ${removed.join(', ')}`);
} else {
  console.log(`🧹 clean-temp: clean (0 expired items, threshold ${MAX_AGE_DAYS}d; *-2026-11-17 archives protected)`);
}
