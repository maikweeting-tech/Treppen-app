import type { Eingaben, Ergebnis } from './rechnung';
import type { FormErgebnis, Seg } from './form';

/** Punkt in cm, x nach rechts, y nach oben. Antritt bei y = 0, Wand des 1. Laufs bei x = 0, Lichtwange bei x = b.
 *  Die Treppe dreht rechts herum (im Uhrzeigersinn); linksdrehend wird beim Zeichnen gespiegelt. */
export type Pt = [number, number];

const add = (p: Pt, q: Pt, f = 1): Pt => [p[0] + q[0] * f, p[1] + q[1] * f];
/** Drehung im Uhrzeigersinn um phi (rad) */
const rotCW = (v: Pt, phi: number): Pt => [v[0] * Math.cos(phi) + v[1] * Math.sin(phi), -v[0] * Math.sin(phi) + v[1] * Math.cos(phi)];

interface SegZ { seg: Seg; P: Pt; u: Pt; nL: Pt; C?: Pt }

export interface Linie { PL: Pt; PA: Pt; PW: Pt; idx: number }
export interface WendungGeo { C: Pt; nL0: Pt; u0: Pt; theta: number; r: number; R: number; podest: boolean; achse: [Pt, Pt]; sA0: number; sL0: number }

export interface Geometrie {
  b: number; wd: number; e: number; a: number; N: number; lL: number;
  lauf: (s: number, d?: number) => Pt;
  licht: (s: number, d?: number) => Pt;
  /** Stufenlinien 0…N */
  linien: Linie[];
  la: number[]; lw: number[];
  /** Wand: Innenseite (an der Laufbreite) und Außenseite, als Linienzug */
  wand: Pt[]; wandAussen: Pt[];
  /** Kante der Lichtwange zur Treppe (o = 0) und zum Auge (o = −wd), mit Abwicklungsmaß */
  wangeInnen: { p: Pt; s: number }[]; wangeAussen: { p: Pt; s: number }[];
  wendungen: WendungGeo[];
  /** Umriss der Stufe k (zwischen Linie k−1 und k) */
  stufe: (k: number) => Pt[];
  endeLicht: number;
  bbox: [number, number, number, number];
}

