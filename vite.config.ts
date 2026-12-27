import { defineConfig } from 'vite';
import { rename, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ch13InlineCss } from './scripts/viteCh13Shell.mjs';
import { chapterPreload } from './scripts/viteChapterPreload.mjs';

// Separate builds keep the existing sandbox's single-file exporter self-contained.
export default defineConfig(({ mode }) => {
  if (['jabbok', 'bible', 'ch33page', 'ch13page', 'chapterpage', 'immerse'].includes(mode)) {
    const input =
      mode === 'bible'
        ? 'bible.html'
        : mode === 'ch33page'
          ? 'ch33.html'
          : mode === 'ch13page'
            ? 'ch13.html'
            : mode === 'chapterpage'
              ? 'chapter.html'
              : mode === 'immerse'
                ? 'immerse.html'
                : 'jabbok.html';
    return {
      build: {
        copyPublicDir: false,
        emptyOutDir: false,
        rollupOptions: { input },
      },
      plugins: mode === 'ch13page' ? [ch13InlineCss()] : mode === 'chapterpage' ? [chapterPreload(), ch13InlineCss()] : [],
    };
  }
  if (mode === 'atlas') {
    // 真实地理沙盘独立入口：12 章圣经真实地理考据，2.5D 等轴测
    return {
      build: {
        copyPublicDir: false,
        emptyOutDir: false,
        rollupOptions: { input: 'atlas.html' },
      },
    };
  }
  if (mode === 'ch33only') {
    return {
      build: {
        outDir: 'dist-ch33',
        emptyOutDir: true,
        rollupOptions: { input: 'ch33.html' },
      },
      plugins: [{
        name: 'ch33only-standalone-flagship',
        async closeBundle() {
          const fromHtml = fileURLToPath(new URL('./dist-ch33/ch33.html', import.meta.url));
          const toHtml = fileURLToPath(new URL('./dist-ch33/index.html', import.meta.url));
          await rename(fromHtml, toHtml).catch(() => {});

          const unusedPaths = [
            './dist-ch33/bible.html',
            './dist-ch33/jabbok.html',
            './dist-ch33/cinema_slice.html',
            './dist-ch33/preview.html',
            './dist-ch33/newtestament',
            './dist-ch33/assets/cinema_slice',
            './dist-ch33/video',
            './dist-ch33/scripture',
            './dist-ch33/previews',
            './dist-ch33/audio/sinai',
            './dist-ch33/audio/bgm/bgm_eden.mp3',
            './dist-ch33/audio/bgm/bgm_sinai.mp3',
            './dist-ch33/terrains/abyss_3d.webp',
            './dist-ch33/terrains/creation_3d.webp',
            './dist-ch33/terrains/earth_blue_marble_4k.webp',
            './dist-ch33/terrains/earth_pangaea_supercontinent.webp',
            './dist-ch33/terrains/earth_topology.webp',
            './dist-ch33/terrains/eden_3d.webp',
            './dist-ch33/terrains/near_east_3d.webp',
            './dist-ch33/terrains/sinai_3d.webp',
            './dist-ch33/terrains/tiles',
          ];
          for (const rel of unusedPaths) {
            await rm(fileURLToPath(new URL(rel, import.meta.url)), {
              recursive: true, force: true,
            });
          }
        },
      }],
    };
  }
  return {
    plugins: [chapterPreload(), {
      name: 'keep-generated-narration-on-r2',
      async closeBundle() {
        // Keep source recordings locally; the app loads their published R2 URLs.
        const generatedCopies = ['audio', 'audio-jobs.json', 'audio-manifest.json'];
        for (const name of generatedCopies) {
          await rm(fileURLToPath(new URL(`./dist/newtestament/${name}`, import.meta.url)), {
            recursive: true, force: true,
          });
        }
      },
    }],
  };
});
