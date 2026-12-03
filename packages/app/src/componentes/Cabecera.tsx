import { useEffect, useRef, useState } from 'react';
import { IDIOMAS, NOMBRE_APP, VERSION_TXT, versionFecha, type Idioma } from '@mdexa/core';
import { cambiarIdioma, t, useIdioma } from '../estado/idioma';
import { Ico } from '../original/iconos';
import { ICONO_APP } from '../original/iconoApp';
import type { Tema } from '../estado/ui';

export const TEMAS: Record<Tema, { ic: string; t: string; d: string }> = {
  auto: { ic: 'auto', t: 'Automático', d: 'Sigue el tema de tu sistema' }, claro: { ic: 'sol', t: 'Claro', d: 'Siempre claro' }, oscuro: { ic: 'luna', t: 'Oscuro', d: 'Siempre oscuro' },
};
export const SIG: Record<Tema, Tema> = { auto: 'claro', claro: 'oscuro', oscuro: 'auto' };
export const OTRO_IDIOMA: Record<Idioma, Idioma> = { es: 'en', en: 'es' };

export interface Props {
  /** Estado del archivo compartido (<Banner/>), al centro de la barra */
  estado?: React.ReactNode;
  titulo: string; archivo: string; usuario: string; hayArchivo: boolean;
  novedades: number; menciones: number; tema: Tema;
  /** Avisos del tablón sin ver, y si alguno te menciona */
  avisos?: number; avisosMen?: boolean; onAvisos?(): void;
  onAbrir(): void; onRefrescar(): void; onNovedades(): void; onBitacora(): void; onHitos?(): void; logo?: string; onReporte(): void; onManual(): void; onTema(t: Tema): void; onUsuario(): void;
  /** Botón del Portafolio; con `activo` (abierto) se deshabilitan lo que sólo aplica a un proyecto */
  portafolio?: { activo: boolean; onClick(): void; noDisponible?: boolean };
  /** Selector de proyecto o portafolio en el título: `migas` es el portafolio de donde abriste el proyecto (clic = su Resumen) */
  selector?: { abierto: boolean; onAbrir(ancla: HTMLElement): void; migas?: { nombre: string; onClick(): void } };
  extras: { titulo: string; desc: string; onClick(): void }[];
  version?: string;
}

/** Recuadro que aparece bajo un botón de la cabecera y explica qué hace */
const Pista = ({ t, d }: { t: string; d: string }) => <span className="pista" role="tooltip"><b>{t}</b><small>{d}</small></span>;

export const alternarPantalla = () => {
  if (!document.fullscreenEnabled) return;
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); else void document.documentElement.requestFullscreen().catch(() => {});
};

