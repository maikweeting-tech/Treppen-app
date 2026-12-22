import { fmt, runde } from './format';
import type { Eingaben, Ergebnis, Kontrolle, Schritt } from './rechnung';

export type Form = 'gerade' | 'geradePodest' | 'viertel' | 'viertel2' | 'halb' | 'podestL' | 'podestU' | 'dreilaeufigU' | 'keilpodest' | 'tTreppe' | 'dreilaeufig' | 'wendel' | 'rampe';

export const FORMEN: { id: Form; name: string; eigen?: boolean; gruppe: string }[] = [
  { id: 'gerade', name: 'Gerade einläufige Treppe', gruppe: 'Einläufige Treppen' },
  { id: 'viertel', name: 'Einläufig, viertelgewendelt (An- oder Austritt)', gruppe: 'Einläufige Treppen' },
  { id: 'viertel2', name: 'Einläufig, zweimal viertelgewendelt (An- und Austritt)', eigen: true, gruppe: 'Einläufige Treppen' },
  { id: 'halb', name: 'Einläufig, halbgewendelt', eigen: true, gruppe: 'Einläufige Treppen' },
  { id: 'wendel', name: 'Wendeltreppe (Spindel)', eigen: true, gruppe: 'Einläufige Treppen' },
  { id: 'geradePodest', name: 'Zweiläufige gerade Treppe mit Zwischenpodest', gruppe: 'Grundtypen mehrläufiger Treppen' },
  { id: 'podestU', name: 'Gegenläufige U-Treppe mit Halbpodest', gruppe: 'Grundtypen mehrläufiger Treppen' },
  { id: 'podestL', name: 'Zweiläufige Winkeltreppe mit Viertelpodest', gruppe: 'Grundtypen mehrläufiger Treppen' },
  { id: 'dreilaeufigU', name: 'Dreiläufige U-Treppe mit zwei Viertelpodesten', gruppe: 'Grundtypen mehrläufiger Treppen' },
  { id: 'keilpodest', name: 'Gegenläufig gewendelte U-Treppe mit keilförmigem Zwischenpodest', eigen: true, gruppe: 'Grundtypen mehrläufiger Treppen' },
  { id: 'tTreppe', name: 'Dreiläufige T-Treppe mit Viertelpodest', gruppe: 'Grundtypen mehrläufiger Treppen' },
  { id: 'dreilaeufig', name: 'Dreiläufige E-Treppe mit Halbpodest', gruppe: 'Grundtypen mehrläufiger Treppen' },
  { id: 'rampe', name: 'Rampe', gruppe: 'Sonstige' },
];

/** Verzweigte Treppen (T, E): Variante 1 Hauptlauf teilt sich, Variante 2 Seitenläufe vereinen sich. */
export const VARIANTEN: { id: 'teilen' | 'vereinen'; name: string }[] = [
  { id: 'teilen', name: 'Variante 1: Antritt am Mittellauf, Austritt über zwei Seitenläufe' },
  { id: 'vereinen', name: 'Variante 2: Antritt an zwei Seitenläufen, Austritt über den Mittellauf' },
];

export interface FormEingaben {
  form: Form;
  drehung: 'rechts' | 'links';
  /** 2. Wendelung (viertel2): Auftritte vom Antritt bis zur 2. Treppenachse, verzogene Stufen */
  t2: number; m2: number;
  /** Podesttreppen: Steigungen Lauf 1 und Lauf 2 (dreiläufig: Lauf 3 = Rest) */
  n1: number; n2: number;
  /** Podesttiefe [cm] */
  podest: number;
  /** Treppenauge bei U-Treppe und E-Treppe [cm] */
  auge: number;
  /** T- und E-Treppe: Breite der Seitenläufe [cm], Variante */
  bSeite: number;
  verzweigung: 'teilen' | 'vereinen';
  /** Keilförmiges Zwischenpodest: Länge auf der Lauflinie [cm] */
  keilLP: number;
  /** Wendeltreppe: Spindeldurchmesser [cm], Stufendicke [cm] */
  spindel: number;
  /** Rampe: max. Neigung [%], max. Länge ohne Zwischenpodest [cm], Zwischenpodestlänge [cm] */
  neigungMax: number; rampeLmax: number; rampePodest: number;
  /** Durchgangshöhe nachweisen */
  durchgang: boolean;
  deckeRoh: number; fussboden: number; hMin: number; stufendicke: number;
}

export const FORM_VORGABE: FormEingaben = {
  form: 'viertel', drehung: 'rechts', t2: 11.5, m2: 7, n1: 8, n2: 4, podest: 100, auge: 20, bSeite: 100, verzweigung: 'teilen', keilLP: 60,
  spindel: 20, neigungMax: 6, rampeLmax: 600, rampePodest: 150,
  durchgang: true, deckeRoh: 20, fussboden: 12, hMin: 200, stufendicke: 5,
};

