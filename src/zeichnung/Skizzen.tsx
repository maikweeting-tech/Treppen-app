import { createContext, useContext, type ReactNode } from 'react';
import type { Eingaben, Ergebnis } from '../treppe/rechnung';
import type { FormEingaben } from '../treppe/form';
import { fmt } from '../treppe/format';

/** Gerade aktives Eingabefeld (Schlüssel wie in Eingaben bzw. FormEingaben). */
export const AktivCtx = createContext<{ aktiv: string; setAktiv: (k: string) => void }>({ aktiv: '', setAktiv: () => {} });

const BLAU = '#1f5fbf', AKTIV = '#e65c00', GRAU = '#c9ccd1', LINIE = '#333';
type P = [number, number];

/** Maßlinie von A nach B mit Schrägstrichen, Text mittig (seitlich um `ab` versetzt). */
function Mass({ A, B, t, k, ab = -5, keys }: { A: P; B: P; t: string; k?: string; ab?: number; keys?: string[] }) {
  const { aktiv } = useContext(AktivCtx);
  const an = (k && aktiv === k) || (keys ?? []).includes(aktiv);
  const c = an ? AKTIV : BLAU, w = an ? 2.2 : 1;
  const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
  const nx = -uy, ny = ux;
  const tick = (p: P) => <line x1={p[0] - (ux + nx) * 3} y1={p[1] - (uy + ny) * 3} x2={p[0] + (ux + nx) * 3} y2={p[1] + (uy + ny) * 3} stroke={c} strokeWidth={1.4} />;
  let rot = (Math.atan2(dy, dx) * 180) / Math.PI; if (rot > 90) rot -= 180; if (rot < -90) rot += 180;
  const mx = (A[0] + B[0]) / 2 + nx * ab, my = (A[1] + B[1]) / 2 + ny * ab;
  return (
    <g>
      <line x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} stroke={c} strokeWidth={w} />
      {tick(A)}{tick(B)}
      <text x={mx} y={my} fill={c} fontSize={an ? 10.5 : 9.5} fontWeight={an ? 'bold' : 'normal'} textAnchor="middle" dominantBaseline="middle" transform={`rotate(${rot.toFixed(1)} ${mx} ${my})`} paintOrder="stroke" stroke="#fff" strokeWidth={3}>{t}</text>
    </g>
  );
}
/** Beschriftung, die beim aktiven Feld hervorgehoben wird. */
function Lab({ x, y, t, k, keys, anker = 'start', gross = false }: { x: number; y: number; t: string; k?: string; keys?: string[]; anker?: 'start' | 'middle' | 'end'; gross?: boolean }) {
  const { aktiv } = useContext(AktivCtx);
  const an = (k && aktiv === k) || (keys ?? []).includes(aktiv);
  return <text x={x} y={y} fill={an ? AKTIV : LINIE} fontSize={an ? 10.5 : gross ? 10 : 9.5} fontWeight={an ? 'bold' : 'normal'} textAnchor={anker} dominantBaseline="middle" paintOrder="stroke" stroke="#fff" strokeWidth={3}>{t}</text>;
}
const istAktiv = (aktiv: string, ...k: string[]) => k.includes(aktiv);

function Rahmen({ titel, children, h = 170 }: { titel: string; children: ReactNode; h?: number }) {
  return (
    <details className="skizze" open>
      <summary>Skizze: {titel}</summary>
      <svg viewBox={`0 0 300 ${h}`} role="img" aria-label={titel}>
        <defs>
          <marker id="skP" markerWidth="7" markerHeight="6" refX="6.5" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6" fill="none" stroke={LINIE} strokeWidth="1" /></marker>
          <pattern id="skSchraff" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#e4e6ea" /><line x1="0" y1="0" x2="0" y2="5" stroke="#999" strokeWidth="1" /></pattern>
        </defs>
        {children}
      </svg>
    </details>
  );
}

