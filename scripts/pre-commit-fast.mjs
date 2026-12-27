#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const t0 = performance.now();
const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const stagedRaw = execFileSync(
  'git',
  ['diff', '--cached', '--name-only', '--diff-filter=ACMR'],
  { cwd: rootDir, encoding: 'utf8' },
);
const stagedFiles = stagedRaw
  .split(/\r?\n/)
  .map((s) => s.trim())
  .filter(Boolean);

if (stagedFiles.length === 0) {
  process.exit(0);
}

// 0. 模块边界 + 单文件 ≤800 行门禁（scripts/boundaries.config.json）
const boundRes = spawnSync(process.execPath, [resolve(rootDir, 'scripts/check-boundaries.mjs')], {
  cwd: rootDir,
  stdio: 'inherit',
});
if ((boundRes.status ?? 1) !== 0) {
  process.exit(boundRes.status ?? 1);
}

// 1. 业务层零野生色值硬门禁（毫秒级）
const colorRes = spawnSync(process.execPath, [resolve(rootDir, 'scripts/check-hardcoded-colors.mjs')], {
  cwd: rootDir,
  stdio: 'inherit',
});
if ((colorRes.status ?? 1) !== 0) {
  process.exit(colorRes.status ?? 1);
}

// 2. 自动重扫生成 docs/CODE_MAP.md 并随本次提交一并暂存
const mapRes = spawnSync(process.execPath, [resolve(rootDir, 'scripts/gen-code-map.mjs')], {
  cwd: rootDir,
  stdio: 'inherit',
});
if ((mapRes.status ?? 1) !== 0) {
  process.exit(mapRes.status ?? 1);
}
if (existsSync(resolve(rootDir, 'docs/CODE_MAP.md'))) {
  execFileSync('git', ['add', '--', 'docs/CODE_MAP.md'], { cwd: rootDir });
}

// 2b. 章数据（src/data/chapters/genNN.ts、dev/genNN.ts）有改动：重新生成章登记表并随本次提交一并暂存（章数据任务不手改登记表）
if (stagedFiles.some((rel) => /^src\/data\/chapters\/(dev\/)?gen\d\d\.ts$/.test(rel))) {
  const chRes = spawnSync(process.execPath, [resolve(rootDir, 'scripts/gen-chapter-index.mjs')], { cwd: rootDir, stdio: 'inherit' });
  if ((chRes.status ?? 1) !== 0) process.exit(chRes.status ?? 1);
  execFileSync('git', ['add', '--', 'src/data/chapters/index.gen.ts', 'src/data/chapters/index.dev.gen.ts', 'src/data/chapters/index.gen.json'], { cwd: rootDir });
}

// 3. 暂存 TS 文件 esbuild 秒级语法快检
const tsFiles = stagedFiles.filter(
  (rel) => /\.(ts|tsx)$/.test(rel) && !rel.endsWith('.d.ts') && existsSync(resolve(rootDir, rel)),
);

if (tsFiles.length > 0) {
  const { transformSync } = await import('esbuild');
  const syntaxErrors = [];

  for (const rel of tsFiles) {
    const abs = resolve(rootDir, rel);
    const code = readFileSync(abs, 'utf8');
    const loader = rel.endsWith('.tsx') ? 'tsx' : 'ts';
    try {
      transformSync(code, { loader, sourcefile: rel, logLevel: 'silent' });
    } catch (err) {
      if (Array.isArray(err?.errors) && err.errors.length > 0) {
        for (const item of err.errors) {
          const loc = item.location
            ? `${item.location.file || rel}:${item.location.line}:${item.location.column}`
            : rel;
          syntaxErrors.push(`${loc} - ${item.text}`);
        }
      } else {
        syntaxErrors.push(`${rel} - ${err?.message ?? String(err)}`);
      }
    }
  }

  if (syntaxErrors.length > 0) {
    console.error('❌ [pre-commit] 暂存文件存在 TS 语法错误，已拦截提交：');
    for (const msg of syntaxErrors) {
      console.error(`  ${msg}`);
    }
    process.exit(1);
  }
}

const elapsedMs = Math.round(performance.now() - t0);
console.log(`✅ [pre-commit] 色彩门禁、代码地图对齐与 TS 语法校验通过 (暂存 ${stagedFiles.length} 个文件，耗时 ${elapsedMs}ms)`);
