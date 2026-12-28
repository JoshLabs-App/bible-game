# Bible Game 

> **Main development repository / 开发主仓（2026-12-27 迁移定版）** — formerly `bible-game-oss`, now `JoshLabs-App/bible-game`. The private archive is `bible-game-old` (frozen backup, full history + content data). This repo is code + empty structure only: B-class content (lesson/scripture text, BGM/music tracks, art packs) is never committed here — the Gate workflow (gitleaks + content check) enforces it.
>
> 本仓为开发主仓（原 `bible-game-oss`）；私有仓 `bible-game-old` 为冻结备份。本仓只含代码与空结构，B 类内容（讲义/经文/BGM/美术）绝不入仓，Gate 门禁自动拦截。


A browser Bible adventure game: TypeScript/Vite engine, chapter/geography game data structures, and a Godot 3D prototype.

浏览器圣经冒险游戏：TypeScript/Vite 引擎、章节/地理游戏数据结构与 Godot 3D 原型。

> This repository is a open-source main repository: **code and empty content
> structure only**, with no commit history. Content data, internal documents
> and credentials are excluded.
>
> 本仓为干净开源快照：**只含代码与空内容结构**，无提交历史；内容数据、内部文档与凭证均已排除。

## Run / 运行

`npm install && npm run dev` (Vite). Godot prototype under `godot_3d/`. Scripture text, sprite/terrain art and background music are loaded from `public/` at runtime and are not in this repo — see `public/README.md`.

`npm install && npm run dev`（Vite）。Godot 原型在 `godot_3d/`。经文、精灵/地形美术与背景音乐运行时从 `public/` 加载，不在本仓——见 `public/README.md`。

## Content & copyright / 内容与版权

**No scripture text, sprite art or music is included.** Bible translation text belongs to its rights holders; sprite/terrain artwork and BGM whose provenance could not be verified as fully self-owned, plus large source images, are excluded. Only game code and self-owned game-design data structures are open-sourced. Supply your own licensed text/art/audio at runtime.

**本仓不含经文、精灵美术与音乐。**圣经译本版权归其权利人；来源无法确认为完全自有的精灵/地形美术与 BGM、以及大原图已排除。开源的只是游戏代码与自有游戏设计数据结构；运行时请提供你自己已授权的经文/美术/音频。

## License / 许可证

Code is licensed under **MIT** — see [LICENSE](LICENSE).
代码以 **MIT** 许可证发布，见 [LICENSE](LICENSE)。

## Trademark / 商标

The project name, logos and brand artwork are trademarks of JoshLabs and are
**not** licensed under MIT. Forks must use a different name and branding.
项目名称、标志与品牌美术为 JoshLabs 商标，**不在** MIT 授权范围内；派生项目须改用其他名称与品牌。

## Contributing / Security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).
