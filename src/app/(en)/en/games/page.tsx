import GamesPage from '../../../../components/GamesPage';
import { buildMetadata } from '../../../../lib/metadata';

export const metadata = buildMetadata('en', 'games');

export default function Page() {
  return <GamesPage lang="en" />;
}
