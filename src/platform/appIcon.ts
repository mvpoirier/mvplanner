// The MVP app icon, drawn once and used everywhere: the Mac app's Dock icon, the website's
// browser-tab icon and home-screen icon, and the logo in the ☰ panel. One drawing, so they match.

/** 256 px app icon: navy binder cover, ruled white page, rings, a tilted sticky note, "MV" + orange "P". */
export function drawAppIcon(size = 256): string {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  g.scale(size / 256, size / 256);
  const rr = (x: number, y: number, w: number, h: number, r: number) => {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
  };
  const cover = g.createLinearGradient(0, 0, 256, 256);
  cover.addColorStop(0, '#2457a7');
  cover.addColorStop(1, '#15376f');
  rr(16, 16, 224, 224, 50);
  g.fillStyle = cover;
  g.fill();
  // page
  rr(62, 40, 156, 176, 10);
  g.fillStyle = '#f8f8f5';
  g.fill();
  // light grey ruled lines
  g.strokeStyle = '#d5dae2';
  g.lineWidth = 2;
  for (let y = 66; y < 206; y += 14) {
    g.beginPath();
    g.moveTo(74, y);
    g.lineTo(206, y);
    g.stroke();
  }
  // rings
  for (const y of [88, 168]) {
    rr(40, y - 8, 46, 16, 8);
    g.fillStyle = '#c7ced9';
    g.fill();
  }
  // tilted sticky note
  g.save();
  g.translate(174, 172);
  g.rotate(-0.16);
  g.shadowColor = 'rgba(0,0,0,0.25)';
  g.shadowBlur = 6;
  g.shadowOffsetY = 3;
  g.fillStyle = '#fde68a';
  g.fillRect(-25, -24, 50, 48);
  g.restore();
  // MV + orange P
  g.font = '800 52px -apple-system, system-ui, sans-serif';
  g.textBaseline = 'alphabetic';
  const mv = 'MV';
  const total = g.measureText('MVP').width;
  const x0 = 140 - total / 2;
  g.fillStyle = '#1d3f7a';
  g.fillText(mv, x0, 132);
  g.fillStyle = '#c2410c';
  g.fillText('P', x0 + g.measureText(mv).width, 132);
  return c.toDataURL('image/png');
}


/** Point the page's icons (browser tab, home screen) at the app icon. */
export function applyWebIcons(): void {
  if (typeof document === 'undefined') return;
  const set = (rel: string, href: string, sizes?: string) => {
    let el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
    if (!el) {
      el = document.createElement('link');
      el.rel = rel;
      document.head.appendChild(el);
    }
    el.type = 'image/png';
    el.href = href;
    if (sizes) el.setAttribute('sizes', sizes);
  };
  try {
    set('icon', drawAppIcon(64), '64x64');
    set('apple-touch-icon', drawAppIcon(180), '180x180');
  } catch {
    /* canvas unavailable: keep the static icons from index.html */
  }
}
