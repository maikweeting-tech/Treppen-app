import { describe, it, expect } from 'vitest';
import { rechne, VORGABE, type Eingaben } from './rechnung';
import { rechneForm, beispiel, FORM_VORGABE, type Form, type FormEingaben } from './form';
import { baueGeometrie } from './geometrie';

const bau = (form: Form, pe: Partial<Eingaben> = {}, pf: Partial<FormEingaben> = {}, verfahren: 'laenge' | 'verjuengung' = 'verjuengung') => {
  const bsp = beispiel(form, VORGABE, FORM_VORGABE);
  const E = { ...bsp.E, ...pe }, F = { ...bsp.F, ...pf };
  const erg = rechne(E);
  const fe = rechneForm(E, F, erg, verfahren);
  return { E, F, erg, fe, g: baueGeometrie(E, erg, fe) };
};
const nah = (p: number[], q: number[], st = 6) => { expect(p[0]).toBeCloseTo(q[0], st); expect(p[1]).toBeCloseTo(q[1], st); };

describe('Geometrie viertelgewendelt, Referenzfall a (Längenverfahren)', () => {
  const { erg, fe, g } = bau('viertel', {}, {}, 'laenge');
  const w = g.wendungen[0];
  const spiegel = ([x, y]: number[]): [number, number] => [w.C[0] - (y - w.C[1]), w.C[1] - (x - w.C[0])];
  it('M liegt bei (b + r | l2)', () => nah(w.C, [130, erg.laenge.l2]));
  it('Lichtwange bis Treppenachse = l3', () => expect(fe.lw[9]).toBeCloseTo(2 * erg.laenge.l3, 6));
  it('Antrittslinie waagerecht, Linie 9 senkrecht', () => {
    const L0 = g.linien[0]; expect(L0.PL[1]).toBeCloseTo(L0.PW[1], 6); expect(L0.PW[0]).toBeCloseTo(0, 6);
    const L9 = g.linien[9]; expect(L9.PL[0]).toBeCloseTo(L9.PW[0], 6);
  });
  it('Linien 4 und 5 spiegelbildlich zur Treppenachse', () => nah(spiegel(g.linien[4].PL), g.linien[5].PL));
  it('Spickelstufe enthält die Wandecke', () => {
    const YT = erg.laenge.l2 + 30 + 100;
    expect(g.stufe(5).some(([x, y]) => Math.abs(x) < 1e-9 && Math.abs(y - YT) < 1e-9)).toBe(true);
  });
  it('Lauflinie endet am Austritt', () => expect(g.lauf(erg.lL)[0]).toBeCloseTo(130 + erg.lL - erg.laenge.l2 - 2 * erg.laenge.lB, 6));
});

