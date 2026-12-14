import type { Ref, ReactNode } from 'react';
import type { Eingaben, Ergebnis } from '../treppe/rechnung';
import type { Geometrie, Pt } from '../treppe/geometrie';
import type { FormEingaben, FormErgebnis } from '../treppe/form';
import { FORMEN, VARIANTEN } from '../treppe/form';
import { fmt } from '../treppe/format';

export interface Ebenen { laengen: boolean; bemassung: boolean; nummern: boolean; masse: boolean; fuellung: boolean }
export interface Kopf { titel: string; name: string; klasse: string; datum: string }
export type Format = 'A4' | 'A3';
export type Geschoss = 'oberstes' | 'normal' | 'unterstes';
export interface Darstellung { geschoss: Geschoss; schnittHoehe: number }

export const BLATT: Record<Format, [number, number]> = { A4: [297, 210], A3: [420, 297] };
const FARBE = { l1: '#1f5fbf', l2: '#2a9d3a', lB: '#0f9fb0', l3: '#c62828', lb: '#e67e00', l4: '#7b3fb5', l5: '#8a5a2b' };
const FONT = 'Arial, Helvetica, sans-serif';
const STRICH = '1.6 1';

/** Stufe, die von der Schnittebene geschnitten wird (Trittfläche k liegt bei k · s über OK FFB). */
export function schnittStufe(erg: Ergebnis, schnittHoehe: number): number {
  return Math.min(Math.max(Math.floor(schnittHoehe / erg.s) + 1, 1), Math.max(erg.N, 1));
}

interface Props {
  E: Eingaben; erg: Ergebnis; F: FormEingaben; fe: FormErgebnis; g: Geometrie;
  format: Format; massstab: number; ebenen: Ebenen; kopf: Kopf;
  verfahren: 'laenge' | 'verjuengung';
  darstellung: Darstellung;
  svgRef?: Ref<SVGSVGElement>;
}
type Lage = Pick<Props, 'E' | 'F' | 'fe' | 'g' | 'format' | 'massstab'>;

/** Ausdehnung der Darstellung in cm, schon gespiegelt. */
function ausdehnung(p: Lage): [number, number, number, number] {
  const { E, F, fe, g } = p;
  if (F.form === 'wendel' && fe.wendel) { const R = fe.wendel.ra + E.wd; return [-R, -R, R, R]; }
  if (F.form === 'rampe' && fe.rampe) return [-E.wd, 0, fe.rampe.gesamt + E.wd, E.b];
  if (fe.eTreppe) {
    const t = fe.eTreppe, oben = t.lM + t.p + E.wd + 4;
    if (t.typ === 'E') { const Bh = t.bm / 2 + t.auge + t.bs + E.wd; return [-Bh - 4, Math.min(0, t.lM - t.lS), Bh + 2, oben]; }
    const Bh = t.bm / 2 + t.lS + 2; return [-Bh - 4, 0, Bh + 2, oben];
  }
  const sx = F.drehung === 'links' ? -1 : 1;
  const xs = [g.bbox[0] * sx, g.bbox[2] * sx];
  return [Math.min(...xs) - 4, g.bbox[1], Math.max(...xs) + 2, g.bbox[3] + 4];
}

function plazierung(p: Lage) {
  const [W, H] = BLATT[p.format];
  const k = 10 / p.massstab;
  const [x0, y0, x1, y1] = ausdehnung(p);
  const ox = 26 - x0 * k;
  const oy = 18 + y1 * k;
  const rechts = ox + x1 * k, unten = oy - y0 * k + 22;
  const legX = W - 10 - 92, sfY = H - 10 - 30;
  return { W, H, k, ox, oy, legX, sfY, passt: unten <= H - 12 && rechts <= legX - 3 };
}

export function blattPasst(p: Lage): boolean {
  return plazierung(p).passt;
}

function rotCW(v: Pt, phi: number): Pt {
  return [v[0] * Math.cos(phi) + v[1] * Math.sin(phi), -v[0] * Math.sin(phi) + v[1] * Math.cos(phi)];
}

