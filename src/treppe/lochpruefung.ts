import type { Grenzwerte } from './rechnung';

/** Vorhandenes Treppenloch: welche Treppen passen hinein? Alle Maße in cm. */
export interface LochEingaben {
  h: number; dGes: number; hMin: number;
  lLoch: number; bLoch: number;
  /** nutzbare Laufbreite mindestens (prüfbedürftig) */
  bMin: number;
  /** Wangendicke bzw. Abzug je Seite im Loch */
  wd: number;
  grenzen: Grenzwerte;
  /** angestrebtes Schrittmaß 2s + a (für die Empfehlung) */
  schrittSoll: number;
  /** verfügbare Grundrisslänge vom Antritt bis zum Lochende (0 = keine Angabe) */
  lVerfuegbar: number;
}

export interface LochZeile {
  n: number; s: number;
  /** zulässiger Auftrittsbereich nach Grenzwerten und Schrittmaß */
  aVon: number; aBis: number;
  /** nötige Lochlänge beim kleinsten zulässigen Auftritt */
  lochMin: number;
  /** größter Auftritt, der noch ins Loch passt (NaN, wenn keiner) */
  aPasst: number;
  /** empfohlener Auftritt: 2s + a möglichst nahe am Soll, im zulässigen und ins Loch passenden Bereich */
  aEmpf: number;
  passt: boolean;
  /** Lauflänge passt in die verfügbare Grundrisslänge (true ohne Angabe) */
  raumOk: boolean;
  /** Durchgangshöhe, die mit dem vorhandenen Loch und aVon erreicht wird */
  hErreicht: number;
  /** Lauflänge (n − 1) · a beim gewählten Auftritt */
  laenge: number;
}

export interface LochErgebnis {
  uk: number; hK: number; zeilen: LochZeile[];
  breiteOk: boolean; bNutz: number;
  beste?: LochZeile;
  /** fehlende Lochlänge bei der günstigsten Steigung */
  fehlt: number;
}

/**
 * Linie über den Stufenvorderkanten: Steigung s/a, durch (0, s) und ((n−1)·a, h).
 * Sie erreicht h_K = UK − h_min bei x_D = (h_K − s) · a/s; das Loch muss von dort bis zum Austritt reichen:
 * l = (n−1)·a − x_D = a · (h − h_K) / s.
 */
export const lochLaenge = (a: number, s: number, h: number, hK: number) => (a * (h - hK)) / s;

export function pruefeLoch(L: LochEingaben): LochErgebnis {
  const G = L.grenzen;
  const uk = L.h - L.dGes, hK = uk - L.hMin;
  const zeilen: LochZeile[] = [];
  const nVon = Math.max(2, Math.ceil(L.h / G.sMax - 1e-9)), nBis = Math.floor(L.h / G.sMin + 1e-9);
  for (let n = nVon; n <= nBis; n++) {
    const s = L.h / n;
    const aVon = Math.max(G.aMin, G.schrittMin - 2 * s), aBis = Math.min(G.aMax, G.schrittMax - 2 * s);
    if (aVon > aBis + 1e-9) continue;
    const lochMin = lochLaenge(aVon, s, L.h, hK);
    const aGrenze = (L.lLoch * s) / (L.h - hK);
    const lochOk = L.lLoch > 0 && lochMin <= L.lLoch + 1e-9;
    const aPasst = lochOk ? Math.min(aBis, aGrenze) : NaN;
    const aEmpf = lochOk ? Math.min(Math.max(L.schrittSoll - 2 * s, aVon), aPasst) : NaN;
    const raumOk = !(L.lVerfuegbar > 0) || (n - 1) * (lochOk ? aEmpf : aVon) <= L.lVerfuegbar + 1e-9;
    const passt = lochOk && raumOk;
    // Deckenkante beim vorhandenen Loch: x_D = (n−1)·a − l_Loch; Höhe der Linie dort = s + x_D · s/a
    const xD = (n - 1) * aVon - L.lLoch;
    const hErreicht = uk - (s + (xD * s) / aVon);
    zeilen.push({ n, s, aVon, aBis, lochMin, aPasst, aEmpf, passt, raumOk, hErreicht, laenge: (n - 1) * (lochOk ? aEmpf : aVon) });
  }
  const bNutz = L.bLoch - 2 * L.wd;
  const breiteOk = bNutz >= L.bMin - 1e-9;
  // günstigste Lösung: passt, Schrittmaß möglichst nahe 63 cm; sonst die mit kleinster nötiger Lochlänge
  const passende = zeilen.filter((z) => z.passt);
  const beste = passende.sort((x, y) => Math.abs(2 * x.s + x.aEmpf - L.schrittSoll) - Math.abs(2 * y.s + y.aEmpf - L.schrittSoll))[0];
  const minLoch = zeilen.reduce((m, z) => Math.min(m, z.lochMin), Infinity);
  return { uk, hK, zeilen, breiteOk, bNutz, beste, fehlt: beste ? 0 : Math.max(0, minLoch - L.lLoch) };
}
