'use client';

/** 明るい・暗いの切り替え。選んだほうを覚える（最初に決めるのは app/researchTheme.ts） */
export default function ThemeToggle({ label }: { label: string }) {
  const toggle = () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('yk-theme', next); } catch { /* 保存できない設定でも、このページでは切り替わる */ }
    dispatchEvent(new CustomEvent('yk-theme', { detail: next }));
  };
  return (
    <button type="button" onClick={toggle} aria-label={label} title={label} className="ml-auto grid size-11 shrink-0 place-items-center text-ink-2 transition-colors hover:text-ink">
      <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
        <circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M10 2.75a7.25 7.25 0 0 1 0 14.5z" fill="currentColor" />
      </svg>
    </button>
  );
}
