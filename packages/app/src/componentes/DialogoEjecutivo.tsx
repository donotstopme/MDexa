import { useMemo, useState } from 'react';
import { NOMBRE_APP, VERSION_TXT, ejecutivoHtml, ejecutivoMd, hoy, nombreArchivoSeguro, type ReporteEjecutivo } from '@mdexa/core';
import { t, idiomaActual, useIdioma } from '../estado/idioma';
import { Ico } from '../original/iconos';
import { Dialogo } from './Dialogo';
import { descargar } from './DialogoReporte';

/** El HTML de una sola hoja (con el idioma de la app) y su Markdown */
export const htmlEjecutivo = (r: ReporteEjecutivo): string => ejecutivoHtml(r, { nombreApp: NOMBRE_APP, version: VERSION_TXT, idioma: idiomaActual() });
export const mdEjecutivo = (r: ReporteEjecutivo): string => ejecutivoMd(r, { nombreApp: NOMBRE_APP, version: VERSION_TXT });

/**
 * Reporte ejecutivo del Portafolio: una sola hoja para dirección. Se ve igual que sale impreso (el mismo HTML dentro de un marco),
 * se imprime y se descarga en .html y .md. Por omisión no cuenta los proyectos archivados; hay una casilla para incluirlos.
 */
export function DialogoEjecutivo({ generar, hayArchivados, incluirInicial, nombre, onCerrar }: {
  generar(incluirArchivados: boolean): ReporteEjecutivo; hayArchivados: boolean; incluirInicial: boolean; nombre: string; onCerrar(): void;
}) {
  const idioma = useIdioma();
  const [incluir, setIncluir] = useState(incluirInicial);
  const r = useMemo(() => generar(incluir), [incluir, idioma]);   // eslint-disable-line react-hooks/exhaustive-deps
  const html = useMemo(() => htmlEjecutivo(r), [r]);
  const base = `reporte-ejecutivo-${nombreArchivoSeguro(nombre, 'portafolio')}-${hoy()}`;
  const imprimir = () => {
    const w = window.open('', '_blank');
    if (!w) { window.alert(t('El navegador bloqueó la ventana. Permite ventanas emergentes para imprimir.')); return; }
    w.document.open(); w.document.write(html); w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 400);
  };
  return (
    <Dialogo id="dlgEjec" className="grande" onCerrar={onCerrar}>
      <div className="rep-barra">
        <strong><Ico n="grafica" t={18} /> {t('Reporte ejecutivo')}</strong>
        <div className="barra">
          {hayArchivados && <label className="pf-ver-arch"><input type="checkbox" checked={incluir} onChange={e => setIncluir(e.target.checked)} /> <span>{t('Incluir archivados')}</span></label>}
          <button onClick={imprimir}><Ico n="impresora" /> {t('Imprimir / PDF')}</button>
          <button onClick={() => descargar(base + '.html', html, 'text/html')}><Ico n="descargar" /> {t('Descargar .html')}</button>
          <button onClick={() => descargar(base + '.md', mdEjecutivo(r), 'text/markdown')}><Ico n="descargar" /> {t('Descargar .md')}</button>
          <button className="prim" onClick={onCerrar}><Ico n="x" /> {t('Cerrar')}</button>
        </div>
      </div>
      <div className="contenido pf-ejec-vista"><iframe className="pf-ejec-marco" title={t('Reporte ejecutivo')} srcDoc={html} /></div>
    </Dialogo>
  );
}
