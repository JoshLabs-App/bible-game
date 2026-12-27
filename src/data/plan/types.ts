import type { EraId, SiteMonumentKind } from '../worldGeographyAndEras';

export interface ChapterVerseAnchor {
  /** 当读到第 verse 节时触发 */
  verse: number;
  /** 镜头与人物自动巡航的目标地标 ID */
  siteId: string;
  /** 伴读有料卡片标签 */
  tag: '地理考据' | '希伯来原义' | '救赎圣约' | '经文观察';
  /** 伴读卡片标题 */
  title: string;
  /** 伴读卡片正文（区分圣经原典与历史参照） */
  note: string;
  /** 特殊环境特效：如洪水上涨、硫磺烟火、饥荒旱象 */
  weatherEffect?: 'clear' | 'flood' | 'sodom_fire' | 'starry_covenant' | 'famine';
}

export interface ChapterInteractiveCheckpoint {
  /** 在第几节朗读结束时触发本互动节点 */
  afterVerse: number;
  type: 'march' | 'build' | 'choice';
  siteId: string;
  actionTitle: string;
  actionPrompt: string;
  buttonLabel: string;
  /** 若 type === 'build'，落成何种永久地标 */
  monumentKind?: SiteMonumentKind;
  monumentName?: string;
  /** 若 type === 'choice'，圣经原典印证问答选项 */
  choiceQuote?: string;
  choiceOptions?: Array<{
    label: string;
    sub: string;
    isBiblical: boolean;
    feedback: string;
  }>;
}

export interface GenesisChapterPlan {
  chapter: number;
  eraId: EraId;
  toledotGroup: string;
  title: string;
  subtitle: string;
  patriarchLabel: string;
  startSiteId: string;
  journeySites: string[];
  anchors: ChapterVerseAnchor[];
  checkpoint: ChapterInteractiveCheckpoint;
}
