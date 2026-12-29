import ResearchPlaceholder from '../../../components/ResearchPlaceholder';
import { pageMetadata } from '../../../lib/metadata';
import { content } from '../../../content/site';

export const metadata = pageMetadata('ja', {
  title: content.ja.research.meta.title,
  description: content.ja.research.meta.description,
  path: '/research',
  languages: { ja: '/research', en: '/en/research' },
});

export default function Page() {
  return <ResearchPlaceholder lang="ja" />;
}