export function Cabecera(p: Props) {
  const idioma = useIdioma();
  const [menu, setMenu] = useState(false);
  const [pantalla, setPantalla] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const sinProy = !!p.portafolio?.activo;
  useEffect(() => {
    const f = () => setPantalla(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  useEffect(() => {
    if (!menu) return;
    const f = (e: PointerEvent) => { if (!raiz.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('pointerdown', f); return () => document.removeEventListener('pointerdown', f);
  }, [menu]);
  return (
    <header>
      <div className="cabeza">
        <div className="marca" title={NOMBRE_APP}>
          {/* logo.png junto a la app (o junto al .md en el escritorio); si no existe, el ícono de MDexa */}
          <img key={p.logo || 'logo.png'} src={p.logo || 'logo.png'} alt="" className="marca-logo" onError={e => { if (e.currentTarget.src !== ICONO_APP) e.currentTarget.src = ICONO_APP; }} />
          <span className="marca-txt"><b>{NOMBRE_APP}</b><span className="marca-ver">v{p.version ?? VERSION_TXT}</span></span>
        </div>
        <div className="cabeza-proy">
          {p.selector ? (
            <h1 className="sel-h1">
              {p.selector.migas && <><button type="button" className="sel-miga" title={t('Volver al Resumen de «{p}»', { p: p.selector.migas.nombre })} onClick={p.selector.migas.onClick}><span className="sel-txt">{p.selector.migas.nombre}</span></button><span className="sel-sep" aria-hidden="true">›</span></>}
              <button type="button" className="sel-btn" aria-haspopup="tree" aria-expanded={p.selector.abierto} title={p.titulo + ' · ' + t('Cambiar de proyecto o portafolio') + ' (Ctrl+K)'}
                onClick={e => p.selector!.onAbrir(e.currentTarget)}><span className="sel-txt">{p.titulo}</span><span className="sel-chev" aria-hidden="true">▾</span></button>
            </h1>
          ) : <h1 title={p.titulo}>{p.titulo}</h1>}
          <div className="archivo">
            <Ico n="archivo" t={14} /> {p.hayArchivo ? <b>{p.archivo}</b> : t('Sin archivo abierto')} · <Ico n="usuario" t={14} />{' '}
            {p.usuario ? <>{p.usuario} · <a href="#" onClick={e => { e.preventDefault(); p.onUsuario(); }}>{t('cambiar')}</a></> : <a href="#" onClick={e => { e.preventDefault(); p.onUsuario(); }}>{t('indicar tu nombre')}</a>}
          </div>
        </div>
      </div>
      {p.estado}
      <div className="barra">
        <button onClick={p.onAbrir} aria-label={t('Abrir .md')}><Ico n="carpeta" /><Pista t={t('Abrir .md')} d={t('Elegir otro archivo de proyecto')} /></button>
        {p.portafolio && <button disabled={!!p.portafolio.noDisponible && !p.portafolio.activo} onClick={p.portafolio.onClick} className={p.portafolio.activo ? 'on' : ''} aria-label={t('Portafolio')} aria-pressed={p.portafolio.activo}><Ico n="portafolio" />
          <Pista t={t('Portafolio')} d={p.portafolio.activo ? t('Volver al proyecto abierto') : p.portafolio.noDisponible ? t('Necesita Chrome o Edge: este navegador no permite elegir archivos ni carpetas del equipo') : t('Ver y editar varios proyectos a la vez')} /></button>}
        <button onClick={p.onRefrescar} aria-label={t('Refrescar')}><Ico n="refrescar" /><Pista t={t('Refrescar')} d={t('Volver a leer el archivo para ver los cambios de otras personas')} /></button>
        <button id="btnNovedades" className={p.novedades ? 'hay' : ''} aria-label={t('Novedades')} onClick={p.onNovedades}>
          <Ico n="campana" />{p.novedades > 0 && <span className={`nov-badge ${p.menciones ? 'con-men' : ''}`}>{(p.menciones ? '@ ' : '') + (p.novedades > 99 ? '99+' : p.novedades)}</span>}
          <Pista t={t('Novedades')} d={p.novedades ? t('{n} {n|novedad|novedades} desde tu última visita', { n: p.novedades }) + (p.menciones ? (p.menciones === 1 ? t(' · te mencionaron una vez') : t(' · te mencionaron {n} veces', { n: p.menciones })) : '') : t('Sin cambios desde tu última visita')} />
        </button>
        <button className={p.avisos ? 'hay' : ''} onClick={p.onAvisos} aria-label={t('Avisos')} disabled={!p.hayArchivo}>
          <Ico n="aviso" />{!!p.avisos && <span className={`nov-badge ${p.avisosMen ? 'con-men' : ''}`}>{(p.avisosMen ? '@ ' : '') + (p.avisos > 99 ? '99+' : p.avisos)}</span>}
          <Pista t={t('Avisos')} d={p.avisos ? t('{n} {n|aviso|avisos} sin ver', { n: p.avisos }) + (p.avisosMen ? t(' · te mencionan') : '') : t('Notas del equipo: vacaciones, guardias y recordatorios')} />
        </button>
        <button onClick={p.onBitacora} aria-label={t('Bitácora')} disabled={!p.hayArchivo}><Ico n="reloj" /><Pista t={t('Bitácora')} d={sinProy ? t('Quién cambió qué y cuándo, en todos los proyectos') : t('Quién cambió qué y cuándo')} /></button>
        <button onClick={p.onHitos} aria-label={t('Hitos')} disabled={!p.hayArchivo || sinProy}><Ico n="bandera" /><Pista t={t('Hitos')} d={sinProy ? t('En el Portafolio los hitos se ven en la línea de tiempo y el calendario; para editarlos abre el proyecto') : t('Fechas, avance y estado de los hitos y fases')} /></button>
        <button onClick={p.onReporte} aria-label={t('Reporte')} disabled={!p.hayArchivo}><Ico n="grafica" /><Pista t={t('Reporte')} d={sinProy ? t('Avance de todos los proyectos juntos para ver, imprimir o descargar') : t('Avance del proyecto para ver, imprimir o descargar')} /></button>
        <button onClick={p.onManual} aria-label={t('Manual')}><Ico n="libro" /><Pista t={t('Manual')} d={t('Guía de uso con buscador')} /></button>
        <button className="btn-tema" aria-label={t('Tema')} onClick={() => p.onTema(SIG[p.tema])}>
          <Ico n={TEMAS[p.tema].ic} t={17} /><Pista t={t('Tema: {t}', { t: t(TEMAS[p.tema].t) })} d={t('{d}. Clic para cambiar a {t}', { d: t(TEMAS[p.tema].d), t: t(TEMAS[SIG[p.tema]].t) })} /></button>
        <button className="btn-tema btn-idioma" aria-label={t('Idioma')} onClick={() => cambiarIdioma(OTRO_IDIOMA[idioma])}>
          <b>{idioma.toUpperCase()}</b><Pista t={t('Idioma: {t}', { t: IDIOMAS[idioma] })} d={t('Clic para cambiar a {t}', { t: IDIOMAS[OTRO_IDIOMA[idioma]] })} /></button>
        <button className="btn-tema" aria-label={t('Pantalla completa')} aria-pressed={pantalla} onClick={alternarPantalla}>
          <Ico n={pantalla ? 'contraer' : 'expandir'} t={17} /><Pista t={t(pantalla ? 'Salir de pantalla completa' : 'Pantalla completa')} d={t(pantalla ? 'Tecla F o Esc' : 'Ocupa todo el monitor · tecla F')} /></button>
        <div className="menu-wrap" ref={raiz}>
          <button id="btnMas" aria-label={t('Más')} aria-haspopup="true" aria-expanded={menu} onClick={() => setMenu(m => !m)}><Ico n="puntos" /><Pista t={t('Más opciones')} d={t('Archivo nuevo, sprint, importar, exportar, respaldos y atajos')} /></button>
          {menu && (
            <div className="menu">
              {p.extras.map(x => <button key={x.titulo} onClick={() => { setMenu(false); x.onClick(); }}><span><b>{x.titulo}</b><span className="menu-desc">{x.desc}</span></span></button>)}
              <div className="menu-pie">{NOMBRE_APP} · {t('versión')} {VERSION_TXT} · {versionFecha(idioma)}</div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
