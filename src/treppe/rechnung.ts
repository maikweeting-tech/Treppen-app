import { fmt, runde } from './format';

export interface Grenzwerte {
  /** Steigung min/max [cm] */
  sMin: number; sMax: number;
  /** Auftritt min/max [cm] */
  aMin: number; aMax: number;
  /** Schrittmaß 2s + a min/max [cm] */
  schrittMin: number; schrittMax: number;
  /** Mindestauftritt an der schmalsten Stelle (Lichtwange) [cm] */
  aMinLicht: number;
}

export interface Eingaben {
  /** Geschosshöhe [cm] */
  h: number;
  /** Nutzbare Laufbreite [cm] */
  b: number;
  /** Wangendicke [cm] */
  wd: number;
  /** Lauflinienabstand von der Lichtwange [cm] */
  e: number;
  /** Radius Lichtwange [cm] */
  r: number;
  /** Steigung über Anzahl n oder über Steigungshöhe s */
  steigungModus: 'n' | 's';
  nEingabe: number;
  sEingabe: number;
  /** Auftritt aus Schrittmaß oder direkt */
  auftrittModus: 'schritt' | 'direkt';
  schrittmass: number;
  aEingabe: number;
  /** Anzahl verzogener Stufen (ungerade) */
  m: number;
  /** Auftritte bis zur Treppenachse (x,5) */
  t: number;
  piModus: 'lehrbuch' | 'exakt';
  /** Δa und x wie im Lehrbuch auf 2 Nachkommastellen runden */
  runden: boolean;
  grenzen: Grenzwerte;
}

export const VORGABE: Eingaben = {
  h: 280, b: 100, wd: 5, e: 50, r: 30,
  steigungModus: 'n', nEingabe: 16, sEingabe: 17.5,
  auftrittModus: 'schritt', schrittmass: 63, aEingabe: 28,
  m: 9, t: 4.5, piModus: 'lehrbuch', runden: true,
  grenzen: { sMin: 14, sMax: 20, aMin: 23, aMax: 37, schrittMin: 59, schrittMax: 65, aMinLicht: 10 },
};

export interface Schritt {
  gruppe: string;
  symbol: string;
  text: string;
  formel: string;
  eingesetzt: string;
  wert: number;
  einheit: string;
  ergebnis?: boolean;
}

export type Stufe = 'ok' | 'warn' | 'fehler';
export interface Kontrolle { text: string; stufe: Stufe }

export interface StufenZeile {
  nr: number;
  verzogen: boolean;
  spickel: boolean;
  /** Abstand zur Spickelstufe (0 = Spickel) */
  j: number;
  teile: number;
  aufLichtLaenge: number;
  aufLichtVerj: number;
  aufLauf: number;
}

export interface Ergebnis {
  pi: number;
  n: number; s: number; a: number; N: number; lL: number; schritt: number;
  R: number;
  ks: number; q: number; p0: number;
  aStrich: number;
  laenge: { l1: number; lB: number; l2: number; lb: number; l3: number; l4: number; l5: number; dl: number; x: number; summe: number };
  verj: { dl: number; summeTeile: number; da: number; aStrich: number; summe: number; l5: number };
  stufen: StufenZeile[];
  /** gruppierte Verjüngungstabelle (Spickel, k und k', …) */
  gruppen: { bez: string; einzeln: number; zusammen: number; aufLicht: number; aufLichtLaenge: number; aufLauf: number; spickel: boolean }[];
  schritte: Schritt[];
  kontrollen: Kontrolle[];
  /** nur Steigung, Auftritt, Schrittmaß, Lauflinie (für alle Treppenformen) */
  kontrollenBasis: Kontrolle[];
  /** true, wenn die Treppe geometrisch konstruierbar ist */
  gueltig: boolean;
  zulaessig: boolean;
}

const EPS = 1e-6;

