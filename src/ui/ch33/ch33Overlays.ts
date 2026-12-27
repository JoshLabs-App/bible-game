import {
  CH32_BRIDGE_VERSES,
  CH33_ACTS,
  CH33_BIG_IDEA,
  CH33_CROSS_REFS,
  CH33_DISCOVERIES,
  CH33_GIFT_BREAKDOWN,
  CH33_REFLECTION_CARDS,
  CH33_VERSES,
  type DiscoveryId,
} from '../../data/ch33GameStudy';
import {
  ESAU_FOUR_VERBS,
  type Ch33ActId,
  type Ch33GameState,
  type FamilyGroupId,
} from '../../game/ch33/ch33Types';

const esc = (raw: string) =>
  raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const GROUP_LABELS: Record<FamilyGroupId, { title: string; sub: string }> = {
  maids: { title: '使女与孩子', sub: '辟拉 · 悉帕' },
  leah: { title: '利亚与孩子', sub: '流便 · 犹大等' },
  rachel: { title: '拉结与约瑟', sub: '最深爱的妻儿' },
};

export function getActHeading(act: Ch33ActId): string {
  if (act === 'epilogue') return '终章 · 经文的留白';
  const found = CH33_ACTS.find((a) => a.id === act);
  return found ? found.title : '创世记 33 章';
}

