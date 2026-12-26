import { llmsFull } from '../../lib/research/markdown';

export const dynamic = 'force-static';
export const GET = () => new Response(llmsFull(), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
