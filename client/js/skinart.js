/* Texturas das skins temáticas de armas. Cada tema tem o próprio desenho (não é só troca de cor) e cada arma sorteia
   detalhes diferentes (a semente inclui o nome da arma). Tudo em canvas pequeno (máx. 512 px), desenhado uma vez e guardado. */
'use strict';
const SKINART = (() => {
  const TAU = Math.PI * 2;
  const alpha = (x, a, fn) => { x.save(); x.globalAlpha = a; fn(); x.restore() };
  const glow = (x, col, blur, fn) => { x.save(); x.shadowColor = col; x.shadowBlur = blur; fn(); x.restore() };
  const poly = (x, pts) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath() };
  const blobs = (x, n, col, a0, rmin, rmax, s) => { for (let i = 0; i < n; i++) { const cx = rr(0, s), cy = rr(0, s), r = rr(rmin, rmax), g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalAlpha = a0; x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2) } x.globalAlpha = 1 };
  return {
    camufl(x, s, a, b, c) { for (let i = 0; i < 80; i++) { x.fillStyle = i % 2 ? b : c; const cx = rr(0, s), cy = rr(0, s); x.beginPath(); x.moveTo(cx, cy); for (let k = 0; k < 7; k++) { const an = k / 7 * TAU, r = rr(s / 26, s / 9); x.lineTo(cx + Math.cos(an) * r * 1.5, cy + Math.sin(an) * r * .8) } x.fill() } },
    industrial(x, s, a, b, c) {
      const h = s * .1; x.save(); x.beginPath(); x.rect(0, s * .42, s, h); x.clip(); x.fillStyle = b; x.fillRect(0, s * .42, s, h); x.fillStyle = a; for (let i = -4; i < 24; i++) { x.beginPath(); x.moveTo(i * s / 12, s * .42 + h); x.lineTo(i * s / 12 + s / 24, s * .42 + h); x.lineTo(i * s / 12 + s / 24 + h, s * .42); x.lineTo(i * s / 12 + h, s * .42); x.fill() } x.restore();
      x.fillStyle = c; for (let i = 0; i < 26; i++) { x.globalAlpha = .55; x.beginPath(); x.arc(rr(0, s), rr(0, s), s / 150, 0, TAU); x.fill() } x.globalAlpha = 1;
      x.strokeStyle = c; for (let i = 0; i < 40; i++) { x.globalAlpha = rr(.08, .3); x.lineWidth = rr(.5, 1.6); const px = rr(0, s), py = rr(0, s); x.beginPath(); x.moveTo(px, py); x.lineTo(px + rr(-s / 7, s / 7), py + rr(-s / 40, s / 40)); x.stroke() } x.globalAlpha = 1;
      x.fillStyle = b; x.font = `bold ${s / 14 | 0}px sans-serif`; x.globalAlpha = .7; x.fillText('MK-' + (R() * 90 + 10 | 0), s * .06, s * .2); x.globalAlpha = 1;
    },
    ninja(x, s, a, b, c) {
      blobs(x, 14, b, .18, s / 8, s / 3, s);
      x.strokeStyle = c; x.lineCap = 'round'; for (let i = 0; i < 9; i++) { x.globalAlpha = rr(.08, .22); x.lineWidth = rr(s / 60, s / 18); x.beginPath(); const px = rr(-20, s), py = rr(0, s); x.moveTo(px, py); x.bezierCurveTo(px + s / 5, py - s / 10, px + s / 3, py + s / 9, px + s / 2 + rr(0, s / 4), py + rr(-s / 12, s / 12)); x.stroke() } x.globalAlpha = 1;
      for (let i = 0; i < 6; i++) { const cx = rr(s * .08, s * .92), cy = rr(s * .12, s * .88), r = rr(s / 28, s / 16); glow(x, b, 8, () => { x.fillStyle = b; x.beginPath(); for (let k = 0; k < 8; k++) { const an = k / 8 * TAU + .4, rad = k % 2 ? r * .38 : r; x.lineTo(cx + Math.cos(an) * rad, cy + Math.sin(an) * rad) } x.closePath(); x.fill() }) }
      x.strokeStyle = b; x.lineWidth = s / 140; x.globalAlpha = .8; x.beginPath(); x.moveTo(0, s * .5); x.lineTo(s, s * .5); x.stroke(); x.globalAlpha = 1;
    },
    fogo(x, s, a, b, c) {
      const g = x.createLinearGradient(0, s, 0, 0); g.addColorStop(0, c); g.addColorStop(.32, b); g.addColorStop(.75, a); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(0, 0, s, s);
      for (let k = 0; k < 3; k++) { x.fillStyle = [a, b, c][k]; x.globalAlpha = [.85, .7, .75][k]; for (let i = 0; i < 16; i++) { const px = rr(0, s), base = s * (1 - rr(0, .4) * (k + 1) / 2), hgt = rr(s * .12, s * .38) / (k * .5 + 1), w = rr(s / 40, s / 16); x.beginPath(); x.moveTo(px - w, base); x.bezierCurveTo(px - w, base - hgt * .5, px + w * .3, base - hgt * .6, px, base - hgt); x.bezierCurveTo(px + w * .6, base - hgt * .5, px + w, base - hgt * .2, px + w, base); x.fill() } } x.globalAlpha = 1;
      x.fillStyle = c; for (let i = 0; i < 40; i++) { x.globalAlpha = rr(.4, 1); x.fillRect(rr(0, s), rr(0, s * .8), s / 170, s / 170) } x.globalAlpha = 1;
    },
    gelo(x, s, a, b, c) {
      const g = x.createLinearGradient(0, 0, s, s); g.addColorStop(0, a); g.addColorStop(.5, b); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(0, 0, s, s);
      x.strokeStyle = c; for (let i = 0; i < 26; i++) { x.globalAlpha = rr(.25, .7); x.lineWidth = rr(.6, 1.8); let px = rr(0, s), py = rr(0, s); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += rr(-s / 10, s / 10); py += rr(-s / 10, s / 10); x.lineTo(px, py) } x.stroke() }
      x.fillStyle = '#ffffff'; for (let i = 0; i < 90; i++) { x.globalAlpha = rr(.2, .8); x.beginPath(); x.arc(rr(0, s), rr(0, s), rr(s / 400, s / 120), 0, TAU); x.fill() } x.globalAlpha = 1;
      for (let i = 0; i < 4; i++) { const cx = rr(s * .1, s * .9), cy = rr(s * .1, s * .9), r = rr(s / 22, s / 12); x.strokeStyle = '#fff'; x.globalAlpha = .6; x.lineWidth = 1.2; for (let k = 0; k < 6; k++) { x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(k * TAU / 6) * r, cy + Math.sin(k * TAU / 6) * r); x.stroke() } } x.globalAlpha = 1;
    },
    samurai(x, s, a, b, c) {
      const g = x.createLinearGradient(0, 0, 0, s); g.addColorStop(0, b); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(0, 0, s, s);
      const w = s / 22, h = s / 16; x.lineWidth = s / 420; for (let j = 0; j < 17; j++) for (let i = -1; i < 24; i++) { const px = i * w + (j % 2) * w / 2, py = j * h * .72; x.strokeStyle = c; x.globalAlpha = .55; x.beginPath(); x.moveTo(px, py); x.lineTo(px + w, py); x.lineTo(px + w, py + h * .55); x.quadraticCurveTo(px + w / 2, py + h * .85, px, py + h * .55); x.closePath(); x.stroke() } x.globalAlpha = 1;
      for (let i = 0; i < 16; i++) { const cx = rr(0, s), cy = rr(0, s), r = rr(s / 90, s / 50), rot = R() * 6; x.fillStyle = '#ffd6e4'; x.globalAlpha = rr(.55, .9); x.save(); x.translate(cx, cy); x.rotate(rot); x.beginPath(); x.ellipse(0, 0, r * 1.5, r * .8, 0, 0, TAU); x.fill(); x.restore() } x.globalAlpha = 1;
      x.fillStyle = c; x.beginPath(); x.arc(s * .78, s * .62, s * .07, 0, TAU); x.fill(); x.fillStyle = a; x.beginPath(); x.arc(s * .78, s * .62, s * .05, 0, TAU); x.fill(); x.fillStyle = c; for (let k = 0; k < 3; k++) { x.save(); x.translate(s * .78, s * .62); x.rotate(k * TAU / 3); x.fillRect(-s / 150, -s * .045, s / 75, s * .09); x.restore() }
    },
    energia(x, s, a, b, c) {
      x.strokeStyle = b; x.lineWidth = s / 190; glow(x, b, 9, () => { for (let i = 0; i < 18; i++) { let px = rr(0, s), py = rr(0, s); x.globalAlpha = rr(.5, 1); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { if (R() < .5) px += rr(s / 18, s / 6) * (R() < .5 ? -1 : 1); else py += rr(s / 18, s / 6) * (R() < .5 ? -1 : 1); x.lineTo(px, py) } x.stroke(); x.fillStyle = c; x.beginPath(); x.arc(px, py, s / 120, 0, TAU); x.fill() } });
      x.globalAlpha = 1; x.strokeStyle = c; glow(x, b, 12, () => { x.lineWidth = s / 260; for (let i = 0; i < 4; i++) { let px = rr(0, s * .2), py = rr(s * .1, s * .9); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 14; k++) { px += s / 14; py += rr(-s / 18, s / 18); x.lineTo(px, py) } x.stroke() } });
      blobs(x, 4, b, .22, s / 6, s / 3, s);
    },
    sombras(x, s, a, b, c) {
      blobs(x, 24, c, .28, s / 8, s / 3.2, s); blobs(x, 10, b, .3, s / 10, s / 4, s);
      x.strokeStyle = b; x.lineCap = 'round'; for (let i = 0; i < 12; i++) { x.globalAlpha = rr(.15, .5); x.lineWidth = rr(1, s / 80); x.beginPath(); const px = rr(0, s), py = rr(0, s); x.moveTo(px, py); x.bezierCurveTo(px + s / 6, py - s / 5, px + s / 3, py + s / 5, px + s / 2, py - s / 12); x.stroke() } x.globalAlpha = 1;
      x.fillStyle = '#d9c6ff'; for (let i = 0; i < 10; i++) { x.globalAlpha = rr(.3, .9); x.beginPath(); x.arc(rr(0, s), rr(0, s), rr(s / 300, s / 130), 0, TAU); x.fill() } x.globalAlpha = 1;
    },
    oni(x, s, a, b, c) {
      blobs(x, 8, b, .35, s / 8, s / 3, s);
      x.strokeStyle = b; x.lineCap = 'round'; for (let i = 0; i < 5; i++) { const px = rr(s * .05, s * .8), py = rr(s * .05, s * .6); for (let k = 0; k < 3; k++) { x.lineWidth = s / 55 * (1 - k * .15); x.globalAlpha = .9; x.beginPath(); x.moveTo(px + k * s / 26, py); x.quadraticCurveTo(px + k * s / 26 + s / 18, py + s / 6, px + k * s / 26 + s / 60, py + s / 3.2); x.stroke() } } x.globalAlpha = 1;
      x.fillStyle = c; for (let i = 0; i < 5; i++) { const px = rr(0, s), py = rr(s * .55, s * .95); x.globalAlpha = .9; poly(x, [[px, py], [px + s / 24, py - s / 9], [px + s / 12, py]]); x.fill() } x.globalAlpha = 1;
      glow(x, b, 10, () => { x.strokeStyle = c; x.lineWidth = s / 120; for (let i = 0; i < 6; i++) { const px = rr(0, s * .9), py = rr(0, s * .9); x.beginPath(); x.moveTo(px, py); x.lineTo(px + s / 12, py); x.lineTo(px + s / 12, py + s / 10); x.moveTo(px, py + s / 22); x.lineTo(px + s / 12, py + s / 22); x.stroke() } });
    },
    dragao(x, s, a, b, c) {
      const r = s / 22; for (let j = -1; j < 30; j++) for (let i = -1; i < 24; i++) { const cx = i * r * 2 + (j % 2) * r, cy = j * r * .95; const g = x.createRadialGradient(cx, cy - r * .3, r * .1, cx, cy, r * 1.1); g.addColorStop(0, b); g.addColorStop(1, a); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI); x.fill(); x.strokeStyle = c; x.globalAlpha = .55; x.lineWidth = s / 400; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI); x.stroke(); x.globalAlpha = 1 }
      glow(x, c, 6, () => { x.strokeStyle = c; x.lineWidth = s / 90; x.beginPath(); x.moveTo(0, s * .5); for (let i = 1; i <= 10; i++) x.lineTo(i * s / 10, s * .5 + Math.sin(i * 1.3) * s / 30); x.stroke() });
    },
    cyber(x, s, a, b, c) {
      x.fillStyle = b; for (let i = 0; i < 12; i++) { x.globalAlpha = rr(.18, .6); x.fillRect(rr(0, s), rr(0, s), rr(s / 14, s / 3), rr(s / 90, s / 24)) } x.globalAlpha = 1;
      x.strokeStyle = c; x.lineWidth = s / 400; x.globalAlpha = .5; for (let i = 0; i <= 16; i++) { x.beginPath(); x.moveTo(i * s / 16, 0); x.lineTo(i * s / 16, s); x.moveTo(0, i * s / 16); x.lineTo(s, i * s / 16); x.stroke() } x.globalAlpha = 1;
      glow(x, c, 9, () => { x.strokeStyle = c; x.lineWidth = s / 160; x.beginPath(); x.moveTo(0, s * .3); x.lineTo(s * .35, s * .3); x.lineTo(s * .45, s * .4); x.lineTo(s, s * .4); x.stroke() }); glow(x, b, 9, () => { x.strokeStyle = b; x.lineWidth = s / 160; x.beginPath(); x.moveTo(0, s * .7); x.lineTo(s * .55, s * .7); x.lineTo(s * .65, s * .6); x.lineTo(s, s * .6); x.stroke() });
      x.fillStyle = c; x.globalAlpha = .8; for (let i = 0; i < 6; i++) x.fillRect(rr(0, s), rr(0, s), s / 7, s / 150); x.globalAlpha = 1;
    },
    cristal(x, s, a, b, c) {
      const pts = []; for (let i = 0; i < 40; i++) pts.push([rr(-s * .1, s * 1.1), rr(-s * .1, s * 1.1)]);
      for (let i = 0; i < 70; i++) { const p = pts[i % pts.length], q = pts[(i * 7 + 3) % pts.length], r2 = pts[(i * 13 + 5) % pts.length]; const g = x.createLinearGradient(p[0], p[1], q[0], q[1]); g.addColorStop(0, i % 3 ? b : c); g.addColorStop(1, a); x.globalAlpha = rr(.25, .75); x.fillStyle = g; poly(x, [p, q, r2]); x.fill(); x.globalAlpha = .55; x.strokeStyle = c; x.lineWidth = .8; x.stroke() } x.globalAlpha = 1;
      x.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { x.globalAlpha = rr(.5, 1); glow(x, '#fff', 8, () => { const cx = rr(0, s), cy = rr(0, s), r = rr(s / 80, s / 40); x.beginPath(); x.moveTo(cx - r * 2, cy); x.lineTo(cx, cy - r); x.lineTo(cx + r * 2, cy); x.lineTo(cx, cy + r); x.fill() }) } x.globalAlpha = 1;
    },
    futurista(x, s, a, b, c) {
      x.strokeStyle = '#9aa7b3'; x.lineWidth = s / 300; for (let i = 0; i < 14; i++) { const px = rr(0, s), py = rr(0, s), w = rr(s / 8, s / 3), h = rr(s / 14, s / 6); x.globalAlpha = .6; x.strokeRect(px, py, w, h) } x.globalAlpha = 1;
      x.fillStyle = b; for (let i = 0; i < 6; i++) { x.globalAlpha = .9; x.fillRect(rr(0, s * .7), rr(0, s), rr(s / 8, s / 3), s / 60) } x.globalAlpha = 1;
      glow(x, c, 9, () => { x.strokeStyle = c; x.lineWidth = s / 130; x.beginPath(); x.moveTo(0, s * .46); x.lineTo(s * .4, s * .46); x.lineTo(s * .5, s * .54); x.lineTo(s, s * .54); x.stroke() });
      x.fillStyle = '#3a4650'; for (let i = 0; i < 24; i++) { x.beginPath(); x.arc(s * .08 + (i % 12) * s / 40, s * .84 + (i / 12 | 0) * s / 40, s / 150, 0, TAU); x.fill() }
    },
    ouroreal(x, s, a, b, c) {
      const g = x.createLinearGradient(0, 0, s, s); g.addColorStop(0, a); g.addColorStop(.25, b); g.addColorStop(.5, c); g.addColorStop(.75, b); g.addColorStop(1, a); x.fillStyle = g; x.fillRect(0, 0, s, s);
      x.strokeStyle = a; x.lineWidth = s / 300; x.globalAlpha = .55; for (let j = 0; j < 7; j++) for (let i = 0; i < 9; i++) { const cx = i * s / 8, cy = j * s / 6; x.beginPath(); for (let k = 0; k < 24; k++) { const t = k / 24 * TAU * 2, r = s / 22 * (1 - k / 30); x.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r) } x.stroke() } x.globalAlpha = 1;
      x.strokeStyle = c; x.lineWidth = s / 150; x.globalAlpha = .8; x.beginPath(); x.moveTo(0, s * .45); x.lineTo(s, s * .45); x.moveTo(0, s * .55); x.lineTo(s, s * .55); x.stroke(); x.globalAlpha = 1;
    },
    mitico(x, s, a, b, c) {
      blobs(x, 10, b, .32, s / 8, s / 3, s);
      glow(x, b, 12, () => { x.strokeStyle = b; x.lineWidth = s / 110; x.lineCap = 'round'; for (let i = 0; i < 10; i++) { const px = rr(0, s * .9), py = rr(s * .05, s * .9), r = s / rr(14, 26); x.beginPath(); const t = i % 4; if (t === 0) { x.moveTo(px, py); x.lineTo(px + r, py + r * 2); x.lineTo(px - r * .2, py + r * 2); x.lineTo(px + r * .8, py + r * 3.5) } else if (t === 1) { x.arc(px, py, r, 0, TAU * .8); x.moveTo(px - r, py); x.lineTo(px + r, py) } else if (t === 2) { x.moveTo(px, py); x.lineTo(px, py + r * 2.4); x.moveTo(px - r, py + r); x.lineTo(px + r, py + r) } else { x.moveTo(px, py); x.lineTo(px + r, py + r); x.lineTo(px, py + r * 2); x.lineTo(px - r, py + r); x.closePath() } x.stroke() } });
      glow(x, c, 10, () => { x.strokeStyle = c; x.lineWidth = s / 260; for (let i = 0; i < 5; i++) { let px = rr(0, s), py = rr(0, s); x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 7; k++) { px += rr(-s / 10, s / 7); py += rr(-s / 10, s / 10); x.lineTo(px, py) } x.stroke() } });
    }
  };
})();
