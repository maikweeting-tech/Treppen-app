import { describe, it, expect } from 'vitest';
import { rechne, VORGABE, type Eingaben } from './rechnung';
import { fmt } from './format';

const fall = (p: Partial<Eingaben>): Eingaben => ({ ...VORGABE, ...p, grenzen: { ...VORGABE.grenzen } });
const licht = (e: ReturnType<typeof rechne>, k: 'aufLichtLaenge' | 'aufLichtVerj') =>
  e.stufen.filter((z) => z.verzogen && z.nr >= e.ks).map((z) => +z[k].toFixed(2));

describe('Referenzfall a: h = 280, a = 28, R = 80, r = 30, 9 verzogene Stufen', () => {
  const e = rechne(fall({ h: 280, nEingabe: 16, schrittmass: 63, r: 30, e: 50, m: 9 }));
  it('Grundwerte', () => {
    expect(e.s).toBeCloseTo(17.5, 6);
    expect(e.a).toBeCloseTo(28, 6);
    expect(e.R).toBe(80);
    expect(e.lL).toBeCloseTo(15 * 28, 6);
  });
  it("a' = 12,3; x = 3,14; l5 = 80,6", () => {
    expect(e.aStrich).toBeCloseTo(12.3, 6);
    expect(e.laenge.x).toBeCloseTo(3.14, 6);
    expect(e.laenge.l5).toBeCloseTo(80.6, 6);
    expect(e.laenge.l1).toBeCloseTo(126, 6);
    expect(e.laenge.lB).toBeCloseTo(62.8, 6);
  });
  it('Auftritte Lichtwange 12,3 / 15,44 / 18,58 / 21,72 / 24,86', () => {
    expect(licht(e, 'aufLichtLaenge')).toEqual([12.3, 15.44, 18.58, 21.72, 24.86]);
    expect(licht(e, 'aufLichtVerj')).toEqual([12.3, 15.44, 18.58, 21.72, 24.86]);
  });
  it('Kontrollen ohne Fehler, zulässig', () => {
    expect(e.gueltig).toBe(true);
    expect(e.zulaessig).toBe(true);
    expect(e.kontrollen.filter((k) => k.stufe !== 'ok')).toEqual([]);
  });
  it('Summe Stufen 1–4 an der Lichtwange = l5', () => {
    expect(e.laenge.summe).toBeCloseTo(e.laenge.l5, 6);
  });
});

describe('Referenzfall b: a = 29, R = 70, r = 20 (Verjüngungsverfahren)', () => {
  const basis = { auftrittModus: 'direkt' as const, aEingabe: 29, r: 20, e: 50 };
  it('Δl = 78,5', () => {
    expect(rechne(fall({ ...basis, m: 9 })).verj.dl).toBeCloseTo(78.5, 6);
  });
  it("7 Stufen: Δa = 4,91, a' = 9,36 → unzulässig", () => {
    const e = rechne(fall({ ...basis, m: 7 }));
    expect(e.verj.da).toBeCloseTo(4.91, 6);
    expect(e.verj.aStrich).toBeCloseTo(9.36, 6);
    expect(e.zulaessig).toBe(false);
    expect(e.kontrollen.some((k) => k.stufe === 'fehler' && k.text.startsWith('NICHT ZULÄSSIG'))).toBe(true);
    expect(e.stufen.filter((z) => z.verzogen).map((z) => z.nr)).toEqual([2, 3, 4, 5, 6, 7, 8]);
  });
  it('9 Stufen: Δa = 3,14, Auftritte 13,3 / 16,44 / 19,58 / 22,72 / 25,86', () => {
    const e = rechne(fall({ ...basis, m: 9 }));
    expect(e.verj.da).toBeCloseTo(3.14, 6);
    expect(licht(e, 'aufLichtVerj')).toEqual([13.3, 16.44, 19.58, 22.72, 25.86]);
    expect(e.zulaessig).toBe(true);
    expect(e.verj.summe).toBeCloseTo(e.verj.l5, 6);
  });
});

describe('Sonderfälle', () => {
  it('ohne Rundung und mit exaktem π stimmen beide Verfahren überein', () => {
    const e = rechne(fall({ runden: false, piModus: 'exakt', r: 25, e: 55, m: 7 }));
    for (const z of e.stufen) expect(z.aufLichtLaenge).toBeCloseTo(z.aufLichtVerj, 9);
    expect(e.laenge.summe).toBeCloseTo(e.laenge.l5, 9);
  });
  it('gerade Anzahl verzogener Stufen ist ungültig', () => {
    expect(rechne(fall({ m: 8 })).gueltig).toBe(false);
  });
  it('Achse nicht auf ,5 ist ungültig', () => {
    expect(rechne(fall({ t: 4 })).gueltig).toBe(false);
  });
  it('Steigungshöhe als Eingabe', () => {
    const e = rechne(fall({ steigungModus: 's', sEingabe: 18 }));
    expect(e.n).toBe(16);
    expect(e.s).toBeCloseTo(17.5, 6);
  });
  it('Zahlformat mit Komma', () => {
    expect(fmt(12.3)).toBe('12,3');
    expect(fmt(15.44)).toBe('15,44');
    expect(fmt(28)).toBe('28');
  });
});