export function baueGeometrie(E: Eingaben, erg: Ergebnis, fe: FormErgebnis): Geometrie {
  const { b, wd, e } = E;
  const P = erg.pi;
  const segLen = (seg: Seg, o: number) => seg.typ === 'g' ? seg.L : (seg.theta / 180) * P * Math.max(seg.r + o, 0);

  // Zustände am Segmentanfang (auf der Lichtwange)
  const zs: SegZ[] = [];
  let Pp: Pt = [b, 0], u: Pt = [0, 1], nL: Pt = [-1, 0];
  for (const seg of fe.segs) {
    if (seg.typ === 'g') {
      zs.push({ seg, P: Pp, u, nL });
      Pp = add(Pp, u, seg.L);
    } else {
      const C = add(Pp, nL, -seg.r);
      zs.push({ seg, P: Pp, u, nL, C });
      const th = (seg.theta * Math.PI) / 180;
      nL = rotCW(nL, th); u = rotCW(u, th);
      Pp = add(C, nL, seg.r);
    }
  }
  const ende = { P: Pp, u, nL };

  const punkt = (o: number, s: number, d: number): Pt => {
    let rest = s;
    for (let i = 0; i < zs.length; i++) {
      const z = zs[i];
      const len = segLen(z.seg, o);
      if (rest <= len + 1e-9 || i === zs.length - 1 && z.seg.typ === 'g') {
        if (z.seg.typ === 'g') return add(add(z.P, z.u, rest), z.nL, o + d);
        const f = len > 0 ? rest / len : 0;
        const rad = rotCW(z.nL, f * (z.seg.theta * Math.PI) / 180);
        return add(z.C!, rad, z.seg.r + o + d);
      }
      rest -= len;
    }
    return add(add(ende.P, ende.u, rest), ende.nL, o + d);
  };
  const lauf = (s: number, d = 0) => punkt(e, s, -d);
  const licht = (s: number, d = 0) => punkt(0, s, d);

  /** Linienzug im Abstand o von der Lichtwange; Bögen als Bogen (rund) oder als Ecken (Wand). */
  const zug = (o: number, rund: boolean): { p: Pt; s: number }[] => {
    const out: { p: Pt; s: number }[] = [{ p: add(zs[0]?.P ?? [b, 0], zs[0]?.nL ?? [-1, 0], o), s: 0 }];
    let sAkt = 0;
    for (const z of zs) {
      const len = segLen(z.seg, 0);
      if (z.seg.typ === 'g') {
        out.push({ p: add(add(z.P, z.u, z.seg.L), z.nL, o), s: sAkt + len });
      } else {
        const th = (z.seg.theta * Math.PI) / 180, rr = z.seg.r + o;
        if (rund && rr > 0) {
          const n = Math.max(8, Math.round(z.seg.theta / 4));
          for (let i = 1; i <= n; i++) out.push({ p: add(z.C!, rotCW(z.nL, (th * i) / n), rr), s: sAkt + (len * i) / n });
        } else {
          const teile = Math.round(z.seg.theta / 90);
          for (let i = 0; i < teile; i++) {
            const n0 = rotCW(z.nL, (Math.PI / 2) * i), n1 = rotCW(z.nL, (Math.PI / 2) * (i + 1));
            out.push({ p: add(z.C!, [n0[0] + n1[0], n0[1] + n1[1]], rr), s: sAkt + (len * (i + 0.5)) / teile });
          }
          out.push({ p: add(z.C!, rotCW(z.nL, th), rr), s: sAkt + len });
        }
      }
      sAkt += len;
    }
    return out;
  };
  const wand = zug(b, false).map((x) => x.p);
  const wandAussen = zug(b + wd, false).map((x) => x.p);
  const wangeInnen = zug(0, true), wangeAussen = zug(-wd, true);
  const endeLicht = wangeInnen[wangeInnen.length - 1].s;

  // Strahl von PL über PA bis zur Wand
  const zurWand = (PL: Pt, PA: Pt): { PW: Pt; idx: number } => {
    const dx = PA[0] - PL[0], dy = PA[1] - PL[1];
    let best = { t: Infinity, PW: PA, idx: 0 };
    for (let i = 0; i + 1 < wand.length; i++) {
      const A = wand[i], B = wand[i + 1];
      const ex = B[0] - A[0], ey = B[1] - A[1];
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((A[0] - PL[0]) * ey - (A[1] - PL[1]) * ex) / den;
      const v = ((A[0] - PL[0]) * dy - (A[1] - PL[1]) * dx) / den;
      if (t > 1e-6 && v >= -1e-9 && v <= 1 + 1e-9 && t < best.t) best = { t, PW: [PL[0] + t * dx, PL[1] + t * dy], idx: i };
    }
    return { PW: best.PW, idx: best.idx };
  };

  const linien: Linie[] = fe.la.map((sA, j) => {
    const PL = licht(fe.lw[j]), PA = lauf(sA);
    const { PW, idx } = zurWand(PL, PA);
    return { PL, PA, PW, idx };
  });

  const stufe = (k: number): Pt[] => {
    const A = linien[k - 1], B = linien[k];
    const s0 = fe.lw[k - 1], s1 = fe.lw[k];
    const geordnet = [A.PL, ...Array.from({ length: 11 }, (_, i) => licht(s0 + ((s1 - s0) * (i + 1)) / 12)), B.PL];
    const out: Pt[] = [...geordnet, B.PW];
    for (let i = B.idx; i > A.idx; i--) out.push(wand[i]);
    out.push(A.PW);
    return out;
  };

  const wendungen: WendungGeo[] = [];
  let sA = 0, sL = 0;
  for (const z of zs) {
    if (z.seg.typ === 'b') {
      const th = (z.seg.theta * Math.PI) / 180;
      const R = z.seg.r + e;
      const mitte = rotCW(z.nL, th / 2);
      const k = z.seg.theta === 90 ? Math.SQRT2 : 1;
      wendungen.push({ C: z.C!, nL0: z.nL, u0: z.u, theta: z.seg.theta, r: z.seg.r, R, podest: z.seg.podest, achse: [z.C!, add(z.C!, mitte, (z.seg.r + b) * k)], sA0: sA, sL0: sL });
    }
    sA += segLen(z.seg, e); sL += segLen(z.seg, 0);
  }

  const alle = [...wandAussen, ...wangeAussen.map((w) => w.p), ...wangeInnen.map((w) => w.p)];
  const xs = alle.map((p) => p[0]), ys = alle.map((p) => p[1]);
  const bbox: [number, number, number, number] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];

  return { b, wd, e, a: erg.a, N: fe.tritte.length, lL: fe.lL, lauf, licht, linien, la: fe.la, lw: fe.lw, wand, wandAussen, wangeInnen, wangeAussen, wendungen, stufe, endeLicht, bbox };
}
