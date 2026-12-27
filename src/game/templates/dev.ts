/** 开发和测试用的模板表（假章）。线上入口不 import 本文件。 */
import { devTap } from './devTap';
import { devWalk } from './devWalk';
import type { TemplateTable } from '../shell/types';
import { TEMPLATES } from './index';

export const DEV_TEMPLATES: TemplateTable = { ...TEMPLATES, 'dev-tap': devTap, 'dev-walk': devWalk };
