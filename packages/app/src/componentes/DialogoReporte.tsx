import { renderToStaticMarkup } from 'react-dom/server';
import { NOMBRE_APP, PALETA_PROYECTOS, VERSION_TXT, analizarReporte, crearZip, entradasZipReporte, nombreArchivoSeguro, reporteMd, hoy, cssPaletaProyectos, type ArchivoReporte, type BloqueProyecto, type Documento } from '@mdexa/core';
import { t, idiomaActual } from '../estado/idioma';
import { Ico } from '../original/iconos';
import { CSS_REPORTE as cssReporte } from '../original/reporteCss';
import { ReporteContenido } from './ReporteContenido';
import { Dialogo } from './Dialogo';

export const VARS_IMPRESION = `:root{--bg:#fff;--card:#fff;--text:#1c2430;--muted:#667085;--line:#e3e6eb;--line2:#cfd4dc;--accent:#2f6fed;--danger:#d92d20;--ok:#079455;--warn:#dc6803;
  --c-gris:#8a94a6;--c-azul:#2f6fed;--c-amar:#e0a800;--c-verde:#079455;--c-rojo:#d92d20;--t-amar:#946200;--av-real:#079455;--av-ideal:#2f6fed}
  *{box-sizing:border-box}body{margin:0;background:#fff;color:var(--text);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}@page{margin:14mm}`;
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const nombreReporte = (doc: Documento, ext: string) =>
  `reporte-${(doc.meta.proyecto || 'actividades').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'actividades'}-${hoy()}.${ext}`;

export function descargar(nombre: string, contenido: string | Uint8Array, tipo: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenido as BlobPart], { type: tipo }));
  a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Documento HTML completo e independiente del reporte (para descargar o imprimir) */
export function documentoReporte(doc: Documento, usuario: string, archivo: string, proyectos?: BloqueProyecto[], acento?: string): string {
  const x = analizarReporte(doc);
  return `<!doctype html><html lang="${idiomaActual()}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(doc.meta.proyecto || t('Reporte de actividades'))} · ${hoy()}</title>
<style>${VARS_IMPRESION}${proyectos?.length ? cssPaletaProyectos('claro') : ''}.rep{max-width:1000px;margin:0 auto;padding:28px 20px${acento ? `;border-top:6px solid ${acento}` : ''}}${cssReporte}</style></head>
<body><div class="rep">${renderToStaticMarkup(<ReporteContenido doc={doc} x={x} usuario={usuario} archivo={archivo} proyectos={proyectos} />)}</div></body></html>`;
}

/** Portafolio: el .zip «Un archivo por proyecto» del reporte (resumen global + un .md y un .html por proyecto + índice) */
export function zipReporte(doc: Documento, usuario: string, archivo: string, proyectos: BloqueProyecto[], ejecutivo?: ArchivoReporte): Uint8Array {
  const opc = { usuario, nombreApp: NOMBRE_APP, version: VERSION_TXT };
  const global = { titulo: doc.meta.proyecto || archivo, md: reporteMd(doc, analizarReporte(doc), { ...opc, proyectos }), html: documentoReporte(doc, usuario, archivo, proyectos) };
  const por = proyectos.map(b => ({ titulo: b.nombre, md: reporteMd(b.doc, b.x, opc), html: documentoReporte(b.doc, usuario, b.nombre, undefined, PALETA_PROYECTOS[b.color % PALETA_PROYECTOS.length]!.claro.pt) }));
  return crearZip(entradasZipReporte(global, por, t('Índice del reporte'), undefined, ejecutivo));
}

export function DialogoReporte({ doc, usuario, archivo, proyectos, ejecutivo, onEjecutivo, onSemanal, onCerrar }: { doc: Documento; usuario: string; archivo: string; proyectos?: BloqueProyecto[]; /** Portafolio: la hoja ejecutiva (se incluye en el .zip) y cómo abrirla */ ejecutivo?: () => ArchivoReporte; onEjecutivo?(): void; onSemanal(): void; onCerrar(): void }) {
  const x = analizarReporte(doc);
  const imprimir = () => {
    const w = window.open('', '_blank');
    if (!w) { window.alert(t('El navegador bloqueó la ventana. Permite ventanas emergentes para imprimir.')); return; }
    w.document.open(); w.document.write(documentoReporte(doc, usuario, archivo, proyectos)); w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 400);
  };
  return (
    <Dialogo id="dlgRep" className="grande" onCerrar={onCerrar}>
      <div className="rep-barra">
        <strong><Ico n="grafica" t={18} /> {t('Reporte')}</strong>
        <div className="barra">
          {onEjecutivo && <button onClick={onEjecutivo} title={t('Una sola hoja para dirección: semáforo por proyecto, hitos, riesgos y carga')}><Ico n="grafica" /> {t('Reporte ejecutivo')}</button>}
          <button onClick={onSemanal}><Ico n="correo" /> {t('Reporte semanal')}</button>
          <button onClick={imprimir}><Ico n="impresora" /> {t('Imprimir / PDF')}</button>
          <button onClick={() => descargar(nombreReporte(doc, 'html'), documentoReporte(doc, usuario, archivo, proyectos), 'text/html')}><Ico n="descargar" /> {t('Descargar .html')}</button>
          <button onClick={() => descargar(nombreReporte(doc, 'md'), reporteMd(doc, x, { usuario, nombreApp: NOMBRE_APP, version: VERSION_TXT, proyectos }), 'text/markdown')}><Ico n="descargar" /> {t('Descargar .md')}</button>
          {!!proyectos?.length && <button onClick={() => descargar(`reporte-${nombreArchivoSeguro(doc.meta.proyecto, 'portafolio')}-${hoy()}.zip`, zipReporte(doc, usuario, archivo, proyectos, ejecutivo?.()), 'application/zip')} title={t('Un solo .zip con el resumen global y, por cada proyecto, su reporte en .md y en .html')}><Ico n="descargar" /> {t('Un archivo por proyecto (.zip)')}</button>}
          <button className="prim" onClick={onCerrar}><Ico n="x" /> {t('Cerrar')}</button>
        </div>
      </div>
      <div className="contenido rep"><ReporteContenido doc={doc} x={x} usuario={usuario} archivo={archivo} proyectos={proyectos} /></div>
    </Dialogo>
  );
}