/** Beispielwerte beim Wechsel der Form (der Nutzer passt sie danach an). */
export function beispiel(form: Form, E: Eingaben, F: FormEingaben): { E: Eingaben; F: FormEingaben } {
  const e = { ...E }, f = { ...F, form };
  switch (form) {
    case 'viertel': Object.assign(e, { b: 100, e: 50, r: 30, m: 9, t: 4.5 }); break;
    case 'viertel2': Object.assign(e, { b: 80, e: 40, r: 30, m: 7, t: 3.5 }); Object.assign(f, { t2: 11.5, m2: 7 }); break;
    case 'halb': Object.assign(e, { b: 80, e: 40, r: 20, m: 13, t: 7.5 }); break;
    case 'podestL': Object.assign(e, { b: 100, e: 50 }); Object.assign(f, { n1: 8, podest: 100 }); break;
    case 'podestU': Object.assign(e, { b: 100, e: 50 }); Object.assign(f, { n1: 8, podest: 110, auge: 20 }); break;
    case 'dreilaeufigU': Object.assign(e, { b: 100, e: 50 }); Object.assign(f, { n1: 6, n2: 4, podest: 100 }); break;
    case 'dreilaeufig': Object.assign(e, { b: 140, e: 70 }); Object.assign(f, { n1: 8, podest: 140, auge: 20, bSeite: 100, verzweigung: 'teilen' }); break;
    case 'tTreppe': Object.assign(e, { b: 100, e: 50 }); Object.assign(f, { n1: 8, podest: 100, bSeite: 100, verzweigung: 'teilen' }); break;
    case 'geradePodest': Object.assign(e, { b: 100, e: 50 }); Object.assign(f, { n1: 8, podest: 100 }); break;
    case 'keilpodest': Object.assign(e, { b: 80, e: 40, r: 20, m: 8 }); Object.assign(f, { n1: 8, keilLP: 60 }); break;
    case 'wendel': Object.assign(e, { b: 80, e: 40 }); Object.assign(f, { spindel: 50 }); break;
    default: break;
  }
  return { E: e, F: f };
}

/** Wegsegment der Lichtwange: Gerade oder Wendung (Uhrzeigersinn = rechtsdrehend). */
export type Seg = { typ: 'g'; L: number } | { typ: 'b'; theta: number; r: number; podest: boolean; wendung: number };

export interface Tritt {
  nr: number;
  aufLauf: number;
  aufLicht: number;
  teile: number;
  verzogen: boolean;
  spickel: boolean;
  podest: boolean;
  /** Index der Wendung, zu deren Verzug die Stufe gehört (−1: keine) */
  wendung: number;
}

export interface Wendung {
  theta: number; r: number; R: number; podest: boolean;
  /** nur verzogene Wendungen */
  t?: number; ks?: number; q?: number; m?: number;
  dl?: number; summeTeile?: number; da?: number; aStrich?: number;
}

export interface Durchgang {
  /** xD: Lage der Deckenkante auf der Lauflinie ab Antritt */
  dGes: number; uk: number; k0: number; loch: number; linie: number; xD: number;
  wendelHoehe?: number;
}

export interface WendelErg {
  rL: number; alpha: number; proUmdrehung: number; winkel: number; aInnen: number; aAussen: number; ri: number; ra: number;
}

export interface ETreppe {
  typ: 'E' | 'T'; vereinen: boolean;
  /** Steigungen Mittellauf / je Seitenlauf, Lauflinienlängen Mittellauf / Seitenlauf */
  nM: number; nS: number; lM: number; lS: number;
  /** Breite Treppenhaus, Länge Treppenhaus */
  B: number; L: number;
  bm: number; bs: number; auge: number; p: number; n1: number; n2: number;
  /** y der Podestkante, y Austritt Seitenläufe, Abstand Mitte – Lauflinie Seitenlauf, Bogenradius Lauflinie im Podest */
  yP0: number; ySeite: number; D: number; rho: number; lP: number;
}

export interface RampeErg {
  neigung: number; laenge: number; abschnitte: number; podeste: number; gesamt: number;
}

export interface FormErgebnis {
  form: Form;
  segs: Seg[];
  tritte: Tritt[];
  /** Lage der Stufenlinien 0…N auf Lauflinie (la) und Lichtwange (lw) */
  la: number[]; lw: number[];
  lL: number;
  wendungen: Wendung[];
  schritte: Schritt[];
  kontrollen: Kontrolle[];
  gueltig: boolean;
  zulaessig: boolean;
  durchgang?: Durchgang;
  wendel?: WendelErg;
  rampe?: RampeErg;
  eTreppe?: ETreppe;
}

const EPS = 1e-6;

/** Linie über die Stufenvorderkanten (abgewickelt auf der Lauflinie): Punkte (la[k−1] | k·s), k = 1…N, und (la[N] | (N+1)·s). */
export function vorderkanten(la: number[], s: number): [number, number][] {
  const N = la.length - 1;
  const p: [number, number][] = [];
  for (let k = 1; k <= N; k++) p.push([la[k - 1], k * s]);
  p.push([la[N], (N + 1) * s]);
  return p;
}
/** Stelle auf der Lauflinie, an der die Linie über die Stufenvorderkanten die Höhe hK erreicht. */
export function deckenkante(la: number[], s: number, hK: number): number {
  const p = vorderkanten(la, s);
  if (hK <= p[0][1]) return p[0][0] - (p[0][1] - hK) * (la[1] - la[0] || 1) / s;
  for (let i = 1; i < p.length; i++) if (p[i][1] >= hK) { const f = (hK - p[i - 1][1]) / (p[i][1] - p[i - 1][1]); return p[i - 1][0] + f * (p[i][0] - p[i - 1][0]); }
  return p[p.length - 1][0];
}