// ---------------------------------------------------------------- Grundwerte: Schnitt
export function SkizzeGrundwerte({ E, erg }: { E: Eingaben; erg: Ergebnis }) {
  const { aktiv } = useContext(AktivCtx);
  const x0 = 60, y0 = 150, st = 5, sw = 32, sh = 24; // 5 Stufen schematisch
  const pts: P[] = [[x0 - 40, y0], [x0, y0]];
  for (let i = 0; i < st; i++) { pts.push([x0 + i * sw, y0 - (i + 1) * sh]); pts.push([x0 + (i + 1) * sw, y0 - (i + 1) * sh]); }
  const yo = y0 - st * sh;
  pts.push([x0 + st * sw + 40, yo]);
  const schritt = istAktiv(aktiv, 'schrittmass');
  return (
    <Rahmen titel="Steigung, Auftritt, Geschosshöhe">
      <rect x={10} y={y0} width={280} height={10} fill="url(#skSchraff)" />
      <rect x={x0 + st * sw} y={yo} width={110} height={10} fill="url(#skSchraff)" />
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={LINIE} strokeWidth={1.6} />
      <Lab x={14} y={y0 - 6} t="OK FFB unten" />
      <Lab x={x0 + st * sw + 4} y={yo - 6} t="OK FFB oben" />
      <Mass A={[22, y0]} B={[22, yo]} t={`h = ${fmt(E.h)}`} k="h" ab={-7} />
      <g className={schritt ? 'sk-akt' : ''}>
        <Mass A={[x0 + 2 * sw - 8, y0 - 2 * sh]} B={[x0 + 2 * sw - 8, y0 - 3 * sh]} t={`s = ${fmt(erg.s)}`} k="sEingabe" keys={['schrittmass']} ab={-14} />
        <Mass A={[x0 + 2 * sw, y0 - 3 * sh - 8]} B={[x0 + 3 * sw, y0 - 3 * sh - 8]} t={`a = ${fmt(erg.a)}`} k="aEingabe" keys={['schrittmass']} ab={-7} />
      </g>
      {Array.from({ length: st }, (_, i) => <Lab key={i} x={x0 + i * sw + sw / 2} y={y0 - (i + 1) * sh + 10} t={`${i + 1}`} k="nEingabe" anker="middle" />)}
      <Lab x={190} y={150 - 12} t={`n = ${erg.n} Steigungen`} k="nEingabe" />
      <Lab x={190} y={150 - 26} t={`2s + a = ${fmt(erg.schritt)}`} k="schrittmass" />
    </Rahmen>
  );
}

// ---------------------------------------------------------------- Laufbreite, Wange, Lauflinie (Grundriss)
export function SkizzeLauf({ E, wendel, verzweigt }: { E: Eingaben; wendel: boolean; verzweigt: boolean }) {
  const y1 = 40, y2 = 120, x0 = 20, x1 = 280;
  const ye = verzweigt ? (y1 + y2) / 2 : y2 - (y2 - y1) * Math.min(Math.max(E.e / Math.max(E.b, 1), 0.15), 0.85);
  return (
    <Rahmen titel="Laufbreite, Wange, Lauflinie (Grundriss)" h={160}>
      <rect x={x0} y={y1 - 14} width={x1 - x0} height={14} fill="url(#skSchraff)" stroke={LINIE} />
      <rect x={x0} y={y2} width={x1 - x0} height={8} fill={GRAU} stroke={LINIE} />
      {Array.from({ length: 9 }, (_, i) => <line key={i} x1={x0 + 20 + i * 28} y1={y1} x2={x0 + 20 + i * 28} y2={y2} stroke={LINIE} strokeWidth={1} />)}
      <line x1={x0 + 10} y1={ye} x2={x1 - 20} y2={ye} stroke={LINIE} strokeWidth={1} markerEnd="url(#skP)" />
      <circle cx={x0 + 10} cy={ye} r={3} fill="#fff" stroke={LINIE} />
      <Lab x={x0 + 4} y={y1 - 22} t={wendel ? 'Außenwand' : 'Wand'} />
      <Lab x={x0 + 4} y={y2 + 18} t={wendel ? 'Spindel (Innenseite)' : verzweigt ? 'Wange' : 'Lichtwange (Treppenauge)'} />
      <Lab x={x1 - 80} y={ye - 7} t="Lauflinie" />
      <Mass A={[x1 - 6, y1]} B={[x1 - 6, y2]} t={`b = ${fmt(E.b)}`} k="b" ab={-8} />
      <Mass A={[x0 + 4, y2]} B={[x0 + 4, y2 + 8]} t={`${fmt(E.wd)}`} k="wd" ab={10} />
      {!verzweigt && <Mass A={[x1 - 40, y2]} B={[x1 - 40, ye]} t={`e = ${fmt(E.e)}`} k="e" ab={-8} />}
      {verzweigt && <Lab x={x1 - 130} y={ye + 10} t="Lauflinie in Laufmitte (Annahme)" />}
    </Rahmen>
  );
}

