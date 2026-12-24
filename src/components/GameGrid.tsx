'use client';
import { useEffect, useState } from 'react';
import ExternalLink from './ExternalLink';
import type { Game } from '../content/games';
import type { Lang } from '../content/site';

type Ui = { count: string[]; filterLabel: string; all: string; linksLabel: string; noImage: string; externalHint: string };

// 作品のカードの格子と、技術・遊び方での絞り込み。絞り込みは URL の ?tech= にも残す（共有・戻るで同じ絞り込みに）。
export default function GameGrid({ lang, games, tags, ui }: { lang: Lang; games: Game[]; tags: string[]; ui: Ui }) {
  const [tech, setTech] = useState<string | null>(null);

  useEffect(() => {
    const read = () => {
      const t = new URLSearchParams(location.search).get('tech');
      setTech(t && tags.includes(t) ? t : null);
    };
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, [tags]);

  const choose = (t: string | null) => {
    setTech(t);
    const u = new URL(location.href);
    if (t) u.searchParams.set('tech', t);
    else u.searchParams.delete('tech');
    history.pushState(null, '', u);
  };

  const shown = tech ? games.filter((g) => g.tags.includes(tech)) : games;

  return (
    <section className="mt-12" aria-label={ui.filterLabel}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-rule py-4">
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.14em] text-signal" aria-live="polite">
          {ui.count[shown.length - 1] ?? ui.count[0]}
        </p>
        <div role="group" aria-label={ui.filterLabel} className="flex flex-wrap gap-2">
          {[null, ...tags].map((t) => {
            const on = tech === t;
            return (
              <button
                key={t ?? '*'}
                type="button"
                aria-pressed={on}
                onClick={() => choose(t)}
                lang={t ? 'en' : undefined}
                className={`min-h-11 border px-3 font-mono text-[0.6875rem] uppercase tracking-[0.12em] transition-colors ${
                  on ? 'border-signal bg-signal/10 text-signal' : 'border-rule text-ink-2 hover:border-signal/60 hover:text-ink'
                }`}
              >
                {t ?? ui.all}
              </button>
            );
          })}
        </div>
      </div>

      <ul className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {shown.map((g) => (
          <li key={g.id} className="yk-game group flex flex-col border border-rule bg-card/85 backdrop-blur-[2px] transition-colors hover:border-signal/70">
            <div className="relative aspect-video overflow-hidden border-b border-rule bg-paper-2">
              {g.image ? (
                // 画像は 960×540 の webp を書き出し済み。公開先に画像の変換の仕組みがなくても出るよう、そのまま読む
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={g.image}
                  alt={g.imageAlt?.[lang] ?? g.name}
                  width={960}
                  height={540}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-3">
                  <span lang="en" className="font-mono text-[clamp(2rem,5vw,3rem)] text-signal [text-shadow:0_0_18px_rgba(62,240,140,0.45)]">
                    {g.name}
                  </span>
                  <span className="font-mono text-[0.6875rem] uppercase tracking-[0.14em] text-ink-3">{ui.noImage}</span>
                </div>
              )}
              {/* 走査線：MATRIX 調の画面の質感 */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.18)_0_1px,transparent_1px_3px)] opacity-60" />
            </div>

            <div className="flex flex-1 flex-col p-5 lg:p-6">
              <div className="flex items-baseline justify-between gap-4">
                <h2 lang="en" className="font-display text-[1.75rem] font-extrabold uppercase leading-none tracking-[0.01em] [font-variation-settings:'opsz'_72]">
                  {g.name}
                </h2>
                {g.year && <span className="font-mono text-[0.75rem] text-ink-3">{g.year}</span>}
              </div>
              <ul lang="en" className="mt-3 flex flex-wrap gap-1.5">
                {g.tags.map((t) => (
                  <li key={t} className="border border-signal/25 px-2 py-0.5 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-signal/90">
                    {t}
                  </li>
                ))}
              </ul>
              {g.desc && <p className="mt-4 text-[0.875rem] leading-[1.95] text-ink-2">{g.desc[lang]}</p>}

              <div className="mt-auto pt-6">
                <h3 className="sr-only">{ui.linksLabel}</h3>
                <ul>
                  {g.links.map((l) => (
                    <li key={l.href}>
                      <ExternalLink href={l.href} hint={ui.externalHint} className="row-link">
                        <span className={`font-mono text-sm ${l.kind === 'play' ? 'text-signal' : ''}`}>{l.label[lang]}</span>
                        <span className="ml-auto font-mono text-xs text-ink-3">{l.note}</span>
                      </ExternalLink>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