export function rechneForm(E: Eingaben, F: FormEingaben, erg: Ergebnis, verfahren: 'laenge' | 'verjuengung'): FormErgebnis {
  const P = erg.pi, Ptxt = E.piModus === 'lehrbuch' ? '3,14' : 'π';
  const a = erg.a, N = erg.N, n = erg.n, s = erg.s;
  const S: Schritt[] = [];
  const K: Kontrolle[] = [...erg.kontrollenBasis];
  let gueltig = n >= 2 && Number.isFinite(a) && a > 0;
  const add = (gruppe: string, symbol: string, text: string, formel: string, eingesetzt: string, wert: number, einheit = 'cm', ergebnis = false) =>
    S.push({ gruppe, symbol, text, formel, eingesetzt, wert, einheit, ergebnis });
  const bogen = (theta: number, rad: number) => (theta / 180) * P * rad;
  const segs: Seg[] = [];
  const wendungen: Wendung[] = [];
  let eTreppe: ETreppe | undefined;
  let tritte: Tritt[] = [];
  const leer = (nr: number): Tritt => ({ nr, aufLauf: a, aufLicht: a, teile: 0, verzogen: false, spickel: false, podest: false, wendung: -1 });
  const g2 = '2. Form und Verziehen';

  // ---------- Verzogene Formen (eigene Herleitung analog Verjüngungsverfahren) ----------
  const verzogeneForm = (achsen: { t: number; m: number; theta: number }[]) => {
    const R = E.r + E.e;
    if (E.r <= 0) { K.push({ stufe: 'fehler', text: 'Verzogene Treppen brauchen einen Radius der Lichtwange r > 0.' }); gueltig = false; }
    tritte = Array.from({ length: Math.max(N, 0) }, (_, i) => leer(i + 1));
    let pos = 0; // Lauflinie bis Ende des letzten Segments
    achsen.forEach((ax, i) => {
      const bA = bogen(ax.theta, R);
      const m = Math.round(ax.m), q = (m - 1) / 2, ks = ax.t + 0.5;
      const gL = ax.t * a - bA / 2 - pos;
      const nam = achsen.length > 1 ? ` ${i + 1}` : '';
      add(g2, `l_g${nam}`, `gerade Lauflinie vor Wendung${nam}`, `Auftritte bis Achse · a − π · R · ${ax.theta}/360 − bisherige Länge`, `${fmt(ax.t)} · ${fmt(a)} − ${fmt(bA / 2)} − ${fmt(pos)}`, gL);
      if (gL < -EPS) { K.push({ stufe: 'fehler', text: `Gerades Stück vor Wendung${nam} ist negativ (${fmt(gL)} cm): Treppenachse liegt zu nah am Antritt bzw. an der vorigen Wendung.` }); gueltig = false; }
      segs.push({ typ: 'g', L: Math.max(gL, 0) });
      segs.push({ typ: 'b', theta: ax.theta, r: E.r, podest: false, wendung: i });
      pos = ax.t * a + bA / 2;
      const dl = bogen(ax.theta, E.e);
      add(g2, `Δl${nam}`, `Verjüngung gesamt Wendung${nam} (${ax.theta}°)`, `Δl = π · ${ax.theta}/180 · (R − r)`, `Δl = ${Ptxt} · ${ax.theta}/180 · (${fmt(R)} − ${fmt(E.r)})`, dl);
      const summe = (q + 1) * (q + 1);
      add(g2, `Σ${nam}`, `Verjüngungsteile Wendung${nam} (${m} verzogene Stufen)`, 'Σ Teile = ((m + 1) : 2)²', `((${m} + 1) : 2)² `, summe, 'Teile');
      let da = dl / summe; if (E.runden) da = runde(da);
      add(g2, `Δa${nam}`, `Verjüngung je Teil Wendung${nam}`, 'Δa = Δl : Σ Teile', `Δa = ${fmt(dl)} : ${summe}`, da, 'cm', true);
      const aStrich = a - (q + 1) * da;
      add(g2, `a'${nam}`, `Spickelauftritt Lichtwange Wendung${nam}`, "a' = a − Teile · Δa", `a' = ${fmt(a)} − ${q + 1} · ${fmt(da)}`, aStrich, 'cm', true);
      wendungen.push({ theta: ax.theta, r: E.r, R, podest: false, t: ax.t, ks, q, m, dl, summeTeile: summe, da, aStrich });
      if (Math.abs(ax.t - Math.floor(ax.t) - 0.5) > EPS) { K.push({ stufe: 'fehler', text: `Achse${nam}: Auftritte bis zur Treppenachse (${fmt(ax.t)}) müssen auf ,5 enden.` }); gueltig = false; }
      if (m < 3 || m % 2 === 0) { K.push({ stufe: 'fehler', text: `Wendung${nam}: Anzahl verzogener Stufen (${m}) muss ungerade und ≥ 3 sein.` }); gueltig = false; return; }
      if (ks - q < 1 || ks + q > N) { K.push({ stufe: 'fehler', text: `Wendung${nam}: Verzug (Stufen ${fmt(ks - q)} bis ${fmt(ks + q)}) passt nicht in die Treppe (1 bis ${N}).` }); gueltig = false; return; }
      for (let k = ks - q; k <= ks + q; k++) {
        const z = tritte[k - 1];
        if (z.verzogen) { K.push({ stufe: 'fehler', text: `Verzug der Wendungen überschneidet sich bei Stufe ${k}.` }); gueltig = false; }
        const j = Math.abs(k - ks);
        z.verzogen = true; z.spickel = j < EPS; z.teile = q + 1 - j; z.wendung = i;
        z.aufLicht = a - z.teile * da;
      }
      // Lage der Stufenlinien vor und nach dem Verzug
      if ((ks - q - 1) * a > ax.t * a - bA / 2 + EPS) K.push({ stufe: 'warn', text: `Wendung${nam}: der Verzug beginnt erst im Bogen, die Stufenlinie davor ist nicht rechtwinklig. Mehr Stufen verziehen.` });
      if ((ks + q) * a < pos - EPS) K.push({ stufe: 'warn', text: `Wendung${nam}: der Verzug endet noch im Bogen, die Stufenlinie danach ist nicht rechtwinklig. Mehr Stufen verziehen.` });
      const zul = aStrich >= E.grenzen.aMinLicht - EPS;
      K.push({ stufe: zul ? 'ok' : 'fehler', text: zul ? `Wendung${nam}: Spickelstufe a' = ${fmt(aStrich)} cm ≥ ${fmt(E.grenzen.aMinLicht)} cm.` : `NICHT ZULÄSSIG: Wendung${nam}, Spickelstufe a' = ${fmt(aStrich)} cm < ${fmt(E.grenzen.aMinLicht)} cm. Mehr Stufen verziehen oder r vergrößern.` });
    });
    const rest = erg.lL - pos;
    if (rest < -EPS) { K.push({ stufe: 'fehler', text: `Die Lauflinie endet in der Wendung (${fmt(rest)} cm): zu wenige Auftritte.` }); gueltig = false; }
    segs.push({ typ: 'g', L: Math.max(rest, 0) });
    if (verfahren === 'laenge' && F.form === 'viertel') tritte = erg.stufen.map((z) => ({ ...leer(z.nr), aufLicht: z.aufLichtLaenge, teile: z.teile, verzogen: z.verzogen, spickel: z.spickel, wendung: z.verzogen ? 0 : -1 }));
  };

  // ---------- Podesttreppen ----------
  const podestForm = (laeufe: number[], theta: number, rp: number) => {
    const R = rp + E.e;
    const vor = Math.max(F.podest - E.b - rp, 0);
    const tiefe = vor + E.b + rp;
    add(g2, 'Läufe', 'Steigungen je Lauf', 'n = n1 + n2 (+ n3)', laeufe.join(' + '), laeufe.reduce((x, y) => x + y, 0), 'Stg.');
    if (laeufe.some((x) => x < 1)) { K.push({ stufe: 'fehler', text: 'Jeder Lauf braucht mindestens eine Steigung.' }); gueltig = false; }
    if (laeufe.reduce((x, y) => x + y, 0) !== n) { K.push({ stufe: 'fehler', text: `Summe der Steigungen der Läufe (${laeufe.join(' + ')}) ≠ n = ${n}.` }); gueltig = false; }
    const bA = bogen(theta, R) + vor, bL = bogen(theta, rp) + vor;
    add(g2, 'l_P', 'Lauflinie über das Podest', `l_P = Vorlauf + π · R · ${theta}/180`, `l_P = ${fmt(vor)} + ${Ptxt} · ${fmt(R)} · ${theta}/180`, bA);
    add(g2, 't_P', 'Podesttiefe (ab letzter Stufenkante bis Wand)', 't_P = Vorlauf + b + r_Auge', `t_P = ${fmt(vor)} + ${fmt(E.b)} + ${fmt(rp)}`, tiefe, 'cm', true);
    K.push({ stufe: tiefe >= E.b - EPS ? 'ok' : 'warn', text: `Podesttiefe ${fmt(tiefe)} cm ≥ Laufbreite ${fmt(E.b)} cm (Annahme Mindestmaß, prüfbedürftig gegen DIN 18065).` });
    if (F.podest < tiefe - EPS) K.push({ stufe: 'warn', text: `Eingegebene Podesttiefe ${fmt(F.podest)} cm ist kleiner als Laufbreite + Auge/Radius (${fmt(tiefe)} cm); gerechnet und gezeichnet wird mit ${fmt(tiefe)} cm.` });
    tritte = [];
    let nr = 0;
    laeufe.forEach((nl, i) => {
      if (i > 0) {
        segs.push({ typ: 'g', L: vor });
        segs.push({ typ: 'b', theta, r: rp, podest: true, wendung: i - 1 });
        wendungen.push({ theta, r: rp, R, podest: true });
      }
      const L = Math.max(nl - 1, 0) * a;
      segs.push({ typ: 'g', L });
      for (let k = 0; k < nl - 1; k++) tritte.push(leer(++nr));
      if (i < laeufe.length - 1) tritte.push({ ...leer(++nr), podest: true, aufLauf: bA, aufLicht: bL, wendung: i });
    });
  };

  switch (F.form) {
    case 'gerade':
      tritte = Array.from({ length: Math.max(N, 0) }, (_, i) => leer(i + 1));
      segs.push({ typ: 'g', L: erg.lL });
      break;
    case 'viertel':
      verzogeneForm([{ t: E.t, m: E.m, theta: 90 }]);
      if (verfahren === 'laenge') { K.length = 0; K.push(...erg.kontrollen); gueltig = erg.gueltig; }
      break;
    case 'viertel2':
      verzogeneForm([{ t: E.t, m: E.m, theta: 90 }, { t: F.t2, m: F.m2, theta: 90 }]);
      break;
    case 'halb':
      verzogeneForm([{ t: E.t, m: E.m, theta: 180 }]);
      break;
    case 'podestL':
      podestForm([F.n1, n - F.n1], 90, 0);
      break;
    case 'podestU':
      podestForm([F.n1, n - F.n1], 180, F.auge / 2);
      break;
    case 'dreilaeufigU':
      podestForm([F.n1, F.n2, n - F.n1 - F.n2], 90, 0);
      break;
    case 'geradePodest': {
      const n1 = Math.round(F.n1), n2 = n - n1, p = F.podest;
      add(g2, 'Läufe', 'Steigungen je Lauf', 'n = n1 + n2', `${n} = ${n1} + ${n2}`, n2, 'Stg. Lauf 2');
      if (n1 < 1 || n2 < 1) { K.push({ stufe: 'fehler', text: 'Jeder Lauf braucht mindestens eine Steigung.' }); gueltig = false; }
      add(g2, 'l_1', 'Lauflinie Lauf 1', 'l_1 = (n1 − 1) · a', `l_1 = (${n1} − 1) · ${fmt(a)}`, Math.max(n1 - 1, 0) * a);
      add(g2, 'l_2', 'Lauflinie Lauf 2', 'l_2 = (n2 − 1) · a', `l_2 = (${n2} − 1) · ${fmt(a)}`, Math.max(n2 - 1, 0) * a);
      add(g2, 't_P', 'Zwischenpodest (Länge in Laufrichtung)', 'Eingabe', fmt(p), p, 'cm', true);
      const Lg = (n - 2) * a + p;
      add(g2, 'L', 'Grundrisslänge Antritt bis Austritt', 'L = l_1 + t_P + l_2', `L = ${fmt(Math.max(n1 - 1, 0) * a)} + ${fmt(p)} + ${fmt(Math.max(n2 - 1, 0) * a)}`, Lg, 'cm', true);
      K.push({ stufe: p >= E.b - EPS ? 'ok' : 'warn', text: `Zwischenpodest ${fmt(p)} cm ${p >= E.b - EPS ? '≥' : '<'} Laufbreite ${fmt(E.b)} cm (Annahme Mindestmaß, prüfbedürftig gegen DIN 18065).` });
      tritte = [];
      let nr = 0;
      for (let k = 0; k < n1 - 1; k++) tritte.push(leer(++nr));
      tritte.push({ ...leer(++nr), podest: true, aufLauf: p, aufLicht: p, wendung: 0 });
      for (let k = 0; k < n2 - 1; k++) tritte.push(leer(++nr));
      segs.push({ typ: 'g', L: Math.max(Lg, 0) });
      break;
    }
    case 'keilpodest': {
      // Eigene Herleitung: Halbwendelung, in der Mitte ein keilförmiges Podest (Länge l_P auf der Lauflinie),
      // davor und danach je q = m : 2 verzogene Stufen nach dem Verjüngungsverfahren.
      const g = '2. Keilförmiges Zwischenpodest (eigene Herleitung)';
      const R = E.r + E.e, m = Math.round(E.m), q = m / 2, n1 = Math.round(F.n1), lP = F.keilLP;
      if (E.r <= 0) { K.push({ stufe: 'fehler', text: 'Gewendelte Treppen brauchen einen Radius der Lichtwange r > 0.' }); gueltig = false; }
      if (m < 2 || m % 2 !== 0) { K.push({ stufe: 'fehler', text: `Anzahl verzogener Stufen (${m}) muss gerade und ≥ 2 sein (je Seite m : 2).` }); gueltig = false; }
      tritte = Array.from({ length: Math.max(N, 0) }, (_, i) => leer(i + 1));
      const pos = (n1 - 1) * a + lP / 2;
      add(g, 'l_A', 'Lauflinie Antritt bis Treppenachse (Mitte Podest)', 'l_A = (n1 − 1) · a + l_P : 2', `l_A = (${n1} − 1) · ${fmt(a)} + ${fmt(lP)} : 2`, pos);
      const bA = bogen(180, R);
      const gL = pos - bA / 2;
      add(g, 'l_g', 'gerade Lauflinie vor der Wendung', 'l_g = l_A − π · R : 2', `l_g = ${fmt(pos)} − ${Ptxt} · ${fmt(R)} : 2`, gL);
      if (gL < -EPS) { K.push({ stufe: 'fehler', text: `Gerades Stück vor der Wendung ist negativ (${fmt(gL)} cm): mehr Steigungen vor dem Podest (n1).` }); gueltig = false; }
      segs.push({ typ: 'g', L: Math.max(gL, 0) });
      segs.push({ typ: 'b', theta: 180, r: E.r, podest: false, wendung: 0 });
      const ende = pos + bA / 2;
      segs.push({ typ: 'g', L: Math.max(erg.lL - a + lP - ende, 0) });
      const dl = bogen(180, E.e);
      add(g, 'Δl', 'Verjüngung gesamt (180°)', 'Δl = π · (R − r)', `Δl = ${Ptxt} · (${fmt(R)} − ${fmt(E.r)})`, dl);
      const lPL = lP * E.r / R;
      add(g, "l_P'", 'Podestlänge an der Lichtwange (Keil zum Mittelpunkt)', "l_P' = l_P · r : R", `l_P' = ${fmt(lP)} · ${fmt(E.r)} : ${fmt(R)}`, lPL);
      const dlR = dl - (lP - lPL);
      add(g, "Δl'", 'Verjüngung, die die Stufen aufnehmen', "Δl' = Δl − (l_P − l_P')", `Δl' = ${fmt(dl)} − (${fmt(lP)} − ${fmt(lPL)})`, dlR);
      const summe = q * (q + 1);
      add(g, 'Σ', `Verjüngungsteile (${m} verzogene Stufen, je Seite ${q})`, 'Σ Teile = 2 · (1 + 2 + … + q) = q · (q + 1)', `Σ = ${q} · ${q + 1}`, summe, 'Teile');
      let da = summe > 0 ? dlR / summe : NaN; if (E.runden) da = runde(da);
      add(g, 'Δa', 'Verjüngung je Teil', "Δa = Δl' : Σ Teile", `Δa = ${fmt(dlR)} : ${summe}`, da, 'cm', true);
      const aStrich = a - q * da;
      add(g, "a'", 'kleinster Auftritt an der Lichtwange (Stufe neben dem Podest)', "a' = a − q · Δa", `a' = ${fmt(a)} − ${q} · ${fmt(da)}`, aStrich, 'cm', true);
      if (dlR <= EPS) { K.push({ stufe: 'warn', text: `Das Keilpodest nimmt die ganze Verjüngung auf (Δl' = ${fmt(dlR)} cm): weniger verzogene Stufen oder kürzeres Podest.` }); }
      wendungen.push({ theta: 180, r: E.r, R, podest: false, t: pos / a, ks: n1, q, m, dl, summeTeile: summe, da, aStrich });
      if (gueltig && (n1 - q < 1 || n1 + q > N)) { K.push({ stufe: 'fehler', text: `Verzug (Stufen ${n1 - q} bis ${n1 + q}) passt nicht in die Treppe (1 bis ${N}).` }); gueltig = false; }
      if (gueltig) {
        const zp = tritte[n1 - 1];
        Object.assign(zp, { podest: true, aufLauf: lP, aufLicht: lPL, wendung: 0 });
        for (let i = 1; i <= q; i++) for (const k of [n1 - i, n1 + i]) {
          const z = tritte[k - 1];
          z.verzogen = true; z.teile = q + 1 - i; z.spickel = i === 1; z.wendung = 0;
          z.aufLicht = a - z.teile * da;
        }
        if ((n1 - q - 1) * a > gL + EPS) K.push({ stufe: 'warn', text: 'Der Verzug beginnt erst im Bogen, die Stufenlinie davor ist nicht rechtwinklig. Mehr Stufen verziehen.' });
        const endeZone = (n1 + q - 1) * a + lP;
        if (endeZone < ende - EPS) K.push({ stufe: 'warn', text: 'Der Verzug endet noch im Bogen, die Stufenlinie danach ist nicht rechtwinklig. Mehr Stufen verziehen.' });
      }
      const zul = aStrich >= E.grenzen.aMinLicht - EPS;
      K.push({ stufe: zul ? 'ok' : 'fehler', text: zul ? `Stufe neben dem Keilpodest a' = ${fmt(aStrich)} cm ≥ ${fmt(E.grenzen.aMinLicht)} cm.` : `NICHT ZULÄSSIG: a' = ${fmt(aStrich)} cm < ${fmt(E.grenzen.aMinLicht)} cm. Mehr Stufen verziehen, r vergrößern oder Podest verkürzen.` });
      K.push({ stufe: 'ok', text: `Keilpodest l_P = ${fmt(lP)} cm auf der Lauflinie, ${fmt(lPL)} cm an der Lichtwange: Mindestmaße für Podeste prüfbedürftig gegen DIN 18065.` });
      break;
    }
    case 'dreilaeufig':
    case 'tTreppe': {
      const istT = F.form === 'tTreppe', ver = F.verzweigung === 'vereinen';
      const n1 = Math.round(F.n1), n2 = n - n1;
      const nM = ver ? n2 : n1, nS = ver ? n1 : n2;
      const bm = E.b, bs = F.bSeite, auge = istT ? 0 : F.auge, p = F.podest;
      add(g2, 'Läufe', ver ? 'Steigungen je Seitenlauf (Antritt) + Mittellauf (Austritt)' : 'Steigungen Mittellauf (Antritt) + je Seitenlauf (Austritt)', 'n = n1 + n2', `${n} = ${n1} + ${n2}`, n2, 'Stg. Lauf 2');
      if (n1 < 2 || n2 < 2) { K.push({ stufe: 'fehler', text: `Beide Läufe (${n1} und ${n2} Stg.) brauchen je mindestens 2 Steigungen.` }); gueltig = false; }
      const lM = Math.max(nM - 1, 0) * a, lS = Math.max(nS - 1, 0) * a;
      add(g2, 'l_M', 'Lauflinie Mittellauf', 'l_M = (n_M − 1) · a', `l_M = (${nM} − 1) · ${fmt(a)}`, lM);
      add(g2, 'l_S', 'Lauflinie je Seitenlauf', 'l_S = (n_S − 1) · a', `l_S = (${nS} − 1) · ${fmt(a)}`, lS);
      let D: number, rho: number, lP: number, B: number, Lg: number;
      if (!istT) {
        D = bm / 2 + auge + bs / 2;
        add(g2, 'D', 'Abstand Lauflinie Mitte – Lauflinie Seitenlauf', 'D = b_M : 2 + Auge + b_S : 2', `D = ${fmt(bm)} : 2 + ${fmt(auge)} + ${fmt(bs)} : 2`, D);
        rho = Math.min(p / 2, D / 2);
        lP = 2 * (p / 2 - rho) + (D - 2 * rho) + P * rho;
        add(g2, 'l_P', 'Lauflinie über das Halbpodest (je Seite)', 'l_P = 2 · (p : 2 − ρ) + (D − 2ρ) + π · ρ,  ρ = min(p : 2; D : 2)', `l_P = 2 · (${fmt(p)} : 2 − ${fmt(rho)}) + (${fmt(D)} − 2 · ${fmt(rho)}) + ${Ptxt} · ${fmt(rho)}`, lP);
        B = bm + 2 * auge + 2 * bs + 2 * E.wd;
        add(g2, 'B', 'Breite Treppenhaus (Lichtmaß zwischen den Wänden)', 'B = b_M + 2 · Auge + 2 · b_S', `B = ${fmt(bm)} + 2 · ${fmt(auge)} + 2 · ${fmt(bs)}`, B - 2 * E.wd, 'cm', true);
        Lg = Math.max(lM, lS) + p;
        add(g2, 'L', 'Länge Treppenhaus (vorderste Stufenkante bis Wand)', 'L = max(l_M; l_S) + p', `L = ${fmt(Math.max(lM, lS))} + ${fmt(p)}`, Lg, 'cm', true);
        const pMin = Math.max(bm, bs);
        K.push({ stufe: p >= pMin - EPS ? 'ok' : 'warn', text: `Halbpodest ${fmt(p)} cm ${p >= pMin - EPS ? '≥' : '<'} größte Laufbreite ${fmt(pMin)} cm (Annahme Mindestmaß, prüfbedürftig gegen DIN 18065).` });
        if (auge < 2 * E.wd) K.push({ stufe: 'warn', text: `Treppenauge ${fmt(auge)} cm ist kleiner als zwei Wangendicken.` });
      } else {
        // T-Treppe: Podest b_M breit, p tief; Seitenläufe liegen an der Podestwand und laufen nach außen
        D = p - bs / 2;
        add(g2, 'y_S', 'Abstand Podestvorderkante – Lauflinie Seitenlauf', 'y_S = p − b_S : 2', `y_S = ${fmt(p)} − ${fmt(bs)} : 2`, D);
        rho = Math.min(bm / 2, D);
        lP = (D - rho) + P * rho / 2 + (bm / 2 - rho);
        add(g2, 'l_P', 'Lauflinie über das Viertelpodest (je Seite)', 'l_P = (y_S − ρ) + π · ρ : 2 + (b_M : 2 − ρ),  ρ = min(b_M : 2; y_S)', `l_P = (${fmt(D)} − ${fmt(rho)}) + ${Ptxt} · ${fmt(rho)} : 2 + (${fmt(bm)} : 2 − ${fmt(rho)})`, lP);
        B = bm + 2 * lS;
        add(g2, 'B', 'Breite über alles (Austritt bzw. Antritt der Seitenläufe)', 'B = b_M + 2 · l_S', `B = ${fmt(bm)} + 2 · ${fmt(lS)}`, B, 'cm', true);
        Lg = lM + p;
        add(g2, 'L', 'Länge (Stufenkante Mittellauf bis Podestwand)', 'L = l_M + p', `L = ${fmt(lM)} + ${fmt(p)}`, Lg, 'cm', true);
        K.push({ stufe: p >= bs - EPS ? 'ok' : 'fehler', text: `Podesttiefe ${fmt(p)} cm ${p >= bs - EPS ? '≥' : '<'} Breite der Seitenläufe ${fmt(bs)} cm.` });
        K.push({ stufe: bm >= bs - EPS && p >= bm - EPS ? 'ok' : 'warn', text: `Viertelpodest ${fmt(bm)} × ${fmt(p)} cm; Podesttiefe ≥ Laufbreite als Annahme Mindestmaß, prüfbedürftig gegen DIN 18065.` });
      }
      tritte = [];
      let nr = 0;
      for (let k = 0; k < n1 - 1; k++) tritte.push(leer(++nr));
      tritte.push({ ...leer(++nr), podest: true, aufLauf: lP, aufLicht: lP, wendung: 0 });
      for (let k = 0; k < n2 - 1; k++) tritte.push(leer(++nr));
      eTreppe = { typ: istT ? 'T' : 'E', vereinen: ver, nM, nS, lM, lS, B, L: Lg, bm, bs, auge, p, n1, n2, yP0: lM, ySeite: istT ? lM + p - bs / 2 : lM - lS, D, rho, lP };
      break;
    }
    case 'wendel':
    case 'rampe':
      break;
  }

  const la = [0], lw = [0];
  for (const z of tritte) { la.push(la[la.length - 1] + z.aufLauf); lw.push(lw[lw.length - 1] + z.aufLicht); }
  const lL = la[la.length - 1];

  // Kontrolle: Stufenlinien nach dem Verzug wieder rechtwinklig (Lichtwange und Lauflinie gleich weit)
  if (gueltig && ['viertel', 'viertel2', 'halb', 'keilpodest'].includes(F.form)) {
    const sollVersatz = wendungen.reduce((x, w) => x + bogen(w.theta, w.r) - bogen(w.theta, w.R), 0);
    const ist = lw[lw.length - 1] - la[la.length - 1];
    const tol = 0.01 + (E.runden ? wendungen.reduce((x, w) => x + (w.summeTeile ?? 0) * 0.005, 0) : 0);
    K.push({ stufe: Math.abs(ist - sollVersatz) <= tol ? 'ok' : 'warn', text: `Abwicklung: Lichtwange − Lauflinie am Austritt = ${fmt(ist)} cm, Soll aus den Bögen = ${fmt(sollVersatz)} cm (Differenz ${fmt(ist - sollVersatz, 3)} cm).` });
  }

  // ---------- Wendeltreppe ----------
  let wendel: WendelErg | undefined;
  if (F.form === 'wendel') {
    const g = '2. Wendeltreppe (eigene Herleitung)';
    const ri = F.spindel / 2, ra = ri + E.b, rL = ri + E.e;
    add(g, 'r_L', 'Radius der Lauflinie', 'r_L = d_Spindel : 2 + Lauflinienabstand', `r_L = ${fmt(F.spindel)} : 2 + ${fmt(E.e)}`, rL);
    const alpha = (a * 180) / (P * rL);
    add(g, 'α', 'Steigungswinkel je Stufe (Auftritt a auf der Lauflinie)', 'α = a · 180 : (π · r_L)', `α = ${fmt(a)} · 180 : (${Ptxt} · ${fmt(rL)})`, alpha, '°', true);
    const winkel = N * alpha;
    add(g, 'Σα', 'Drehwinkel der Treppe', 'Σα = N · α', `Σα = ${N} · ${fmt(alpha)}`, winkel, '°');
    const proU = 360 / alpha;
    add(g, 'z', 'Stufen je Umdrehung', 'z = 360 : α', `z = 360 : ${fmt(alpha)}`, proU, 'St.');
    const aI = a * ri / rL, aA = a * ra / rL;
    add(g, 'a_i', 'Auftritt an der Spindel', 'a_i = a · r_i : r_L', `a_i = ${fmt(a)} · ${fmt(ri)} : ${fmt(rL)}`, aI, 'cm', true);
    add(g, 'a_a', 'Auftritt an der Außenwange', 'a_a = a · r_a : r_L', `a_a = ${fmt(a)} · ${fmt(ra)} : ${fmt(rL)}`, aA);
    wendel = { rL, alpha, proUmdrehung: proU, winkel, aInnen: aI, aAussen: aA, ri, ra };
    K.push({ stufe: aI >= E.grenzen.aMinLicht - EPS ? 'ok' : 'warn', text: `Auftritt an der Spindel a_i = ${fmt(aI)} cm (Mindestauftritt ${fmt(E.grenzen.aMinLicht)} cm; für Spindeltreppen gelten nach DIN 18065 Sonderregeln, prüfbedürftig).` });
    if (winkel > 360 + EPS) K.push({ stufe: 'warn', text: `Drehwinkel ${fmt(winkel)}° > 360°: die oberen Stufen liegen über den unteren, Durchgangshöhe nachweisen.` });
    tritte = Array.from({ length: Math.max(N, 0) }, (_, i) => ({ ...leer(i + 1), aufLicht: aI, verzogen: true }));
    la.length = 0; lw.length = 0;
    for (let j = 0; j <= N; j++) { la.push(j * a); lw.push(j * aI); }
  }

  // ---------- Rampe ----------
  let rampe: RampeErg | undefined;
  if (F.form === 'rampe') {
    const g = '2. Rampe';
    const p = F.neigungMax / 100;
    const laenge = E.h / p;
    add(g, 'l_R', 'Rampenlänge bei max. Neigung', 'l_R = h : p', `l_R = ${fmt(E.h)} : ${fmt(p, 3)}`, laenge, 'cm', true);
    const abschnitte = Math.max(1, Math.ceil(laenge / F.rampeLmax - EPS));
    add(g, 'Abschn.', 'Rampenabschnitte', 'aufgerundet l_R : l_max', `${fmt(laenge)} : ${fmt(F.rampeLmax)}`, abschnitte, 'St.');
    const podeste = abschnitte - 1;
    const gesamt = laenge + podeste * F.rampePodest;
    add(g, 'L', 'Gesamtlänge mit Zwischenpodesten', 'L = l_R + Podeste · l_P', `L = ${fmt(laenge)} + ${podeste} · ${fmt(F.rampePodest)}`, gesamt, 'cm', true);
    rampe = { neigung: F.neigungMax, laenge, abschnitte, podeste, gesamt };
    K.length = 0;
    K.push({ stufe: 'ok', text: `Neigung ${fmt(F.neigungMax)} %, max. Abschnittslänge ${fmt(F.rampeLmax)} cm, Zwischenpodest ${fmt(F.rampePodest)} cm: Vorgaben nach DIN 18040 (barrierefrei), prüfbedürftig, Ausgabestand angeben.` });
    tritte = []; la.length = 0; lw.length = 0;
  }

  // ---------- Durchgangshöhe ----------
  let durchgang: Durchgang | undefined;
  if (F.durchgang && F.form !== 'rampe' && gueltig) {
    const g = 'Nachweis Durchgangshöhe';
    const dGes = F.deckeRoh + F.fussboden;
    add(g, 'd', 'Deckendicke gesamt (Rohdecke + Fußbodenaufbau)', 'd = d_Roh + d_FB', `d = ${fmt(F.deckeRoh)} + ${fmt(F.fussboden)}`, dGes);
    const uk = E.h - dGes;
    add(g, 'UK', 'Deckenunterkante über OK FFB unten', 'UK = h − d', `UK = ${fmt(E.h)} − ${fmt(dGes)}`, uk);
    const k0 = Math.max(1, Math.floor((uk - F.hMin) / s + EPS) + 1);
    add(g, 'k0', 'erste Stufe, deren Vorderkante die Parallele über UK Decke hebt', 'k0 · s > UK − h_min', `k0 = ⌊(${fmt(uk)} − ${fmt(F.hMin)}) : ${fmt(s)}⌋ + 1`, k0, 'Stufe', true);
    const linie = k0 - 1;
    const hK = uk - F.hMin;
    add(g, 'h_K', 'Höhe der Linie über den Stufenvorderkanten an der Deckenkante', 'h_K = UK − h_min', `h_K = ${fmt(uk)} − ${fmt(F.hMin)}`, hK);
    const xD = deckenkante(la, s, hK);
    add(g, 'x_D', 'Deckenkante auf der Lauflinie ab Antritt (Parallele trifft UK Decke)', 'Stufenvorderkanten-Linie auf Höhe h_K', `zwischen Stufenkante ${Math.max(linie - 1, 0)} und ${linie}`, xD, 'cm', true);
    const lEnde = la[la.length - 1];
    const loch = lEnde - xD;
    add(g, 'l_T', 'Treppenlochlänge auf der Lauflinie (mindestens)', 'l_T = l_L − x_D', `l_T = ${fmt(lEnde)} − ${fmt(xD)}`, loch, 'cm', true);
    durchgang = { dGes, uk, k0, loch, linie, xD };
    if (xD < -EPS) K.push({ stufe: 'warn', text: `Die Deckenkante liegt ${fmt(-xD)} cm vor dem Antritt: schon über der ersten Stufe reicht die Durchgangshöhe unter der Decke nicht.` });
    K.push({ stufe: 'ok', text: `Lichte Durchgangshöhe ${fmt(F.hMin)} cm lotrecht über der Linie der Stufenvorderkanten (prüfbedürftig gegen DIN 18065): Deckenkante höchstens ${fmt(xD)} cm hinter dem Antritt, Treppenloch ≥ ${fmt(loch)} cm auf der Lauflinie.` });
    if (wendel) {
      // ungünstigste Stelle: über einer Stufe liegt nach 360° erst die Stufe ⌊z⌋ höher (z nicht ganzzahlig)
      const zU = Math.floor(wendel.proUmdrehung + EPS);
      const hW = zU * s - F.stufendicke;
      add(g, 'h_W', 'Durchgangshöhe unter der darüberliegenden Windung (ungünstigste Stelle)', 'h_W = ⌊z⌋ · s − Stufendicke', `h_W = ⌊${fmt(wendel.proUmdrehung)}⌋ · ${fmt(s)} − ${fmt(F.stufendicke)} = ${zU} · ${fmt(s)} − ${fmt(F.stufendicke)}`, hW, 'cm', true);
      durchgang.wendelHoehe = hW;
      K.push({ stufe: hW >= F.hMin - EPS ? 'ok' : 'fehler', text: `Wendeltreppe: Durchgang unter der nächsten Windung ${fmt(hW)} cm ${hW >= F.hMin ? '≥' : '<'} ${fmt(F.hMin)} cm.` });
    }
  }

  const zulaessig = !K.some((k) => k.stufe === 'fehler');
  return { form: F.form, segs, tritte, la, lw, lL: F.form === 'wendel' ? erg.lL : lL, wendungen, schritte: S, kontrollen: K, gueltig, zulaessig, durchgang, wendel, rampe, eTreppe };
}