// ---------------------------------------------------------------- Verziehen (viertelgewendelt)
export function SkizzeVerziehen({ E, erg, F }: { E: Eingaben; erg: Ergebnis; F: FormEingaben }) {
  const { aktiv } = useContext(AktivCtx);
  // Grundriss schematisch: Lauf von unten nach oben, Wendung nach rechts. Mittelpunkt M
  const M: P = [150, 112], r = 18, R = 50, W = 85; // W: Abstand Wand vom Mittelpunkt
  const halb = F.form === 'halb';
  const wand = halb
    ? `M${M[0] - W},170 L${M[0] - W},${M[1] - W} L${M[0] + W},${M[1] - W} L${M[0] + W},170`
    : `M${M[0] - W},170 L${M[0] - W},${M[1] - W} L295,${M[1] - W}`;
  const bogen = (rad: number) => halb
    ? `M${M[0] - rad},170 L${M[0] - rad},${M[1]} A${rad},${rad} 0 0 1 ${M[0] + rad},${M[1]} L${M[0] + rad},170`
    : `M${M[0] - rad},170 L${M[0] - rad},${M[1]} A${rad},${rad} 0 0 1 ${M[0]},${M[1] - rad} L295,${M[1] - rad}`;
  const winkel = halb ? -90 : -45;
  const ach: P = [M[0] + Math.cos((winkel * Math.PI) / 180) * (W + 12), M[1] + Math.sin((winkel * Math.PI) / 180) * (W + 12)];
  const mAkt = istAktiv(aktiv, 'm', 'm2');
  const strahl = (wdeg: number) => { const w = (wdeg * Math.PI) / 180; return [M[0] + Math.cos(w) * r, M[1] + Math.sin(w) * r, M[0] + Math.cos(w) * (W * 1.25), M[1] + Math.sin(w) * (W * 1.25)]; };
  const n = halb ? 6 : 4;
  return (
    <Rahmen titel={halb ? 'Halbwendelung: r, R, Treppenachse' : 'Viertelwendelung: r, R, Treppenachse'} h={175}>
      <clipPath id="skClip"><rect x={M[0] - W} y={M[1] - W} width={halb ? 2 * W : 300} height={175} /></clipPath>
      <g clipPath="url(#skClip)">
        {Array.from({ length: n }, (_, i) => {
          const w0 = 180 + (i * (halb ? 180 : 90)) / n, w1 = 180 + ((i + 1) * (halb ? 180 : 90)) / n;
          const [ax, ay, bx, by] = strahl(w0), [, , dx, dy] = strahl(w1);
          return <path key={i} d={`M${ax},${ay} L${bx},${by} L${dx},${dy} Z`} fill={mAkt ? '#ffd9b8' : '#fff1bf'} />;
        })}
        {Array.from({ length: n + 1 }, (_, i) => { const [ax, ay, bx, by] = strahl(180 + (i * (halb ? 180 : 90)) / n); return <line key={i} x1={ax} y1={ay} x2={bx} y2={by} stroke={LINIE} strokeWidth={0.8} />; })}
      </g>
      <path d={wand} fill="none" stroke={LINIE} strokeWidth={4} />
      <path d={bogen(r)} fill="none" stroke={LINIE} strokeWidth={2} />
      <path d={bogen(R)} fill="none" stroke={LINIE} strokeWidth={1} strokeDasharray="4 2" />
      <line x1={M[0]} y1={M[1]} x2={ach[0]} y2={ach[1]} stroke={istAktiv(aktiv, 't', 't2') ? AKTIV : LINIE} strokeWidth={istAktiv(aktiv, 't', 't2') ? 2 : 0.8} strokeDasharray="8 2 2 2" />
      <circle cx={M[0]} cy={M[1]} r={2} fill={LINIE} />
      <Lab x={M[0] + 4} y={M[1] + 8} t="M" />
      <Mass A={M} B={[M[0] - r * 0.71, M[1] - r * 0.71]} t={`r = ${fmt(E.r)}`} k="r" ab={-7} />
      <Mass A={M} B={halb ? [M[0] + R * 0.71, M[1] - R * 0.71] : [M[0] - R * 0.34, M[1] - R * 0.94]} t={`R = ${fmt(erg.R)}`} k="e" ab={7} />
      <Lab x={ach[0] + 3} y={ach[1] + 4} t="Treppenachse" k="t" keys={['t2']} />
      <Lab x={6} y={165} t={`${fmt(E.t)} Auftritte vom Antritt bis zur Treppenachse`} k="t" />
      <Lab x={6} y={14} t={`${E.m} verzogene Stufen (gelb)`} k="m" keys={['m2']} />
      <Lab x={M[0] - R - 2} y={150} t="Lauflinie" anker="end" />
      <Lab x={M[0] - r + 4} y={150} t="Lichtwange" />
    </Rahmen>
  );
}

