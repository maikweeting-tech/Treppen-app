// Unabhängige Gegenrechnung (Prüfbericht 22.12.): Invarianten für alle Formen und mehrere Eingabefälle
import { describe, it, expect } from 'vitest';
import { rechne, VORGABE, type Eingaben } from './rechnung';
import { rechneForm, beispiel, FORM_VORGABE, FORMEN, type Form, type FormEingaben } from './form';
import { baueGeometrie } from './geometrie';

type P = [number, number];
const schneiden = (a: P, b: P, c: P, d: P) => {
  const o = (p: P, q: P, r: P) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d);
  return d1 * d2 < -1e-6 && d3 * d4 < -1e-6;
};

const faelle: { h: number; schritt: number }[] = [{ h: 280, schritt: 63 }, { h: 275, schritt: 62 }, { h: 300, schritt: 64 }];
const formen = FORMEN.map((f) => f.id).filter((f) => f !== 'rampe');

for (const form of formen) for (const fall of faelle) for (const verfahren of ['laenge', 'verjuengung'] as const) {
  describe(`${form} h=${fall.h} ${verfahren}`, () => {
    const bsp = beispiel(form as Form, VORGABE, FORM_VORGABE);
    const E: Eingaben = { ...bsp.E, h: fall.h, schrittmass: fall.schritt, runden: false };
    const F: FormEingaben = { ...bsp.F };
    const erg = rechne(E);
    const fe = rechneForm(E, F, erg, verfahren);
    it('n · s = h, Schrittmaß, N = n − 1', () => {
      expect(erg.n * erg.s).toBeCloseTo(fall.h, 9);
      expect(2 * erg.s + erg.a).toBeCloseTo(fall.schritt, 9);
      expect(erg.N).toBe(erg.n - 1);
    });
    if (fe.eTreppe || form === 'wendel') return;
    it('Lauflinie: Summe der Auftritte = la[N] = Länge aus den Segmenten', () => {
      const N = fe.tritte.length;
      expect(fe.la[0]).toBeCloseTo(0, 9);
      fe.tritte.forEach((z, i) => expect(fe.la[i + 1] - fe.la[i]).toBeCloseTo(z.aufLauf, 6));
      const seg = fe.segs.reduce((L, sg) => L + (sg.typ === 'g' ? sg.L : (sg.theta / 180) * erg.pi * (sg.r + E.e)), 0);
      expect(fe.la[N]).toBeCloseTo(seg, 6);
      expect(fe.lL).toBeCloseTo(fe.la[N], 6);
    });
    it('Lichtwange: Summe der Auftritte = Länge aus den Segmenten', () => {
      const N = fe.tritte.length;
      fe.tritte.forEach((z, i) => expect(fe.lw[i + 1] - fe.lw[i]).toBeCloseTo(z.aufLicht, 6));
      const seg = fe.segs.reduce((L, sg) => L + (sg.typ === 'g' ? sg.L : (sg.theta / 180) * erg.pi * sg.r), 0);
      expect(fe.lw[N]).toBeCloseTo(seg, 6);
    });
    it('alle Auftritte positiv; Zulässigkeit passt zu den Lichtwangenmaßen', () => {
      for (const z of fe.tritte) { expect(z.aufLauf).toBeGreaterThan(0); if (!z.podest) expect(z.aufLicht).toBeGreaterThan(0); else expect(z.aufLicht).toBeGreaterThanOrEqual(0); }
      const minL = Math.min(...fe.tritte.filter((z) => !z.podest).map((z) => z.aufLicht));
      if (fe.zulaessig) expect(minL).toBeGreaterThanOrEqual(E.grenzen.aMinLicht - 1e-6);
    });
    it('Stufenlinien kreuzen sich nicht', () => {
      const g = baueGeometrie(E, erg, fe);
      for (let j = 0; j + 1 < g.linien.length; j++) {
        const A = g.linien[j], B = g.linien[j + 1];
        expect(schneiden(A.PL, A.PW, B.PL, B.PW), `Linie ${j} und ${j + 1}`).toBe(false);
      }
    });
    it('Durchgang: Höhe der Vorderkantenlinie an der Deckenkante = UK − h_min', () => {
      const d = fe.durchgang!; const N = fe.tritte.length;
      const pts: P[] = []; for (let k = 1; k <= N; k++) pts.push([fe.la[k - 1], k * erg.s]); pts.push([fe.la[N], fall.h]);
      let hx = NaN;
      for (let i = 1; i < pts.length; i++) if (d.xD <= pts[i][0] + 1e-9) { const f = (d.xD - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]); hx = pts[i - 1][1] + f * (pts[i][1] - pts[i - 1][1]); break; }
      if (d.xD >= 0) expect(hx).toBeCloseTo(fall.h - F.deckeRoh - F.fussboden - F.hMin, 6);
      expect(d.loch).toBeCloseTo(fe.la[N] - d.xD, 6);
    });
  });
}

describe('Wendeltreppe Durchgang unter der nächsten Windung', () => {
  it('ungünstigste Stelle mit ⌊z⌋ Stufen', () => {
    const bsp = beispiel('wendel', VORGABE, FORM_VORGABE);
    const E = { ...bsp.E }, F = { ...bsp.F };
    const erg = rechne(E); const fe = rechneForm(E, F, erg, 'verjuengung');
    const z = 360 / ((erg.a * 180) / (erg.pi * (F.spindel / 2 + E.e)));
    expect(fe.durchgang!.wendelHoehe).toBeCloseTo(Math.floor(z) * erg.s - F.stufendicke, 9);
  });
});

describe('Lehrbuch Beispiel 2 (a = 29, R = 70, r = 20) mit Rundung wie im Buch', () => {
  const E = { ...VORGABE, steigungModus: 'n' as const, auftrittModus: 'direkt' as const, aEingabe: 29, r: 20, e: 50, runden: true };
  it('7 verzogene Stufen: a\' = 9,36 cm < 10 cm (Gegenbeispiel)', () => {
    const erg = rechne({ ...E, m: 7, t: 4.5 });
    expect(erg.verj.da).toBeCloseTo(4.91, 9);
    expect(erg.verj.aStrich).toBeCloseTo(9.36, 9);
    expect(erg.zulaessig).toBe(false);
  });
  it('9 verzogene Stufen: a\' = 13,3 cm zulässig', () => {
    const erg = rechne({ ...E, m: 9, t: 4.5 });
    expect(erg.verj.aStrich).toBeCloseTo(13.3, 9);
    expect(erg.zulaessig).toBe(true);
  });
});
