import type { ReactNode } from 'react';
import type { Content } from '../../content/site';
import CopyButton from './CopyButton';

/** コード枠。配るファイルには名前が付き、長いものは枠の中で送る */
export default function CodeBlock({ lang, file, lines = 1, ui, children }: {
  lang?: string; file?: string; lines?: number; ui: Content['research']; children: ReactNode;
}) {
  const name = file?.split('/').pop();
  return (
    <figure className="code" id={name ? `file-${name}` : undefined}>
      <figcaption>
        <span className="min-w-0 truncate">{name ?? (lang || 'text')}</span>
        {name && <span className="text-ink-3">{ui.lines(lines)}</span>}
        <CopyButton label={ui.copy} done={ui.copied} failed={ui.copyFailed} className="ml-auto" />
      </figcaption>
      <pre tabIndex={0} lang="en" className={lines > 40 ? 'max-h-[34rem]' : undefined}>{children}</pre>
    </figure>
  );
}
