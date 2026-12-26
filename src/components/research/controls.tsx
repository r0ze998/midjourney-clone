'use client';
import { useId, type CSSProperties, type ReactNode } from 'react';

// 動く図で使い回す操作の部品。新しい図を作るときも、ここから選べば見た目と使い勝手がそろう。
// 押す場所の文字は選択できなくしている（select-none）。少し引きずって押すと、文字の選択とみなされて効かないため。

/** つまみ。今の値を、名前の右に出す */
export function Slider({ label, value, min, max, step = 1, show = String, disabled, onChange }: {
  label: string; value: number; min: number; max: number; step?: number;
  /** 値の見せ方。読み上げにも使う */
  show?: (value: number) => string;
  disabled?: boolean; onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className={disabled ? 'opacity-50' : undefined}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="shrink-0 font-medium tabular-nums">{show(value)}</output>
      </div>
      <input
        id={id} type="range" className="slider -my-1.5" min={min} max={max} step={step} value={value} disabled={disabled}
        aria-valuetext={show(value)} style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function Check({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer select-none items-center gap-3">
      <input type="checkbox" className="size-4.5 shrink-0 accent-ai" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

/** いくつかから 1 つを選ぶ、横並びのボタン */
export function Choice<T extends string>({ legend, value, options, onChange }: {
  legend: ReactNode; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset>
      <legend className="mb-1.5">{legend}</legend>
      <div className="choice">
        {options.map((o) => (
          <label key={o.value} className="select-none">
            <input type="radio" className="sr-only" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
