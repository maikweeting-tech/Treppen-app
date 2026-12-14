# Treppe verziehen – Web-App

Treppen rechnen und zeichnen: gerade, viertelgewendelt (An-/Austritt/beide), halbgewendelt, L-/U-Treppe mit Podest, dreiläufig, Wendeltreppe, Rampe; links/rechts, Darstellung nach DIN 1356-1, Durchgangshöhe.
Halbgewendelt, zweimal viertelgewendelt und Wendeltreppe: eigene Herleitung (keine Lehrbuchseiten), prüfbedürftig.

- **Benutzen:** `treppe-verziehen.html` im Browser öffnen (läuft offline, keine Installation).
- **Entwickeln:** `npm install`, dann `npm run dev`
- **Tests:** `npm test` (Referenzfälle a und b, Geometrie-Symmetrie)
- **Bauen:** `npm run build` → `dist/index.html` (eine Datei)

Aufbau: `src/treppe/rechnung.ts` (Rechnung + Rechenweg), `src/treppe/form.ts` (Treppenformen, Verziehen je Wendung, Podeste, Wendel, Rampe, Durchgangshöhe), `src/treppe/geometrie.ts` (allgemeine Geometrie),
`src/zeichnung/Grundriss.tsx` (SVG-Blatt), `src/export.ts` (SVG/PNG/PDF), `src/App.tsx` (Oberfläche).

Grenzwerte in der App sind Vorgaben und gegen DIN 18065 (Ausgabestand angeben) zu prüfen.

## Formen (Auswahl in der App)

Einläufig: gerade, viertelgewendelt (An- oder Austritt), zweimal viertelgewendelt*, halbgewendelt*, Wendeltreppe*.
Grundtypen mehrläufiger Treppen: Zweiläufige gerade Treppe mit Zwischenpodest, Gegenläufige U-Treppe mit Halbpodest,
Zweiläufige Winkeltreppe mit Viertelpodest, Dreiläufige U-Treppe mit zwei Viertelpodesten,
Gegenläufig gewendelte U-Treppe mit keilförmigem Zwischenpodest*, Dreiläufige T-Treppe mit Viertelpodest (Variante 1 und 2),
Dreiläufige E-Treppe mit Halbpodest (Variante 1 und 2). Sonstige: Rampe (DIN 18040, prüfbedürftig).

* eigene Herleitung, keine Lehrbuchseite. Variante 1 = Antritt am Mittellauf, Variante 2 = Antritt an den Seitenläufen.
T- und E-Treppe: Lauflinie in Laufmitte (Annahme).

## Handy (Web-App)

Die App läuft über GitHub Pages: https://maikweeting-tech.github.io/treppen-app/
Auf dem Android-Handy in Chrome öffnen, Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“. Danach offline nutzbar.
Der Zweig `gh-pages` enthält die gebaute App (Inhalt von `dist/`).
