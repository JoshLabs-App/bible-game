/** 章节导航共用：把 src/data/chapterNav.ts 读成对象（esbuild 打包，不新增依赖）。可选 mutate：[[旧文本, 新文本]]，给「故意破坏」自检用。 */
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export const root = resolve(import.meta.dirname, '..');
export async function loadNav(mutate = []) {
  let code = readFileSync(resolve(root, 'src/data/chapterNav.ts'), 'utf8');
  for (const [a, b] of mutate) {
    if (!code.includes(a)) throw new Error('自检：找不到要破坏的文本 ' + a);
    code = code.replace(a, b);
  }
  const r = await build({ stdin: { contents: code, loader: 'ts', resolveDir: root }, bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
  return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
}