export function renderDeckHtml(s: Ch33GameState, isAtBowSpot: boolean): string {
  if (s.act === 'dawn') {
    if (s.dawnPhase === 'crouch') {
      const pct = Math.round(s.liftProgress * 100);
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 32:30–31 · 毗努伊勒</span>
          <span class="ch33-deck-meta">昨夜与神摔跤，天亮了</span>
        </div>
        <p class="ch33-deck-lead">天亮了，他的大腿瘸了——扶起雅各，迎接二十年未见的哥哥</p>
        <div class="ch33-btn-row">
          <button type="button" class="ch33-btn primary hold-btn" data-hold="dawn_lift">
            <span class="ch33-hold-fill" style="width:${pct}%"></span>
            <span>↑ 点按或上滑扶起雅各</span>
            <small>感受昨夜留下的跛脚余痛</small>
          </button>
        </div>
      `;
    }
    if (s.dawnPhase === 'risen') {
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 32:31</span>
          <span class="ch33-deck-meta">日头刚出来</span>
        </div>
        <p class="ch33-deck-lead">「我面对面见了神，我的性命仍得保全。」</p>
        <p class="ch33-deck-sub">雅各瘸着腿望向东方，远方的山谷正在扬起一片尘烟……</p>
      `;
    }
    return `
      <div class="ch33-deck-head">
        <span class="ch33-verse-chip">创 33:1</span>
        <span class="ch33-deck-meta">四百人迎面而来</span>
      </div>
      <p class="ch33-deck-lead">雅各举目观看，见以扫来了，后头跟着四百人。</p>
      <div class="ch33-btn-row">
        <button type="button" class="ch33-btn primary" data-act="dawn_next">
          <span>迎上前去 · 安排家眷 ›</span>
        </button>
      </div>
    `;
  }

  if (s.act === 'ranks') {
    if (s.ranksPhase === 'arrange') {
      const placed = new Set(Object.values(s.rankSlots).filter(Boolean));
      const allPlaced = Boolean(s.rankSlots.front && s.rankSlots.mid && s.rankSlots.back);
      const groupBtns = (['maids', 'leah', 'rachel'] as FamilyGroupId[])
        .map((gid) => {
          const isSel = s.selectedGroup === gid;
          const isPlaced = placed.has(gid);
          const slotName =
            s.rankSlots.front === gid
              ? '已放最前'
              : s.rankSlots.mid === gid
                ? '已放中列'
                : s.rankSlots.back === gid
                  ? '已放尽后'
                  : GROUP_LABELS[gid].sub;
          return `<button type="button" class="ch33-btn ${isSel ? 'selected' : isPlaced ? 'done' : ''}" data-act="pick_group:${gid}">
            <span>${GROUP_LABELS[gid].title}</span>
            <small>${slotName}</small>
          </button>`;
        })
        .join('');
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:1–2 · 布阵</span>
          <span class="ch33-deck-meta">按你的直觉排列</span>
        </div>
        <p class="ch33-deck-lead">四百人正迎面逼近。你会把三队家眷怎样排在前、中、后？</p>
        <p class="ch33-deck-sub">点下方一队即可自动落位，再点任意两队或画布阵位可互换。</p>
        <div class="ch33-btn-grid-3">${groupBtns}</div>
        ${
          allPlaced
            ? `<div class="ch33-btn-row"><button type="button" class="ch33-btn primary" data-act="confirm_ranks"><span>排好了 · 看看雅各当年怎样排 ›</span></button></div>`
            : ''
        }
      `;
    }

    if (s.ranksPhase === 'compare') {
      const snap = s.playerSnapshot;
      const myFront = snap?.front ? GROUP_LABELS[snap.front].title : '';
      const myBack = snap?.back ? GROUP_LABELS[snap.back].title : '';
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:2 · 经文对照</span>
          <span class="ch33-deck-meta">已点亮查考发现 ①</span>
        </div>
        <p class="ch33-deck-lead">${
          s.playerMatchedBible
            ? '你的排法，与那天清晨的雅各一模一样。'
            : `你把「${myFront}」放在最前、「${myBack}」放在最后；而雅各是这样排的：`
        }</p>
        <div class="ch33-note-box">
          <strong>创 33:2 原文：</strong>叫两个使女和她们的孩子在<strong>前头</strong>，利亚和她的孩子在<strong>后头</strong>，拉结和约瑟在<strong>尽后头</strong>。<br/>
          他在极度恐惧中，按「可以损失的顺序」把最爱藏到了离危险最远的地方。
        </div>
        <div class="ch33-btn-row">
          <button type="button" class="ch33-btn primary" data-act="ranks_continue">
            <span>${s.playerMatchedBible ? '但排完后，雅各自己走去了哪里？ ›' : '调整为雅各当年的排阵 ›'}</span>
          </button>
        </div>
      `;
    }

    return `
      <div class="ch33-deck-head">
        <span class="ch33-verse-chip">创 33:3 · 转折</span>
        <span class="ch33-deck-meta">他自己在他们前头过去</span>
      </div>
      <p class="ch33-deck-lead">拉结和约瑟退到了尽后头。接着，瘸着腿的雅各独自走到了全家人最前头。</p>
      <div class="ch33-btn-row">
        <button type="button" class="ch33-btn primary" data-act="ranks_continue">
          <span>随雅各独自走向哥哥 ›</span>
        </button>
      </div>
    `;
  }

  if (s.act === 'bows') {
    if (s.bowsPhase === 'approach') {
      const bowPct = Math.round(s.bowHoldProgress * 100);
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:3 · 七次俯伏</span>
          <span class="ch33-deck-meta" id="ch33-bow-meta">已俯伏 ${s.bowCount} / 7 次</span>
        </div>
        <p class="ch33-deck-lead" id="ch33-bow-lead">${
          isAtBowSpot
            ? `已抵第 ${s.bowCount + 1} 处印记——轻按或继续按住，俯伏在地`
            : '按住或轻点下方按钮，瘸步走向哥哥并一连七次俯伏'
        }</p>
        <div class="ch33-btn-row">
          <button type="button" class="ch33-btn primary hold-btn" data-hold="walk" data-act="bow_stride">
            <span class="ch33-hold-fill" style="width:${bowPct}%"></span>
            <span id="ch33-bow-btn-title">${
              isAtBowSpot ? `俯伏在地（第 ${s.bowCount + 1} / 7 拜）` : `按住或轻点 · 瘸步上前（${s.bowCount}/7）`
            }</span>
            <small id="ch33-bow-btn-sub">单指长按可一气连走带拜，也可节奏点按</small>
          </button>
        </div>
      `;
    }

    if (s.bowsPhase === 'esau_run') {
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:4</span>
          <span class="ch33-deck-meta">防线一秒作废</span>
        </div>
        <p class="ch33-deck-lead">第七次俯伏刚落——以扫丢开四百人，独自全速跑了过来！</p>
      `;
    }

    if (s.bowsPhase === 'embrace') {
      const doneCount = s.countedVerbs.filter(Boolean).length;
      const verbsHtml = ESAU_FOUR_VERBS.map(
        (v) => `<button type="button" class="ch33-btn ${s.countedVerbs[v.id] ? 'done' : ''}" data-act="verb:${v.id}">
          <span>${s.countedVerbs[v.id] ? '✓ ' : ''}${v.label}</span>
          <small>${v.verse}</small>
        </button>`
      ).join('');
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:4 · 数一数以扫的动作</span>
          <span class="ch33-deck-meta">${doneCount} / 4 全是哥哥主动</span>
        </div>
        <p class="ch33-deck-lead">整夜的防线瞬间作废。点一点，数出经文里以扫做的四个动作：</p>
        <div class="ch33-verbs-grid">${verbsHtml}</div>
        ${
          doneCount >= 4
            ? `<div class="ch33-btn-row"><button type="button" class="ch33-btn primary" data-act="start_family_bow"><span>继续 · 家眷前来见以扫 ›</span></button></div>`
            : ''
        }
      `;
    }

    if (s.bowsPhase === 'family_bow') {
      const labels = ['两个使女和她们的孩子前来下拜（33:6）', '利亚和她的孩子也前来下拜（33:7）', '随后约瑟和拉结也前来下拜（33:7）'];
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:5–7</span>
          <span class="ch33-deck-meta">二十年积怨在泪水中解开</span>
        </div>
        <p class="ch33-deck-lead">${labels[Math.min(2, s.familyBowIndex)]}</p>
      `;
    }

    return `
      <div class="ch33-deck-head">
        <span class="ch33-verse-chip">创 33:4–7 · 拥抱礼成</span>
        <span class="ch33-deck-meta">已点亮查考发现 ②</span>
      </div>
      <p class="ch33-deck-lead">礼物还在后头，哥哥已经跑过来抱住了他。</p>
      <div class="ch33-btn-row">
        <button type="button" class="ch33-btn primary" data-act="goto:blessing">
          <span>进入下一幕 · 五群牲畜与「我的祝福」 ›</span>
        </button>
      </div>
    `;
  }

  if (s.act === 'blessing') {
    if (s.blessingPhase === 'panim') {
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:8–10 · 两张脸的次序</span>
          <span class="ch33-deck-meta">希伯来原文 פָּנִים (panim)</span>
        </div>
        <p class="ch33-deck-lead">以扫推辞说：「兄弟啊，我的已经够了！」雅各怎样回应？</p>
        <div class="ch33-note-box">
          昨夜 <strong>创 32:30</strong>：「我面对面见了神（panim），我的性命仍得保全。」<br/>
          今晨 <strong>创 33:10</strong>：点按以扫的脸或下方晨光镜片，照见两张脸的次序。
        </div>
        <div class="ch33-btn-row">
          <button type="button" class="ch33-btn primary" data-act="apply_panim">
            <span>✦ 映照以扫之面 · 「如同见了神的面」</span>
          </button>
        </div>
      `;
    }

    if (s.blessingPhase === 'seal') {
      const breakdown = CH33_GIFT_BREAKDOWN.map((b) => `${b.label}${b.count}`).join(' · ');
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:11 · 破译原文换词</span>
          <span class="ch33-deck-meta">和合本都译作「礼物」</span>
        </div>
        <p class="ch33-deck-lead">33:11 雅各再三恳求以扫收下这 550 头牲畜（${breakdown}，另有驼驹）。原文在这里换了一个词——选出那块词印：</p>
        ${
          s.gen27Peeked
            ? `<div class="ch33-note-box"><strong>二十年前 · 创 27:36：</strong>${esc(CH33_CROSS_REFS.gen27_36.text)}</div>`
            : ''
        }
        <div class="ch33-btn-grid-2">
          <button type="button" class="ch33-btn ${s.minhahTried ? 'warn' : ''}" data-act="seal:minhah">
            <span class="ch33-hebrew-word">מִנְחָה</span>
            <span>minḥāh · 赔礼 / 贡物</span>
            <small>用于创 33:10</small>
          </button>
          <button type="button" class="ch33-btn" data-act="seal:berakah">
            <span class="ch33-hebrew-word">בְּרָכָה</span>
            <span>berakah · 我的祝福</span>
            <small>与二十年前某词相同</small>
          </button>
        </div>
        <div class="ch33-btn-row">
          <button type="button" class="ch33-btn" data-act="peek_gen27">
            <span>${s.gen27Peeked ? '收起二十年前经文' : '🔍 翻看二十年前（创 27:35–36）对照'}</span>
          </button>
        </div>
      `;
    }

    return `
      <div class="ch33-deck-head">
        <span class="ch33-verse-chip">创 33:11 · 把祝福还回去</span>
        <span class="ch33-deck-meta">已点亮查考发现 ③ ④</span>
      </div>
      <div class="ch33-note-box">
        <strong>他把当年抢来的东西，用当年那个名字（berakah），亲手还了回去。</strong><br/>
        羊群牛群还得起，但以扫失去的二十年谁也还不起——真实的悔改带着归还，而归还不了的那一部分，由基督替我们承担。
      </div>
      <div class="ch33-btn-row">
        <button type="button" class="ch33-btn primary" data-act="goto:pace">
          <span>继续 · 以扫邀约同行（创 33:12–16） ›</span>
        </button>
      </div>
    `;
  }

  if (s.act === 'pace') {
    if (s.pacePhase === 'intro') {
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:12–14 · 婉拒疾行</span>
          <span class="ch33-deck-meta">亲自带领慢行牧队</span>
        </div>
        <p class="ch33-deck-lead">以扫想在前头带路疾行；雅各顾念孩子娇嫩、牛羊正在乳养，要量着他们的力量慢慢走。</p>
        <div class="ch33-btn-row">
          <button type="button" class="ch33-btn primary" data-act="start_herding">
            <span>举起牧杖 · 照着孩童与乳畜的脚力出发 ›</span>
          </button>
        </div>
      `;
    }

    if (s.pacePhase === 'herding') {
      const needUnit = s.tenders.find((t) => t.needsCare || t.stamina < 55);
      const pct = Math.round(s.caravanProgress);
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:13–14 · 牧者节奏</span>
          <span class="ch33-deck-meta" id="ch33-pace-pct">路程 ${pct}% · 遇陡坡浅溪须放慢</span>
        </div>
        <p class="ch33-deck-sub" id="ch33-pace-sub">${
          s.haltedByStrain
            ? '队伍已停步喘息！请点「照应掉队」或切到「停步休整」恢复活力。'
            : needUnit
              ? `${needUnit.label}有些吃力——轻点画布光圈或下方「照应」安抚！`
              : '切勿盲目追赶以扫的快步，稳住稚童与母羊的节奏抵达岔路口。'
        }</p>
        <div class="ch33-btn-grid-3">
          <button type="button" class="ch33-btn ${s.paceMode === 'rest' ? 'selected' : ''}" data-act="pace:rest">
            <span>停步休整</span><small>回满活力</small>
          </button>
          <button type="button" class="ch33-btn ${s.paceMode === 'slow' ? 'selected' : ''}" data-act="pace:slow">
            <span>缓行体恤</span><small>稳步前行</small>
          </button>
          <button type="button" class="ch33-btn ${s.paceMode === 'rush' ? 'warn' : ''}" data-act="pace:rush">
            <span>跟上以扫</span><small>催赶易伤群畜</small>
          </button>
        </div>
        <div class="ch33-btn-row ${needUnit ? '' : 'hidden'}" id="ch33-soothe-row">
          <button type="button" class="ch33-btn primary" data-act="soothe_tender" id="ch33-btn-soothe">
            <span id="ch33-soothe-label">🔔 俯身照应 · ${needUnit ? needUnit.label : '队伍'}</span>
          </button>
        </div>
      `;
    }

    if (s.pacePhase === 'guards_choice') {
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:15 · 岔路口告别</span>
          <span class="ch33-deck-meta">以扫提议留人护送</span>
        </div>
        <p class="ch33-deck-lead">以扫说：「容我把跟随我的人留几个在你这里。」雅各怎样答复？</p>
        <div class="ch33-btn-grid-2">
          <button type="button" class="ch33-btn ${s.guardsTriedAccept ? 'warn' : ''}" data-act="guards:accept">
            <span>留下几位随从同行</span>
            <small>看看会发生什么</small>
          </button>
          <button type="button" class="ch33-btn" data-act="guards:decline">
            <span>「何必呢？」</span>
            <small>只要在我主眼前蒙恩就是了</small>
          </button>
        </div>
      `;
    }

    return `
      <div class="ch33-deck-head">
        <span class="ch33-verse-chip">创 33:16</span>
        <span class="ch33-deck-meta">以扫当日起行，回往西珥去了</span>
      </div>
      <p class="ch33-deck-lead">兄弟终于挥手别过。刚才雅各嘴上说「直走到西珥我主那里」——接下来，他的脚走向了哪里？</p>
      <div class="ch33-btn-row">
        <button type="button" class="ch33-btn primary" data-act="goto:crossroads">
          <span>摊开河谷地图 · 看雅各的实际去向 ›</span>
        </button>
      </div>
    `;
  }

  if (s.act === 'crossroads') {
    if (s.crossroadsPhase === 'compass') {
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:14 ↔ 33:17 · 河谷罗盘</span>
          <span class="ch33-deck-meta">点按地图三处地标对比</span>
        </div>
        <p class="ch33-deck-lead">三个方向摆在眼前：先点一点「西珥」与「伯特利」，再看雅各实际走向何方。</p>
        <div class="ch33-btn-grid-3">
          <button type="button" class="ch33-btn ${s.examinedSeir ? 'done' : ''}" data-act="compass:seir">
            <span>南 · 西珥</span><small>嘴上答应之地</small>
          </button>
          <button type="button" class="ch33-btn ${s.examinedBethel ? 'done' : ''}" data-act="compass:bethel">
            <span>西南 · 伯特利</span><small>20年前许愿处</small>
          </button>
          <button type="button" class="ch33-btn" data-act="compass:succoth">
            <span>西 · 疏割</span><small>实际迈出的脚踪</small>
          </button>
        </div>
      `;
    }

    if (s.crossroadsPhase === 'succoth') {
      const doneAll = s.succothHouse && s.succothBooths >= 2;
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:17 · 疏割（棚）</span>
          <span class="ch33-deck-meta">已点亮查考发现 ⑤</span>
        </div>
        <p class="ch33-deck-lead">雅各没有去西珥，往疏割去，为自己盖造房屋，又为牲畜搭棚。</p>
        <div class="ch33-btn-grid-2">
          <button type="button" class="ch33-btn ${s.succothHouse ? 'done' : ''}" data-act="succoth:house" ${s.succothHouse ? 'disabled' : ''}>
            <span>${s.succothHouse ? '✓ 房屋已盖造' : '为自己盖造房屋'}</span>
            <small>游牧族长罕见建屋定居</small>
          </button>
          <button type="button" class="ch33-btn ${s.succothBooths >= 2 ? 'done' : ''}" data-act="succoth:booth" ${s.succothBooths >= 2 ? 'disabled' : ''}>
            <span>${s.succothBooths >= 2 ? '✓ 牲畜棚已搭成' : `为牲畜搭棚 (${s.succothBooths}/2)`}</span>
            <small>疏割即「棚」的意思</small>
          </button>
        </div>
        ${
          doneAll
            ? `<div class="ch33-btn-row"><button type="button" class="ch33-btn primary" data-act="goto_ford"><span>继续向西 · 涉渡约旦河去示剑 ›</span></button></div>`
            : ''
        }
      `;
    }

    if (s.crossroadsPhase === 'ford') {
      const pct = Math.round(s.fordProgress * 100);
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:18 · 涉渡约旦河</span>
          <span class="ch33-deck-meta" id="ch33-ford-pct">渡河进度 ${pct}%</span>
        </div>
        <p class="ch33-deck-lead">雅各从巴旦亚兰回来的时候，平平安安地到了迦南地的示剑城。</p>
        <div class="ch33-btn-row">
          <button type="button" class="ch33-btn primary hold-btn" data-hold="ford" data-act="ford_step">
            <span class="ch33-hold-fill" style="width:${pct}%"></span>
            <span>按住或轻点 · 涉渡约旦河 →</span>
            <small>踏入迦南地示剑城东</small>
          </button>
        </div>
      `;
    }

    if (s.crossroadsPhase === 'scale') {
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:19 · 一百块银子买地</span>
          <span class="ch33-deck-meta">古银 qesitah · ${s.silverCount} / 100</span>
        </div>
        <p class="ch33-deck-lead">向示剑的父亲、哈抹的子孙，称付一百块银子买下支帐棚的那块地。</p>
        <div class="ch33-btn-row">
          ${
            s.silverCount < 100
              ? `<button type="button" class="ch33-btn primary" data-act="scale:silver"><span>⚖ 投入 25 块银子配平天平（${s.silverCount}/100）</span></button>`
              : `<button type="button" class="ch33-btn primary" data-act="goto_altar"><span>地已买下、帐棚已支 · 在此筑坛 ›</span></button>`
          }
        </div>
      `;
    }

    if (s.crossroadsPhase === 'altar') {
      return `
        <div class="ch33-deck-head">
          <span class="ch33-verse-chip">创 33:20 · 垒石筑坛</span>
          <span class="ch33-deck-meta">已垒原石 ${s.altarStones} / 3 层</span>
        </div>
        <p class="ch33-deck-lead">在城东购得的土地上，亲手垒起未凿原石祭坛。</p>
        <div class="ch33-btn-row">
          <button type="button" class="ch33-btn primary" data-act="altar:stone">
            <span>🪨 搬放第 ${s.altarStones + 1} 层原石（${s.altarStones}/3）</span>
          </button>
        </div>
      `;
    }

    return `
      <div class="ch33-deck-head">
        <span class="ch33-verse-chip">创 33:20 · 为祭坛命名</span>
        <span class="ch33-deck-meta">辨析雅各三处命名</span>
      </div>
      <p class="ch33-deck-lead">原石祭坛已立，余烬微明。雅各在示剑为这座坛起什么名字？</p>
      ${s.altarNameWrong ? `<div class="ch33-note-box">${esc(s.altarNameWrong)}</div>` : ''}
      <div class="ch33-btn-grid-3">
        <button type="button" class="ch33-btn" data-act="altar_name:peniel">
          <span>毗努伊勒</span><small>神之面</small>
        </button>
        <button type="button" class="ch33-btn" data-act="altar_name:el_elohe_israel">
          <span>伊利伊罗伊以色列</span><small>神、以色列的神</small>
        </button>
        <button type="button" class="ch33-btn" data-act="altar_name:el_bethel">
          <span>伊勒伯特利</span><small>伯特利之神</small>
        </button>
      </div>
    `;
  }

  // Epilogue: 终章留白 + 《查到》六大要点与三条安静提问
  const ref = CH33_REFLECTION_CARDS[s.reflectionIndex];
  const chipsHtml = CH33_DISCOVERIES.map(
    (d) => `<button type="button" class="ch33-seal-chip" data-open-discovery="${d.id}">✦ ${esc(d.shortTitle)}</button>`
  ).join('');

  return `
    <div class="ch33-deck-head">
      <span class="ch33-verse-chip">第 33 章通关 · 经文的留白</span>
      <span class="ch33-deck-meta">${s.discoveries.size} / 6 查考要点已点亮</span>
    </div>
    <p class="ch33-big-idea">${esc(CH33_BIG_IDEA)}</p>
    <p class="ch33-deck-sub">坛是真的，敬拜是真的——但经文一句没评，只把西珥、疏割与伯特利并排放着，然后进入 34 章。</p>
    <div class="ch33-seal-chips">${chipsHtml}</div>
    <div class="ch33-reflection-box">
      <div class="ch33-reflection-head">
        <span>${esc(ref.eyebrow)} · ${esc(ref.anchor)}</span>
        <button type="button" class="ch33-mini-link" data-act="next_reflection">换一题 ›</button>
      </div>
      <p class="ch33-reflection-q">${esc(ref.question)}</p>
    </div>
    <div class="ch33-btn-grid-2">
      <button type="button" class="ch33-btn primary" data-act="open_study_discoveries">
        <span>翻阅全章查考笔记</span>
      </button>
      <button type="button" class="ch33-btn" data-act="replay_all">
        <span>再玩一次第 33 章</span>
      </button>
    </div>
  `;
}

export function renderStudySheetBody(
  tab: 'discoveries' | 'scripture' | 'acts',
  s: Ch33GameState,
  soundEnabled: boolean,
  focusDiscovery?: DiscoveryId | null
): string {
  if (tab === 'discoveries') {
    const cards = CH33_DISCOVERIES.map((d) => {
      const unlocked = s.discoveries.has(d.id);
      const isFocus = focusDiscovery === d.id;
      if (!unlocked) {
        return `<article class="ch33-study-card is-locked" data-disc="${d.id}">
          <span class="ch33-sheet-eyebrow">要点 ${d.order} · ${esc(d.verses)} · 游玩至该幕自动点亮</span>
          <h3>🔒 ${esc(d.shortTitle)}</h3>
          <p>在主线关卡中亲手走过这一段经文，即可解锁原典观察与《查到》深度辨析。</p>
        </article>`;
      }
      return `<article class="ch33-study-card" data-disc="${d.id}" ${isFocus ? 'data-focus="1"' : ''}>
        <span class="ch33-sheet-eyebrow">✦ 要点 ${d.order} · ${esc(d.verses)}${d.hebrewTerm ? ` · ${esc(d.hebrewTerm)}（${esc(d.hebrewMeaning ?? '')}）` : ''}</span>
        <h3>${esc(d.title)}</h3>
        <p><strong>核心发现：</strong>${esc(d.oneLineInsight)}</p>
        <p>${esc(d.observation)}</p>
        <blockquote class="ch33-study-quote"><strong>${esc(d.crossRefLabel)}：</strong>${esc(d.crossRefQuote)}</blockquote>
        <p><strong>神学与生命：</strong>${esc(d.theologyNote)}</p>
        ${
          d.pitfallCheck
            ? `<div class="ch33-pitfall-box"><strong>常见误读：</strong>${esc(d.pitfallCheck.misreading)}<br/><strong>回到经文：</strong>${esc(d.pitfallCheck.correction)}</div>`
            : ''
        }
      </article>`;
    }).join('');
    return `
      <article class="ch33-study-card">
        <span class="ch33-sheet-eyebrow">《查到》本课一句话主旨</span>
        <p><strong>${esc(CH33_BIG_IDEA)}</strong></p>
      </article>
      ${cards}
    `;
  }

  if (tab === 'scripture') {
    const actRange: Record<Ch33ActId, [number, number]> = {
      dawn: [0, 0],
      ranks: [1, 2],
      bows: [3, 7],
      blessing: [8, 11],
      pace: [12, 16],
      crossroads: [17, 20],
      epilogue: [1, 20],
    };
    const [lo, hi] = actRange[s.act];
    const bridgeHtml = CH32_BRIDGE_VERSES.map(
      (v) => `<div class="ch33-verse-row ${s.act === 'dawn' ? 'is-current' : ''}">
        <span class="ch33-verse-num">${v.chapter}:${v.verse}</span>
        <span>${esc(v.text)}</span>
      </div>`
    ).join('');
    const ch33Html = CH33_VERSES.map(
      (v) => `<div class="ch33-verse-row ${v.verse >= lo && v.verse <= hi ? 'is-current' : ''}">
        <span class="ch33-verse-num">${v.verse}</span>
        <span>${esc(v.text)}</span>
      </div>`
    ).join('');
    return `
      <article class="ch33-study-card">
        <span class="ch33-sheet-eyebrow">衔接经文 · 创世记 32:30–31（和合本）</span>
        ${bridgeHtml}
      </article>
      <article class="ch33-study-card">
        <span class="ch33-sheet-eyebrow">创世记第 33 章全文（和合本 · 共 20 节）</span>
        ${ch33Html}
      </article>
    `;
  }

  // acts & settings tab
  const actsHtml = CH33_ACTS.map(
    (a) => `<button type="button" class="ch33-act-jump-card" data-jump-act="${a.id}">
      <strong>第 ${a.index + 1} 幕 · ${esc(a.title)}（${esc(a.verses)}）</strong>
      <small>${esc(a.tagline)}</small>
    </button>`
  ).join('');
  return `
    <article class="ch33-study-card">
      <span class="ch33-sheet-eyebrow">自由跳幕重温</span>
      ${actsHtml}
      <button type="button" class="ch33-act-jump-card" data-jump-act="epilogue">
        <strong>终章 · 经文的留白与全景地图</strong>
        <small>西珥、疏割与伯特利的三线对照</small>
      </button>
    </article>
    <article class="ch33-study-card">
      <span class="ch33-sheet-eyebrow">试玩设置</span>
      <p>当前声音状态：<strong>${soundEnabled ? '已开启（原典真人朗读 + 触觉音效）' : '已静音（字幕自动推进）'}</strong></p>
      <div class="ch33-btn-grid-2">
        <button type="button" class="ch33-sheet-close" data-setting="toggle_sound">${soundEnabled ? '切换静音' : '开启声音'}</button>
        <button type="button" class="ch33-sheet-close" data-setting="restart">从破晓重头再玩</button>
      </div>
    </article>
  `;
}
