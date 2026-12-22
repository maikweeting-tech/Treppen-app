import type React from 'react';
import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AktivCtx, SkizzeDurchgang, SkizzeGrundwerte, SkizzeKeil, SkizzeLauf, SkizzePodest, SkizzeRampe, SkizzeVerziehen, SkizzeVerzweigt, SkizzeWendel } from './zeichnung/Skizzen';
import { rechne, VORGABE, type Eingaben, type Grenzwerte, type Schritt } from './treppe/rechnung';
import { rechneForm, beispiel, FORMEN, FORM_VORGABE, VARIANTEN, type Form, type FormEingaben } from './treppe/form';
import { baueGeometrie } from './treppe/geometrie';
import { fmt, fmtFix, parseZahl } from './treppe/format';
import { Grundriss, blattPasst, schnittStufe, type Darstellung, type Ebenen, type Format, type Geschoss, type Kopf, type Ansicht } from './zeichnung/Grundriss';
import { exportPdf, exportPng, exportSvg } from './export';
import { pruefeLoch } from './treppe/lochpruefung';

function NumFeld({ label, einheit, wert, onWert, hilfe, mk }: { label: string; einheit?: string; wert: number; onWert: (v: number) => void; hilfe?: string; mk?: string }) {
  const { aktiv, setAktiv } = useContext(AktivCtx);
  const [txt, setTxt] = useState(fmt(wert, 4));
  useEffect(() => { if (parseZahl(txt) !== wert) setTxt(fmt(wert, 4)); }, [wert]); // eslint-disable-line react-hooks/exhaustive-deps
  const v = parseZahl(txt);
  return (
    <label className={`feld${mk && aktiv === mk ? ' aktiv' : ''}`} title={hilfe}>
      <span className="lab">{label}</span>
      <input type="text" inputMode="decimal" value={txt} onFocus={() => mk && setAktiv(mk)} className={Number.isFinite(v) ? '' : 'falsch'}
        onChange={(e) => { setTxt(e.target.value); const z = parseZahl(e.target.value); if (Number.isFinite(z)) onWert(z); }} />
      <span className="einh">{einheit}</span>
    </label>
  );
}

function LochPruefung({ E, F, onUebernehmen }: { E: Eingaben; F: FormEingaben; onUebernehmen: (n: number, a: number) => void }) {
  const [l, setL] = useState({ lLoch: 215, bLoch: 90, bMin: 80, lVerfuegbar: 0 });
  const schrittSoll = E.auftrittModus === 'schritt' ? E.schrittmass : 63;
  const r = useMemo(() => pruefeLoch({ h: E.h, dGes: F.deckeRoh + F.fussboden, hMin: F.hMin, wd: E.wd, grenzen: E.grenzen, schrittSoll, ...l }), [E.h, E.wd, E.grenzen, F.deckeRoh, F.fussboden, F.hMin, l, schrittSoll]);
  const knapp = r.zeilen.reduce<(typeof r.zeilen)[number] | undefined>((m, z) => (!m || z.lochMin < m.lochMin ? z : m), undefined);
  return (
    <details className="lochpruef">
      <summary>Vorhandenes Treppenloch prüfen</summary>
      <p className="hinweis">Rechnet mit Geschosshöhe, Wangendicke, Decke, Durchgangshöhe und Grenzwerten aus den übrigen Eingaben. Gilt für die Länge auf der Lauflinie; bei verzogenen Treppen zusätzlich Wand- und Lichtwangenseite in der Zeichnung prüfen.</p>
      <NumFeld label="Lochlänge (Laufrichtung)" einheit="cm" wert={l.lLoch} onWert={(v) => setL({ ...l, lLoch: v })} />
      <NumFeld label="Lochbreite" einheit="cm" wert={l.bLoch} onWert={(v) => setL({ ...l, bLoch: v })} />
      <NumFeld label="Laufbreite min." einheit="cm" wert={l.bMin} onWert={(v) => setL({ ...l, bMin: v })} hilfe="prüfbedürftig gegen DIN 18065 (Gebäudeart)" />
      <NumFeld label="verfügbare Länge Antritt bis Lochende" einheit="cm" wert={l.lVerfuegbar} onWert={(v) => setL({ ...l, lVerfuegbar: v })} hilfe="0 = keine Angabe; Grundrisslänge, in der die Treppe unten Platz hat" />
      {(l.lLoch <= 0 || l.bLoch <= 0) && <p className="hinweis eigen">Lochlänge und Lochbreite müssen größer als 0 sein.</p>}
      <p className="hinweis">Annahmen: Die Austrittskante liegt am Lochende (Treppe endet bündig an der Decke), die Wangen liegen im Loch, empfohlener Auftritt für 2s + a ≈ {fmt(schrittSoll)} cm.</p>
      <p className="hinweis">UK Decke = {fmt(E.h)} − {fmt(F.deckeRoh + F.fussboden)} = {fmt(r.uk)} cm; Linie über den Vorderkanten an der Deckenkante h_K = {fmt(r.uk)} − {fmt(F.hMin)} = {fmt(r.hK)} cm. Nötige Lochlänge l = a · (h − h_K) : s.</p>
      <ul className="kontrollen">
        <li className={r.breiteOk ? 'ok' : 'fehler'}>{r.breiteOk ? '✓' : '✗'} Breite: {fmt(l.bLoch)} − 2 · {fmt(E.wd)} = {fmt(r.bNutz)} cm {r.breiteOk ? '≥' : '<'} {fmt(l.bMin)} cm Laufbreite</li>
        {r.beste
          ? <li className="ok">✓ Passt: {r.beste.n} Stg. s = {fmt(r.beste.s)} cm, a = {fmt(r.beste.aEmpf)} cm (2s + a = {fmt(2 * r.beste.s + r.beste.aEmpf)} cm; ins Loch passt a bis {fmt(r.beste.aPasst)} cm), Lauflänge {fmt(r.beste.laenge)} cm</li>
          : <li className="fehler">✗ Keine Treppe innerhalb der Grenzwerte passt. Es fehlen mindestens {fmt(r.fehlt)} cm Lochlänge{knapp ? ` (bei ${knapp.n} Stg. ${fmt(knapp.s)}/${fmt(knapp.aVon)} sind ${fmt(knapp.lochMin)} cm nötig; mit dem vorhandenen Loch bleiben dort nur ${fmt(knapp.hErreicht)} cm Durchgangshöhe)` : ''}.</li>}
      </ul>
      <table className="lochtab"><thead><tr><th>n</th><th>s</th><th>a zul.</th><th>Loch nötig</th><th>a empf.</th><th>Lauf&shy;länge</th><th /></tr></thead>
        <tbody>{r.zeilen.map((z) => (
          <tr key={z.n} className={z.passt ? 'ja' : 'nein'}>
            <td>{z.n}</td><td>{fmt(z.s)}</td><td>{fmt(z.aVon)}–{fmt(z.aBis)}</td><td>{fmt(z.lochMin)}</td>
            <td>{Number.isFinite(z.aEmpf) ? fmt(z.aEmpf) : '–'}</td>
            <td className={z.raumOk ? '' : 'zuLang'}>{fmt(z.laenge)}</td>
            <td><button type="button" onClick={() => onUebernehmen(z.n, Number.isFinite(z.aEmpf) ? z.aEmpf : z.aVon)}>übernehmen</button></td>
          </tr>))}</tbody></table>
      <p className="hinweis">Grenzwerte und 2,00 m sind prüfbedürftige Vorgaben (DIN 18065). „übernehmen“ setzt n und a in die Grundwerte; danach Zeichnung und Rechenweg prüfen.</p>
    </details>
  );
}

