import { researchViewport } from '../lib/metadata';

// 研究の置き場の明るい・暗いを、描く前に決める小さなスクリプト（読み込み直後に色が入れ替わるのを防ぐ）。
// 選んだことがあればそれに、なければ端末の設定に合わせる。端末の設定が変われば付いていく。
// JS がなければ、サイトのほかのページと同じ暗い色のまま。
const [light, dark] = (researchViewport.themeColor as { color: string }[]).map((t) => t.color);
export const RESEARCH_THEME = `(function(){var d=document.documentElement,m=matchMedia('(prefers-color-scheme: light)');function set(e){var t=e&&e.detail;try{t=t||localStorage.getItem('yk-theme')}catch(x){}if(t!=='light'&&t!=='dark')t=m.matches?'light':'dark';d.setAttribute('data-theme',t);document.querySelectorAll('meta[name="theme-color"]').forEach(function(x){x.content=t==='light'?'${light}':'${dark}'})}set();m.addEventListener('change',function(){set()});addEventListener('yk-theme',set);addEventListener('storage',function(){set()})})();`;
