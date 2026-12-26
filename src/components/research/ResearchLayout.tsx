import type { ReactNode } from 'react';
import '../../app/research.css';
import { RESEARCH_THEME } from '../../app/researchTheme';

/** /research と /en/research の下のページだけに掛かる層：明暗の決定と、AI への目次の案内 */
export default function ResearchLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: RESEARCH_THEME }} />
      <link rel="describedby" type="text/plain" href="/llms.txt" />
      {children}
    </>
  );
}
