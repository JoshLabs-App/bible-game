import type { GuidedChapterScript, TaskIconKind } from './guidedCreationChapters';
import { GENESIS_STORY_CONTENT } from './genesisStoryContent';
import { GENESIS_50_PLANS } from './genesis50ChaptersPlan';
import { MIDDLE_EAST_SITES } from './worldGeographyAndEras';

/** Shared witness actions keep all chapters playable without inventing biblical dialogue. */
export function buildGenesisStoryScripts(): Record<number, GuidedChapterScript> {
  return Object.fromEntries(Object.values(GENESIS_STORY_CONTENT)
    .filter(story => ![1, 2, 33].includes(story.chapter))
    .map(story => {
      const ch = story.chapter;
      const plan = GENESIS_50_PLANS[ch];
      const script: GuidedChapterScript = {
        chapter: ch,
        chapterTitle: `创世记 第 ${ch} 章 · ${plan.title}`,
        chapterSubtitle: story.time,
        beats: story.beats.map((beat, index) => {
          const site = MIDDLE_EAST_SITES[beat.site];
          const iconKind: TaskIconKind = /坛|约|祝福/.test(beat.title) ? 'silver_altar' : /牧|羊|牲畜/.test(beat.title) ? 'blessing_flock' : 'family_ranks';
          return {
            id: `ch${ch}_story_${index + 1}`, stepBadge: `创 ${ch}:${beat.verses[0]}–${beat.verses[1]} · 第 ${index + 1}/${story.beats.length} 幕`,
            shortTab: beat.title, title: beat.title,
            startVerse: beat.verses[0], endVerse: beat.verses[1],
            visualStage: 'scripture_journey', cameraZoom: 1.25,
            focusGrid: { gx: site.gx, gy: site.gy },
            mosesQuestion: beat.observation, mythBrokenTag: story.time,
            guidedInstruction: `前往地图目标，开启本幕经文。${beat.action}`,
            tasks: [{ id: `t_ch${ch}_story_${index + 1}`, label: `前往 · ${beat.title}`, mapPrompt: `${beat.title} · ${site.name}`,
              gx: site.gx, gy: site.gy, iconKind, unlockVerses: beat.verses,
              rewardToast: `创 ${ch}:${beat.verses[0]}–${beat.verses[1]} · 已开启` }],
            study: {
              geoAndRelation: { title: `${site.name} · 前后衔接`, body: `${index === 0 ? story.previous : story.beats[index - 1].observation} ${beat.observation}` },
              scriptureDetail: { title: '逐节找证据', body: `${beat.action} ${beat.observation}` },
              hebrewAndRedemption: { title: '经文意义', body: beat.meaning },
              worldHistorySync: { title: '时间依据与阅读边界', body: `${story.timeBasis} ${story.caution}${index === story.beats.length - 1 ? ` 接下来：${story.next}` : ''}` },
            },
          };
        }),
        review: {
          title: `第 ${ch} 章 · 经文温习`, subtitle: story.time,
          fourDimTakeaways: [{ badge: '时间', text: story.timeBasis }, { badge: '衔接', text: story.next }, { badge: '留意', text: story.caution }],
          questions: [{ id: `review_ch${ch}`, dimBadge: '经文观察', question: story.question,
            verseHint: `创世记第 ${ch} 章`, options: [story.answer, ...story.distractors].map((label, i) => ({ label, isCorrect: i === 0, explanation: story.explanation })) }],
          nextChapterButtonLabel: ch === 50 ? '全书完成' : `继续第 ${ch + 1} 章`,
        },
      };
      return [ch, script];
    }));
}