describe('Weitere Formen', () => {
  it('gerade: alle Linien waagerecht, l_L = 15 · 28', () => {
    const { fe, g } = bau('gerade');
    expect(fe.lL).toBeCloseTo(420, 6);
    for (const L of g.linien) expect(L.PL[1]).toBeCloseTo(L.PW[1], 6);
  });
  it('viertel (Verjüngungsverfahren) = Referenzwerte', () => {
    const { fe } = bau('viertel');
    expect(fe.tritte.filter((z) => z.verzogen).map((z) => +z.aufLicht.toFixed(2))).toEqual([24.86, 21.72, 18.58, 15.44, 12.3, 15.44, 18.58, 21.72, 24.86]);
  });
  it('halbgewendelt: a\' = 10,06 zulässig, Austritt waagerecht, Achse symmetrisch', () => {
    const { fe, g } = bau('halb', { runden: false });
    expect(fe.wendungen[0].aStrich).toBeCloseTo(28 - 7 * (3.14 * 40 / 49), 6);
    expect(fe.zulaessig).toBe(true);
    const L = g.linien[g.linien.length - 1]; expect(L.PL[1]).toBeCloseTo(L.PW[1], 6);
    expect(g.linien[0].PL[1]).toBeCloseTo(0, 6);
    // Antritt und Austritt liegen auf gleicher Höhe (symmetrische U-Form)
    expect(g.linien[15].PL[1]).toBeCloseTo(0, 6);
    expect(fe.kontrollen.filter((k) => k.stufe === 'fehler')).toEqual([]);
  });
  it('zweimal viertelgewendelt: beide Spickel zulässig, Austritt waagerecht', () => {
    const { fe, g } = bau('viertel2');
    expect(fe.wendungen.map((w) => +w.aStrich!.toFixed(2))).toEqual([12.28, 12.28]);
    const L = g.linien[15]; expect(Math.abs(L.PL[1] - L.PW[1])).toBeLessThan(0.2); // nur Rundung von Δa
    expect(fe.kontrollen.filter((k) => k.stufe !== 'ok')).toEqual([]);
  });
  it('L-Treppe mit Podest: Linie 7 waagerecht, Linie 8 senkrecht, Podesttiefe = b', () => {
    const { fe, g } = bau('podestL');
    expect(fe.tritte[7].podest).toBe(true);
    const L7 = g.linien[7]; expect(L7.PL[1]).toBeCloseTo(L7.PW[1], 6); expect(L7.PL[1]).toBeCloseTo(7 * 28, 6);
    const L8 = g.linien[8]; expect(L8.PL[0]).toBeCloseTo(L8.PW[0], 6); expect(L8.PW[1]).toBeCloseTo(7 * 28 + 100, 6);
  });
  it('U-Treppe mit Podest: Lauf 2 kommt zurück, Auge 20 cm', () => {
    const { fe, g } = bau('podestU');
    expect(fe.tritte[7].podest).toBe(true);
    expect(g.linien[8].PL[0]).toBeCloseTo(100 + 20, 6);
    expect(g.linien[15].PL[1]).toBeCloseTo(0, 6);
  });
  it('dreiläufige U-Treppe: 6 + 4 + 6 Steigungen, zwei Viertelpodeste', () => {
    const { fe } = bau('dreilaeufigU');
    expect(fe.tritte.filter((z) => z.podest).map((z) => z.nr)).toEqual([6, 10]);
    expect(fe.gueltig).toBe(true);
  });
  it('Wendeltreppe: α = a · 180 : (π · r_L)', () => {
    const { fe } = bau('wendel');
    expect(fe.wendel!.rL).toBe(65);
    expect(fe.wendel!.alpha).toBeCloseTo(28 * 180 / (3.14 * 65), 6);
  });
  it('Rampe: 280 cm Höhe bei 6 % → 4666,7 cm, 8 Abschnitte, 7 Podeste', () => {
    const { fe } = bau('rampe');
    expect(fe.rampe!.laenge).toBeCloseTo(4666.667, 2);
    expect(fe.rampe!.abschnitte).toBe(8);
    expect(fe.rampe!.gesamt).toBeCloseTo(4666.667 + 7 * 150, 2);
  });
  it('Durchgangshöhe: d = 32, UK = 248, h_K = 48 → x_D = (48 : 17,5 − 1) · 28 = 48,8, Loch 371,2 cm', () => {
    const { fe } = bau('gerade', {}, { durchgang: true, deckeRoh: 20, fussboden: 12, hMin: 200 });
    expect(fe.durchgang!.k0).toBe(3);
    expect(fe.durchgang!.xD).toBeCloseTo(48.8, 6);
    expect(fe.durchgang!.loch).toBeCloseTo(371.2, 6);
  });
  it('zweiläufig gerade mit Zwischenpodest: Podest 100 cm als Stufe 8', () => {
    const { fe, g } = bau('geradePodest');
    expect(fe.tritte[7]).toMatchObject({ podest: true, aufLauf: 100 });
    expect(g.linien[15].PL[1]).toBeCloseTo(14 * 28 + 100, 6);
    expect(fe.zulaessig).toBe(true);
  });
  it('Keilpodest: Δl\' = 125,6 − 40 = 85,6, Δa = 4,28, a\' = 10,88', () => {
    const { fe, g } = bau('keilpodest');
    const w = fe.wendungen[0];
    expect(w.da).toBeCloseTo(4.28, 6);
    expect(w.aStrich).toBeCloseTo(10.88, 6);
    expect(fe.tritte[7]).toMatchObject({ podest: true, aufLauf: 60 });
    expect(fe.tritte[7].aufLicht).toBeCloseTo(20, 6);
    expect(fe.kontrollen.some((k) => k.text.startsWith('Abwicklung') && k.stufe === 'ok')).toBe(true);
    // Podestkanten spiegelbildlich zur Treppenachse (senkrecht durch M)
    const C = g.wendungen[0].C;
    for (const [i, j] of [[7, 8], [4, 11]]) {
      expect(g.linien[i].PL[1]).toBeCloseTo(g.linien[j].PL[1], 6);
      expect(g.linien[i].PL[0] - C[0]).toBeCloseTo(-(g.linien[j].PL[0] - C[0]), 6);
    }
    // Austrittslinie wieder rechtwinklig
    const LN = g.linien[15]; expect(LN.PL[1]).toBeCloseTo(LN.PW[1], 6);
  });
  it('E-Treppe Variante 1: D = 140, ρ = 70, l_P = 3,14 · 70', () => {
    const { fe } = bau('dreilaeufig');
    const t = fe.eTreppe!;
    expect([t.nM, t.nS, t.lM, t.lS, t.D, t.rho]).toEqual([8, 8, 196, 196, 140, 70]);
    expect(t.lP).toBeCloseTo(219.8, 6);
    expect(fe.tritte[7].podest).toBe(true);
    expect(fe.gueltig).toBe(true);
  });
  it('T-Treppe Variante 2: Seitenläufe 6 Stg. vorn, Mittellauf 10 Stg., l_P = 3,14 · 25', () => {
    const { fe } = bau('tTreppe', {}, { verzweigung: 'vereinen', n1: 6 });
    const t = fe.eTreppe!;
    expect([t.typ, t.vereinen, t.nS, t.nM, t.lS, t.lM]).toEqual(['T', true, 6, 10, 140, 252]);
    expect(t.lP).toBeCloseTo(3.14 * 25, 6);
    expect(fe.tritte[5].podest).toBe(true);
    expect(fe.la[15]).toBeCloseTo(14 * 28 + t.lP, 6);
  });
});
