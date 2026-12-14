/** Zahl mit Komma als Dezimaltrennzeichen, überflüssige Nullen entfernt. */
export function fmt(v: number, stellen = 2): string {
  if (!Number.isFinite(v)) return '–';
  let s = v.toFixed(stellen);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if (s === '-0') s = '0';
  return s.replace('.', ',').replace('-', '−');
}

/** Zahl mit fester Stellenzahl (für Tabellen). */
export function fmtFix(v: number, stellen = 2): string {
  if (!Number.isFinite(v)) return '–';
  return v.toFixed(stellen).replace('.', ',').replace('-', '−');
}

/** Eingabetext mit Komma oder Punkt in Zahl umwandeln. */
export function parseZahl(s: string): number {
  const t = s.trim().replace(/\s/g, '').replace(',', '.');
  if (t === '') return NaN;
  return Number(t);
}

export function runde(v: number, stellen = 2): number {
  const f = 10 ** stellen;
  return Math.round(v * f + Number.EPSILON * f) / f;
}
