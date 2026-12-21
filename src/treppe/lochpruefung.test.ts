import { describe, expect, it } from 'vitest';
import { pruefeLoch, lochLaenge } from './lochpruefung';
import { VORGABE } from './rechnung';
import { vorderkanten, deckenkante } from './form';

describe('vorhandenes Treppenloch', () => {
  const L = { h: 275, dGes: 15, hMin: 200, lLoch: 215, bLoch: 90, bMin: 80, wd: 5, grenzen: VORGABE.grenzen };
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
  it('mit längerem Loch passt es', () => {
    const r2 = pruefeLoch({ ...L, lLoch: 260 });
    expect(r2.beste).toBeDefined();
    expect(r2.beste!.lochMin).toBeLessThanOrEqual(260);
  });
});
