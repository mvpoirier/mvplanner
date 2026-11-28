// Realistic page turn for the binder spread.
//
// Just before the week changes, captureSpread() copies both pages as they look now. After React
// has drawn the new week, <PageTurn> builds a sheet from three hinged strips (so it bends as it
// travels): the old page on its front, the new page on its back. The old opposite page stays on
// top of the new one until the sheet lands on it, and a shadow sweeps across the page being
// revealed. The sheet hinges on the middle of the spread, which is the rings for 2- and 3-ring
// binders and the stitched seam for the notebook; the rings and stitching are drawn above it.

import React, { useLayoutEffect, useRef, useState } from 'react';

type Snapshot = { left: HTMLElement; right: HTMLElement };
let pending: Snapshot | null = null;

const SEGMENTS = 3;
export const TURN_MS = 700;

function cleanClone(el: Element): HTMLElement {
  const c = el.cloneNode(true) as HTMLElement;
  c.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  c.removeAttribute('id');
  c.setAttribute('aria-hidden', 'true');
  c.setAttribute('inert', '');
  return c;
}

/** Call right before changing week: copies the two visible pages. */
export function captureSpread(): void {
  const l = document.querySelector('.spread-wrapper > .paper-left');
  const r = document.querySelector('.spread-wrapper > .paper-right');
  pending = l && r ? { left: cleanClone(l), right: cleanClone(r) } : null;
}

function reducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** A copy of `page`, sized w×h and shifted so this strip shows the part from `offset` px. */
function placeCopy(host: HTMLElement, page: HTMLElement, w: number, h: number, offset: number) {
  const c = page.cloneNode(true) as HTMLElement;
  c.style.position = 'absolute';
  c.style.top = '0';
  c.style.left = `${-offset}px`;
  c.style.width = `${w}px`;
  c.style.height = `${h}px`;
  c.style.margin = '0';
  host.appendChild(c);
}

export const PageTurn: React.FC<{ dir: 'next' | 'prev' | null; turnKey: number }> = ({ dir, turnKey }) => {
  const layerRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);

  useLayoutEffect(() => {
    const snap = pending;
    pending = null;
    const layer = layerRef.current;
    if (!dir || !snap || !layer || reducedMotion()) {
      setActive(false);
      return;
    }
    const spread = layer.parentElement;
    const newLeft = spread?.querySelector(':scope > .paper-left');
    const newRight = spread?.querySelector(':scope > .paper-right');
    if (!spread || !newLeft || !newRight) return;

    const W = (newRight as HTMLElement).offsetWidth;
    const H = (newRight as HTMLElement).offsetHeight;
    const segW = W / SEGMENTS;
    const next = dir === 'next';
    // next: front = old right page, back = new left page; old left stays put underneath until covered.
    // prev: front = old left page, back = new right page; old right stays put underneath until covered.
    const front = next ? snap.right : snap.left;
    const back = next ? cleanClone(newLeft) : cleanClone(newRight);
    const stay = next ? snap.left : snap.right;

    layer.querySelectorAll('[data-fill]').forEach((n) => n.replaceChildren());
    const under = layer.querySelector('[data-fill="under"]') as HTMLElement;
    placeCopy(under, stay, W, H, 0);
    for (let k = 0; k < SEGMENTS; k++) {
      const f = layer.querySelector(`[data-fill="f${k}"]`) as HTMLElement;
      const b = layer.querySelector(`[data-fill="b${k}"]`) as HTMLElement;
      // Strip k counts outwards from the spine.
      const frontOffset = next ? k * segW : (SEGMENTS - 1 - k) * segW;
      const backOffset = next ? (SEGMENTS - 1 - k) * segW : k * segW;
      placeCopy(f, front, W, H, frontOffset);
      placeCopy(b, back, W, H, backOffset);
    }
    layer.style.setProperty('--seg-w', `${segW}px`);
    setActive(true);
    const t = window.setTimeout(() => setActive(false), TURN_MS + 40);
    return () => window.clearTimeout(t);
  }, [turnKey, dir]);

  const strip = (k: number, child?: React.ReactNode) => (
    <div className={`turn-seg turn-seg-${k}`}>
      <div className="turn-face turn-front">
        <div className="turn-fill" data-fill={`f${k}`} />
        <div className="turn-shade-front" />
      </div>
      <div className="turn-face turn-back">
        <div className="turn-fill" data-fill={`b${k}`} />
        <div className="turn-shade-back" />
      </div>
      {child}
    </div>
  );

  return (
    <div
      ref={layerRef}
      className={`page-turn-layer ${active ? 'turning' : ''} turn-${dir ?? 'none'}`}
      aria-hidden="true"
      key={turnKey}
    >
      <div className="turn-under">
        <div className="turn-fill" data-fill="under" />
      </div>
      <div className="turn-cast" />
      <div className="turn-leaf">{strip(0, strip(1, strip(2)))}</div>
    </div>
  );
};