// ---------------------------------------------------------------- Podesttreppen
export function SkizzePodest({ E, F, erg }: { E: Eingaben; F: FormEingaben; erg: Ergebnis }) {
  const { aktiv } = useContext(AktivCtx);
  const pAkt = istAktiv(aktiv, 'podest');
  const n2 = F.form === 'dreilaeufigU' ? erg.n - F.n1 - F.n2 : erg.n - F.n1;
  const stufen = (x: number, y: number, w: number, h: number, n: number, quer: boolean, key: string) => (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={aktiv === key ? '#ffe6d1' : '#fff'} stroke={LINIE} />
      {Array.from({ length: n - 1 }, (_, i) => quer
        ? <line key={i} x1={x + ((i + 1) * w) / n} y1={y} x2={x + ((i + 1) * w) / n} y2={y + h} stroke={LINIE} strokeWidth={0.8} />
        : <line key={i} x1={x} y1={y + ((i + 1) * h) / n} x2={x + w} y2={y + ((i + 1) * h) / n} stroke={LINIE} strokeWidth={0.8} />)}
    </g>
  );
  const pod = (x: number, y: number, w: number, h: number) => <rect x={x} y={y} width={w} height={h} fill={pAkt ? '#ffd9b8' : '#eef4fb'} stroke={LINIE} />;
  let inhalt: ReactNode;
  if (F.form === 'geradePodest') inhalt = <>
    {stufen(20, 60, 100, 50, 6, true, 'n1')}{pod(120, 60, 60, 50)}{stufen(180, 60, 100, 50, 6, true, '')}
    <Lab x={70} y={52} t={`Lauf 1: n1 = ${F.n1}`} k="n1" anker="middle" /><Lab x={230} y={52} t={`Lauf 2: ${n2}`} anker="middle" />
    <Lab x={150} y={85} t="Podest" anker="middle" k="podest" />
    <Mass A={[120, 125]} B={[180, 125]} t={`${fmt(F.podest)}`} k="podest" ab={8} />
    <Mass A={[290, 60]} B={[290, 110]} t={`b = ${fmt(E.b)}`} k="b" ab={-6} />
    <line x1={25} y1={85} x2={275} y2={85} stroke={LINIE} markerEnd="url(#skP)" strokeDasharray="0" opacity={0.6} />
  </>;
  else if (F.form === 'podestL') inhalt = <>
    {stufen(40, 70, 60, 95, 6, false, 'n1')}{pod(40, 10, 60, 60)}{stufen(100, 10, 150, 60, 7, true, '')}
    <Lab x={108} y={120} t={`Lauf 1: n1 = ${F.n1}`} k="n1" /><Lab x={175} y={82} t={`Lauf 2: ${n2}`} anker="middle" />
    <Lab x={70} y={40} t="Viertelpodest" anker="middle" k="podest" />
    <Mass A={[30, 10]} B={[30, 70]} t={`${fmt(F.podest)}`} k="podest" ab={-8} />
  </>;
  else if (F.form === 'podestU') inhalt = <>
    {stufen(40, 70, 70, 95, 6, false, 'n1')}{stufen(130, 70, 70, 95, 6, false, '')}{pod(40, 10, 160, 60)}
    <rect x={110} y={70} width={20} height={95} fill="url(#skSchraff)" />
    <Lab x={208} y={120} t={`Lauf 2: ${n2}`} /><Lab x={36} y={150} t={`n1 = ${F.n1}`} k="n1" anker="end" />
    <Lab x={120} y={40} t="Halbpodest" anker="middle" k="podest" />
    <Mass A={[220, 10]} B={[220, 70]} t={`${fmt(F.podest)}`} k="podest" ab={-8} />
    <Mass A={[110, 172]} B={[130, 172]} t={`Auge ${fmt(F.auge)}`} k="auge" ab={-8} />
  </>;
  else inhalt = <>
    {stufen(30, 75, 55, 90, 5, false, 'n1')}{pod(30, 20, 55, 55)}{stufen(85, 20, 110, 55, 4, true, 'n2')}{pod(195, 20, 55, 55)}{stufen(195, 75, 55, 90, 5, false, '')}
    <Lab x={57} y={170} t={`n1 = ${F.n1}`} k="n1" anker="middle" /><Lab x={140} y={12} t={`Lauf 2: n2 = ${F.n2}`} k="n2" anker="middle" /><Lab x={222} y={170} t={`Lauf 3: ${n2}`} anker="middle" />
    <Lab x={57} y={47} t="Podest" anker="middle" k="podest" /><Lab x={222} y={47} t="Podest" anker="middle" k="podest" />
    <Mass A={[20, 20]} B={[20, 75]} t={`${fmt(F.podest)}`} k="podest" ab={-8} />
  </>;
  return <Rahmen titel="Läufe und Podest (Grundriss)" h={180}>{inhalt}</Rahmen>;
}