const heute = () => new Date().toLocaleDateString('de-DE');
const VERZOGEN: Form[] = ['viertel', 'viertel2', 'halb'];
const PODEST: Form[] = ['geradePodest', 'podestL', 'podestU', 'dreilaeufigU'];
const VERZWEIGT: Form[] = ['tTreppe', 'dreilaeufig'];

function Kontrollen({ liste }: { liste: { stufe: string; text: string }[] }) {
  return <ul className="kontrollen">{liste.map((k, i) => <li key={i} className={k.stufe}>{k.stufe === 'ok' ? '✓' : k.stufe === 'warn' ? '!' : '✗'} {k.text}</li>)}</ul>;
}

function Rechenschritte({ liste }: { liste: Schritt[] }) {
  const gruppen = new Map<string, Schritt[]>();
  for (const s of liste) { if (!gruppen.has(s.gruppe)) gruppen.set(s.gruppe, []); gruppen.get(s.gruppe)!.push(s); }
  return <>{[...gruppen.entries()].map(([gr, l]) => (
    <section key={gr}>
      <h3>{gr}</h3>
      <table className="rw"><tbody>
        {l.map((s, i) => (
          <tr key={i}><td className="txt">{s.text}</td><td className="frm">{s.formel}</td>
            <td className="ein">{s.eingesetzt} = <span className={s.ergebnis ? 'erg' : 'zw'}>{fmt(s.wert)} {s.einheit}</span></td></tr>
        ))}
      </tbody></table>
    </section>
  ))}</>;
}

