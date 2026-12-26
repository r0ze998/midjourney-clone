import { skillIndex } from '../../../../lib/research/registry';

// AI のスキルの一覧。npx skills add https://www.yukikaze.games がここを読む
export const dynamic = 'force-static';
export const GET = () => Response.json(skillIndex());
