import { useId, useRef, useState } from 'react';
import { leerPortafolioCompartido, MAX_BYTES_PORTAFOLIO, nombrePortafolioUnico, type PortafolioCompartido } from '@mdexa/core';
import type { Portafolio } from '../../almacenamiento/portafolios';
import { t, useIdioma } from '../../estado/idioma';
import { Ico } from '../../original/iconos';
import { Dialogo } from '../Dialogo';

/** Exportar el portafolio activo a un archivo pequeño (.mdexa-portafolio.json) para compartirlo */
export function DialogoExportarPortafolio({ nombre, origenes, rutasDisponibles, onExportar, onCerrar }: {
  nombre: string; origenes: number; rutasDisponibles: boolean; onExportar(conRutas: boolean): Promise<void> | void; onCerrar(): void;
}) {
  useIdioma();
  const [rutas, setRutas] = useState(false), [ocupado, setOcupado] = useState(false);
  const idR = useId();
  return (
    <Dialogo onCerrar={onCerrar}>
      <form noValidate onSubmit={async e => { e.preventDefault(); setOcupado(true); try { await onExportar(rutas); } finally { setOcupado(false); } onCerrar(); }}>
        <h2><Ico n="descargar" t={20} /> {t('Exportar portafolio')}</h2>
        <p>{t('Se descarga un archivo pequeño con el nombre del portafolio «{n}», sus {o} {o|origen|orígenes} (archivos y carpetas, sólo por nombre) y el color elegido de cada proyecto. No lleva los proyectos ni permisos: quien lo importe elegirá en su computadora el archivo o la carpeta de cada origen.', { n: nombre, o: origenes })}</p>
        {rutasDisponibles && (
          <label className="pf-check" htmlFor={idR}><input id={idR} type="checkbox" checked={rutas} onChange={e => setRutas(e.target.checked)} />
            <span>{t('Incluir la ruta completa de cada origen como ayuda')}<small className="nd">{t('Sirve cuando todos usan la misma ruta (por ejemplo una unidad de red); quien lo reciba verá esas rutas, que pueden incluir nombres de usuario.')}</small></span></label>)}
        <div className="pie"><span /><div className="barra"><button type="button" onClick={onCerrar}>{t('Cancelar')}</button><button type="submit" className="prim" disabled={ocupado}><Ico n="descargar" /> {t('Descargar')}</button></div></div>
      </form>
    </Dialogo>
  );
}

const ICONO = { archivo: 'archivo', carpeta: 'carpeta' } as const;

/** Importar un portafolio compartido: valida el archivo, muestra qué trae y pregunta cómo guardarlo (nunca pisa uno sin confirmar) */
export function DialogoImportarPortafolio({ portafolios, onImportar, onCerrar }: {
  portafolios: Portafolio[];
  onImportar(c: PortafolioCompartido, modo: { tipo: 'nuevo'; nombre: string } | { tipo: 'reemplazar'; id: string }): Promise<void> | void;
  onCerrar(): void;
}) {
  useIdioma();
  const [c, setC] = useState<PortafolioCompartido | null>(null), [error, setError] = useState(''), [nombre, setNombre] = useState('');
  const [modo, setModo] = useState<'nuevo' | 'reemplazar'>('nuevo'), [ocupado, setOcupado] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);
  const choque = c ? portafolios.find(p => p.nombre.trim().toLowerCase() === (nombre.trim() || c.nombre).toLowerCase()) : undefined;
  const elegir = async (f: File | undefined) => {
    if (!f) return;
    setError(''); setC(null);
    if (f.size > MAX_BYTES_PORTAFOLIO) { setError(t('El archivo es demasiado grande para ser un portafolio.')); return; }
    let r;
    try { r = leerPortafolioCompartido(await f.text()); } catch { setError(t('No se pudo leer el archivo.')); return; }
    if (!r.ok) { setError(r.error); return; }
    setC(r.portafolio); setNombre(nombrePortafolioUnico(r.portafolio.nombre, portafolios.map(p => p.nombre))); setModo('nuevo');
  };
  const hecho = async () => {
    if (!c) return;
    if (modo === 'reemplazar' && choque) { if (!window.confirm(t('¿Reemplazar el portafolio «{n}»? Se cambian sus orígenes y colores por los del archivo (no se borra ningún proyecto de tu computadora).', { n: choque.nombre }))) return; }
    setOcupado(true);
    try { await onImportar(c, modo === 'reemplazar' && choque ? { tipo: 'reemplazar', id: choque.id } : { tipo: 'nuevo', nombre: nombre.trim() || c.nombre }); } finally { setOcupado(false); }
    onCerrar();
  };
  return (
    <Dialogo onCerrar={onCerrar}>
      <form noValidate onSubmit={e => { e.preventDefault(); void hecho(); }}>
        <h2><Ico n="subir" t={20} /> {t('Importar portafolio')}</h2>
        <p>{t('Elige un archivo .mdexa-portafolio.json que te compartieron. Después tendrás que elegir en esta computadora el archivo o la carpeta de cada origen.')}</p>
        <input ref={entrada} type="file" accept=".json,application/json" hidden aria-label={t('Archivo de portafolio')} onChange={e => { void elegir(e.target.files?.[0]); e.target.value = ''; }} />
        <div className="barra"><button type="button" className={c ? '' : 'prim'} autoFocus onClick={() => entrada.current?.click()}><Ico n="archivo" /> {c ? t('Elegir otro archivo') : t('Elegir archivo…')}</button></div>
        {error && <div className="pf-aviso" role="alert"><Ico n="alerta" t={15} /><span>{error}</span></div>}
        {c && (
          <>
            <h3 className="pf-imp-tit">{c.nombre}</h3>
            <ul className="pf-imp-lista" aria-label={t('Orígenes del portafolio')}>
              {c.origenes.map((o, i) => <li key={i}><Ico n={ICONO[o.tipo]} t={14} /> <b>{o.nombre}</b> <span className="nd">{o.tipo === 'carpeta' ? t('Carpeta') : t('Archivo')}{o.pista ? ` · ${o.pista}` : ''}</span></li>)}
              {!c.origenes.length && <li className="nd">{t('No trae orígenes todavía.')}</li>}
            </ul>
            <div className="grid"><label className="todo">{t('Nombre del portafolio')}<input value={nombre} onChange={e => { setNombre(e.target.value); setModo('nuevo'); }} /></label></div>
            {choque && (
              <fieldset className="pf-imp-modo"><legend>{t('Ya tienes un portafolio llamado «{n}»', { n: choque.nombre })}</legend>
                <label><input type="radio" name="modo" checked={modo === 'nuevo'} onChange={() => { setModo('nuevo'); setNombre(nombrePortafolioUnico(c.nombre, portafolios.map(p => p.nombre))); }} /> {t('Crear uno nuevo con otro nombre')}</label>
                <label><input type="radio" name="modo" checked={modo === 'reemplazar'} onChange={() => setModo('reemplazar')} /> {t('Reemplazar el existente')}</label></fieldset>)}
          </>)}
        <div className="pie"><span /><div className="barra"><button type="button" onClick={onCerrar}>{t('Cancelar')}</button>
          <button type="submit" className="prim" disabled={!c || ocupado || (!!choque && modo === 'nuevo')}><Ico n="check" /> {modo === 'reemplazar' && choque ? t('Reemplazar') : t('Importar')}</button></div></div>
      </form>
    </Dialogo>
  );
}

