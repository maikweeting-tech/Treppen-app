import { describe, expect, it } from 'vitest';
import { pruefeLoch, lochLaenge } from './lochpruefung';
import { VORGABE } from './rechnung';
import { vorderkanten, deckenkante, rechneForm, FORM_VORGABE } from './form';
import { rechne } from './rechnung';

describe('vorhandenes Treppenloch', () => {
  const L = { h: 275, dGes: 15, hMin: 200, lLoch: 215, bLoch: 90, bMin: 80, wd: 5, grenzen: VORGABE.grenzen, schrittSoll: 63, lVerfuegbar: 0 };
  const r = pruefeLoch(L);
  it('Maikis Beispiel 2,15 × 0,90 passt nicht', () => {
    expect(r.hK).toBeCloseTo(60, 6);
    expect(r.beste).toBeUndefined();
    const z14 = r.zeilen.find((z) => z.n === 14)!;
    expect(z14.aVon).toBeCloseTo(23, 6);
    expect(z14.lochMin).toBeCloseTo((23 * 215) / (275 / 14), 6); // 251,7
    expect(r.fehlt).toBeCloseTo(z14.lochMin - 215, 6);
    expect(z14.hErreicht).toBeCloseTo(260 - (275 / 14 + (84 * (275 / 14)) / 23), 6);
    expect(r.breiteOk).toBe(true);
  });
  it('Formel stimmt mit der Rechnung über die Vorderkanten überein', () => {
    const n = 14, s = 275 / n, a = 23, la = Array.from({ length: n }, (_, k) => k * a);
    const xD = deckenkante(la, s, 60);
    expect(la[n - 1] - xD).toBeCloseTo(lochLaenge(a, s, 275, 60), 6);
    expect(vorderkanten(la, s).length).toBeGreaterThan(0);
  });
  it('Gegenrechnung mit der Hauptrechnung (gerade Treppe): Loch reicht, Durchgang wird eingehalten', () => {
    for (const lLoch of [255, 260, 300, 340]) {
      const r3 = pruefeLoch({ ...L, lLoch });
      for (const z of r3.zeilen.filter((x) => x.passt)) {
        const E = { ...VORGABE, h: 275, steigungModus: 'n' as const, nEingabe: z.n, auftrittModus: 'direkt' as const, aEingabe: z.aEmpf };
        const erg = rechne(E);
        const fe = rechneForm(E, { ...FORM_VORGABE, form: 'gerade', deckeRoh: 15, fussboden: 0 }, erg, 'verjuengung');
        expect(fe.durchgang!.loch).toBeLessThanOrEqual(lLoch + 1e-6);
        expect(2 * z.s + z.aEmpf).toBeGreaterThanOrEqual(59 - 1e-9);
        expect(2 * z.s + z.aEmpf).toBeLessThanOrEqual(65 + 1e-9);
      }
    }
  });
  it('verfügbare Länge begrenzt die Lösungen', () => {
    const r4 = pruefeLoch({ ...L, lLoch: 300, lVerfuegbar: 310 });
    for (const z of r4.zeilen) expect(z.passt).toBe(z.lochMin <= 300 && z.laenge <= 310 + 1e-9);
  });
  it('Loch 0 passt nie', () => expect(pruefeLoch({ ...L, lLoch: 0 }).beste).toBeUndefined());
  it('mit längerem Loch passt es', () => {
    const r2 = pruefeLoch({ ...L, lLoch: 260 });
    expect(r2.beste).toBeDefined();
    expect(r2.beste!.lochMin).toBeLessThanOrEqual(260);
  });
});