// ---------------------------------------------------------------- Keilförmiges Zwischenpodest
export function SkizzeKeil({ E, F, erg }: { E: Eingaben; F: FormEingaben; erg: Ergebnis }) {
  const { aktiv } = useContext(AktivCtx);
  const M: P = [150, 118], r = 14, W = 100;
  const q = Math.max(1, Math.round(E.m / 2));
  const keil = 30; // Grad des Podests in der Skizze
  const rest = (180 - keil) / 2;
  const strahl = (wdeg: number, rad: number): P => { const w = (wdeg * Math.PI) / 180; return [M[0] + Math.cos(w) * rad, M[1] + Math.sin(w) * rad]; };
  const sektor = (w0: number, w1: number, fill: string, key: number) => { const A = strahl(w0, r), B = strahl(w0, W * 1.3), C = strahl(w1, W * 1.3), D = strahl(w1, r); return <path key={key} d={`M${A} L${B} L${C} L${D} Z`} fill={fill} stroke={LINIE} strokeWidth={0.8} />; };
  const sek: ReactNode[] = [];
  for (let i = 0; i < q; i++) {
    sek.push(sektor(180 + (i * rest) / q, 180 + ((i + 1) * rest) / q, istAktiv(aktiv, 'm') ? '#ffd9b8' : '#fff1bf', i));
    sek.push(sektor(360 - ((i + 1) * rest) / q, 360 - (i * rest) / q, istAktiv(aktiv, 'm') ? '#ffd9b8' : '#fff1bf', 100 + i));
  }
  sek.push(sektor(180 + rest, 180 + rest + keil, istAktiv(aktiv, 'keilLP') ? '#ffd9b8' : '#eef4fb', 999));
  const R = 50;
  return (
    <Rahmen titel="Gewendelte U-Treppe mit Keilpodest" h={180}>
      <clipPath id="skClipK"><rect x={M[0] - W} y={M[1] - W + 10} width={2 * W} height={200} /></clipPath>
      <g clipPath="url(#skClipK)">{sek}</g>
      <path d={`M${M[0] - W},175 L${M[0] - W},${M[1] - W + 10} L${M[0] + W},${M[1] - W + 10} L${M[0] + W},175`} fill="none" stroke={LINIE} strokeWidth={4} />
      <path d={`M${M[0] - r},175 L${M[0] - r},${M[1]} A${r},${r} 0 0 1 ${M[0] + r},${M[1]} L${M[0] + r},175`} fill="none" stroke={LINIE} strokeWidth={2} />
      <path d={`M${M[0] - R},175 L${M[0] - R},${M[1]} A${R},${R} 0 0 1 ${M[0] + R},${M[1]} L${M[0] + R},175`} fill="none" stroke={LINIE} strokeDasharray="4 2" />
      <Lab x={M[0]} y={M[1] - W + 22} t={`Keilpodest l_P = ${fmt(F.keilLP)}`} k="keilLP" anker="middle" />
      <Mass A={M} B={[M[0] - r * 0.71, M[1] - r * 0.71]} t={`r = ${fmt(E.r)}`} k="r" ab={-7} />
      <Lab x={M[0] + 6} y={M[1] + 30} t={`R = ${fmt(erg.R)}`} k="e" />
      <Lab x={8} y={172} t={`n1 = ${F.n1} Stg. bis Podest`} k="n1" />
      <Lab x={292} y={172} t={`${E.m} verzogen (je Seite ${q})`} k="m" anker="end" />
    </Rahmen>
  );
}

