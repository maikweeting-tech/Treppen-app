import { jsPDF } from 'jspdf';
import type { Format } from './zeichnung/Grundriss';
import { BLATT } from './zeichnung/Grundriss';

export function svgText(svg: SVGSVGElement): string {
  const s = new XMLSerializer().serializeToString(svg);
  return '<?xml version="1.0" encoding="UTF-8"?>\n' + s;
}

export function herunterladen(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function alsCanvas(svg: SVGSVGElement, format: Format, dpi: number): Promise<HTMLCanvasElement> {
  const [W, H] = BLATT[format];
  const px = (mm: number) => Math.round((mm / 25.4) * dpi);
  const blob = new Blob([svgText(svg)], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.width = px(W); img.height = px(H);
    await new Promise<void>((ok, fehler) => { img.onload = () => ok(); img.onerror = () => fehler(new Error('SVG konnte nicht gerendert werden')); img.src = url; });
    const c = document.createElement('canvas');
    c.width = px(W); c.height = px(H);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally { URL.revokeObjectURL(url); }
}

export function exportSvg(svg: SVGSVGElement, name: string) {
  herunterladen(new Blob([svgText(svg)], { type: 'image/svg+xml' }), name + '.svg');
}

export async function exportPng(svg: SVGSVGElement, format: Format, name: string) {
  const c = await alsCanvas(svg, format, 200);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/png'));
  if (blob) herunterladen(blob, name + '.png');
}

/** PDF maßstabsgetreu: Blatt wird mit 300 dpi gerastert und exakt auf Blattgröße (mm) gesetzt. */
export async function exportPdf(svg: SVGSVGElement, format: Format, name: string) {
  const [W, H] = BLATT[format];
  const c = await alsCanvas(svg, format, 300);
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: format === 'A3' ? 'a3' : 'a4', compress: true });
  pdf.addImage(c.toDataURL('image/png'), 'PNG', 0, 0, W, H, undefined, 'FAST');
  pdf.save(name + '.pdf');
}