export function Grundriss(props: Props) {
  const { E, erg, F, fe, g, format, massstab, ebenen, kopf, verfahren, darstellung, svgRef } = props;
  const { W, H, k, ox, oy, legX, sfY } = plazierung(props);
  const sx = F.drehung === 'links' && F.form !== 'rampe' && !fe.eTreppe ? -1 : 1;
  const T = ([x, y]: Pt): Pt => [ox + sx * x * k, oy - y * k];
  const fs = massstab >= 50 ? 1.6 : 2.2;
  const el: ReactNode[] = [];
  let key = 0;
  const id = () => key++;
  const geschnitten = darstellung.geschoss !== 'oberstes' && F.form !== 'rampe';
  const gestrichelt = darstellung.geschoss === 'unterstes' && F.form !== 'rampe';
  const kc = schnittStufe(erg, darstellung.schnittHoehe);

  const pfad = (pts: Pt[], zu = false) =>
    pts.map((p, i) => { const [x, y] = T(p); return `${i ? 'L' : 'M'}${x.toFixed(3)},${y.toFixed(3)}`; }).join(' ') + (zu ? ' Z' : '');
  const linie = (p: Pt, q: Pt, w = 0.25, farbe = '#000', dash?: string) => {
    const [x1, y1] = T(p), [x2, y2] = T(q);
    el.push(<line key={id()} x1={x1} y1={y1} x2={x2} y2={y2} stroke={farbe} strokeWidth={w} strokeDasharray={dash} />);
  };
  type TextOpt = { size?: number; farbe?: string; anker?: 'start' | 'middle' | 'end'; rot?: number; fett?: boolean };
  const text = (P: Pt, t: string, opt: TextOpt = {}) => {
    const { size = fs, farbe = '#000', anker = 'middle', rot = 0, fett = false } = opt;
    el.push(
      <text key={id()} x={P[0]} y={P[1]} fontSize={size} fontFamily={FONT} fill={farbe} textAnchor={anker} dominantBaseline="middle"
        fontWeight={fett ? 'bold' : 'normal'} transform={rot ? `rotate(${rot.toFixed(2)} ${P[0]} ${P[1]})` : undefined}>{t}</text>,
    );
  };
  const winkelZw = (A: Pt, B: Pt) => { let w = (Math.atan2(B[1] - A[1], B[0] - A[0]) * 180) / Math.PI; if (w > 90) w -= 180; if (w < -90) w += 180; return w; };
  const tangente = (f: (s: number, d?: number) => Pt, s: number) => winkelZw(T(f(s - 0.1)), T(f(s + 0.1)));
  const entlang = (f: (s: number, d?: number) => Pt, s0: number, s1: number, d: number) => {
    const n = Math.max(8, Math.ceil(Math.abs(s1 - s0) / 4)); const pts: Pt[] = [];
    for (let i = 0; i <= n; i++) pts.push(f(s0 + ((s1 - s0) * i) / n, d));
    return pts;
  };
  /** Text neben einem Punkt der Linie f, seitlich (ab) und längs (laengs) versetzt, in mm */
  const daneben = (f: (s: number, d?: number) => Pt, s: number, d: number, t: string, opt: TextOpt = {}, ab = 1.3, laengs = 0) => {
    const [px, py] = T(f(s, d)); const w = (tangente(f, s) * Math.PI) / 180;
    text([px + Math.sin(w) * ab + Math.cos(w) * laengs, py - Math.cos(w) * ab + Math.sin(w) * laengs], t, { rot: tangente(f, s), ...opt });
  };
  const kette = (xs: number[], yCm: number, yMm: number) => {
    const [, y0] = T([0, yCm]);
    const yl = y0 + yMm;
    const px = xs.map((x) => T([x, yCm])[0]);
    for (const p of px) {
      el.push(<line key={id()} x1={p} y1={y0 + 1} x2={p} y2={yl + 1.2} stroke="#000" strokeWidth={0.13} />);
      el.push(<line key={id()} x1={p - 0.8} y1={yl + 0.8} x2={p + 0.8} y2={yl - 0.8} stroke="#000" strokeWidth={0.35} />);
    }
    el.push(<line key={id()} x1={Math.min(...px) - 1.5} y1={yl} x2={Math.max(...px) + 1.5} y2={yl} stroke="#000" strokeWidth={0.13} />);
    for (let i = 0; i + 1 < xs.length; i++) {
      const eng = Math.abs(px[i + 1] - px[i]) < 6;
      text([(px[i] + px[i + 1]) / 2, eng ? yl + 1.8 : yl - 1.2], fmt(Math.abs(xs[i + 1] - xs[i])), { size: fs * 0.85 });
    }
  };
  const schnittDoppel = (A: Pt, B: Pt) => {
    const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1;
    const nx = (-dy / l) * 0.45, ny = (dx / l) * 0.45;
    for (const f of [-1, 1]) el.push(<line key={id()} x1={A[0] + f * nx} y1={A[1] + f * ny} x2={B[0] + f * nx} y2={B[1] + f * ny} stroke="#000" strokeWidth={0.35} />);
  };
  const lauflinie = (f: (s: number, d?: number) => Pt, lL: number, sc: number) => {
    if (gestrichelt) {
      el.push(<path key={id()} d={pfad(entlang(f, 0, sc, 0))} fill="none" stroke="#000" strokeWidth={0.25} />);
      el.push(<path key={id()} d={pfad(entlang(f, sc, lL, 0))} fill="none" stroke="#000" strokeWidth={0.25} strokeDasharray={STRICH} markerEnd="url(#pfeilOffenS)" />);
    } else {
      el.push(<path key={id()} d={pfad(entlang(f, 0, lL, 0))} fill="none" stroke="#000" strokeWidth={0.25} markerEnd="url(#pfeilOffen)" />);
    }
    if (geschnitten) el.push(<path key={id()} d={pfad(entlang(f, sc - 6, sc - 0.5, 0))} fill="none" stroke="none" markerEnd="url(#pfeilOffen)" />);
    const [ax, ay] = T(f(0)); el.push(<circle key={id()} cx={ax} cy={ay} r={1.4} fill="#fff" stroke="#000" strokeWidth={0.25} />);
  };

  const ok = fe.zulaessig;
  const leg: { t: string; farbe?: string; fett?: boolean }[] = [];
  const formName = FORMEN.find((f) => f.id === F.form)?.name ?? '';
  {
    const dreh = !['rampe', 'gerade', 'geradePodest'].includes(F.form) && !fe.eTreppe ? `${F.drehung}drehend` : '';
    if (dreh && formName.length + dreh.length < 58) leg.push({ t: `${formName}, ${dreh}`, fett: true });
    else { leg.push({ t: formName, fett: true }); if (dreh) leg.push({ t: dreh, fett: true }); }
  }
  if (F.form !== 'rampe') leg.push({ t: `n = ${erg.n} Stg.,  s = ${fmt(erg.s)} cm,  a = ${fmt(erg.a)} cm,  2s + a = ${fmt(erg.schritt)} cm` });

  // ---------- Treppe mit Läufen, Wendelungen und Podesten ----------
  const zeichneTreppe = () => {
    const gueltig = fe.gueltig && g.linien.length > 1;
    if (gueltig) {
      for (const z of fe.tritte) {
        if (!z.verzogen) continue;
        if (!ebenen.fuellung && !z.spickel) continue;
        const farbe = z.spickel ? (ok ? '#bcd7ff' : '#ff9e9e') : '#fff1bf';
        el.push(<path key={id()} d={pfad(g.stufe(z.nr), true)} fill={farbe} stroke="none" />);
      }
    }
    el.push(<path key={id()} d={pfad([...g.wand, ...[...g.wandAussen].reverse()], true)} fill="#d9d9d9" stroke="#000" strokeWidth={0.35} />);
    el.push(<path key={id()} d={pfad([...g.wangeInnen.map((w) => w.p), ...[...g.wangeAussen].reverse().map((w) => w.p)], true)} fill="#d9d9d9" stroke="none" />);
    const sCut = gestrichelt && gueltig ? g.lw[kc - 1] : Infinity;
    for (const kante of [g.wangeInnen, g.wangeAussen]) {
      const vor: Pt[] = [], nach: Pt[] = [];
      kante.forEach((w, i) => {
        if (w.s <= sCut) vor.push(w.p);
        if (w.s >= sCut) nach.push(w.p);
        const v = kante[i + 1];
        if (v && w.s < sCut && v.s > sCut) { const f = (sCut - w.s) / (v.s - w.s); const p: Pt = [w.p[0] + f * (v.p[0] - w.p[0]), w.p[1] + f * (v.p[1] - w.p[1])]; vor.push(p); nach.unshift(p); }
      });
      if (vor.length > 1) el.push(<path key={id()} d={pfad(vor)} fill="none" stroke="#000" strokeWidth={0.35} />);
      if (nach.length > 1) el.push(<path key={id()} d={pfad(nach)} fill="none" stroke="#000" strokeWidth={0.35} strokeDasharray={STRICH} />);
    }
    linie(g.wangeInnen[0].p, g.wangeAussen[0].p, 0.35);
    linie(g.wangeInnen[g.wangeInnen.length - 1].p, g.wangeAussen[g.wangeAussen.length - 1].p, 0.35, '#000', gestrichelt ? STRICH : undefined);
    if (!gueltig) return;

    const N = g.linien.length - 1;
    g.linien.forEach((L, j) => linie(L.PL, L.PW, j === 0 || j === N ? 0.5 : 0.35, '#000', gestrichelt && j >= kc ? STRICH : undefined));
    if (geschnitten) schnittDoppel(T(g.linien[kc - 1].PW), T(g.linien[kc].PL));

    fe.wendungen.forEach((w, i) => {
      const wg = g.wendungen[i]; if (!wg) return;
      if (!w.podest) {
        const [C, Z] = wg.achse;
        const dir: Pt = [Z[0] - C[0], Z[1] - C[1]]; const l = Math.hypot(dir[0], dir[1]) || 1; const u: Pt = [dir[0] / l, dir[1] / l];
        linie([C[0] - u[0] * 4, C[1] - u[1] * 4], [Z[0] + u[0] * (E.wd + 2), Z[1] + u[1] * (E.wd + 2)], 0.18, '#000', '6 1 1 1');
        const P = T([C[0] + dir[0] * 0.8, C[1] + dir[1] * 0.8]);
        const rot = winkelZw(T(C), T(Z)); const rr = (rot * Math.PI) / 180;
        text([P[0] + Math.sin(rr) * 1.4, P[1] - Math.cos(rr) * 1.4], 'Treppenachse', { size: fs * 0.8, rot });
      }
      if (wg.r > 0) {
        const [mx, my] = T(wg.C);
        el.push(<path key={id()} d={`M${mx - 1.2},${my} h2.4 M${mx},${my - 1.2} v2.4`} stroke="#000" strokeWidth={0.2} />);
        text([mx + 1.8 * sx, my + 1.8], 'M', { size: fs, anker: sx > 0 ? 'start' : 'end', fett: true });
        if (ebenen.bemassung) {
          for (const [rad, fr, lab] of [[wg.R, 0.22, `R = ${fmt(wg.R)}`], [wg.r, 0.62, `r = ${fmt(wg.r)}`]] as [number, number, string][]) {
            const v = rotCW(wg.nL0, (fr * wg.theta * Math.PI) / 180);
            const [x1, y1] = T(wg.C), [x2, y2] = T([wg.C[0] + v[0] * rad, wg.C[1] + v[1] * rad]);
            el.push(<line key={id()} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#333" strokeWidth={0.18} markerEnd="url(#pfeilK)" />);
            const rot = winkelZw([x1, y1], [x2, y2]); const rr = (rot * Math.PI) / 180;
            text([(x1 + x2) / 2 + Math.sin(rr) * 1.3, (y1 + y2) / 2 - Math.cos(rr) * 1.3], lab, { rot, size: fs * 0.85 });
          }
        }
      }
    });

    const lL = g.la[N];
    lauflinie(g.lauf, lL, (g.la[kc - 1] + g.la[kc]) / 2);
    daneben(g.lauf, Math.min(g.a * 0.15, 6), 0, `${erg.n} STG ${fmt(erg.s)}/${fmt(erg.a)}`, { anker: 'start', size: fs * 1.05, fett: true }, 2.4 * sx, 1.8);

    if (ebenen.laengen && F.form === 'viertel' && erg.gueltig) {
      const L = erg.laenge;
      const ebene = (f: (s: number, d?: number) => Pt, s0: number, s1: number, d: number, farbe: string, lab: string, u = 0.5) => {
        el.push(<path key={id()} d={pfad(entlang(f, s0, s1, d))} fill="none" stroke={farbe} strokeWidth={0.45} markerStart="url(#strich)" markerEnd="url(#strich)" />);
        daneben(f, s0 + (s1 - s0) * u, d, lab, { farbe, size: fs * 0.8, fett: true }, 1.3 * sx);
      };
      const w = g.b - g.e, e = g.e;
      ebene(g.lauf, 0, L.l1, -0.5 * w, FARBE.l1, `l1 = ${fmt(L.l1)}`, 0.62);
      ebene(g.lauf, 0, L.l2, -0.25 * w, FARBE.l2, `l2 = ${fmt(L.l2)}`, 0.45);
      ebene(g.lauf, L.l2, L.l1, -0.25 * w, FARBE.lB, `l_B = ${fmt(L.lB)}`, 0.5);
      ebene(g.lauf, 0, L.l4, 0.2 * e, FARBE.l4, `l4 = ${fmt(L.l4)}`, 0.3);
      ebene(g.licht, 0, L.l5, 0.44 * e, FARBE.l5, `l5 = ${fmt(L.l5)}`, 0.4);
      ebene(g.licht, 0, L.l3, 0.28 * e, FARBE.l3, `l3 = ${fmt(L.l3)}`, 0.55);
      ebene(g.licht, L.l2, L.l3, 0.6 * e, FARBE.lb, `l_b = ${fmt(L.lb)}`, 0.5);
    }

    for (const z of fe.tritte) {
      const sm = (g.la[z.nr - 1] + g.la[z.nr]) / 2;
      if (z.podest) {
        const keil = fe.wendungen[z.wendung] && !fe.wendungen[z.wendung].podest;
        text(T(g.lauf(keil ? sm - z.aufLauf * 0.3 : sm, -(g.b - g.e) * 0.45)), 'Podest', { size: fs * 1.1, fett: true, rot: keil ? tangente(g.lauf, sm) : 0 });
        continue;
      }
      if (ebenen.nummern) text(T(g.lauf(sm, -(g.b - g.e) * 0.8)), `${z.nr}`, { size: fs * 1.1, fett: true });
      if (ebenen.masse) {
        text(T(g.lauf(sm, g.e * 0.12)), fmt(z.aufLauf), { size: fs * 0.75, rot: tangente(g.lauf, sm), farbe: '#333' });
        if (z.verzogen) {
          const lm = (g.lw[z.nr - 1] + g.lw[z.nr]) / 2;
          text(T(g.licht(lm, g.e * 0.1)), fmt(z.aufLicht), { size: fs * 0.75, rot: tangente(g.licht, lm), farbe: z.spickel && !ok ? '#c00000' : '#0b3d91', fett: z.spickel });
        }
      }
    }
    daneben(g.lauf, lL, 0, 'Austritt', { size: fs * 0.85 }, 2.6, 0);
    { const [ax, ay] = T(g.lauf(0)); text([ax, ay + 3], 'Antritt', { size: fs * 0.85 }); }
    if (fe.durchgang) {
      const L = g.linien[fe.durchgang.linie];
      if (L) {
        linie(L.PL, L.PW, 0.5, '#b00060', '4 1 1 1');
        const [px, py] = T(L.PW); text([px, py - 2], 'Deckenkante min.', { size: fs * 0.85, farbe: '#b00060', fett: true });
      }
    }
    if (ebenen.bemassung) {
      kette([0, g.b - g.e, g.b], 0, 7);
      kette([-g.wd, 0, g.b, g.b + g.wd], 0, 14);
    }
    const verz = fe.wendungen.filter((x) => !x.podest);
    verz.forEach((w, i) => {
      const nam = verz.length > 1 ? ` ${i + 1}` : '';
      leg.push({ t: `Wendung${nam} ${w.theta}°: ${w.m} verzogene Stufen, Δa = ${fmt(w.da!)} cm` });
      const zul = (w.aStrich ?? 0) >= E.grenzen.aMinLicht;
      leg.push({ t: `a'${nam} = ${fmt(w.aStrich!)} cm ${zul ? '≥' : '<'} ${fmt(E.grenzen.aMinLicht)} cm${zul ? '  ✓' : '  NICHT ZULÄSSIG'}`, farbe: zul ? '#1a5fb4' : '#c00000', fett: true });
    });
    if (F.form === 'viertel' && verfahren === 'laenge') {
      const L = erg.laenge;
      leg.splice(2, leg.length - 2,
        { t: `Längenverfahren: l1 = ${fmt(L.l1)}  l2 = ${fmt(L.l2)}  l3 = ${fmt(L.l3)}  l5 = ${fmt(L.l5)}`, farbe: FARBE.l1 },
        { t: `Δl = l4 − l5 = ${fmt(L.dl)},  x = ${fmt(L.x)} cm` },
        { t: `a' = ${fmt(erg.aStrich)} cm ${erg.zulaessig ? '≥' : '<'} ${fmt(E.grenzen.aMinLicht)} cm${erg.zulaessig ? '  ✓' : '  NICHT ZULÄSSIG'}`, farbe: erg.zulaessig ? '#1a5fb4' : '#c00000', fett: true });
    }
    const tP = fe.schritte.find((x) => x.symbol === 't_P');
    if (tP) leg.push({ t: `Podesttiefe ${fmt(tP.wert)} cm` });
  };

  // ---------- Wendeltreppe ----------
  const zeichneWendel = () => {
    const w = fe.wendel!;
    const N = erg.N;
    const phi = (j: number) => ((-90 - j * w.alpha) * Math.PI) / 180;
    const P = (j: number, rho: number): Pt => [rho * Math.cos(phi(j)), rho * Math.sin(phi(j))];
    const kreis = (rho: number) => { const pts: Pt[] = []; for (let i = 0; i <= 96; i++) { const t = (i / 96) * 2 * Math.PI; pts.push([rho * Math.cos(t), rho * Math.sin(t)]); } return pfad(pts, true); };
    el.push(<path key={id()} d={kreis(w.ra + E.wd) + ' ' + kreis(w.ra)} fill="#d9d9d9" fillRule="evenodd" stroke="#000" strokeWidth={0.35} />);
    el.push(<path key={id()} d={kreis(w.ri)} fill="#d9d9d9" stroke="#000" strokeWidth={0.35} />);
    for (let j = 0; j <= N; j++) linie(P(j, w.ri), P(j, w.ra), j === 0 || j === N ? 0.5 : 0.35, '#000', gestrichelt && j >= kc ? STRICH : undefined);
    const lauf = (s: number, d = 0): Pt => P(s / erg.a, w.rL - d);
    lauflinie(lauf, N * erg.a, (kc - 0.5) * erg.a);
    if (geschnitten) schnittDoppel(T(P(kc - 1, w.ra)), T(P(kc, w.ri)));
    daneben(lauf, Math.min(erg.a * 0.15, 6), 0, `${erg.n} STG ${fmt(erg.s)}/${fmt(erg.a)}`, { anker: 'start', size: fs * 1.05, fett: true }, -2.4 * sx, 1.8);
    const sichtbar = Math.min(N, Math.floor(360 / w.alpha));
    for (let z = 1; z <= sichtbar; z++) {
      if (ebenen.nummern) text(T(P(z - 0.5, w.ri + 0.82 * E.b)), `${z}`, { size: fs * 1.1, fett: true });
      if (ebenen.masse) text(T(P(z - 0.5, w.rL + 4)), fmt(erg.a), { size: fs * 0.7, farbe: '#333', rot: tangente(lauf, (z - 0.5) * erg.a) });
    }
    if (ebenen.masse) text(T(P(0.5, w.ri + 4)), fmt(w.aInnen), { size: fs * 0.7, farbe: '#0b3d91', rot: tangente(lauf, 0.5 * erg.a) });
    { const [mx, my] = T([0, 0]); el.push(<path key={id()} d={`M${mx - 1.2},${my} h2.4 M${mx},${my - 1.2} v2.4`} stroke="#000" strokeWidth={0.2} />); }
    if (fe.durchgang) {
      linie(P(fe.durchgang.linie, w.ri), P(fe.durchgang.linie, w.ra + 6), 0.5, '#b00060', '4 1 1 1');
      text(T(P(fe.durchgang.linie, w.ra + 12)), 'Deckenkante min.', { size: fs * 0.85, farbe: '#b00060', fett: true });
    }
    if (ebenen.bemassung) { const Rw = w.ra + E.wd; kette([-Rw, -w.ra, -w.ri, w.ri, w.ra, Rw], -Rw, 7); }
    leg.push({ t: `Spindel ${fmt(F.spindel)} cm, r_L = ${fmt(w.rL)} cm, α = ${fmt(w.alpha)}°, Σα = ${fmt(w.winkel)}°` });
    leg.push({ t: `Auftritt an der Spindel a_i = ${fmt(w.aInnen)} cm, außen ${fmt(w.aAussen)} cm` });
  };

  // ---------- Verzweigte Treppen: T-Treppe mit Viertelpodest, E-Treppe mit Halbpodest ----------
  const zeichneVerzweigt = () => {
    const t = fe.eTreppe!;
    const a = erg.a, wd = E.wd, N = fe.tritte.length;
    const hm = t.bm / 2, top = t.lM + t.p;
    const istE = t.typ === 'E';
    const nF = t.vereinen ? t.nS : t.nM; // erste Linie des zweiten Laufs = nF, Podest = Stufe nF
    const kcV = kc === nF ? Math.min(nF + 1, N) : kc;
    const rechteck = (x0: number, y0: number, x1: number, y1: number, fill: string, dash?: string) =>
      el.push(<path key={id()} d={pfad([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], true)} fill={fill} stroke="#000" strokeWidth={0.35} strokeDasharray={dash} />);
    // Lage einer Stufenlinie j: Lauf und Abstand von der Podestkante
    const lage = (j: number): { lauf: 'M' | 'S'; d: number } => {
      if (!t.vereinen) return j < t.nM ? { lauf: 'M', d: t.lM - j * a } : { lauf: 'S', d: (j - t.nM) * a };
      return j < t.nS ? { lauf: 'S', d: t.lS - j * a } : { lauf: 'M', d: (j - t.nS) * a };
    };
    const strecken = (j: number): [Pt, Pt][] => {
      const { lauf, d } = lage(j);
      if (lauf === 'M') return [[[-hm, t.lM - d], [hm, t.lM - d]]];
      return [1, -1].map((sg) => istE
        ? [[sg * (hm + t.auge), t.lM - d], [sg * (hm + t.auge + t.bs), t.lM - d]] as [Pt, Pt]
        : [[sg * (hm + d), top - t.bs], [sg * (hm + d), top]] as [Pt, Pt]);
    };
    const zweiterLaufGestrichelt = gestrichelt && kcV > nF;
    const ersterDash = undefined, zweiterDash = gestrichelt ? STRICH : undefined;
    const dashLauf = (l: 'M' | 'S') => ((l === 'M') === !t.vereinen ? ersterDash : zweiterDash);
    // Wände und Wangen
    if (istE) {
      const Bh = hm + t.auge + t.bs, y0 = Math.min(0, t.lM - t.lS);
      el.push(<path key={id()} d={pfad([[-Bh - wd, y0], [-Bh - wd, top + wd], [Bh + wd, top + wd], [Bh + wd, y0], [Bh, y0], [Bh, top], [-Bh, top], [-Bh, y0]], true)} fill="#d9d9d9" stroke="#000" strokeWidth={0.35} />);
      for (const sg of [1, -1]) {
        rechteck(sg * hm, 0, sg * (hm + wd), t.lM, '#d9d9d9', dashLauf('M'));
        rechteck(sg * (hm + t.auge - wd), t.lM - t.lS, sg * (hm + t.auge), t.lM, '#d9d9d9', dashLauf('S'));
      }
    } else {
      const Bh = hm + t.lS;
      el.push(<path key={id()} d={pfad([[-Bh, top], [Bh, top], [Bh, top + wd], [-Bh, top + wd]], true)} fill="#d9d9d9" stroke="#000" strokeWidth={0.35} />);
      for (const sg of [1, -1]) {
        el.push(<path key={id()} d={pfad([[sg * hm, 0], [sg * hm, top - t.bs], [sg * Bh, top - t.bs], [sg * Bh, top - t.bs - wd], [sg * (hm + wd), top - t.bs - wd], [sg * (hm + wd), 0]], true)} fill="#d9d9d9" stroke="#000" strokeWidth={0.35} />);
      }
    }
    if (!fe.gueltig) return;
    // Stufenlinien
    for (let j = 0; j <= N; j++) {
      const dash = gestrichelt && j >= kcV ? STRICH : undefined;
      for (const [A, B] of strecken(j)) linie(A, B, j === 0 || j === N ? 0.5 : 0.35, '#000', dash);
    }
    void zweiterLaufGestrichelt;
    // Schnittlinie durch die geschnittene Stufe
    if (geschnitten) {
      const s0 = strecken(kcV - 1), s1 = strecken(kcV);
      s0.forEach((A, i) => { const B = s1[i] ?? s1[0]; schnittDoppel(T(A[1]), T(B[0])); });
    }
    // Lauflinien (Mitte der Läufe), je Zweig ein Linienzug in Gehrichtung
    const zweig = (sg: number): ((s: number) => Pt) => {
      const pts: Pt[] = [];
      const bogenPts = (C: Pt, r: number, w0: number, w1: number) => { for (let i = 0; i <= 12; i++) { const w = w0 + ((w1 - w0) * i) / 12; pts.push([C[0] + r * Math.cos(w), C[1] + r * Math.sin(w)]); } };
      const rho = t.rho;
      if (istE) {
        const yc = t.lM + t.p / 2, D = t.D;
        pts.push([0, 0]);
        bogenPts([sg * rho, yc - rho], rho, sg > 0 ? Math.PI : 0, Math.PI / 2);
        bogenPts([sg * (D - rho), yc - rho], rho, Math.PI / 2, sg > 0 ? 0 : Math.PI);
        pts.push([sg * D, t.lM - t.lS]);
      } else {
        const yS = top - t.bs / 2;
        pts.push([0, 0]);
        bogenPts([sg * rho, yS - rho], rho, sg > 0 ? Math.PI : 0, Math.PI / 2);
        pts.push([sg * (hm + t.lS), yS]);
      }
      if (t.vereinen) pts.reverse();
      const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      return (s: number) => {
        const ss = Math.min(Math.max(s, 0), cum[cum.length - 1]);
        let i = 1; while (i < cum.length - 1 && cum[i] < ss) i++;
        const f = (ss - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
        return [pts[i - 1][0] + f * (pts[i][0] - pts[i - 1][0]), pts[i - 1][1] + f * (pts[i][1] - pts[i - 1][1])];
      };
    };
    const lL = fe.la[N];
    const sc = (fe.la[kcV - 1] + fe.la[kcV]) / 2;
    const zw = [zweig(1), zweig(-1)];
    zw.forEach((f) => lauflinie(f, lL, sc));
    // Beschriftungen
    const ersterLauf = zw[0];
    daneben(ersterLauf, Math.min(a * 0.15, 6), 0, `${erg.n} STG ${fmt(erg.s)}/${fmt(erg.a)}`, { anker: 'start', size: fs * 1.05, fett: true }, 2.4, 1.8);
    for (const z of fe.tritte) {
      if (z.podest) { text(T([0, t.lM + t.p * (istE ? 0.72 : 0.3)]), istE ? 'Halbpodest' : 'Viertelpodest', { size: fs * 1.1, fett: true }); continue; }
      if (!ebenen.nummern && !ebenen.masse) continue;
      const A = strecken(z.nr - 1), B = strecken(z.nr);
      A.forEach((s0, i) => {
        const s1 = B[i] ?? B[0];
        const m0: Pt = [(s0[0][0] + s1[0][0]) / 2, (s0[0][1] + s1[0][1]) / 2], m1: Pt = [(s0[1][0] + s1[1][0]) / 2, (s0[1][1] + s1[1][1]) / 2];
        const lp = (f: number): Pt => [m0[0] + f * (m1[0] - m0[0]), m0[1] + f * (m1[1] - m0[1])];
        if (ebenen.nummern) text(T(lp(0.18)), `${z.nr}`, { size: fs * 1.1, fett: true });
        if (ebenen.masse) text(T(lp(0.82)), fmt(z.aufLauf), { size: fs * 0.75, farbe: '#333', rot: winkelZw(T(m0), T(m1)) + 90 });
      });
    }
    for (const f of zw) daneben(f, lL, 0, 'Austritt', { size: fs * 0.85 }, 2.6, 0);
    if (t.vereinen) for (const f of zw) { const [ax, ay] = T(f(0)); text([ax, ay + 3], 'Antritt', { size: fs * 0.85 }); }
    else { const [ax, ay] = T(zw[0](0)); text([ax, ay + 3], 'Antritt', { size: fs * 0.85 }); }
    if (fe.durchgang) {
      for (const [A, B] of strecken(fe.durchgang.linie)) linie(A, B, 0.5, '#b00060', '4 1 1 1');
      const [A] = strecken(fe.durchgang.linie); const [px, py] = T(A[1]); text([px, py - 2], 'Deckenkante min.', { size: fs * 0.85, farbe: '#b00060', fett: true });
    }
    if (ebenen.bemassung) {
      const y0 = istE ? Math.min(0, t.lM - t.lS) : 0;
      if (istE) { const Bh = hm + t.auge + t.bs; kette([-Bh - wd, -Bh, -hm - t.auge, -hm, hm, hm + t.auge, Bh, Bh + wd], y0, 7); kette([-Bh, Bh], y0, 14); }
      else { const Bh = hm + t.lS; kette([-Bh, -hm, hm, Bh], y0, 7); }
    }
    leg.push({ t: VARIANTEN.find((v) => v.id === (t.vereinen ? 'vereinen' : 'teilen'))!.name, farbe: '#1a5fb4' });
    leg.push({ t: `Mittellauf ${t.nM} Stg. (b = ${fmt(t.bm)}), Seitenläufe je ${t.nS} Stg. (b = ${fmt(t.bs)})` });
    leg.push({ t: `${istE ? 'Halbpodest' : 'Viertelpodest'} ${istE ? `p = ${fmt(t.p)}` : `${fmt(t.bm)} × ${fmt(t.p)}`} cm, Lauflinie darüber l_P = ${fmt(t.lP)} cm` });
    leg.push({ t: `${istE ? 'Treppenhaus' : 'Grundriss'} B = ${fmt(istE ? t.B - 2 * wd : t.B)} cm, L = ${fmt(t.L)} cm` });
    if (kcV !== kc && geschnitten) leg.push({ t: `Schnittebene liegt im Podest: Schnitt in Stufe ${kcV} dargestellt`, farbe: '#555' });
  };

  // ---------- Rampe ----------
  const zeichneRampe = () => {
    const r = fe.rampe!;
    const lSeg = r.laenge / r.abschnitte;
    let x = 0;
    for (let i = 0; i < r.abschnitte; i++) {
      const x1 = x + lSeg;
      el.push(<path key={id()} d={pfad([[x, 0], [x1, 0], [x1, E.b], [x, E.b]], true)} fill="#fff" stroke="#000" strokeWidth={0.5} />);
      linie([x, 0], [x1, E.b / 2], 0.25); linie([x, E.b], [x1, E.b / 2], 0.25);
      x = x1;
      if (i < r.abschnitte - 1) {
        el.push(<path key={id()} d={pfad([[x, 0], [x + F.rampePodest, 0], [x + F.rampePodest, E.b], [x, E.b]], true)} fill="#f1f1f1" stroke="#000" strokeWidth={0.5} />);
        text(T([x + F.rampePodest / 2, E.b / 2]), 'Podest', { size: fs, fett: true, rot: -90 });
        x += F.rampePodest;
      }
    }
    const lauf = (s: number): Pt => [s, E.b * 0.25];
    el.push(<path key={id()} d={pfad([lauf(0), lauf(r.gesamt)])} fill="none" stroke="#000" strokeWidth={0.25} markerEnd="url(#pfeilOffen)" />);
    { const [ax, ay] = T(lauf(0)); el.push(<circle key={id()} cx={ax} cy={ay} r={1.4} fill="#fff" stroke="#000" strokeWidth={0.25} />); }
    text(T([Math.min(lSeg / 2, 150), E.b * 0.75]), `Rampe ${fmt(r.neigung)} %`, { size: fs * 1.1, fett: true });
    if (ebenen.bemassung) {
      const xs = [0]; let xx = 0;
      for (let i = 0; i < r.abschnitte; i++) { xx += lSeg; xs.push(xx); if (i < r.abschnitte - 1) { xx += F.rampePodest; xs.push(xx); } }
      kette(xs, 0, 8);
      kette([0, r.gesamt], 0, 15);
    }
    leg.splice(1, leg.length - 1,
      { t: `Höhe ${fmt(E.h)} cm, Neigung ${fmt(r.neigung)} %, Breite ${fmt(E.b)} cm` },
      { t: `Rampenlänge ${fmt(r.laenge)} cm in ${r.abschnitte} Abschnitten, ${r.podeste} Zwischenpodeste` },
      { t: `Gesamtlänge ${fmt(r.gesamt)} cm`, fett: true });
  };

  if (F.form === 'wendel' && fe.wendel) zeichneWendel();
  else if (F.form === 'rampe' && fe.rampe) zeichneRampe();
  else if (fe.eTreppe) zeichneVerzweigt();
  else zeichneTreppe();

  if (F.form !== 'rampe') leg.push({ t: `Darstellung: ${darstellung.geschoss === 'oberstes' ? 'oberstes Geschoss' : darstellung.geschoss === 'normal' ? 'Normalgeschoss' : 'unterstes Geschoss'}${geschnitten ? `, Schnitt in Stufe ${kc}` : ''}` });
  if (fe.durchgang) leg.push({ t: `Durchgangshöhe ${fmt(F.hMin)} cm: Treppenloch ≥ ${fmt(fe.durchgang.loch)} cm`, farbe: '#b00060' });
  if (FORMEN.find((f) => f.id === F.form)?.eigen) leg.push({ t: 'Verfahren für diese Form: eigene Herleitung', farbe: '#7a5800' });
  if (!fe.zulaessig) leg.push({ t: 'Mindestens eine Kontrolle nicht erfüllt', farbe: '#c00000', fett: true });
  leg.push({ t: 'Maße in cm. Normwerte prüfbedürftig (DIN 18065).', farbe: '#555' });
  const legH = 6 + leg.length * 4.2;

  return (
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" width={`${W}mm`} height={`${H}mm`} viewBox={`0 0 ${W} ${H}`} className="blatt">
      <defs>
        <marker id="pfeilK" markerWidth="2.4" markerHeight="1.4" refX="2.3" refY="0.7" orient="auto" markerUnits="userSpaceOnUse"><path d="M0,0 L2.4,0.7 L0,1.4 Z" fill="#333" /></marker>
        <marker id="pfeilOffen" markerWidth="5" markerHeight="3.4" refX="4.6" refY="1.7" orient="auto" markerUnits="userSpaceOnUse"><path d="M0.2,0.2 L4.6,1.7 L0.2,3.2 Z" fill="#fff" stroke="#000" strokeWidth="0.25" /></marker>
        <marker id="pfeilOffenS" markerWidth="5" markerHeight="3.4" refX="4.6" refY="1.7" orient="auto" markerUnits="userSpaceOnUse"><path d="M0.2,0.2 L4.6,1.7 L0.2,3.2 Z" fill="#fff" stroke="#000" strokeWidth="0.25" strokeDasharray="0.8 0.5" /></marker>
        <marker id="strich" markerWidth="0.4" markerHeight="2" refX="0.2" refY="1" orient="auto" markerUnits="userSpaceOnUse"><rect x="0" y="0" width="0.4" height="2" fill="#333" /></marker>
      </defs>
      <rect x={0} y={0} width={W} height={H} fill="#fff" />
      <rect x={20} y={10} width={W - 30} height={H - 20} fill="none" stroke="#000" strokeWidth={0.5} />
      {el}
      <g>
        <rect x={legX} y={14} width={88} height={legH} fill="#fff" stroke="#000" strokeWidth={0.25} />
        {leg.map((z, i) => (
          <text key={i} x={legX + 2} y={19 + i * 4.2} fontSize={2.3} fontFamily={FONT} fill={z.farbe ?? '#000'} fontWeight={z.fett ? 'bold' : 'normal'}>{z.t}</text>
        ))}
      </g>
      <g fontFamily={FONT}>
        <rect x={legX} y={sfY} width={92} height={30} fill="#fff" stroke="#000" strokeWidth={0.5} />
        <line x1={legX} y1={sfY + 12} x2={legX + 92} y2={sfY + 12} stroke="#000" strokeWidth={0.25} />
        <line x1={legX} y1={sfY + 21} x2={legX + 92} y2={sfY + 21} stroke="#000" strokeWidth={0.25} />
        <line x1={legX + 62} y1={sfY} x2={legX + 62} y2={sfY + 12} stroke="#000" strokeWidth={0.25} />
        <line x1={legX + 46} y1={sfY + 12} x2={legX + 46} y2={sfY + 30} stroke="#000" strokeWidth={0.25} />
        <text x={legX + 2} y={sfY + 4.5} fontSize={3.2} fontWeight="bold">{kopf.titel || 'Treppe'}</text>
        <text x={legX + 2} y={sfY + 9.5} fontSize={2.0}>{formName.length > 48 ? formName.slice(0, 47) + '…' : formName}</text>
        <text x={legX + 64} y={sfY + 4} fontSize={1.8} fill="#555">Maßstab</text>
        <text x={legX + 64} y={sfY + 9.5} fontSize={3.4} fontWeight="bold">M 1:{massstab}</text>
        <text x={legX + 2} y={sfY + 15} fontSize={1.8} fill="#555">Name</text>
        <text x={legX + 2} y={sfY + 19} fontSize={2.6}>{kopf.name}</text>
        <text x={legX + 48} y={sfY + 15} fontSize={1.8} fill="#555">Klasse</text>
        <text x={legX + 48} y={sfY + 19} fontSize={2.6}>{kopf.klasse}</text>
        <text x={legX + 2} y={sfY + 24} fontSize={1.8} fill="#555">Datum</text>
        <text x={legX + 2} y={sfY + 28} fontSize={2.6}>{kopf.datum}</text>
        <text x={legX + 48} y={sfY + 24} fontSize={1.8} fill="#555">Blatt</text>
        <text x={legX + 48} y={sfY + 28} fontSize={2.6}>{format} quer</text>
      </g>
    </svg>
  );
}
