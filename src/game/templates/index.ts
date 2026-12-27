/** 线上模板表：做好一个登记一行（模板任务只新增自己的文件并在这里加一行）。 */
import type { TemplateTable } from '../shell/types';
import { templateA } from './a';
import { templateC } from './c';
import { templateD } from './d';
import { templateE } from './e';
import { templateI } from './i';
import { templateH } from './h';

export const TEMPLATES: TemplateTable = { A: templateA, C: templateC, D: templateD, I: templateI, E: templateE, H: templateH };