// ---------------------------------------------------------------- T- und E-Treppe
export function SkizzeVerzweigt({ E, F, erg }: { E: Eingaben; F: FormEingaben; erg: Ergebnis }) {
  const { aktiv } = useContext(AktivCtx);
  const ver = F.verzweigung === 'vereinen';
  const nM = ver ? erg.n - F.n1 : F.n1, nS = ver ? F.n1 : erg.n - F.n1;
  const pAkt = istAktiv(aktiv, 'podest');
  const lauf = (x: number, y: number, w: number, h: number, n: number, quer: boolean, an: boolean) => (
    <g>
      <rect x={x} y={y} width={w} height={h} fill={an ? '#ffe6d1' : '#fff'} stroke={LINIE} />
      {Array.from({ length: n - 1 }, (_, i) => quer
        ? <line key={i} x1={x + ((i + 1) * w) / n} y1={y} x2={x + ((i + 1) * w) / n} y2={y + h} stroke={LINIE} strokeWidth={0.8} />
        : <line key={i} x1={x} y1={y + ((i + 1) * h) / n} x2={x + w} y2={y + ((i + 1) * h) / n} stroke={LINIE} strokeWidth={0.8} />)}
    </g>
  );
  const mAn = (aktiv === 'n1' && !ver) || aktiv === 'b', sAn = (aktiv === 'n1' && ver) || aktiv === 'bSeite';
  const pfeil = (x1: number, y1: number, x2: number, y2: number) => <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={LINIE} markerEnd="url(#skP)" />;
  if (F.form === 'tTreppe') {
    return (
      <Rahmen titel="T-Treppe mit Viertelpodest" h={180}>
        {lauf(120, 75, 60, 95, 5, false, mAn)}
        <rect x={120} y={15} width={60} height={60} fill={pAkt ? '#ffd9b8' : '#eef4fb'} stroke={LINIE} />
        {lauf(30, 15, 90, 45, 4, true, sAn)}{lauf(180, 15, 90, 45, 4, true, sAn)}
        <rect x={30} y={8} width={240} height={7} fill="url(#skSchraff)" />
        {ver ? <>{pfeil(40, 37, 150, 37)}{pfeil(260, 37, 150, 37)}{pfeil(150, 40, 150, 165)}</> : <>{pfeil(150, 165, 150, 40)}{pfeil(150, 37, 40, 37)}{pfeil(150, 37, 260, 37)}</>}
        <Lab x={186} y={150} t={`Mittellauf ${nM} Stg.`} keys={ver ? [] : ['n1']} />
        <Lab x={30} y={72} t={`Seitenlauf je ${nS} Stg.`} keys={ver ? ['n1'] : []} />
        <Mass A={[120, 176]} B={[180, 176]} t={`b = ${fmt(E.b)}`} k="b" ab={-7} />
        <Mass A={[278, 15]} B={[278, 60]} t={`${fmt(F.bSeite)}`} k="bSeite" ab={-8} />
        <Mass A={[110, 15]} B={[110, 75]} t={`p = ${fmt(F.podest)}`} k="podest" ab={-8} />
        <Lab x={150} y={68} t="Podest" anker="middle" k="podest" />
      </Rahmen>
    );
  }
  return (
    <Rahmen titel="E-Treppe mit Halbpodest" h={180}>
      <rect x={20} y={8} width={260} height={7} fill="url(#skSchraff)" />
      <rect x={20} y={15} width={260} height={55} fill={pAkt ? '#ffd9b8' : '#eef4fb'} stroke={LINIE} />
      {lauf(120, 70, 60, 95, 5, false, mAn)}{lauf(30, 70, 60, 95, 5, false, sAn)}{lauf(210, 70, 60, 95, 5, false, sAn)}
      {ver ? <>{pfeil(60, 160, 60, 45)}{pfeil(240, 160, 240, 45)}{pfeil(150, 45, 150, 160)}</> : <>{pfeil(150, 160, 150, 45)}{pfeil(150, 45, 60, 160)}{pfeil(150, 45, 240, 160)}</>}
      <Lab x={150} y={30} t="Halbpodest" anker="middle" k="podest" />
      <Mass A={[290, 15]} B={[290, 70]} t={`p = ${fmt(F.podest)}`} k="podest" ab={-7} />
      <Mass A={[120, 174]} B={[180, 174]} t={`b = ${fmt(E.b)}`} k="b" ab={-7} />
      <Mass A={[30, 174]} B={[90, 174]} t={`${fmt(F.bSeite)}`} k="bSeite" ab={-7} />
      <Mass A={[90, 120]} B={[120, 120]} t={`${fmt(F.auge)}`} k="auge" ab={-7} />
      <Lab x={150} y={60} t={`Mitte ${nM} Stg. · Seiten je ${nS} Stg.`} anker="middle" k="n1" />
    </Rahmen>
  );
}

