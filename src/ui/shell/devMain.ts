/** 开发入口（shell-dev.html）：线上章 + 开发假章、线上模板 + dev 模板。线上入口不引用本文件。 */
import { CHAPTER_LOADERS } from '../../data/chapters/index.gen';
import { DEV_CHAPTER_LOADERS } from '../../data/chapters/index.dev.gen';
import { DEV_TEMPLATES } from '../../game/templates/dev';
import { startShellApp } from './shellApp';

void startShellApp({ loaders: { ...CHAPTER_LOADERS, ...DEV_CHAPTER_LOADERS }, templates: DEV_TEMPLATES });
