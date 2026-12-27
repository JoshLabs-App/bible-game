// 圣经游戏（创世记沙盘，index.html）手机 390 宽冒烟剧本。
// 项目 30 天内只有 2 个 fix 提交且都不是交互 bug，所以先按核心用户流程写 3 条；以后每修一个交互 bug 补一条。
const pointsOf = (page) => page.evaluate(() => document.querySelector('#btn-stele-hub')?.innerText.trim() || '');

export default [
  {
    id: 'scroll-dock',
    name: '手机点「书卷」能展开摩西书卷，点空白处能收回，收回后顶部按钮又点得到',
    async run({ page, h, step, go }) {
      await go('/');
      await h.waitFor(() => page.locator('#btn-mobile-scroll').isVisible(), '打开游戏后没看到「书卷」按钮');
      step('点「书卷」');
      await page.locator('#btn-mobile-scroll').click();
      await h.waitFor(() => page.evaluate(() => document.querySelector('#scripture-dock').getBoundingClientRect().top < innerHeight - 100),
        '点书卷后摩西书卷没升起来（还在屏幕外）');
      await h.waitFor(() => page.evaluate(() => document.querySelector('#btn-play-narration')?.getBoundingClientRect().bottom < innerHeight), '书卷升起后「重听圣言」按钮不在屏幕内');
      step('点空白处收回');
      await page.locator('#mobile-scroll-backdrop').click({ position: { x: 5, y: 5 } });
      await h.waitFor(() => page.evaluate(() => document.querySelector('#scripture-dock').getBoundingClientRect().top >= innerHeight), '点空白处后书卷没收回去');
      step('收回后点「圣卷碑」');
      await page.locator('#btn-stele-hub').click({ timeout: 4000 }).catch(() => { throw new Error('书卷收回后，顶部「圣卷碑」仍被遮罩挡住点不到'); });
      await h.waitFor(() => page.locator('#btn-close-stele-hub').isVisible(), '点圣卷碑后题库没打开');
    },
  },
  {
    id: 'stele-score',
    name: '圣卷碑答题：答错不加分、再选对加 50 分、刷新后分数还在',
    async run({ page, h, step, go }) {
      await go('/');
      const p0 = await pointsOf(page);
      step('打开圣卷碑题库，点第一题「立即答题」');
      await page.locator('#btn-stele-hub').click();
      await page.getByRole('button', { name: '立即答题 +50分' }).first().click();
      await h.waitFor(() => page.locator('.stele-opt-btn').first().isVisible(), '点立即答题后没出现选项');
      step('先选错的（第 2 项）');
      await page.locator('.stele-opt-btn').nth(1).click();
      await h.waitFor(async () => (await page.locator('.stele-opt-btn.wrong').count()) > 0, '选错后没有标红提示');
      if ((await pointsOf(page)) !== p0) throw new Error(`答错也加分了（${p0} → ${await pointsOf(page)}）`);
      step('再选对的（第 1 项）');
      await page.locator('.stele-opt-btn').nth(0).click();
      await h.waitFor(async () => (await pointsOf(page)).startsWith('50分'), `选对后没加到 50 分（现在「${await pointsOf(page)}」）`);
      const p1 = await pointsOf(page);
      step('刷新页面');
      await go('/');
      await h.waitFor(async () => (await pointsOf(page)) === p1, `刷新后分数丢了（应为「${p1}」，现在「${await pointsOf(page)}」）`);
    },
  },
  {
    id: 'chapter-switch',
    name: '打开 50 章目录选第 2 章：标题换成第 2 章，刷新后还停在第 2 章，重置能回第 1 章',
    async run({ page, h, step, go }) {
      await go('/');
      const title = () => page.evaluate(() => document.querySelector('#hud-chapter-title')?.innerText.trim() || '');
      step('打开章节目录');
      // 手机宽度下标题按钮被相邻按钮压窄，真人点它常点到别的按钮；这里用 DOM 点击，只测目录本身（见 docs/OPEN-ITEMS.md）
      await page.evaluate(() => document.querySelector('#btn-open-chapters').click());
      await h.waitFor(() => page.locator('.ch-card-btn').first().isVisible(), '点章节标题后没出现目录');
      step('选第 2 章');
      await page.locator('.ch-card-btn', { hasText: '第 2 章' }).first().click();
      await h.waitFor(async () => /第 2 章/.test(await title()), `选第 2 章后标题没变（现在「${await title()}」）`, 8000);
      step('刷新页面');
      await go('/');
      await h.waitFor(async () => /第 2 章/.test(await title()), `刷新后没停在第 2 章（现在「${await title()}」）`);
      step('目录里点「重置并从何烈山重头体验第 1 章」');
      await page.evaluate(() => document.querySelector('#btn-open-chapters').click());
      await page.locator('#btn-restart-ch1').click();
      await h.waitFor(async () => /第 1 章/.test(await title()), `重置后没回到第 1 章（现在「${await title()}」）`, 8000);
    },
  },
];
