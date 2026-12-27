/**
 * 第 13 章试玩页的构建插件（只在 --mode ch13page 用）：
 * 把页面样式（约 8 KB，压缩后 2–3 KB）直接内联进 ch13.html。
 * 原因：样式文件是阻塞首绘的外链，手机 4G 下多一个往返（约 100 毫秒）；内联后首屏出字不再等它。
 */
export function ch13InlineCss() {
  return {
    name: 'ch13-inline-css',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle;
        if (!bundle) return html;
        let out = html;
        for (const [name, asset] of Object.entries(bundle)) {
          if (asset.type !== 'asset' || !name.endsWith('.css')) continue;
          const re = new RegExp(`<link[^>]+href="[^"]*${name.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}"[^>]*>`);
          if (!re.test(out)) continue;
          const css = String(asset.source).replace(/<\/style/gi, '<\\/style');
          out = out.replace(re, () => `<style>${css}</style>`);
          delete bundle[name];
        }
        return out;
      },
    },
  };
}