// ---------------------------------------------------------------- Wendeltreppe
export function SkizzeWendel({ E, F }: { E: Eingaben; F: FormEingaben }) {
  const C: P = [150, 88], ri = 16, ra = 75, rl = ri + (ra - ri) * Math.min(Math.max(E.e / Math.max(E.b, 1), 0.15), 0.85);
  return (
    <Rahmen titel="Wendeltreppe (Draufsicht)" h={180}>
      <circle cx={C[0]} cy={C[1]} r={ra + 5} fill="none" stroke={LINIE} strokeWidth={5} />
      {Array.from({ length: 12 }, (_, i) => { const w = (i * 30 * Math.PI) / 180; return <line key={i} x1={C[0] + Math.cos(w) * ri} y1={C[1] + Math.sin(w) * ri} x2={C[0] + Math.cos(w) * ra} y2={C[1] + Math.sin(w) * ra} stroke={LINIE} strokeWidth={0.8} />; })}
      <circle cx={C[0]} cy={C[1]} r={ri} fill={GRAU} stroke={LINIE} />
      <circle cx={C[0]} cy={C[1]} r={rl} fill="none" stroke={LINIE} strokeDasharray="4 2" />
      <Mass A={[C[0] - ri, C[1]]} B={[C[0] + ri, C[1]]} t={`d = ${fmt(F.spindel)}`} k="spindel" ab={-24} />
      <Mass A={[C[0], C[1] + ri]} B={[C[0], C[1] + ra]} t={`b = ${fmt(E.b)}`} k="b" ab={-8} />
      <Mass A={[C[0] - ri * 0.7, C[1] - ri * 0.7]} B={[C[0] - rl * 0.7, C[1] - rl * 0.7]} t={`${fmt(E.e)}`} k="e" ab={-7} />
      <Lab x={8} y={14} t="Lauflinie (gestrichelt)" />
    </Rahmen>
  );
}

