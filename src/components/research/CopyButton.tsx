'use client';
import { useEffect, useRef, useState } from 'react';

interface Props {
  /** コピーする文。なければ、同じ枠（figure）の中のコードを写す */
  text?: string;
  /** この URL の中身を写す（ページの .md 用） */
  href?: string;
  label: string;
  done: string;
  failed: string;
  className?: string;
}

/** コピーのボタン。結果は、ボタンの文字と読み上げの両方で知らせる */
export default function CopyButton({ text, href, label, done, failed, className = '' }: Props) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (state === 'idle') return;
    const timer = setTimeout(() => setState('idle'), 2400);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    try {
      if (href) {
        const page = fetch(href).then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))));
        // Safari は、押した直後に書き込みを始めないと許可しない。中身は約束（Promise）のまま渡す
        if (typeof ClipboardItem === 'function') {
          await navigator.clipboard.write([new ClipboardItem({ 'text/plain': page.then((t) => new Blob([t], { type: 'text/plain' })) })]);
        } else await navigator.clipboard.writeText(await page);
      } else {
        await navigator.clipboard.writeText(text ?? button.current?.closest('figure')?.querySelector('pre')?.textContent ?? '');
      }
      setState('done');
    } catch {
      setState('failed');
    }
  };

  return (
    <button ref={button} type="button" onClick={copy} className={`research-button ${className}`}>
      <span aria-live="polite">{state === 'idle' ? label : state === 'done' ? done : failed}</span>
    </button>
  );
}
