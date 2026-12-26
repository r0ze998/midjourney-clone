'use client';
import { Component, lazy, Suspense, useEffect, useState, type ComponentType, type ReactNode } from 'react';

// 記事に埋め込む、動く図。src/research/demos に <名前>.tsx を置くだけで <Demo name="名前"> で呼べる。
// 図のプログラムは、その図を使うページだけが読み込む。JS がなければ図は出ず、説明の文（children）が残る。

const loaded = new Map<string, ComponentType>();
function demo(name: string) {
  if (!loaded.has(name)) loaded.set(name, lazy(() => import(`../../research/demos/${name}.tsx`)));
  return loaded.get(name)!;
}

class Boundary extends Component<{ message: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  render() {
    return this.state.failed ? <p role="alert" className="py-6 text-ink-2">{this.props.message}</p> : this.props.children;
  }
}

/** 図の準備が済むまで、触れないようにする。先に触ると、つまみだけが動いて結果は変わらず、食い違ったまま残る */
function Ready({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return <div inert={!ready}>{children}</div>;
}

export default function Demo({ name, text, children }: { name: string; text: { failed: string; noScript: string }; children?: ReactNode }) {
  const Figure = demo(name);
  return (
    <figure className="demo" id={`demo-${name}`}>
      <noscript><p>{text.noScript}</p></noscript>
      <Boundary message={text.failed}>
        <Suspense><Ready><Figure /></Ready></Suspense>
      </Boundary>
      {children && <figcaption>{children}</figcaption>}
    </figure>
  );
}
