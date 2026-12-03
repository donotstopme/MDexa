import { useRef, useState } from 'react';
import { NOMBRE_APP, crearZip, datosSemana, entradasZipReporte, hoy, nombreArchivoSeguro, textoSemanal, PALETA_PROYECTOS, type BloqueSemanal, type Documento } from '@mdexa/core';
import { Ico } from '../original/iconos';
import { t } from '../estado/idioma';
import { Dialogo } from './Dialogo';
import { descargar } from './DialogoReporte';

/** Reporte semanal listo para pegar en un correo (copia HTML y texto plano) */
export function DialogoSemanal({ doc, archivo, proyectos, aviso, onCerrar }: { doc: Documento; archivo: string; /** Portafolio: los bloques por proyecto de la semana elegida */ proyectos?(cual: number): BloqueSemanal[]; aviso(m: string): void; onCerrar(): void }) {
  const [cual, setCual] = useState(0);
  const hoja = useRef<HTMLDivElement>(null);
  const o = { archivo, nombreApp: NOMBRE_APP, hoy: hoy(), proyectos: proyectos?.(cual) };
  const s = datosSemana(doc, cual), html = textoSemanal(doc, s, true, o), texto = textoSemanal(doc, s, false, o);

  const copiar = async () => {
    try {
      if (typeof ClipboardItem !== 'undefined') await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html.cuerpo], { type: 'text/html' }), 'text/plain': new Blob([texto.cuerpo], { type: 'text/plain' }) })]);
      else await navigator.clipboard.writeText(texto.cuerpo);
      aviso(t('Copiado. Pégalo en tu correo con Ctrl+V'));
    } catch {
      if (hoja.current) { const r = document.createRange(); r.selectNodeContents(hoja.current); const g = getSelection(); g?.removeAllRanges(); g?.addRange(r); }
      aviso(t('Selecciona y copia con Ctrl+C (el navegador no dejó copiar solo)'));
    }
  };
  /** Portafolio: un .zip con el semanal global y, por proyecto, su semana en .md (texto) y .html */
  const zip = () => {
    const pag = (titulo: string, cuerpo: string, acento?: string) => `<!doctype html><html lang="${document.documentElement.lang || 'es'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${titulo.replace(/[<&]/g, ' ')}</title></head><body style="margin:0;background:#fff${acento ? `;border-top:6px solid ${acento}` : ''}"><div style="max-width:860px;margin:0 auto;padding:24px 20px">${cuerpo}</div></body></html>`;
    const por = (proyectos?.(cual) ?? []).map(b => {
      const op = { archivo: b.nombre, nombreApp: NOMBRE_APP, hoy: hoy() }, h = textoSemanal(b.doc, b.s, true, op), x = textoSemanal(b.doc, b.s, false, op);
      return { titulo: b.nombre, md: x.cuerpo + '\n', html: pag(h.titulo, h.cuerpo, PALETA_PROYECTOS[b.color % PALETA_PROYECTOS.length]!.claro.pt) };
    });
    descargar(`semanal-${nombreArchivoSeguro(doc.meta.proyecto, 'portafolio')}-${hoy()}.zip`, crearZip(entradasZipReporte({ titulo: doc.meta.proyecto || archivo, md: texto.cuerpo + '\n', html: pag(html.titulo, html.cuerpo) }, por, t('Índice del reporte'))), 'application/zip');
  };
  const correo = () => {
    let cuerpo = texto.cuerpo; const MAX = 1800;
    if (encodeURIComponent(cuerpo).length > MAX * 3) { cuerpo = cuerpo.slice(0, MAX) + '\n…\n' + t('(El reporte es largo: usa "Copiar para correo" y pégalo completo.)'); aviso(t('El reporte es largo: se recortó en el correo. Usa "Copiar para correo" para pegarlo completo.')); }
    location.href = `mailto:?subject=${encodeURIComponent(texto.titulo)}&body=${encodeURIComponent(cuerpo)}`;
  };
  return (
    <Dialogo id="dlgSem" className="grande" onCerrar={onCerrar}>
      <div className="rep-barra">
        <strong><Ico n="correo" t={18} /> {t('Reporte semanal')}</strong>
        <div className="barra">
          <select style={{ width: 'auto' }} value={cual} onChange={e => setCual(+e.target.value)}><option value={0}>{t('Esta semana')}</option><option value={-1}>{t('Semana pasada')}</option></select>
          <button className="prim" onClick={() => void copiar()}><Ico n="copiar" /> {t('Copiar para correo')}</button>
          <button onClick={correo}><Ico n="correo" /> {t('Abrir en el correo')}</button>
          {!!proyectos && <button onClick={zip} title={t('Un solo .zip con el semanal global y, por cada proyecto, el suyo en .md y en .html')}><Ico n="descargar" /> {t('Un archivo por proyecto (.zip)')}</button>}
          <button onClick={onCerrar}><Ico n="x" /> {t('Cerrar')}</button>
        </div>
      </div>
      <div className="contenido"><div className="sem-hoja" ref={hoja} dangerouslySetInnerHTML={{ __html: html.cuerpo }} /></div>
    </Dialogo>
  );
}
