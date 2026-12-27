#!/usr/bin/env node
/**
 * 从唯一色彩真源 src/theme/theme-palette.ts 自动生成 src/styles/tokens.css
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { outputFiles } = await build({
  entryPoints: [resolve(root, 'src/theme/theme-palette.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
});

const modUrl = 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64');
const { DARK_THEME_TOKENS, LIGHT_THEME_TOKENS } = await import(modUrl);

function renderBlock(selector, tokens) {
  const lines = Object.entries(tokens).map(([k, v]) => `  ${k}: ${v};`);
  return `${selector} {\n${lines.join('\n')}\n}`;
}

const css = [
  '/* 由 scripts/sync-theme-tokens.mjs 从 src/theme/theme-palette.ts 自动生成，请勿手改色值 */',
  renderBlock(':root', DARK_THEME_TOKENS),
  '',
  renderBlock(":root[data-theme='light']", LIGHT_THEME_TOKENS),
  '',
].join('\n');

const outPath = resolve(root, 'src/styles/tokens.css');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, css, 'utf8');
console.log(`✅ 已同步生成 src/styles/tokens.css（深色 ${Object.keys(DARK_THEME_TOKENS).length} 项 / 浅色 ${Object.keys(LIGHT_THEME_TOKENS).length} 项）`);
