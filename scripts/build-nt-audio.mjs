import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import ts from 'typescript';
const voice = 'zh-CN-YunyangNeural';
const dir = 'public/newtestament/audio';
const manifestPath = 'public/newtestament/audio-manifest.json';
const evidencePath = 'public/newtestament/audio-jobs.json';
const sha = s => createHash('sha256').update(s).digest('hex');
async function story(file, name) {
  const source = await fs.readFile(file, 'utf8');
  const js = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
  return (await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64')))[name];
}
const bible = JSON.parse(await fs.readFile('public/scripture/bible.json', 'utf8'));
const groups = [[await story('src/data/lukeStory.ts', 'LUKE_STORY'), 'LUK'], [await story('src/data/actsStory.ts', 'ACTS_STORY'), 'ACT']];
const jobs = [];
for (const [chapters, book] of groups) for (const chapter of chapters) for (const beat of chapter.beats) {
  const [from, to] = beat.verses; const verses = bible[book]?.[chapter.chapter];
  if (!verses || from < 1 || to > verses.length || from > to) throw Error(`Invalid range ${beat.id} ${from}-${to}`);
  const text = verses.slice(from - 1, to).filter(s => s.trim() !== '并于上节').join('');
  if (!text) throw Error(`Empty text ${beat.id}`);
  jobs.push({id: beat.id, book, chapter: chapter.chapter, from, to, text, textSha256: sha(text), voice});
}
if (new Set(jobs.map(j => j.id)).size !== jobs.length) throw Error('Duplicate beat IDs');
await fs.mkdir(dir, {recursive:true});
await fs.writeFile(evidencePath, JSON.stringify({source:'public/scripture/bible.json', voice, jobs}, null, 2));
let manifest = {}; try { manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8')); } catch {}
function run(cmd, args) { return new Promise((resolve, reject) => { let out='', err=''; const p=spawn(cmd,args); p.stdout.on('data', d=>out+=d); p.stderr.on('data', d=>err+=d); p.on('error',reject); p.on('close', c=>c===0 ? resolve(out) : reject(Error(`${cmd} exited ${c}: ${err.slice(-400)}`))); }); }
async function probe(path, text) {
 const meta=JSON.parse(await run('ffprobe',['-v','error','-show_entries','format=duration,size','-of','json',path]));
 const seconds=Number(meta.format.duration), bytes=Number(meta.format.size); const count=[...text].filter(c=>/[\p{L}\p{N}]/u.test(c)).length;
 if (!Number.isFinite(seconds) || seconds < count * 0.065 || seconds > count * 1.5 + 10 || bytes < 1000) throw Error(`Suspicious audio ${path}: ${seconds}s for ${count} chars`);
 await run('ffmpeg',['-v','error','-xerror','-i',path,'-f','null','-']); return {seconds,bytes};
}
let pending = jobs;
if (process.argv.includes('--samples')) pending = [jobs[0], jobs.find(j=>j.id==='luke-24-1'), jobs.find(j=>j.id==='acts-28-1')];
let cursor=0, done=0, failures=[], manifestWrite=Promise.resolve();
async function worker() { while(cursor<pending.length) { const job=pending[cursor++]; const dest=`${dir}/${job.id}.mp3`; try {
 let stats; if (manifest[job.id]?.textSha256===job.textSha256 && manifest[job.id]?.voice===voice) { try {stats=await probe(dest,job.text);} catch {} }
 if (!stats) { let error; for (let attempt=0;attempt<4;attempt++) {const temp=`${dest}.${process.pid}.tmp`; try {await run('/opt/homebrew/bin/edge-tts',['--voice',voice,'--text',job.text,'--write-media',temp]); stats=await probe(temp,job.text); await fs.rename(temp,dest); break;} catch(e) {error=e; await fs.rm(temp,{force:true}); await new Promise(r=>setTimeout(r,1000*(attempt+1)));}} if(!stats) throw error; }
 manifest[job.id]={src:`/newtestament/audio/${job.id}.mp3`,textSha256:job.textSha256,...stats,voice}; done++;
 manifestWrite = manifestWrite.then(async () => { await fs.writeFile(`${manifestPath}.${process.pid}.tmp`, JSON.stringify(manifest,null,2)); await fs.rename(`${manifestPath}.${process.pid}.tmp`,manifestPath); }); await manifestWrite;
 if(done%20===0 || done===pending.length) console.log(`Complete ${done}/${pending.length}`);
 } catch(e) {failures.push(`${job.id}: ${e.message}`); console.error(failures.at(-1));} } }
await Promise.all(Array.from({length:5},worker));
console.log(JSON.stringify({jobs:jobs.length,completed:done,failed:failures.length})); if(failures.length) process.exitCode=1;
