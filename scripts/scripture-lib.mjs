/** 经文脚本共用：把生成的 TS 数据文件读成对象（经 esbuild 打包，不新增依赖）。 */
import { build } from 'esbuild';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const importData = async (code) => {
  const r = await build({ stdin: { contents: code, resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'silent' });
  return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].text).toString('base64'));
};

/** 返回 { 章号: ChapterScripture }，只含 genesis/chNN.ts 里真有的文件 */
export async function loadGeneratedChapters() {
  const lines = [], names = [];
  for (let c = 1; c <= 50; c++) {
    const n = String(c).padStart(2, '0');
    lines.push(`import { GEN_CH${n} } from './src/data/scripture/genesis/ch${n}';`);
    names.push(`${c}: GEN_CH${n}`);
  }
  const mod = await importData(`${lines.join('\n')}\nexport const ALL = { ${names.join(', ')} };`);
  return mod.ALL;
}

export async function loadIndex() {
  return importData(`export * from './src/data/scripture/genesis/index';`);
}
export { root, join };