// ---------------------------------------------------------------- Rampe
export function SkizzeRampe({ F }: { F: FormEingaben }) {
  return (
    <Rahmen titel="Rampe (Ansicht)" h={150}>
      <line x1={10} y1={130} x2={290} y2={130} stroke={LINIE} />
      <polyline points="20,130 120,100 170,100 270,70 290,70" fill="none" stroke={LINIE} strokeWidth={2} />
      <Mass A={[20, 140]} B={[120, 140]} t={`max. ${fmt(F.rampeLmax)}`} k="rampeLmax" ab={-7} />
      <Mass A={[120, 90]} B={[170, 90]} t={`Podest ${fmt(F.rampePodest)}`} k="rampePodest" ab={-7} />
      <Lab x={50} y={105} t={`${fmt(F.neigungMax)} %`} k="neigungMax" />
      <Lab x={10} y={14} t="Neigung = Höhe : Länge · 100 %" k="neigungMax" />
    </Rahmen>
  );
}

// ---------------------------------------------------------------- Durchgangshöhe
export function SkizzeDurchgang({ F }: { F: FormEingaben }) {
  const { aktiv } = useContext(AktivCtx);
  const x0 = 30, y0 = 165, sw = 26, sh = 18;
  const pts: P[] = [[x0 - 20, y0]];
  for (let i = 0; i < 8; i++) { pts.push([x0 + i * sw, y0 - i * sh]); pts.push([x0 + (i + 1) * sw, y0 - i * sh]); }
  const yd = 34, xk = 122; // Unterkante Decke, Deckenkante (Treppenloch)
  const k = sh / sw;
  const yN = (x: number) => y0 - (x - x0) * k; // Linie über die Stufenvorderkanten
  const H = yN(xk) - yd; // lotrechter Abstand der Parallelen
  const an = istAktiv(aktiv, 'hMin');
  return (
    <Rahmen titel="Lichte Durchgangshöhe (Schnitt)" h={180}>
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={LINIE} strokeWidth={1.6} />
      <rect x={6} y={yd - 22} width={xk - 6} height={8} fill={GRAU} stroke={LINIE} />
      <rect x={6} y={yd - 14} width={xk - 6} height={14} fill="url(#skSchraff)" stroke={LINIE} />
      <line x1={x0 - 8} y1={yN(x0 - 8)} x2={292} y2={yN(292)} stroke={BLAU} strokeWidth={1} strokeDasharray="5 3" />
      <line x1={x0 - 8} y1={yN(x0 - 8) - H} x2={xk} y2={yd} stroke={an ? AKTIV : BLAU} strokeWidth={an ? 2.2 : 1.2} />
      <line x1={xk} y1={yd} x2={xk + 70} y2={yN(xk + 70) - H} stroke={an ? AKTIV : BLAU} strokeWidth={an ? 1.6 : 1} strokeDasharray="2 2" />
      <Mass A={[12, yd - 14]} B={[12, yd]} t={`${fmt(F.deckeRoh)}`} k="deckeRoh" ab={-9} />
      <Mass A={[xk - 6, yd - 22]} B={[xk - 6, yd - 14]} t={`${fmt(F.fussboden)}`} k="fussboden" ab={-9} />
      <Lab x={xk + 6} y={yd - 18} t="Rohdecke + Fußboden" />
      <Mass A={[xk, yN(xk)]} B={[xk, yd]} t={`h = ${fmt(F.hMin)}`} k="hMin" ab={9} />
      <Lab x={292} y={152} t="blau: Linie über Stufenvorderkanten" anker="end" />
      <Lab x={xk + 14} y={yd + 34} t="Parallele, lotrecht" k="hMin" /><Lab x={xk + 14} y={yd + 46} t={`${fmt(F.hMin)} darüber`} k="hMin" />
      <Lab x={292} y={168} t="UK Decke nicht unter der Parallelen" anker="end" />
      {F.form === 'wendel' && <Lab x={190} y={150} t={`Stufendicke ${fmt(F.stufendicke)}`} k="stufendicke" />}
    </Rahmen>
  );
}