export function App() {
  const [E, setE] = useState<Eingaben>(VORGABE);
  const [F, setF] = useState<FormEingaben>(FORM_VORGABE);
  const [verfahren, setVerfahren] = useState<'laenge' | 'verjuengung'>('laenge');
  const [format, setFormat] = useState<Format>('A3');
  const [massstab, setMassstab] = useState(20);
  const [ebenen, setEbenen] = useState<Ebenen>({ laengen: true, bemassung: true, nummern: true, masse: true, fuellung: true });
  const [kopf, setKopf] = useState<Kopf>({ titel: 'Treppe', name: '', klasse: '', datum: heute() });
  const [darstellung, setDarstellung] = useState<Darstellung>({ geschoss: 'oberstes', schnittHoehe: 100 });
  const [tab, setTab] = useState<'zeichnung' | 'rechenweg'>('zeichnung');
  const [zoom, setZoom] = useState(1);
  const [ansicht, setAnsicht] = useState<Ansicht>('grundriss');
  const [aktiv, setAktiv] = useState('');
  const [mobil, setMobil] = useState<'eingaben' | 'zeichnung' | 'ergebnis' | 'rechenweg'>('eingaben');
  const zeigeMobil = (m: typeof mobil) => { setMobil(m); setTab(m === 'rechenweg' ? 'rechenweg' : 'zeichnung'); window.scrollTo(0, 0); };
  const [meldung, setMeldung] = useState('');
  const svgRef = useRef<SVGSVGElement>(null);

  const erg = useMemo(() => rechne(E), [E]);
  const vf = F.form === 'viertel' ? verfahren : 'verjuengung';
  const fe = useMemo(() => rechneForm(E, F, erg, vf), [E, F, erg, vf]);
  const g = useMemo(() => baueGeometrie(E, erg, fe), [E, erg, fe]);
  const feS = useMemo(() => (ansicht === 'schnitt' && !F.durchgang ? rechneForm(E, { ...F, durchgang: true }, erg, vf) : fe), [ansicht, E, F, erg, vf, fe]);
  const passt = blattPasst({ E, F, fe: feS, g, format, massstab, ansicht });
  const set = <K extends keyof Eingaben>(k: K, v: Eingaben[K]) => setE((x) => ({ ...x, [k]: v }));
  const setG = (k: keyof Grenzwerte, v: number) => setE((x) => ({ ...x, grenzen: { ...x.grenzen, [k]: v } }));
  const setFF = <K extends keyof FormEingaben>(k: K, v: FormEingaben[K]) => setF((x) => ({ ...x, [k]: v }));
  const wechsleForm = (form: Form) => {
    const b = beispiel(form, E, F); setE(b.E); setF(b.F);
    setMeldung(`Beispielwerte für „${FORMEN.find((f) => f.id === form)?.name}“ geladen. Bitte an deine Aufgabe anpassen.`);
    if (form === 'rampe') setMassstab(100); else if (massstab > 50) setMassstab(20);
  };
  const dateiname = `treppe_${F.form}${ansicht === 'schnitt' ? '_schnitt' : ''}_M1-${massstab}`;
  const istViertel = F.form === 'viertel';
  const eigen = FORMEN.find((f) => f.id === F.form)?.eigen;

  const exportiere = async (art: 'svg' | 'png' | 'pdf') => {
    const svg = svgRef.current; if (!svg) return;
    setMeldung('Export läuft …');
    try {
      if (art === 'svg') exportSvg(svg, dateiname);
      if (art === 'png') await exportPng(svg, format, dateiname);
      if (art === 'pdf') await exportPdf(svg, format, dateiname);
      setMeldung('');
    } catch (e) { setMeldung('Export fehlgeschlagen: ' + (e as Error).message); }
  };

  const basisSchritte = erg.schritte.filter((s) => s.gruppe.startsWith('1.') && (F.form !== 'rampe'));
  const rechenweg: Schritt[] = istViertel
    ? [...erg.schritte, ...fe.schritte.filter((s) => s.gruppe === 'Nachweis Durchgangshöhe')]
    : [...basisSchritte, ...fe.schritte];
  const kontrollen = fe.kontrollen;
  const ampelOk = fe.gueltig && fe.zulaessig;

  return (
    <AktivCtx.Provider value={{ aktiv, setAktiv }}>
    <div className="app">
      <header className="kopf nur-bildschirm">
        <h1>Treppen rechnen und zeichnen <small>{FORMEN.find((f) => f.id === F.form)?.name}</small></h1>
        <nav>
          <button className={tab === 'zeichnung' ? 'aktiv' : ''} onClick={() => setTab('zeichnung')}>Zeichnung und Ergebnis</button>
          <button className={tab === 'rechenweg' ? 'aktiv' : ''} onClick={() => setTab('rechenweg')}>Rechenweg</button>
        </nav>
      </header>

      <div className={`raster m-${mobil}`}>
        <aside className="spalte eingaben nur-bildschirm">
          <h2>Treppenform</h2>
          <label className="feld breit"><select value={F.form} onChange={(e) => wechsleForm(e.target.value as Form)}>
            {[...new Set(FORMEN.map((f) => f.gruppe))].map((gr) => <optgroup key={gr} label={gr}>
              {FORMEN.filter((f) => f.gruppe === gr).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </optgroup>)}
          </select></label>
          {!['rampe', 'gerade', 'geradePodest', ...VERZWEIGT].includes(F.form) && (
            <div className="umschalter">
              <label><input type="radio" checked={F.drehung === 'rechts'} onChange={() => setFF('drehung', 'rechts')} /> rechtsdrehend</label>
              <label><input type="radio" checked={F.drehung === 'links'} onChange={() => setFF('drehung', 'links')} /> linksdrehend</label>
            </div>
          )}
          {eigen && <p className="hinweis eigen">Für diese Form lagen keine Lehrbuchseiten vor. Das Verfahren ist eine eigene Herleitung analog zum Lehrbuch (viertelgewendelt) und prüfbedürftig.</p>}

          <h3>Grundwerte</h3>
          {F.form !== 'rampe' && <SkizzeGrundwerte E={E} erg={erg} />}
          <NumFeld mk="h" label="Geschosshöhe h" einheit="cm" wert={E.h} onWert={(v) => set('h', v)} />
          {F.form !== 'rampe' && <>
            <div className="umschalter">
              <label><input type="radio" checked={E.steigungModus === 'n'} onChange={() => set('steigungModus', 'n')} /> Anzahl n</label>
              <label><input type="radio" checked={E.steigungModus === 's'} onChange={() => set('steigungModus', 's')} /> Steigung s</label>
            </div>
            {E.steigungModus === 'n'
              ? <NumFeld mk="nEingabe" label="Anzahl Steigungen n" einheit="Stg." wert={E.nEingabe} onWert={(v) => set('nEingabe', v)} />
              : <NumFeld mk="sEingabe" label="Steigungshöhe s (Ziel)" einheit="cm" wert={E.sEingabe} onWert={(v) => set('sEingabe', v)} />}
            <div className="umschalter">
              <label><input type="radio" checked={E.auftrittModus === 'schritt'} onChange={() => set('auftrittModus', 'schritt')} /> a aus Schrittmaß</label>
              <label><input type="radio" checked={E.auftrittModus === 'direkt'} onChange={() => set('auftrittModus', 'direkt')} /> a direkt</label>
            </div>
            {E.auftrittModus === 'schritt'
              ? <NumFeld mk="schrittmass" label="Schrittmaß 2s + a" einheit="cm" wert={E.schrittmass} onWert={(v) => set('schrittmass', v)} />
              : <NumFeld mk="aEingabe" label="Auftritt a" einheit="cm" wert={E.aEingabe} onWert={(v) => set('aEingabe', v)} />}
          </>}
          {F.form !== 'rampe' && <SkizzeLauf E={E} wendel={F.form === 'wendel'} verzweigt={VERZWEIGT.includes(F.form)} />}
          <NumFeld mk="b" label={F.form === 'rampe' ? 'Rampenbreite b' : VERZWEIGT.includes(F.form) ? 'Laufbreite Mittellauf b' : 'Nutzbare Laufbreite b'} einheit="cm" wert={E.b} onWert={(v) => set('b', v)} />
          <NumFeld mk="wd" label="Wangendicke" einheit="cm" wert={E.wd} onWert={(v) => set('wd', v)} />
          {F.form !== 'rampe' && !VERZWEIGT.includes(F.form) && <NumFeld mk="e" label={F.form === 'wendel' ? 'Lauflinie ab Spindel' : 'Lauflinie ab Lichtwange'} einheit="cm" wert={E.e} onWert={(v) => set('e', v)} />}

          {VERZOGEN.includes(F.form) && <>
            <h3>Verziehen</h3>
            <SkizzeVerziehen E={E} erg={erg} F={F} />
            <NumFeld mk="r" label="Radius Lichtwange r" einheit="cm" wert={E.r} onWert={(v) => set('r', v)} />
            <div className="abgeleitet">Radius Lauflinie R = r + {fmt(E.e)} = <b>{fmt(erg.R)} cm</b></div>
            <NumFeld mk="m" label={F.form === 'viertel2' ? 'Verzogene Stufen Wendung 1' : 'Verzogene Stufen (ungerade)'} einheit="St." wert={E.m} onWert={(v) => set('m', v)} />
            <NumFeld mk="t" label={F.form === 'viertel2' ? 'Auftritte bis Achse 1' : 'Auftritte bis Treppenachse'} einheit="" wert={E.t} onWert={(v) => set('t', v)}
              hilfe="Vom Antritt bis zur Treppenachse, auf ,5 endend. Viertelgewendelt im Austritt: N − 4,5 usw." />
            {F.form === 'viertel' && <div className="knoepfe">
              <button onClick={() => set('t', 4.5)}>im Antritt</button>
              <button onClick={() => set('t', Math.max(erg.N - 4.5, 0.5))}>im Austritt</button>
            </div>}
            {F.form === 'viertel2' && <>
              <NumFeld mk="m2" label="Verzogene Stufen Wendung 2" einheit="St." wert={F.m2} onWert={(v) => setFF('m2', v)} />
              <NumFeld mk="t2" label="Auftritte bis Achse 2 (ab Antritt)" einheit="" wert={F.t2} onWert={(v) => setFF('t2', v)} />
            </>}
          </>}

          {PODEST.includes(F.form) && <>
            <h3>Läufe und Podest</h3>
            <SkizzePodest E={E} F={F} erg={erg} />
            <NumFeld mk="n1" label="Steigungen Lauf 1" einheit="Stg." wert={F.n1} onWert={(v) => setFF('n1', Math.round(v))} />
            {F.form === 'dreilaeufigU' && <NumFeld mk="n2" label="Steigungen Lauf 2" einheit="Stg." wert={F.n2} onWert={(v) => setFF('n2', Math.round(v))} />}
            <div className="abgeleitet">Letzter Lauf: {F.form === 'dreilaeufigU' ? erg.n - F.n1 - F.n2 : erg.n - F.n1} Stg.</div>
            <NumFeld mk="podest" label={F.form === 'geradePodest' ? 'Podestlänge (in Laufrichtung)' : 'Podesttiefe'} einheit="cm" wert={F.podest} onWert={(v) => setFF('podest', v)} hilfe="Mindestens Laufbreite (Annahme, prüfbedürftig)" />
            {F.form === 'podestU' && <NumFeld mk="auge" label="Treppenauge" einheit="cm" wert={F.auge} onWert={(v) => setFF('auge', v)} />}
          </>}

          {F.form === 'keilpodest' && <>
            <h3>Wendung mit Keilpodest</h3>
            <SkizzeKeil E={E} F={F} erg={erg} />
            <NumFeld mk="r" label="Radius Lichtwange r" einheit="cm" wert={E.r} onWert={(v) => set('r', v)} />
            <div className="abgeleitet">Radius Lauflinie R = r + {fmt(E.e)} = <b>{fmt(erg.R)} cm</b></div>
            <NumFeld mk="n1" label="Steigungen bis Podest (Lauf 1)" einheit="Stg." wert={F.n1} onWert={(v) => setFF('n1', Math.round(v))} hilfe="Das Podest ist Stufe n1." />
            <NumFeld mk="keilLP" label="Podestlänge auf der Lauflinie l_P" einheit="cm" wert={F.keilLP} onWert={(v) => setFF('keilLP', v)} />
            <NumFeld mk="m" label="Verzogene Stufen gesamt (gerade)" einheit="St." wert={E.m} onWert={(v) => set('m', v)} hilfe="Je Seite des Podests m : 2 Stufen." />
          </>}

          {VERZWEIGT.includes(F.form) && <>
            <h3>{F.form === 'tTreppe' ? 'T-Treppe' : 'E-Treppe'}</h3>
            <SkizzeVerzweigt E={E} F={F} erg={erg} />
            <label className="feld breit"><select value={F.verzweigung} onChange={(e) => setFF('verzweigung', e.target.value as FormEingaben['verzweigung'])}>
              {VARIANTEN.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select></label>
            <NumFeld mk="n1" label={F.verzweigung === 'vereinen' ? 'Steigungen je Seitenlauf (Lauf 1)' : 'Steigungen Mittellauf (Lauf 1)'} einheit="Stg." wert={F.n1} onWert={(v) => setFF('n1', Math.round(v))} />
            <div className="abgeleitet">{F.verzweigung === 'vereinen' ? 'Mittellauf' : 'je Seitenlauf'} (Lauf 2): {erg.n - F.n1} Stg.</div>
            <NumFeld mk="bSeite" label="Laufbreite Seitenläufe" einheit="cm" wert={F.bSeite} onWert={(v) => setFF('bSeite', v)} />
            <NumFeld mk="podest" label={F.form === 'tTreppe' ? 'Podesttiefe' : 'Halbpodest-Tiefe'} einheit="cm" wert={F.podest} onWert={(v) => setFF('podest', v)} hilfe="Mindestens Laufbreite (Annahme, prüfbedürftig)" />
            {F.form === 'dreilaeufig' && <NumFeld mk="auge" label="Treppenauge (je Seite)" einheit="cm" wert={F.auge} onWert={(v) => setFF('auge', v)} />}
            <p className="hinweis">Lauflinie in Laufmitte (Annahme für breite Läufe). Drehrichtung entfällt, die Treppe ist symmetrisch.</p>
          </>}

          {F.form === 'wendel' && <>
            <h3>Wendeltreppe</h3>
            <SkizzeWendel E={E} F={F} />
            <NumFeld mk="spindel" label="Spindeldurchmesser d" einheit="cm" wert={F.spindel} onWert={(v) => setFF('spindel', v)} />
          </>}

          {F.form === 'rampe' && <>
            <h3>Rampe <span className="pruef">prüfbedürftig</span></h3>
            <p className="hinweis">Vorgaben nach DIN 18040 (barrierefrei). Gegen die Norm prüfen und den Ausgabestand angeben.</p>
            <SkizzeRampe F={F} />
            <NumFeld mk="neigungMax" label="max. Neigung" einheit="%" wert={F.neigungMax} onWert={(v) => setFF('neigungMax', v)} />
            <NumFeld mk="rampeLmax" label="max. Länge ohne Podest" einheit="cm" wert={F.rampeLmax} onWert={(v) => setFF('rampeLmax', v)} />
            <NumFeld mk="rampePodest" label="Zwischenpodest Länge" einheit="cm" wert={F.rampePodest} onWert={(v) => setFF('rampePodest', v)} />
          </>}

          {F.form !== 'rampe' && <>
            <h3>Decke und Durchgangshöhe</h3>
            <>
              <SkizzeDurchgang F={F} />
              <NumFeld mk="deckeRoh" label="Dicke Rohdecke" einheit="cm" wert={F.deckeRoh} onWert={(v) => setFF('deckeRoh', v)} />
              <NumFeld mk="fussboden" label="Dicke Fußbodenaufbau" einheit="cm" wert={F.fussboden} onWert={(v) => setFF('fussboden', v)} />
              <NumFeld mk="hMin" label="lichte Durchgangshöhe min." einheit="cm" wert={F.hMin} onWert={(v) => setFF('hMin', v)} hilfe="prüfbedürftig gegen DIN 18065" />
              {F.form === 'wendel' && <NumFeld mk="stufendicke" label="Stufendicke" einheit="cm" wert={F.stufendicke} onWert={(v) => setFF('stufendicke', v)} />}
              <label className="haken"><input type="checkbox" checked={F.durchgang} onChange={(e) => setFF('durchgang', e.target.checked)} /> Nachweis auch im Grundriss und Rechenweg zeigen</label>
              <LochPruefung E={E} F={F} onUebernehmen={(n, a) => setE((x) => ({ ...x, steigungModus: 'n', nEingabe: n, auftrittModus: 'direkt', aEingabe: Math.floor(a * 10) / 10 }))} />
            </>
          </>}

          <h3>Rechenannahmen</h3>
          <label className="feld"><span className="lab">π</span>
            <select value={E.piModus} onChange={(e) => set('piModus', e.target.value as Eingaben['piModus'])}>
              <option value="lehrbuch">3,14 (Lehrbuch)</option><option value="exakt">genau</option>
            </select><span /></label>
          <label className="haken"><input type="checkbox" checked={E.runden} onChange={(e) => set('runden', e.target.checked)} /> a', x und Δa auf 2 Nachkommastellen runden (Lehrbuch)</label>

          <h3>Grenzwerte <span className="pruef">prüfbedürftig</span></h3>
          <p className="hinweis">Vorgaben ohne Gewähr. Gegen DIN 18065 prüfen und den Ausgabestand angeben.</p>
          <NumFeld label="Mindestauftritt Lichtwange" einheit="cm" wert={E.grenzen.aMinLicht} onWert={(v) => setG('aMinLicht', v)} />
          <div className="paar"><NumFeld label="s min" einheit="cm" wert={E.grenzen.sMin} onWert={(v) => setG('sMin', v)} /><NumFeld label="s max" einheit="cm" wert={E.grenzen.sMax} onWert={(v) => setG('sMax', v)} /></div>
          <div className="paar"><NumFeld label="a min" einheit="cm" wert={E.grenzen.aMin} onWert={(v) => setG('aMin', v)} /><NumFeld label="a max" einheit="cm" wert={E.grenzen.aMax} onWert={(v) => setG('aMax', v)} /></div>
          <div className="paar"><NumFeld label="2s+a min" einheit="cm" wert={E.grenzen.schrittMin} onWert={(v) => setG('schrittMin', v)} /><NumFeld label="2s+a max" einheit="cm" wert={E.grenzen.schrittMax} onWert={(v) => setG('schrittMax', v)} /></div>

          <h3>Annahmen</h3>
          <ul className="annahmen">
            <li>π = {E.piModus === 'lehrbuch' ? '3,14 wie im Lehrbuch' : 'genauer Wert'}; Zwischenwerte {E.runden ? "a', x und Δa auf 2 Nachkommastellen gerundet (wie Lehrbuch)" : 'ungerundet'}.</li>
            <li>R wird aus r + Lauflinienabstand abgeleitet, damit Lauflinie und Lichtwange konzentrisch um M liegen.</li>
            <li>Auftritte werden auf Lauflinie und Lichtwange als Bogenlänge abgetragen; im Lehrbuch wird der Bogen näherungsweise als Gerade abgetragen.</li>
            <li>Auftritt an der Lauflinie bleibt in allen Stufen a; Spickelstufe liegt symmetrisch zur Treppenachse (Auftritte bis Achse = x,5).</li>
            <li>Halbgewendelt und zweimal viertelgewendelt (eigene Herleitung): je Wendung Verjüngungsverfahren, Δl = π · Winkel/180 · (R − r), Spickel mit (m + 1)/2 Teilen, nach außen je 1 Teil weniger.</li>
            <li>Podesttreppen: Lauflinie über das Podest als Kreisbogen mit R = r_Auge + Lauflinienabstand; Podesttiefe ab letzter Stufenkante bis Wand; Mindesttiefe = Laufbreite (prüfbedürftig).</li>
            <li>Wendeltreppe (eigene Herleitung): Auftritt a auf der Lauflinie, Stufen radial zur Spindel, Winkel α = a · 180 : (π · r_L).</li>
            <li>Durchgangshöhe: Trittfläche k liegt bei k · s; Decke muss ab der Stufenkante offen sein, über der UK Decke − k · s &lt; h_min wird.</li>
            <li>Wangen liegen außerhalb der nutzbaren Laufbreite b; Treppenhaus mit rechtwinkligen Wandecken.</li>
            <li>Darstellung nach DIN 1356-1 (Bautabelle): Schnittebene als Vorgabe 1,00 m über OK FFB (prüfbedürftig); Schnittlinie als Doppellinie; im untersten Geschoss oberhalb der Schnittebene gestrichelt, Außenwand bleibt Volllinie.</li>
            <li>PDF-Export: Blatt gerastert mit 300 dpi, exakt in Blattgröße gesetzt (maßstabsgetreu beim Druck mit 100 %).</li>
          </ul>
        </aside>

        {tab === 'zeichnung' ? (
          <>
            <main className="spalte mitte">
              <div className="werkzeug nur-bildschirm">
                {istViertel && <label>Zeichnen nach <select value={verfahren} onChange={(e) => setVerfahren(e.target.value as typeof verfahren)}>
                  <option value="laenge">Längenverfahren</option><option value="verjuengung">Verjüngungsverfahren</option></select></label>}
                {F.form !== 'rampe' && <label>Ansicht <select value={ansicht} onChange={(e) => setAnsicht(e.target.value as Ansicht)}>
                  <option value="grundriss">Grundriss</option><option value="schnitt">Schnitt (Durchgangshöhe)</option></select></label>}
                <label>Maßstab <select value={massstab} onChange={(e) => setMassstab(Number(e.target.value))}>
                  {[10, 15, 20, 25, 50, 100, 200].map((m) => <option key={m} value={m}>1:{m}</option>)}</select></label>
                <label>Blatt <select value={format} onChange={(e) => setFormat(e.target.value as Format)}>
                  <option value="A3">A3 quer</option><option value="A4">A4 quer</option></select></label>
                <span className="exporte">
                  <button onClick={() => exportiere('svg')}>SVG</button>
                  <button onClick={() => exportiere('png')}>PNG</button>
                  <button onClick={() => exportiere('pdf')}>PDF</button>
                </span>
              </div>
              {F.form !== 'rampe' && <div className="werkzeug nur-bildschirm">
                <label>Darstellung (DIN 1356-1) <select value={darstellung.geschoss} onChange={(e) => setDarstellung({ ...darstellung, geschoss: e.target.value as Geschoss })}>
                  <option value="oberstes">oberstes Geschoss</option><option value="normal">Normalgeschoss</option><option value="unterstes">unterstes Geschoss</option></select></label>
                {darstellung.geschoss !== 'oberstes' && <>
                  <label className="feld kurz" title="Annahme, prüfbedürftig"><span className="lab">Schnittebene über OK FFB</span>
                    <input type="text" inputMode="decimal" defaultValue={fmt(darstellung.schnittHoehe)} onChange={(e) => { const v = parseZahl(e.target.value); if (Number.isFinite(v) && v > 0) setDarstellung({ ...darstellung, schnittHoehe: v }); }} />
                    <span className="einh">cm</span></label>
                  <span className="hinweis">→ Schnitt in Stufe {schnittStufe(erg, darstellung.schnittHoehe)} <span className="pruef">prüfbedürftig</span></span>
                </>}
              </div>}
              <div className="werkzeug nur-bildschirm ebenen">
                Ebenen:
                {([['laengen', 'l1–l5 (viertelgewendelt)'], ['bemassung', 'Bemaßung, R, r'], ['nummern', 'Stufennummern'], ['masse', 'Auftrittsmaße'], ['fuellung', 'verzogene Stufen farbig']] as [keyof Ebenen, string][]).map(([k, t]) => (
                  <label key={k}><input type="checkbox" checked={ebenen[k]} onChange={(e) => setEbenen({ ...ebenen, [k]: e.target.checked })} /> {t}</label>
                ))}
              </div>
              <div className="werkzeug nur-bildschirm schriftfeld">
                <input placeholder="Name" value={kopf.name} onChange={(e) => setKopf({ ...kopf, name: e.target.value })} />
                <input placeholder="Klasse" value={kopf.klasse} onChange={(e) => setKopf({ ...kopf, klasse: e.target.value })} />
                <input placeholder="Datum" value={kopf.datum} onChange={(e) => setKopf({ ...kopf, datum: e.target.value })} />
                <input placeholder="Titel" value={kopf.titel} onChange={(e) => setKopf({ ...kopf, titel: e.target.value })} />
              </div>
              {!passt && <div className="meldung warn">Die Darstellung passt im Maßstab 1:{massstab} nicht auf {format}. Größeres Blatt oder kleineren Maßstab wählen.</div>}
              {!fe.gueltig && <div className="meldung fehler">Mit diesen Eingaben lässt sich die Treppe nicht konstruieren. Siehe Kontrollen.</div>}
              {meldung && <div className="meldung">{meldung}</div>}
              <div className="zoom nur-bildschirm">Ansicht
                <button onClick={() => setZoom((z) => Math.max(1, z - 0.5))} disabled={zoom <= 1}>−</button>
                <span>{Math.round(zoom * 100)} %</span>
                <button onClick={() => setZoom((z) => Math.min(4, z + 0.5))} disabled={zoom >= 4}>+</button>
              </div>
              <div className="blattrahmen" style={{ ['--zoom' as string]: zoom } as React.CSSProperties}>
                <Grundriss E={E} erg={erg} F={F} fe={feS} g={g} ansicht={ansicht} format={format} massstab={massstab} ebenen={ebenen} kopf={kopf} verfahren={vf} darstellung={darstellung} svgRef={svgRef} />
              </div>
            </main>

            <aside className="spalte ergebnis">
              <h2>Ergebnis</h2>
              <div className={'ampel ' + (ampelOk ? 'ok' : 'fehler')}>
                {!fe.gueltig ? 'Eingaben ungültig: Treppe nicht konstruierbar (siehe Kontrollen)' : ampelOk ? 'Alle Kontrollen erfüllt' : 'NICHT ZULÄSSIG: mindestens eine Kontrolle nicht erfüllt'}
              </div>
              {F.form !== 'rampe' && <table className="werte"><tbody>
                <tr><td>n</td><td>{erg.n} Stg.</td><td>s</td><td>{fmt(erg.s)} cm</td></tr>
                <tr><td>a</td><td>{fmt(erg.a)} cm</td><td>2s + a</td><td>{fmt(erg.schritt)} cm</td></tr>
                <tr><td>l_L</td><td>{fmt(fe.lL)} cm</td><td>N</td><td>{erg.N} Auftritte</td></tr>
                {istViertel && <>
                  <tr><td>l1</td><td>{fmt(erg.laenge.l1)}</td><td>l_B</td><td>{fmt(erg.laenge.lB)}</td></tr>
                  <tr><td>l2</td><td>{fmt(erg.laenge.l2)}</td><td>l_b</td><td>{fmt(erg.laenge.lb)}</td></tr>
                  <tr><td>l3</td><td>{fmt(erg.laenge.l3)}</td><td>l4</td><td>{fmt(erg.laenge.l4)}</td></tr>
                  <tr><td>l5</td><td>{fmt(erg.laenge.l5)}</td><td>Δl (L)</td><td>{fmt(erg.laenge.dl)}</td></tr>
                  <tr><td>x</td><td>{fmt(erg.laenge.x)} cm</td><td>Δl (V)</td><td>{fmt(erg.verj.dl)} cm</td></tr>
                </>}
              </tbody></table>}

              {istViertel && <>
                <h3>Ergebnistabelle</h3>
                <table className="tab">
                  <thead>
                    <tr><th rowSpan={2}>Stufe</th><th colSpan={2}>Verjüngung</th><th colSpan={2}>Auftritt Lichtwange [cm]</th><th rowSpan={2}>Auftritt Lauflinie [cm]</th></tr>
                    <tr><th>einzeln</th><th>zusammen</th><th>Verjüngung</th><th>Länge</th></tr>
                  </thead>
                  <tbody>
                    {erg.gruppen.map((z) => (
                      <tr key={z.bez} className={z.spickel && !erg.zulaessig ? 'rot' : z.spickel ? 'spickel' : ''}>
                        <td>{z.bez}</td><td>{z.einzeln}</td><td>{z.zusammen}</td>
                        <td><b>{fmtFix(z.aufLicht)}</b></td><td>{fmtFix(z.aufLichtLaenge)}</td><td>{fmtFix(z.aufLauf)}</td>
                      </tr>
                    ))}
                    <tr className="summe"><td>Summe</td><td></td><td>{erg.verj.summeTeile}</td><td colSpan={3}>Δa = {fmt(erg.verj.dl)} : {erg.verj.summeTeile} = {fmt(erg.verj.da)} cm</td></tr>
                  </tbody>
                </table>
              </>}

              {!istViertel && F.form !== 'rampe' && F.form !== 'wendel' && fe.tritte.length > 0 && <>
                <h3>Stufentabelle</h3>
                <table className="tab">
                  <thead><tr><th>Stufe</th><th>Teile</th><th>Auftritt Lichtwange [cm]</th><th>Auftritt Lauflinie [cm]</th></tr></thead>
                  <tbody>
                    {fe.tritte.map((z) => (
                      <tr key={z.nr} className={z.spickel ? ((fe.wendungen[z.wendung]?.aStrich ?? 99) < E.grenzen.aMinLicht ? 'rot' : 'spickel') : z.podest ? 'summe' : ''}>
                        <td>{z.podest ? `${z.nr} Podest` : z.nr}{z.spickel ? ' (Spickel)' : ''}</td><td>{z.teile || ''}</td>
                        <td>{z.verzogen ? <b>{fmtFix(z.aufLicht)}</b> : fmtFix(z.aufLicht)}</td><td>{fmtFix(z.aufLauf)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>}

              {fe.wendel && <table className="werte"><tbody>
                <tr><td>r_L</td><td>{fmt(fe.wendel.rL)} cm</td><td>α</td><td>{fmt(fe.wendel.alpha)}°</td></tr>
                <tr><td>Σα</td><td>{fmt(fe.wendel.winkel)}°</td><td>Stufen/360°</td><td>{fmt(fe.wendel.proUmdrehung)}</td></tr>
                <tr><td>a Spindel</td><td>{fmt(fe.wendel.aInnen)} cm</td><td>a außen</td><td>{fmt(fe.wendel.aAussen)} cm</td></tr>
              </tbody></table>}

              {fe.rampe && <table className="werte"><tbody>
                <tr><td>Neigung</td><td>{fmt(fe.rampe.neigung)} %</td><td>l_R</td><td>{fmt(fe.rampe.laenge)} cm</td></tr>
                <tr><td>Abschnitte</td><td>{fe.rampe.abschnitte}</td><td>Podeste</td><td>{fe.rampe.podeste}</td></tr>
                <tr><td>Gesamt</td><td colSpan={3}><b>{fmt(fe.rampe.gesamt)} cm</b></td></tr>
              </tbody></table>}

              {fe.durchgang && <table className="werte"><tbody>
                <tr><td>Decke ges.</td><td>{fmt(fe.durchgang.dGes)} cm</td><td>UK Decke</td><td>{fmt(fe.durchgang.uk)} cm</td></tr>
                <tr><td>offen ab</td><td>Stufe {fe.durchgang.k0}</td><td>Treppenloch</td><td>≥ {fmt(fe.durchgang.loch)} cm</td></tr>
              </tbody></table>}

              <h3>Kontrollen</h3>
              <Kontrollen liste={kontrollen} />
            </aside>
          </>
        ) : (
          <main className="spalte rechenweg">
            <div className="werkzeug nur-bildschirm"><button onClick={() => window.print()}>Rechenweg drucken</button></div>
            <h2>Rechenweg: {FORMEN.find((f) => f.id === F.form)?.name}</h2>
            <p className="meta">{kopf.name && <>Name: {kopf.name} · </>}{kopf.klasse && <>Klasse: {kopf.klasse} · </>}Datum: {kopf.datum}</p>
            <p className="meta">Gegeben: h = {fmt(E.h)} cm · b = {fmt(E.b)} cm · Wangen {fmt(E.wd)} cm{F.form !== 'rampe' && <> · Lauflinie {fmt(E.e)} cm</>}{VERZOGEN.includes(F.form) && <> · r = {fmt(E.r)} cm · {E.m} verzogene Stufen · {fmt(E.t)} Auftritte bis Treppenachse</>} · π = {E.piModus === 'lehrbuch' ? '3,14' : 'genau'}</p>
            {eigen && <p className="hinweis eigen">Verfahren für diese Form: eigene Herleitung analog zum Lehrbuch (keine Lehrbuchseiten vorhanden), prüfbedürftig.</p>}
            <Rechenschritte liste={rechenweg} />
            {istViertel && <section>
              <h3>6. Auftritte an der Lichtwange je Stufe</h3>
              <table className="tab">
                <thead><tr><th>Stufe</th><th>Teile</th><th>Verjüngung: a − Teile · Δa</th><th>Länge: a' + j · x</th><th>Lauflinie</th></tr></thead>
                <tbody>
                  {erg.stufen.filter((z) => z.verzogen).map((z) => (
                    <tr key={z.nr} className={z.spickel ? (erg.zulaessig ? 'spickel' : 'rot') : ''}>
                      <td>{z.nr}{z.spickel ? ' (Spickel)' : ''}</td><td>{z.teile}</td>
                      <td>{fmt(erg.a)} − {z.teile} · {fmt(erg.verj.da)} = <b>{fmtFix(z.aufLichtVerj)}</b></td>
                      <td>{fmt(erg.aStrich)} + {fmt(z.j)} · {fmt(erg.laenge.x)} = <b>{fmtFix(z.aufLichtLaenge)}</b></td>
                      <td>{fmtFix(z.aufLauf)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>}
            {!istViertel && VERZOGEN.includes(F.form) && <section>
              <h3>Auftritte an der Lichtwange je Stufe</h3>
              <table className="tab">
                <thead><tr><th>Stufe</th><th>Teile</th><th>a − Teile · Δa</th><th>Lauflinie</th></tr></thead>
                <tbody>
                  {fe.tritte.filter((z) => z.verzogen).map((z) => {
                    const w = fe.wendungen[z.wendung];
                    return (
                      <tr key={z.nr} className={z.spickel ? ((w?.aStrich ?? 99) < E.grenzen.aMinLicht ? 'rot' : 'spickel') : ''}>
                        <td>{z.nr}{z.spickel ? ' (Spickel)' : ''}</td><td>{z.teile}</td>
                        <td>{fmt(erg.a)} − {z.teile} · {fmt(w?.da ?? 0)} = <b>{fmtFix(z.aufLicht)}</b></td><td>{fmtFix(z.aufLauf)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>}
            <section>
              <h3>Ergebnis der Prüfung</h3>
              <Kontrollen liste={kontrollen} />
              <p className="hinweis">Grenzwerte ({fmt(E.grenzen.sMin)}–{fmt(E.grenzen.sMax)} cm Steigung, {fmt(E.grenzen.aMin)}–{fmt(E.grenzen.aMax)} cm Auftritt, {fmt(E.grenzen.schrittMin)}–{fmt(E.grenzen.schrittMax)} cm Schrittmaß, {fmt(E.grenzen.aMinLicht)} cm Mindestauftritt{F.durchgang ? `, ${fmt(F.hMin)} cm Durchgangshöhe` : ''}{F.form === 'rampe' ? `, ${fmt(F.neigungMax)} % Rampenneigung (DIN 18040)` : ''}) sind prüfbedürftig gegen DIN 18065, Ausgabestand angeben.</p>
            </section>
          </main>
        )}
      </div>
      <nav className="mobilnav nur-bildschirm">
        {([['eingaben', 'Eingaben'], ['zeichnung', 'Zeichnung'], ['ergebnis', 'Ergebnis'], ['rechenweg', 'Rechenweg']] as const).map(([k, t]) => (
          <button key={k} className={mobil === k ? 'aktiv' : ''} onClick={() => zeigeMobil(k)}>{t}{k === 'ergebnis' && !fe.zulaessig ? ' !' : ''}</button>
        ))}
      </nav>
    </div>
    </AktivCtx.Provider>
  );
}
