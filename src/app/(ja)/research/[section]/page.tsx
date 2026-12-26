import { ResearchSection, sectionMetadata, sectionParams } from '../../../../components/research/ResearchPages';

type Props = { params: Promise<{ section: string }> };

export const dynamicParams = false;
export const generateStaticParams = sectionParams;
export const generateMetadata = async ({ params }: Props) => sectionMetadata('ja', (await params).section);

export default async function Page({ params }: Props) {
  return <ResearchSection lang="ja" section={(await params).section} />;
}