/** Proyecto nuevo con varias carpetas en el portafolio: dónde se crea el archivo (o elegir al guardar) */
export function DialogoDestinoProyecto({ carpetas, onElegir, onCerrar }: { carpetas: { id: string; nombre: string }[]; onElegir(carpeta: string | null): void; onCerrar(): void }) {
  useIdioma();
  const [v, setV] = useState(carpetas[0]?.id ?? '');
  return (
    <Dialogo onCerrar={onCerrar}>
      <form noValidate onSubmit={e => { e.preventDefault(); onCerrar(); onElegir(v || null); }}>
        <h2><Ico n="carpeta" t={20} /> {t('¿Dónde se crea el proyecto?')}</h2>
        <p>{t('El portafolio tiene varias carpetas. El archivo nuevo se crea dentro de la que elijas, o donde tú quieras con el selector de guardar.')}</p>
        <div className="grid"><label className="todo">{t('Carpeta')}
          <select autoFocus value={v} onChange={e => setV(e.target.value)} aria-label={t('Carpeta')}>
            {carpetas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            <option value="">{t('Otro lugar (elegir al guardar)…')}</option></select></label></div>
        <div className="pie"><span /><div className="barra"><button type="button" onClick={onCerrar}>{t('Cancelar')}</button><button type="submit" className="prim"><Ico n="check" /> {t('Continuar')}</button></div></div>
      </form>
    </Dialogo>
  );
}

/** Al publicar: hay proyectos que están fuera de la carpeta elegida y no se pueden compartir con rutas relativas */
export function DialogoFueraDeCarpeta({ fuera, carpeta, onOtra, onDejar, onCerrar }: { fuera: string[]; carpeta: string; onOtra(): void; onDejar(): void; onCerrar(): void }) {
  useIdioma();
  return (
    <Dialogo onCerrar={onCerrar}>
      <h2><Ico n="alerta" t={20} /> {t('Hay proyectos fuera de la carpeta')}</h2>
      <p>{t('Un portafolio compartido sólo puede incluir proyectos que estén dentro de la carpeta compartida «{c}»: las rutas se guardan relativas a ella y así funcionan en la computadora de cada persona.', { c: carpeta })}</p>
      <p>{t('{n|Este proyecto está|Estos proyectos están} fuera:', { n: fuera.length })}</p>
      <ul className="pf-fuera">{fuera.map(f => <li key={f}>{f}</li>)}</ul>
      <p className="nd">{t('Puedes elegir una carpeta que contenga a todos, o publicar sin ellos: seguirán en tu portafolio, pero sólo los verás tú.')}</p>
      <div className="pie"><span /><div className="barra">
        <button type="button" onClick={onCerrar}>{t('Cancelar')}</button>
        <button type="button" onClick={onDejar}>{t('Publicar sin ellos')}</button>
        <button type="button" className="prim" onClick={onOtra}><Ico n="carpeta" /> {t('Elegir otra carpeta…')}</button>
      </div></div>
    </Dialogo>
  );
}
