import ResearchPlaceholder from '../../../../components/ResearchPlaceholder';
import { pageMetadata } from '../../../../lib/metadata';
import { content } from '../../../../content/site';

export const metadata = pageMetadata('en', {
  title: content.en.research.meta.title,
  description: content.en.research.meta.description,
  path: '/en/research',
  languages: { ja: '/research', en: '/en/research' },
});

export default function Page() {
  return <ResearchPlaceholder lang="en" />;
}
