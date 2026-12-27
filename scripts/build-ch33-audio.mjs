#!/usr/bin/env node
/**
 * 创世记第 33 章 · 三层声画演出语音资产离线生成脚本
 * 使用本机 /opt/homebrew/bin/edge-tts 生成 20 条语音（12 条 100% 和合本原典对话 + 8 条旁白解说）到 public/audio/ch33/
 * 仅保留 3 组声线（雅各 / 以扫 / 旁白），并逐条通过 ffprobe / ffmpeg -xerror 校验时长、体积与解码完整性。
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public/audio/ch33');
const EDGE_TTS_BIN = '/opt/homebrew/bin/edge-tts';

const VOICES = {
  narrator: { voice: 'zh-CN-YunyangNeural', rate: '-4%', pitch: '-2Hz', label: '旁白' },
  jacob: { voice: 'zh-CN-YunxiNeural', rate: '-6%', pitch: '-4Hz', label: '雅各' },
  esau: { voice: 'zh-CN-YunjianNeural', rate: '-2%', pitch: '-6Hz', label: '以扫' },
};

const CLIPS = [
  // 12 条 100% 和合本原典角色对话（仅以扫 / 雅各）
  { id: 'd_01', role: 'esau', verse: '33:5上', text: '这些和你同行的是谁呢？' },
  { id: 'd_02', role: 'jacob', verse: '33:5下', text: '这些孩子是神施恩给你的仆人的。' },
  {
    id: 'd_03',
    role: 'esau',
    verse: '33:8上',
    text: '我所遇见的这些群畜是甚么意思呢？',
    ttsText: '我所遇见的这些群畜是什么意思呢？',
  },
  { id: 'd_04', role: 'jacob', verse: '33:8下', text: '是要在我主面前蒙恩的。' },
  { id: 'd_05', role: 'esau', verse: '33:9', text: '兄弟啊，我的已经够了，你的仍归你吧！' },
  {
    id: 'd_06',
    role: 'jacob',
    verse: '33:10',
    text: '不然，我若在你眼前蒙恩，就求你从我手里收下这礼物；因为我见了你的面，如同见了神的面，并且你容纳了我。',
  },
  {
    id: 'd_07',
    role: 'jacob',
    verse: '33:11上',
    text: '求你收下我带来给你的礼物；因为神恩待我，使我充足。',
  },
  { id: 'd_08', role: 'esau', verse: '33:12', text: '我们可以起身前往，我在你前头走。' },
  {
    id: 'd_09',
    role: 'jacob',
    verse: '33:13',
    text: '我主知道孩子们年幼娇嫩，牛羊也正在乳养的时候，若是催赶一天，群畜都必死了。',
  },
  {
    id: 'd_10',
    role: 'jacob',
    verse: '33:14',
    text: '求我主在仆人前头走，我要量着在我面前群畜和孩子的力量慢慢的前行，直走到西珥我主那里。',
  },
  { id: 'd_11', role: 'esau', verse: '33:15上', text: '容我把跟随我的人留几个在你这里。' },
  { id: 'd_12', role: 'jacob', verse: '33:15下', text: '何必呢？只要在我主眼前蒙恩就是了。' },

  // 8 条旁白解说（n_04 更新为 创 33:16 以扫起行回西珥，避免与原典对话重复）
  {
    id: 'n_01',
    role: 'narrator',
    verse: '33:1',
    text: '昨夜雅各在雅博渡口与神摔跤、大腿瘸了。黎明刚亮，哥哥以扫正带着四百人迎面而来。',
  },
  {
    id: 'n_02',
    role: 'narrator',
    verse: '33:6–7',
    text: '家眷依次上前下拜。二十年的夺福怨恨，在哥哥奔跑相拥的眼泪里解开了。',
  },
  {
    id: 'n_03',
    role: 'narrator',
    verse: '33:11下',
    text: '雅各把当年夺走的「祝福」二字亲手奉还，以扫终于收下这份心意。',
  },
  {
    id: 'n_04',
    role: 'narrator',
    verse: '33:16',
    text: '于是，以扫当日起行，回往西珥去了。雅各带着家眷与乳畜，按着孩童的脚力徐徐往疏割前行。',
  },
  {
    id: 'n_05',
    role: 'narrator',
    verse: '33:13',
    text: '小羊和幼童跟不上了，放慢脚步或停下来等一等，别硬催。',
  },
  {
    id: 'n_06',
    role: 'narrator',
    verse: '33:18',
    text: '离开疏割，全队涉过约旦河，平平安安踏入迦南地的示剑城东。',
  },
  {
    id: 'n_07',
    role: 'narrator',
    verse: '33:19',
    text: '一百块银子落地，雅各头一回在应许之地实实在在买下了一块立帐棚的产业。',
  },
  {
    id: 'n_08',
    role: 'narrator',
    verse: '33:20',
    text: '坛名「伊利伊罗伊以色列」——那位在雅博渡口赐他新名的神，如今真是以色列的神。',
  },
];

const sha = (s) => createHash('sha256').update(s).digest('hex');

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    let out = '';
    let err = '';
    const proc = spawn(cmd, args);
    proc.stdout.on('data', (d) => {
      out += d.toString();
    });
    proc.stderr.on('data', (d) => {
      err += d.toString();
    });
    proc.on('error', reject);
    proc.on('close', (code) => {
      if (code === 0) resolve(out);
      else reject(new Error(`${cmd} exited ${code}: ${err.slice(-400)}`));
    });
  });
}

async function probeAudio(filePath, text) {
  const raw = await run('ffprobe', [
    '-v', 'error',
    '-show_entries', 'format=duration,size',
    '-of', 'json',
    filePath,
  ]);
  const meta = JSON.parse(raw);
  const seconds = Number(meta?.format?.duration);
  const bytes = Number(meta?.format?.size);
  const charCount = [...text].filter((c) => /[\p{L}\p{N}]/u.test(c)).length;
  if (!Number.isFinite(seconds) || seconds < Math.max(0.45, charCount * 0.06) || bytes < 1200) {
    throw new Error(`Invalid audio ${filePath}: duration=${seconds}s, bytes=${bytes}, chars=${charCount}`);
  }
  await run('ffmpeg', ['-v', 'error', '-xerror', '-i', filePath, '-f', 'null', '-']);
  return { seconds: Number(seconds.toFixed(2)), bytes };
}

async function generateClip(clip, force) {
  const profile = VOICES[clip.role];
  const dest = path.join(OUT_DIR, `${clip.id}.mp3`);
  const spokenText = clip.ttsText || clip.text;
  if (!force) {
    try {
      const stats = await probeAudio(dest, spokenText);
      return { ...clip, ...profile, ...stats, cached: true };
    } catch {
      // regenerate
    }
  }

  let lastErr;
  for (let attempt = 0; attempt < 4; attempt++) {
    const tmp = `${dest}.${process.pid}.tmp.mp3`;
    try {
      await run(EDGE_TTS_BIN, [
        `--voice=${profile.voice}`,
        `--rate=${profile.rate}`,
        `--pitch=${profile.pitch}`,
        `--text=${spokenText}`,
        `--write-media=${tmp}`,
      ]);
      const stats = await probeAudio(tmp, spokenText);
      await fs.rename(tmp, dest);
      return { ...clip, ...profile, ...stats, cached: false };
    } catch (err) {
      lastErr = err;
      await fs.rm(tmp, { force: true });
      await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
    }
  }
  throw lastErr;
}

async function main() {
  const force = process.argv.includes('--force');
  const onlyIds = new Set(
    process.argv
      .slice(2)
      .filter((a) => !a.startsWith('--'))
  );
  await fs.mkdir(OUT_DIR, { recursive: true });

  // 清理已裁撤的旧版 d_13.mp3，确保目录仅保留 20 条正式音频
  await fs.rm(path.join(OUT_DIR, 'd_13.mp3'), { force: true });

  const results = [];
  const failures = [];
  let cursor = 0;

  async function worker() {
    while (cursor < CLIPS.length) {
      const clip = CLIPS[cursor++];
      const forceThis = force || (onlyIds.size > 0 && onlyIds.has(clip.id));
      try {
        const res = await generateClip(clip, forceThis);
        results.push(res);
        console.log(
          `[OK] ${res.id}.mp3 (${res.label} / ${res.verse}) — ${res.seconds}s, ${(res.bytes / 1024).toFixed(1)} KB${res.cached ? ' [cached]' : ''}`
        );
      } catch (err) {
        failures.push(`${clip.id}: ${err.message}`);
        console.error(`[FAIL] ${clip.id}: ${err.message}`);
      }
    }
  }

  await Promise.all(Array.from({ length: 4 }, worker));
  results.sort((a, b) => a.id.localeCompare(b.id));

  const totalBytes = results.reduce((acc, r) => acc + r.bytes, 0);
  const totalSeconds = Number(results.reduce((acc, r) => acc + r.seconds, 0).toFixed(2));
  console.log(
    JSON.stringify(
      {
        totalClips: CLIPS.length,
        generated: results.length,
        failed: failures.length,
        totalSeconds,
        totalKB: Number((totalBytes / 1024).toFixed(1)),
        manifestSha: sha(results.map((r) => `${r.id}:${r.bytes}:${r.seconds}`).join('|')).slice(0, 12),
      },
      null,
      2
    )
  );

  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
