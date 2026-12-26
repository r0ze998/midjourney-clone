import { notFound } from 'next/navigation';
import { ResearchArticle, articleMetadata, articleParams } from '../../../../../../components/research/ResearchPages';
import { findEntry } from '../../../../../../lib/research/content';

type Props = { params: Promise<{ section: string; slug: string }> };
const entry = async ({ params }: Props) => {
  const { section, slug } = await params;
  return findEntry('en', section, slug) ?? notFound();
};

export const dynamicParams = false;
export const generateStaticParams = () => articleParams('en');
export const generateMetadata = async (props: Props) => articleMetadata(await entry(props));

export default async function Page(props: Props) {
  return <ResearchArticle entry={await entry(props)} />;
}