export function rechne(E: Eingaben): Ergebnis {
  const P = E.piModus === 'lehrbuch' ? 3.14 : Math.PI;
  const Ptxt = E.piModus === 'lehrbuch' ? '3,14' : 'π';
  const G = E.grenzen;
  const S: Schritt[] = [];
  const K: Kontrolle[] = [];
  let gueltig = true;
  const add = (gruppe: string, symbol: string, text: string, formel: string, eingesetzt: string, wert: number, einheit = 'cm', ergebnis = false) =>
    S.push({ gruppe, symbol, text, formel, eingesetzt, wert, einheit, ergebnis });

  // ---------- 1. Grundwerte ----------
  const g1 = '1. Steigung, Auftritt, Lauflinie';
  let n: number, s: number;
  if (E.steigungModus === 'n') {
    n = Math.round(E.nEingabe);
    s = E.h / n;
    add(g1, 'n', 'Anzahl Steigungen (gewählt)', 'n', `${n}`, n, 'Stg.');
    add(g1, 's', 'Steigungshöhe', 's = h : n', `s = ${fmt(E.h)} : ${n}`, s);
  } else {
    n = Math.round(E.h / E.sEingabe);
    add(g1, 'n', 'Anzahl Steigungen', 'n = h : s (gerundet)', `n = ${fmt(E.h)} : ${fmt(E.sEingabe)} = ${fmt(E.h / E.sEingabe)} ≈ ${n}`, n, 'Stg.');
    s = E.h / n;
    add(g1, 's', 'Steigungshöhe (genau)', 's = h : n', `s = ${fmt(E.h)} : ${n}`, s);
  }
  let a: number;
  if (E.auftrittModus === 'schritt') {
    a = E.schrittmass - 2 * s;
    add(g1, 'a', 'Auftritt aus Schrittmaßregel', 'a = (2s + a) − 2 · s', `a = ${fmt(E.schrittmass)} − 2 · ${fmt(s)}`, a, 'cm', true);
  } else {
    a = E.aEingabe;
    add(g1, 'a', 'Auftritt (gewählt)', 'a', `${fmt(a)}`, a, 'cm', true);
  }
  const schritt = 2 * s + a;
  add(g1, '2s + a', 'Schrittmaß', '2 · s + a', `2 · ${fmt(s)} + ${fmt(a)}`, schritt);
  const N = n - 1;
  add(g1, 'N', 'Anzahl Auftritte', 'N = n − 1', `N = ${n} − 1`, N, 'Auftr.');
  const lL = N * a;
  add(g1, 'l_L', 'Lauflinienlänge', 'l_L = N · a', `l_L = ${N} · ${fmt(a)}`, lL, 'cm', true);
  const R = E.r + E.e;
  add(g1, 'R', 'Radius Lauflinienbogen (abgeleitet)', 'R = r + Lauflinienabstand', `R = ${fmt(E.r)} + ${fmt(E.e)}`, R);

  // ---------- Verzugsbereich ----------
  const ks = E.t + 0.5;
  const m = Math.round(E.m);
  const q = (m - 1) / 2;
  const p0 = ks - 1 - q;
  if (Math.abs(E.t - Math.floor(E.t) - 0.5) > EPS) {
    K.push({ stufe: 'fehler', text: `Auftritte bis zur Treppenachse = ${fmt(E.t)}: muss auf ,5 enden, sonst liegt die Spickelstufe nicht symmetrisch zur Treppenachse.` });
    gueltig = false;
  }
  if (m < 3 || m % 2 === 0) {
    K.push({ stufe: 'fehler', text: `Anzahl verzogener Stufen = ${m}: muss ungerade und mindestens 3 sein.` });
    gueltig = false;
  }
  if (p0 < -EPS) {
    K.push({ stufe: 'fehler', text: `Zu viele verzogene Stufen: vor der Spickelstufe liegen nur ${fmt(ks - 1)} Stufen, gebraucht werden ${fmt(q)}.` });
    gueltig = false;
  }
  if (N < ks + q) {
    K.push({ stufe: 'fehler', text: `Zu wenige Auftritte (N = ${N}): der Verzug reicht bis Stufe ${fmt(ks + q)}.` });
    gueltig = false;
  }

  // ---------- 2. Spickelauftritt ----------
  const g2 = '2. Spickelauftritt (Buchformel)';
  let aStrich = a - (E.e * P) / (m + 1);
  if (E.runden) aStrich = runde(aStrich);
  add(g2, "a'", 'Auftritt der Spickelstufe an der Lichtwange',
    "a' = a − Lauflinienabstand · π : (Anzahl verzogene Stufen + 1)",
    `a' = ${fmt(a)} − ${fmt(E.e)} · ${Ptxt} : (${m} + 1)`, aStrich, 'cm', true);

  // ---------- 3. Längenverfahren ----------
  const g3 = '3. Längenverfahren';
  const l1 = E.t * a;
  add(g3, 'l1', 'Lauflinie Antritt bis Treppenachse', 'l1 = Auftritte bis Achse · a', `l1 = ${fmt(E.t)} · ${fmt(a)}`, l1);
  const lB = (P * R) / 4;
  add(g3, 'l_B', 'halber Lauflinienbogen', 'l_B = π · R : 4', `l_B = ${Ptxt} · ${fmt(R)} : 4`, lB);
  const l2 = l1 - lB;
  add(g3, 'l2', 'gerader Teil bis Bogenanfang', 'l2 = l1 − l_B', `l2 = ${fmt(l1)} − ${fmt(lB)}`, l2);
  const lb = (P * E.r) / 4;
  add(g3, 'l_b', 'halber Lichtwangenbogen', 'l_b = π · r : 4', `l_b = ${Ptxt} · ${fmt(E.r)} : 4`, lb);
  const l3 = l2 + lb;
  add(g3, 'l3', 'Lichtwange Antritt bis Treppenachse', 'l3 = l2 + l_b', `l3 = ${fmt(l2)} + ${fmt(lb)}`, l3);
  const l4 = l1 - a / 2;
  add(g3, 'l4', 'Lauflinie bis Vorderkante Spickelstufe', 'l4 = l1 − a : 2', `l4 = ${fmt(l1)} − ${fmt(a)} : 2`, l4);
  const l5 = l3 - aStrich / 2;
  add(g3, 'l5', 'Lichtwange bis Vorderkante Spickelstufe', "l5 = l3 − a' : 2", `l5 = ${fmt(l3)} − ${fmt(aStrich)} : 2`, l5, 'cm', true);
  const dl = l4 - l5;
  add(g3, 'Δl', 'Längenunterschied Lauflinie – Lichtwange', 'Δl = l4 − l5', `Δl = ${fmt(l4)} − ${fmt(l5)}`, dl);
  const sumJ = (q * (q + 1)) / 2;
  let x = sumJ > 0 ? (l5 - p0 * a - q * aStrich) / sumJ : NaN;
  if (E.runden) x = runde(x);
  const xForm = p0 > EPS
    ? `x = (l5 − ${fmt(p0)} · a − ${fmt(q)} · a') : (${Array.from({ length: q }, (_, i) => i + 1).join(' + ')})`
    : `x = (l5 − ${fmt(q)} · a') : (${Array.from({ length: q }, (_, i) => i + 1).join(' + ')})`;
  const xEin = p0 > EPS
    ? `x = (${fmt(l5)} − ${fmt(p0)} · ${fmt(a)} − ${fmt(q)} · ${fmt(aStrich)}) : ${fmt(sumJ)}`
    : `x = (${fmt(l5)} − ${fmt(q)} · ${fmt(aStrich)}) : ${fmt(sumJ)}`;
  add(g3, 'x', 'Teilbetrag (Zuwachs je Stufe vom Spickel nach außen)', xForm, xEin, x, 'cm', true);

  // ---------- 4. Verjüngungsverfahren ----------
  const g4 = '4. Verjüngungsverfahren';
  const dlV = (P / 2) * (R - E.r);
  add(g4, 'Δl', 'Verjüngung gesamt (Viertelkreis Lauflinie – Lichtwange)', 'Δl = π : 2 · (R − r)', `Δl = ${Ptxt} : 2 · (${fmt(R)} − ${fmt(E.r)})`, dlV);
  const summeTeile = (q + 1) * (q + 1);
  const teileListe = [...Array.from({ length: q }, (_, i) => i + 1), q + 1, ...Array.from({ length: q }, (_, i) => q - i)];
  add(g4, 'Σ Teile', 'Verjüngungsteile (Spickel am meisten, nach außen je 1 weniger)', 'Σ Teile', teileListe.join(' + '), summeTeile, 'Teile');
  let da = dlV / summeTeile;
  if (E.runden) da = runde(da);
  add(g4, 'Δa', 'Verjüngung je Teil', 'Δa = Δl : Σ Teile', `Δa = ${fmt(dlV)} : ${summeTeile}`, da, 'cm', true);
  const aStrichV = a - (q + 1) * da;
  add(g4, "a'", 'Spickelauftritt an der Lichtwange', "a' = a − Teile · Δa", `a' = ${fmt(a)} − ${q + 1} · ${fmt(da)}`, aStrichV, 'cm', true);

  // ---------- Stufentabelle ----------
  const stufen: StufenZeile[] = [];
  for (let k = 1; k <= Math.max(N, 0); k++) {
    const j = Math.abs(k - ks);
    const verzogen = j <= q + EPS;
    const teile = verzogen ? q + 1 - j : 0;
    stufen.push({
      nr: k, verzogen, spickel: j < EPS, j: verzogen ? j : -1, teile,
      aufLichtLaenge: verzogen ? aStrich + j * x : a,
      aufLichtVerj: verzogen ? a - teile * da : a,
      aufLauf: a,
    });
  }
  const gruppen: Ergebnis['gruppen'] = [];
  for (let j = 0; j <= q; j++) {
    const k1 = ks - j, k2 = ks + j;
    const teile = q + 1 - j;
    gruppen.push({
      bez: j === 0 ? `${ks} (Spickel)` : `${k1} und ${k2}`,
      einzeln: teile, zusammen: j === 0 ? teile : 2 * teile,
      aufLicht: a - teile * da, aufLichtLaenge: aStrich + j * x, aufLauf: a, spickel: j === 0,
    });
  }

  // ---------- 5. Kontrollen ----------
  const g5 = '5. Kontrollen';
  const vor = stufen.filter((z) => z.nr < ks);
  const summeL = vor.reduce((acc, z) => acc + z.aufLichtLaenge, 0);
  const summeV = vor.reduce((acc, z) => acc + z.aufLichtVerj, 0);
  const l5V = l3 - aStrichV / 2;
  add(g5, 'Σ (L)', 'Längenverfahren: Summe Auftritte Lichtwange Stufe 1 bis vor Spickel', 'Σ a_Licht = l5 ?', `Σ = ${fmt(summeL)}  /  l5 = ${fmt(l5)}`, summeL - l5, 'cm Diff.');
  add(g5, 'Σ (V)', 'Verjüngungsverfahren: Summe Auftritte Lichtwange Stufe 1 bis vor Spickel', "Σ a_Licht = l3 − a' : 2 ?", `Σ = ${fmt(summeV)}  /  ${fmt(l3)} − ${fmt(aStrichV)} : 2 = ${fmt(l5V)}`, summeV - l5V, 'cm Diff.');

  const tol = E.runden ? 0.06 : 0.01;
  if (gueltig) {
    K.push({ stufe: Math.abs(summeL - l5) <= tol ? 'ok' : 'warn', text: `Längenverfahren: Σ Auftritte Lichtwange bis Spickel = ${fmt(summeL)} cm, l5 = ${fmt(l5)} cm (Differenz ${fmt(summeL - l5, 3)} cm).` });
    K.push({ stufe: Math.abs(summeV - l5V) <= tol ? 'ok' : 'warn', text: `Verjüngungsverfahren: Σ Auftritte Lichtwange bis Spickel = ${fmt(summeV)} cm, l3 − a'/2 = ${fmt(l5V)} cm (Differenz ${fmt(summeV - l5V, 3)} cm).` });
    const maxDiff = Math.max(0, ...stufen.map((z) => Math.abs(z.aufLichtLaenge - z.aufLichtVerj)));
    K.push({ stufe: maxDiff <= tol ? 'ok' : 'warn', text: `Vergleich der Verfahren: größte Abweichung je Stufe ${fmt(maxDiff, 3)} cm (Spickel ${fmt(aStrich)} / ${fmt(aStrichV)} cm).` });
  }
  const aMinIst = Math.min(aStrich, aStrichV);
  const zulaessig = aMinIst >= G.aMinLicht - EPS;
  K.push({
    stufe: zulaessig ? 'ok' : 'fehler',
    text: zulaessig
      ? `Spickelstufe a' = ${fmt(aMinIst)} cm ≥ ${fmt(G.aMinLicht)} cm Mindestauftritt.`
      : `NICHT ZULÄSSIG: Spickelstufe a' = ${fmt(aMinIst)} cm < ${fmt(G.aMinLicht)} cm Mindestauftritt. Mehr Stufen verziehen oder r vergrößern.`,
  });
  K.push({ stufe: s >= G.sMin - EPS && s <= G.sMax + EPS ? 'ok' : 'warn', text: `Steigung s = ${fmt(s)} cm, Bereich ${fmt(G.sMin)} bis ${fmt(G.sMax)} cm.` });
  K.push({ stufe: a >= G.aMin - EPS && a <= G.aMax + EPS ? 'ok' : 'warn', text: `Auftritt a = ${fmt(a)} cm, Bereich ${fmt(G.aMin)} bis ${fmt(G.aMax)} cm.` });
  K.push({ stufe: schritt >= G.schrittMin - EPS && schritt <= G.schrittMax + EPS ? 'ok' : 'warn', text: `Schrittmaß 2s + a = ${fmt(schritt)} cm, Bereich ${fmt(G.schrittMin)} bis ${fmt(G.schrittMax)} cm.` });
  const KB = K.slice(-3);
  if (E.e <= 0 || E.e >= E.b) { const f: Kontrolle = { stufe: 'fehler', text: 'Lauflinienabstand muss zwischen 0 und der Laufbreite liegen.' }; K.push(f); KB.push(f); gueltig = false; }
  if (E.r <= E.wd) { K.push({ stufe: 'warn', text: `Radius Lichtwange r = ${fmt(E.r)} cm ist nicht größer als die Wangendicke.` }); }
  if (l2 < -EPS) { K.push({ stufe: 'fehler', text: `l2 = ${fmt(l2)} cm ist negativ: der Bogen beginnt vor dem Antritt.` }); gueltig = false; }
  const lAus = lL - l2 - 2 * lB;
  if (lAus < -EPS) { K.push({ stufe: 'fehler', text: 'Die Lauflinie endet im Bogen: zu wenige Auftritte.' }); gueltig = false; }
  if (gueltig && p0 > EPS && (ks - q - 1) * a > l2 + EPS) {
    K.push({ stufe: 'warn', text: 'Die erste verzogene Stufe beginnt erst im Bogen; die Stufenlinie davor ist nicht rechtwinklig.' });
  }
  if (n < 2) gueltig = false;

  return {
    pi: P, n, s, a, N, lL, schritt, R, ks, q, p0, aStrich,
    laenge: { l1, lB, l2, lb, l3, l4, l5, dl, x, summe: summeL },
    verj: { dl: dlV, summeTeile, da, aStrich: aStrichV, summe: summeV, l5: l5V },
    stufen, gruppen, schritte: S, kontrollen: K, kontrollenBasis: KB, gueltig, zulaessig,
  };
}
