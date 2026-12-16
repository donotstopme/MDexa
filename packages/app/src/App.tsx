import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { borrarAviso, firmaAviso, guardarAviso, marcarAviso, type Aviso, type DatosAviso, datosCopia, loteDuplicar,
  ESTADOS, SIN_NEGOCIO, toMD, carpetaImagenes, datosAvance, agregarNota, analizarMeta, armarBloques, backlogOculto, claveNota, conColorEtiqueta, conEstado, conMeta, conSubtareas, estadoEscritura, mencionesEn,
  gruposDe, NOMBRE_APP, nombreEnConfig, ponerNombreApp, hitosVisibles, moverHito, guardarHito, borrarHito, borrarEtiqueta, crearSprint, documentoNuevo, normaliza, renombrarEtiqueta, renombrarNegocio, infoRenombrarNegocio, conColorNegocio, type ColorEtiqueta, type OpcionesSprint,
  aplicarImportacion, bloqueadasAlMover, exportarCsv, loteEliminar, loteEstado, loteFechas, loteNegocio, lotePrioridad, loteResponsable, loteTamano, rangoSeleccion, type Estado, type Prioridad, type Tamano, type FilaImp, type Mapa,
  SEPARADOR_PORTAFOLIO, VERSION_MDEXA, reporteEjecutivo, bloquesProyectos, bloquesSemanales, ordenDeBloques, claveSubNegocio, coloresDeFusion, candadoVigente, claveFavoritas, combinarNovedades, dependenciaCruzada, exportarCsvPortafolio, generarICSPortafolio,
  construirSelector, type OrigenGuardado, type RecienteSel,
  nomCorto, pendientesAlMover, personasConocidas, ponerEtiqueta, quitarNota, subtareasDe, negocioDe, type Nota, type Subtarea, EST, fechaISO, filtrar, statsNegocios, unicos, type Bloque, type Hito, type Documento,
  coloresEfectivos, type PortafolioCompartido, type Alerta, type Respaldo, alertasResumen, partesNegocio, SIN_RESP,
} from '@mdexa/core';
import { leerCapacidad } from './estado/capacidad';
import { crearAlmacenamientoWeb } from './almacenamiento/web';
import { crearAlmacenamientoMemoria } from './almacenamiento/memoria';
import { crearAlmacenamientoEscritorio, localEscritorio } from './almacenamiento/escritorio';
import { localWeb } from './almacenamiento/local';
import { Sesion, type Interaccion } from './estado/sesion';
import { EditorPortafolio, INACTIVIDAD_SUELTA, esMasNuevo } from './estado/editorPortafolio';
import { StorePortafolios, type CarpetaElegida, type OrigenVista } from './estado/portafolio';
import { NovedadesPortafolio } from './estado/novedadesPortafolio';
import { entradaSelector, guardarOrigen, leerOrigen } from './estado/selector';
import { SelectorProyecto } from './componentes/SelectorProyecto';
import { crearAlmacenPortafolios } from './almacenamiento/portafolios-crear';
import { BarraPortafolio, DialogoNombrePortafolio, VacioPortafolio } from './componentes/portafolio/BarraPortafolio';
import { TableroProyectos, type OrdenProyectos } from './componentes/portafolio/TableroProyectos';
import { DialogoProyecto, type TextosProyecto } from './componentes/portafolio/DialogoProyecto';
import { useUI, type Vista } from './estado/ui';
import { t as tr, tx, useIdioma } from './estado/idioma';
import { regional } from './original/piezas';
import { Banner } from './componentes/Banner';
import { Flotante } from './componentes/Flotante';
import { BarraFiltros } from './componentes/BarraFiltros';
import { Cabecera } from './componentes/Cabecera';
import { FormActividad, type Preset } from './componentes/FormActividad';
import { FormMeta } from './componentes/FormMeta';
import { PanelNegocios } from './componentes/PanelNegocios';
import { TarjetaMeta } from './componentes/TarjetaMeta';
import { Calendario } from './vistas/Calendario';
import { Carga } from './vistas/Carga';
import { Gantt } from './vistas/Gantt';
import { IconoBloque, Lista } from './vistas/Lista';
import { Mias } from './vistas/Mias';
import { BarraMasiva } from './componentes/BarraMasiva';
import { DialogoHitos } from './componentes/DialogoHitos';
import { DialogoAvisos } from './componentes/DialogoAvisos';
import { FormHito } from './componentes/FormHito';
import { DialogoExportar } from './componentes/DialogoExportar';
import { DialogoImportar } from './componentes/DialogoImportar';
import { MenuMasivo, type CambioMasivo, type TipoMasivo } from './componentes/MenuMasivo';
import { BarraPresentacion } from './componentes/BarraPresentacion';
import { DialogoAbrir } from './componentes/DialogoAbrir';
import { DialogoAtajos } from './componentes/DialogoAtajos';
import { DialogoIcs } from './componentes/DialogoIcs';
import { DialogoUsuario } from './componentes/DialogoUsuario';
import { DialogoInactividad } from './componentes/DialogoInactividad';
import { DialogoImagenes } from './componentes/DialogoImagenes';
import { DialogoEtiquetasAdmin } from './componentes/DialogoEtiquetasAdmin';
import { DialogoNegocios } from './componentes/DialogoNegocios';
import { DialogoSprint } from './componentes/DialogoSprint';
import { DialogoManual } from './componentes/DialogoManual';
import { DialogoBitacora } from './componentes/DialogoBitacora';
import { DialogoSemanal } from './componentes/DialogoSemanal';
import { ProveedorProyectos } from './estado/proyectos';
import { DialogoReporte, descargar } from './componentes/DialogoReporte';
import { DialogoEjecutivo, htmlEjecutivo, mdEjecutivo } from './componentes/DialogoEjecutivo';
import { PanelAvance } from './componentes/portafolio/PanelAvance';
import { DialogoDestinoProyecto, DialogoExportarPortafolio, DialogoFueraDeCarpeta, DialogoImportarPortafolio } from './componentes/portafolio/DialogosCompartir';
import { DialogoNotas } from './componentes/DialogoNotas';
import { DialogoNovedades } from './componentes/DialogoNovedades';
import { DialogoRespaldos } from './componentes/DialogoRespaldos';
import { PopEtiquetas } from './componentes/PopEtiquetas';
import { PopSubtareas } from './componentes/PopSubtareas';
import type { Acciones, Seleccion } from './vistas/acciones';
import { Tablero } from './vistas/Tablero';

const AUTO_REFRESCO = 15e3;
const leerUsuario = () => { try { return localStorage.getItem('mdexa.usuario') || ''; } catch { return ''; } };

export function App() {
  useIdioma(); // al cambiar de idioma se vuelve a pintar toda la app
  const [toast, setToast] = useState('');
  const [pideUsuario, setPideUsuario] = useState<{ resolver(n: string | null): void } | null>(null);
  const t = useRef<ReturnType<typeof setTimeout>>();
  const { sesion, portafolio, editor, novPf } = useMemo(() => {
    const api = window.mdexaEscritorio, local = api ? localEscritorio(api) : localWeb();
    const ui: Interaccion = {
      confirmar: async m => window.confirm(m),
      avisar: m => { setToast(m); clearTimeout(t.current); t.current = setTimeout(() => setToast(''), 3500); },
      pedirUsuario: () => new Promise<string | null>(resolver => setPideUsuario({ resolver })),
    };
    const guardarUsuario = (u: string) => { try { localStorage.setItem('mdexa.usuario', u); } catch { /* sin almacenamiento local */ } };
    const sesion = new Sesion({ almacen: api ? crearAlmacenamientoEscritorio(api) : 'showOpenFilePicker' in window ? crearAlmacenamientoWeb(local) : crearAlmacenamientoMemoria(), local, usuario: leerUsuario(), guardarUsuario, ui });
    const almP = crearAlmacenPortafolios(local), portafolio = new StorePortafolios(almP);
    // el nombre que se pide al editar desde el Portafolio también queda en la cabecera
    const editor = new EditorPortafolio({ almacen: almP, store: portafolio, ui, local, usuario: leerUsuario, guardarUsuario: u => { guardarUsuario(u); void sesion.cambiarUsuario(u); } });
    // lo «visto» de cada proyecto es el mismo registro por archivo que usa su Sesion; si lo cambia el Portafolio, la Sesion lo relee
    const novPf = new NovedadesPortafolio(local, ref => void editor.releerVisto(ref));
    return { sesion, portafolio, editor, novPf };
  }, []);
  const e = useSyncExternalStore(sesion.subscribe, sesion.getSnapshot);
  const pf = useSyncExternalStore(portafolio.subscribe, portafolio.getSnapshot);
  const ep = useSyncExternalStore(editor.subscribe, editor.getSnapshot);
  const nv = useSyncExternalStore(novPf.subscribe, novPf.getSnapshot);
  /** Portafolio abierto: varios proyectos juntos (documento combinado, que se edita proyecto por proyecto); `resumen` = pestaña «Resumen» */
  const [enP, setEnP] = useState(false);
  const [resumen, setResumen] = useState(true);
  const [dlgPf, setDlgPf] = useState<'nuevo' | 'renombrar' | null>(null);
  /** Selector de proyecto o portafolio del título: el botón al que está anclado (null = cerrado), los recientes y de qué portafolio abriste el proyecto actual */
  const [selAncla, setSelAncla] = useState<HTMLElement | null>(null);
  const [recSel, setRecSel] = useState<RecienteSel[]>([]);
  const [leyendoSel, setLeyendoSel] = useState(false);
  const [origenPf, setOrigenPf] = useState<OrigenGuardado | null>(leerOrigen);
  const [ordenPf, setOrdenPf] = useState<OrdenProyectos>(() => { try { const v = localStorage.getItem('mdexa.portafolioOrden'); return v === 'nombre' || v === 'avance' ? v : 'atraso'; } catch { return 'atraso'; } });
  /** Colores de los proyectos del Portafolio abierto: el mismo en etiquetas, tarjetas, panel, selector y reportes */
  const pfActivo = pf.portafolios.find(x => x.id === pf.activoId);
  /** Lo que se ve: los colores que sugiere el equipo (portafolio compartido) y, encima, los propios */
  const coloresElegidos = useMemo(() => (pfActivo?.coloresEquipo ? coloresEfectivos(pfActivo.coloresEquipo, pfActivo.colores) : pfActivo?.colores), [pfActivo?.coloresEquipo, pfActivo?.colores]);
  const coloresPf = useMemo(() => (enP ? coloresDeFusion(ep.fusion, coloresElegidos) : null), [enP, ep.fusion, coloresElegidos]);
  const docSesion = e.doc;
  const doc = enP ? ep.fusion.doc : docSesion;
  const modo = enP ? 'lectura' : e.modo;
  const editando = enP ? pf.disponible : modo === 'edicion';
  const ed = editando ? (enP ? editor : sesion) : undefined;
  const enPRef = useRef(false); enPRef.current = enP;
  /** Los proyectos con el documento más fresco (el de la sesión si lo tienes tomado) para las tarjetas del Resumen */
  const proyectosPf = useMemo(() => pf.proyectos.map(p => { const d = p.doc && editor.docDe(p.ref); return d && d !== p.doc ? { ...p, doc: d } : p; }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pf.proyectos, ep]);
  /** Favoritas del Portafolio: se guardan por proyecto y id original, con la clave de la vista normal de cada archivo */
  const llavesFavs = useMemo(() => new Map(pf.proyectos.filter(p => p.doc).map(p => [p.ref, claveFavoritas(p.archivo, p.doc!.meta.proyecto)] as const)), [pf.proyectos]);
  const ui0 = useUI(enP ? `portafolio|${pf.activoId}` : e.nombre, enP ? '' : doc?.meta.proyecto ?? '', enP ? { fusion: ep.fusion, llaves: llavesFavs } : undefined);
  // «Agrupar por proyecto» sólo existe en el Portafolio
  const ui = { ...ui0, agrupar: !enP && ui0.agrupar === 'proyecto' ? 'negocio' as const : ui0.agrupar };
  const vistaAct = enP && resumen ? '' : ui.vista;
  const verVista = (v: Vista) => { ui.setVista(v); setResumen(false); };
  const [irAlAbrir, setIrAlAbrir] = useState<number | null>(null);
  const [dlg, setDlg] = useState<'novedades' | 'respaldos' | 'bitacora' | 'reporte' | 'semanal' | 'importar' | 'exportar' | 'renombrar' | 'etqadmin' | 'sprint' | 'ics' | 'atajos' | 'manual' | 'hitos' | 'avisos' | 'abrir' | 'ejecutivo' | null>(null);
  /** «Abrir»: con archivos recientes (navegador) abre su lista; si no, va directo al selector del sistema */
  const abrirArchivo = () => { if (sesion.almacen.recientes) setDlg('abrir'); else void sesion.abrir(); };
  /** Avisos que había sin ver al abrir el tablón (para marcarlos «Nuevo» aunque ya se den por vistos) */
  const [avisosNuevos, setAvisosNuevos] = useState<ReadonlySet<string>>(new Set());
  /** En el Portafolio, los diálogos de UNA actividad trabajan sobre su proyecto: `clave` es el proyecto ('' en la vista normal) e `id` el de ese proyecto */
  type Ref = { clave: string; id: number };
  const [bitAct, setBitAct] = useState<Ref | null>(null);
  const [seleccion, setSeleccion] = useState<Set<number>>(new Set());
  const ultimoSel = useRef<number | null>(null);
  const [masivo, setMasivo] = useState<{ tipo: TipoMasivo; ancla: HTMLElement } | null>(null);
  const [etqMasivo, setEtqMasivo] = useState<HTMLElement | null>(null);
  const cerrarMenu = useCallback(() => setMasivo(null), []);
  const [notasRef, setNotasRef] = useState<Ref | null>(null);
  const [imgId, setImgId] = useState<Ref | null>(null);
  const [subs, setSubs] = useState<(Ref & { ancla: HTMLElement }) | null>(null);
  const [etq, setEtq] = useState<(Ref & { ancla: HTMLElement }) | null>(null);
  const [form, setForm] = useState<{ clave: string; id: number | null; preset?: Preset } | null>(null);
  const [elegirProy, setElegirProy] = useState<Preset | null>(null);
  /** Portafolio: acciones que operan sobre un proyecto (importar, renombrar negocio, etiquetas, mover) piden primero cuál; `proyAdm` es el elegido */
  const [pideProy, setPideProy] = useState<{ tipo: 'importar' | 'renombrar' | 'etqadmin' | 'hito' | 'respaldos' | 'copia' | 'sprint'; neg?: string } | { tipo: 'mover'; ids: number[] } | null>(null);
  const [proyAdm, setProyAdm] = useState('');
  const [formMeta, setFormMeta] = useState<'editar' | 'nuevo' | null>(null);
  /** Portafolio: formulario de meta de un proyecto (ref) y el de proyecto nuevo (con la carpeta donde se crea; null = elegir al guardar) */
  const [metaPf, setMetaPf] = useState<string | null>(null);
  const [nuevoPf, setNuevoPf] = useState<{ carpeta: string | null } | 'destino' | null>(null);
  /** Portafolio: respaldos y nuevo sprint de UN proyecto (ref) */
  const [respPf, setRespPf] = useState<{ ref: string; sesion: Sesion } | null>(null);
  const [sprintPf, setSprintPf] = useState<string | null>(null);
  const [dlgCompartir, setDlgCompartir] = useState<'importar' | 'exportar' | null>(null);
  const [fueraPf, setFueraPf] = useState<{ fuera: string[]; carpeta: CarpetaElegida } | null>(null);
  const [pres, setPres] = useState(false);
  const [presZoom, setPresZoom] = useState(() => { try { return Math.min(2, Math.max(1, parseFloat(localStorage.getItem('mdexa.presZoom') || '') || 1.3)); } catch { return 1.3; } });
  const presNeg = useRef<string[] | null>(null), presFs = useRef(false);
  const [, setReloj] = useState(0);
  const [formHito, setFormHito] = useState<{ clave: string; id: number | null } | null>(null);
  // Personalización: en el escritorio, mdexa-config.js y logo.png junto al .md abierto; en la web, junto a la app
  const [marca, setMarca] = useState<{ nombre: string; logo?: string }>(() => ({ nombre: NOMBRE_APP }));
  const nombreBase = useRef(NOMBRE_APP);
  useEffect(() => {
    const api = window.mdexaEscritorio;
    if (!api || !e.nombre) return;
    let vigente = true;
    void api.marca().then(m => {
      if (!vigente) return;
      ponerNombreApp((m.config && nombreEnConfig(m.config)) || nombreBase.current);
      setMarca({ nombre: NOMBRE_APP, logo: m.logo ?? undefined });
    }).catch(() => {});
    return () => { vigente = false; };
  }, [e.nombre]);
  const nombrePf = pf.portafolios.find(x => x.id === pf.activoId)?.nombre || tr('Portafolio');
  const tituloDoc = enP ? nombrePf : doc?.meta.proyecto;
  useEffect(() => { document.title = (tituloDoc ? tituloDoc + ' · ' : '') + marca.nombre; }, [tituloDoc, marca.nombre]);
  const abiertoSel = useMemo(() => (e.nombre ? { archivo: e.nombre, proyecto: docSesion?.meta.proyecto ?? '' } : null), [e.nombre, docSesion?.meta.proyecto]);
  /** El árbol sólo se arma si se ve (panel abierto) o hay migas que validar; el resto del tiempo no cuesta nada */
  const arbolSel = useMemo(() => (selAncla || origenPf ? construirSelector(entradaSelector({ pf, store: portafolio, editor, usuario: e.usuario, ahora: Date.now(), recientes: recSel, abierto: abiertoSel, docAbierto: docSesion, enPortafolio: enP, origen: origenPf })) : null),
    // el documento y el editor sólo importan mientras el panel está abierto (candados de los proyectos)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pf, enP, abiertoSel, origenPf, recSel, e.usuario, selAncla, selAncla ? ep : null, selAncla ? docSesion : null]);
  const [renNeg, setRenNeg] = useState<string | undefined>(undefined);
  /** Negocio elegido con un clic en el panel: se mantiene marcado hasta que te desplaces tú (null = sigue el desplazamiento) */
  const [negElegido, setNegElegido] = useState<string | null>(null);
  /** Negocio que se está viendo al desplazarte (como el original) */
  const [negVisto, setNegVisto] = useState('');
  const hoy = fechaISO(new Date());
  /** Novedades: en el Portafolio, las de todos los proyectos (cada uno contra su última visita) sobre el documento combinado */
  useEffect(() => {
    if (!enP) return;
    void novPf.actualizar(proyectosPf.filter(p => p.doc).map(p => ({ ref: p.ref, archivo: p.archivo, doc: p.doc! })), e.usuario);
  }, [enP, proyectosPf, e.usuario, novPf]);
  const comb = useMemo(() => (enP ? combinarNovedades(nv.proyectos.map(x => ({ clave: x.ref, nov: x.nov, vistoFecha: x.vistoFecha })), ep.fusion) : null), [enP, nv, ep.fusion]);
  const novedades = comb ? comb.nov : e.novedades;
  const vistoFecha = comb ? [...comb.vistoPorClave.values()].filter(Boolean).sort()[0] ?? '' : e.vistoFecha;
  /** El documento de los reportes y exportaciones: en el Portafolio lleva el nombre del portafolio */
  const docRep = useMemo(() => (enP && doc ? { ...doc, meta: { ...doc.meta, proyecto: nombrePf } } : doc), [enP, doc, nombrePf]);
  const archivoRep = enP ? tr('{n} {n|proyecto|proyectos}', { n: pf.proyectos.filter(p => p.doc).length }) : e.nombre;

  useEffect(() => { void sesion.iniciar(); }, [sesion]);

  // En lectura, el archivo se vuelve a leer solo cada 15 s
  useEffect(() => {
    const id = setInterval(() => { if (!enPRef.current && !document.hidden && sesion.getSnapshot().modo === 'lectura') void sesion.refrescar({ silencioso: true }); }, AUTO_REFRESCO);
    return () => clearInterval(id);
  }, [sesion]);

  // Al cerrar la pestaña se intenta soltar el archivo; Ctrl/Cmd+Z deshace; Escape cierra paneles
  useEffect(() => {
    const salir = () => { void sesion.cerrarVisita(); if (!sesion.getSnapshot().copiaLocal) void sesion.soltar(); void editor.soltarTodos(); };
    // Copia local: lo que no se ha descargado se perdería al cerrar (queda la copia del navegador, pero no el archivo compartido)
    const antes = (ev: BeforeUnloadEvent) => { const x = sesion.getSnapshot(); if (x.copiaLocal && x.sinDescargar) { ev.preventDefault(); ev.returnValue = ''; } };
    const tecla = (ev: KeyboardEvent) => {
      if (!(ev.ctrlKey || ev.metaKey) || ev.altKey) return;
      const k = ev.key.toLowerCase();
      if ((k !== 'z' && k !== 'y') || (ev.target as HTMLElement).closest('input, textarea, select') || document.querySelector('dialog[open]')) return;
      ev.preventDefault();
      const q = enPRef.current ? editor : sesion;
      if (k === 'y' || ev.shiftKey) q.rehacer(); else q.deshacer();
    };
    // Escritorio: al cerrar la ventana el proceso principal espera a que se suelten los candados (pagehide ya no alcanza a terminar sus lecturas y escrituras)
    window.mdexaEscritorio?.alCerrar?.(async () => { await sesion.cerrarVisita(); if (!sesion.getSnapshot().copiaLocal) await sesion.soltar(); await editor.soltarTodos(); });
    window.addEventListener('pagehide', salir); window.addEventListener('keydown', tecla); window.addEventListener('beforeunload', antes);
    return () => { window.removeEventListener('pagehide', salir); window.removeEventListener('beforeunload', antes); window.removeEventListener('keydown', tecla); };
  }, [sesion, editor]);

  const porNegocio = ui.agrupar === 'negocio';
  const lista = useMemo(() => (doc ? filtrar(doc, ui.filtros, ui.orden, {
    hoy, conNovedades: new Set(Object.keys(novedades.porId).map(Number)), ignorarResp: ui.vista === 'mias',
  }) : []), [doc, ui.filtros, ui.orden, hoy, novedades, ui.vista]);
  const bloques = useMemo<Bloque[]>(() => {
    if (!doc) return [];
    const favL = lista.filter(a => ui.favs.has(a.id)), resto = lista.filter(a => !ui.favs.has(a.id));
    if (!ui.agrupar) return [{ g: null, titulo: '', items: [...favL, ...resto] }];
    return [...(favL.length ? [{ g: '__fav', titulo: tr('Mis favoritas'), items: favL }] : []), ...armarBloques(resto, ui.agrupar, doc.actividades, doc.hitos)];
  }, [doc, lista, ui.agrupar, ui.favs]);
  const stats = useMemo(() => (doc ? statsNegocios(doc, lista, hoy) : []), [doc, lista, hoy]);
  const analisis = useMemo(() => (doc ? analizarMeta(doc, hoy) : null), [doc, hoy]);
  const personas = useMemo(() => unicos([e.usuario, ...(doc?.actividades.map(a => a.responsable) ?? [])]), [doc, e.usuario]);
  const nBacklog = doc ? doc.actividades.filter(a => EST(a) === 'Backlog').length : 0;

  const filtraPanel = !porNegocio || ['mias', 'cal', 'carga'].includes(ui.vista);
  const activoPanel = filtraPanel ? (ui.filtros.neg.length === 1 ? ui.filtros.neg[0] : '') : negElegido ?? negVisto;
  const elegirNegocio = (g: string) => {
    if (filtraPanel) { ui.setFiltros({ neg: g && g !== '__fav' ? [g] : [] }); return; }
    if (!g) { document.getElementById('gantt')?.scrollTo({ top: 0, behavior: 'smooth' }); window.scrollTo({ top: 0, behavior: 'smooth' }); setNegElegido(null); return; }
    ui.abrirGrupo(g);
    setNegElegido(g);
    setTimeout(() => {
      const q = CSS.escape(g), gc = document.getElementById('gantt');
      const el = ui.vista === 'gantt' ? gc?.querySelector<HTMLElement>(`.g-grupo[data-g="${q}"]`) : ui.vista === 'kanban' ? document.querySelector<HTMLElement>(`#kanban .k-carril[data-g="${q}"]`) : document.querySelector<HTMLElement>(`tr.grupo[data-g="${q}"]`);
      if (!el) return;
      if (ui.vista === 'gantt' && gc) {
        const r = gc.getBoundingClientRect();
        gc.scrollTo({ top: el.offsetTop, behavior: 'smooth' });
        if (r.top < 0 || r.top > innerHeight * .5) window.scrollTo({ top: r.top + scrollY - 12, behavior: 'smooth' });
      } else window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 8, behavior: 'smooth' });
    }, 30);
  };
  /* Marca en el panel el negocio que se ve mientras te desplazas (si no elegiste uno con un clic: eso se mantiene hasta que te desplaces) */
  useEffect(() => {
    const quitaElegido = (ev: Event) => { if (!(ev.target as Element | null)?.closest?.('#lateral')) setNegElegido(null); };
    const ev = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;
    ev.forEach(n => window.addEventListener(n, quitaElegido, { passive: true }));
    return () => ev.forEach(n => window.removeEventListener(n, quitaElegido));
  }, []);
  useEffect(() => {
    if (!doc || filtraPanel) return;
    let raf = 0;
    const actualizar = () => {
      raf = 0;
      const lat = document.getElementById('lateral'); if (!lat || lat.hidden) return;
      let actual = '';
      if (ui.vista === 'gantt') {
        const gc = document.getElementById('gantt');
        if (gc) { const lim = gc.getBoundingClientRect().top + (gc.querySelector<HTMLElement>('.g-cab')?.offsetHeight || 0) + 6; for (const r of gc.querySelectorAll<HTMLElement>('.g-grupo')) { if (r.getBoundingClientRect().top <= lim) actual = r.dataset.g ?? ''; else break; } }
      } else {
        const lim = innerWidth <= 900 ? lat.offsetHeight + 16 : 60;
        for (const tr of document.querySelectorAll<HTMLElement>(ui.vista === 'kanban' ? '#kanban .k-carril[data-g]:not([data-g=""])' : '#tabla tr.grupo')) { if (tr.getBoundingClientRect().top <= lim) actual = tr.dataset.g ?? ''; else break; }
      }
      setNegVisto(actual);
    };
    const pide = () => { if (!raf) raf = requestAnimationFrame(actualizar); };
    document.addEventListener('scroll', pide, { passive: true, capture: true });
    window.addEventListener('resize', pide);
    pide();
    return () => { document.removeEventListener('scroll', pide, true); window.removeEventListener('resize', pide); if (raf) cancelAnimationFrame(raf); };
  }, [doc, filtraPanel, ui.vista, bloques]);

  /* ---------- una actividad o un hito: en el Portafolio se trabajan sobre su proyecto, con sus ids originales ---------- */
  const resolver = (id: number): Ref | null => { if (!enP) return { clave: '', id }; const o = ep.fusion.origen.get(id); return o ? { clave: o.clave, id: o.id } : null; };
  const docDe = (clave: string): Documento | null => (enP ? editor.docDe(clave) : docSesion);
  const idVista = (r: Ref): number => (enP ? [...ep.fusion.origen].find(([, v]) => v.clave === r.clave && v.id === r.id)?.[0] ?? r.id : r.id);
  const editarEn = (clave: string, fn: (d: Documento) => Documento): Promise<boolean> | undefined => { if (enP) return editor.editarEn(clave, fn); sesion.editar(fn); return undefined; };
  const sinTomarEn = (clave: string, fn: (d: Documento) => Documento, que: Parameters<Sesion['editarSinTomar']>[1]) => (enP ? editor.editarSinTomar(clave, fn, que!) : sesion.editarSinTomar(fn, que));
  const editar = (fn: (d: Documento) => Documento) => { if (enP) editor.editar(fn); else sesion.editar(fn); };
  const escrituraNormal = estadoEscritura({ hayArchivo: !!doc, masNuevo: e.masNuevo, modo, puedeEscribir: e.puedeEscribir, candado: doc?.candado ?? null, usuario: e.usuario, versionTxt: doc?.meta.versionTxt, copiaLocal: e.copiaLocal });
  /** Quién puede escribir notas, subtareas… en el proyecto (en el Portafolio, cada uno el suyo) */
  const escrituraDe = (clave: string) => {
    if (!enP) return escrituraNormal;
    const d = docDe(clave);
    return estadoEscritura({ hayArchivo: !!d, masNuevo: esMasNuevo(d), modo: editor.tomado(clave) ? 'edicion' : 'lectura', puedeEscribir: pf.disponible, candado: d?.candado ?? null, usuario: e.usuario, versionTxt: d?.meta.versionTxt });
  };
  const nombreNegocioPf = (clave: string, n: string) => { const nom = ep.fusion.nombres.get(clave) ?? ''; return n === nom ? '' : n.startsWith(nom + SEPARADOR_PORTAFOLIO) ? n.slice(nom.length + SEPARADOR_PORTAFOLIO.length) : n; };
  const abrirForm = (id: number | null, preset: Preset = {}) => {
    if (!editando) return;
    if (enP) {
      if (id) {
        const r = resolver(id); if (!r) return;
        const c = docDe(r.clave)?.candado;
        if (!editor.tomado(r.clave) && c && c.usuario !== e.usuario && candadoVigente(c)) { sesion.avisar(tr('«{p}» lo está editando {u}: no puedes cambiar sus actividades por ahora.', { p: ep.fusion.nombres.get(r.clave) ?? '', u: c.usuario })); return; }
        setForm({ clave: r.clave, id: r.id });
      } else setElegirProy(preset);
      return;
    }
    const unico = ui.filtros.neg.length === 1 ? ui.filtros.neg[0] : '';
    setForm({ clave: '', id, preset: id ? undefined : { negocio: unico && unico !== SIN_NEGOCIO ? unico : '', ...preset } });
  };
  /** Portafolio: «Nueva actividad» ya con el proyecto elegido (el negocio filtrado, si es de ese proyecto, queda puesto) */
  const nuevaEnProyecto = (clave: string, preset: Preset) => {
    const unico = ui.filtros.neg.length === 1 ? ui.filtros.neg[0]! : '';
    const nom = ep.fusion.nombres.get(clave) ?? '', negocio = unico && unico !== SIN_NEGOCIO && (unico === nom || unico.startsWith(nom + SEPARADOR_PORTAFOLIO)) ? nombreNegocioPf(clave, unico) : '';
    setForm({ clave, id: null, preset: { negocio, ...preset } });
  };
  /** Abre «Nueva actividad» ya llena con los datos de otra; nada se crea hasta guardar */
  const duplicarEn = (clave: string, id: number) => {
    const d = docDe(clave), a = d?.actividades.find(x => x.id === id);
    if (!a || !d || !editando) return;
    setForm({ clave, id: null, preset: { copia: { ...datosCopia(d, a), de: a.id, negocioOrigen: a.negocio, nombreOrigen: a.actividad } } });
  };
  const duplicar = (id: number) => { const r = resolver(id); if (r) duplicarEn(r.clave, r.id); };
  const eliminarEn = (clave: string, id: number) => {
    const a = docDe(clave)?.actividades.find(x => x.id === id);
    if (!a || !window.confirm(tr('¿Eliminar "{a}"?\n\nSi ya no se va a hacer, considera marcarla como "Cancelado" para que quede en el reporte.', { a: a.actividad.split('\n')[0] }))) return;
    editarEn(clave, d => ({ ...d, actividades: d.actividades.filter(x => x.id !== id), notas: d.notas.filter(n => n.act !== id) }));
    setForm(null);
  };
  const eliminar = (id: number) => { const r = resolver(id); if (r) eliminarEn(r.clave, r.id); };
  const escritura = escrituraNormal;
  /** Nombre del archivo .md de un proyecto (en la vista normal, el abierto): de él sale la carpeta de imágenes */
  const archivoDe = (clave: string): string => (enP ? pf.proyectos.find(p => p.ref === clave)?.archivo ?? clave : e.nombre);

  // Selección múltiple (sólo con el archivo tomado); se limpia al soltar y se poda si las actividades desaparecen
  useEffect(() => { if (!editando) { setSeleccion(s => (s.size ? new Set() : s)); setEtqMasivo(null); setMasivo(null); } }, [editando]);
  useEffect(() => { if (doc) setSeleccion(s => { const ids = new Set(doc.actividades.map(a => a.id)), n = new Set([...s].filter(i => ids.has(i))); return n.size === s.size ? s : n; }); }, [doc]);
  useEffect(() => {
    const esc = (ev: KeyboardEvent) => { if (ev.key === 'Escape' && !document.querySelector('dialog[open]')) setSeleccion(s => (s.size ? new Set() : s)); };
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc);
  }, []);
  // el orden en que se ven las filas (agrupadas), no el de la lista sin agrupar: de ahí sale el rango de Mayús+clic
  const ordenVisible = useMemo(() => ordenDeBloques(bloques), [bloques]);
  const sel: Seleccion | undefined = editando ? {
    ids: seleccion,
    alternar: (id, marcar, mayus) => {
      setSeleccion(s => {
        const n = new Set(s), ids = mayus && ultimoSel.current != null ? rangoSeleccion(ordenVisible, ultimoSel.current, id) : [id];
        ids.forEach(i => (marcar ? n.add(i) : n.delete(i))); return n;
      });
      ultimoSel.current = id;
    },
    grupo: ids => setSeleccion(s => { const n = new Set(s), todas = ids.every(i => s.has(i)); ids.forEach(i => (todas ? n.delete(i) : n.add(i))); return n; }),
  } : undefined;
  const hitosVista = doc ? hitosVisibles(doc.hitos, ui.filtros.neg, ui.filtros.hito) : [];
  const abrirAvisos = () => {
    if (dlg === 'avisos') { setDlg(null); return; }
    setAvisosNuevos(new Set(novedades.avisos.map(firmaAviso)));
    setDlg('avisos'); if (enP) void novPf.marcarAvisosVistos(); else sesion.marcarAvisosVistos();
  };
  // Con el tablón abierto, lo que llega se ve en la lista (marcado «Nuevo») y no queda pendiente en el globo
  useEffect(() => {
    if (dlg !== 'avisos' || !novedades.avisos.length) return;
    setAvisosNuevos(s => new Set([...s, ...novedades.avisos.map(firmaAviso)])); if (enP) void novPf.marcarAvisosVistos(); else sesion.marcarAvisosVistos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dlg, novedades.avisos, sesion]);
  /** Un aviso: en el Portafolio su id es el del documento combinado y se escribe en su proyecto sin tomarlo */
  const resolverAviso = (id: number): Ref => (enP ? ep.fusion.origenAviso.get(id) ?? { clave: '', id } : { clave: '', id });
  const guardarAvisoApp = async (datos: DatosAviso, clave: string) => {
    const c = enP ? clave : '', d0 = docDe(c);
    if (!d0 || (enP && !c)) return false;
    const dato = { ...datos, id: datos.id ? resolverAviso(datos.id).id : undefined };
    const r = guardarAviso(d0, dato, e.usuario);
    if ('error' in r) { window.alert(r.error); return false; }
    const ok = await sinTomarEn(c, d => { const x = guardarAviso(d, dato, e.usuario); return 'doc' in x ? x.doc : d; }, 'el aviso');
    if (ok) sesion.avisar(datos.id ? tr('Aviso guardado') : tr('Aviso agregado'));
    return ok;
  };
  const borrarAvisoApp = (a: Aviso) => {
    const r = resolverAviso(a.id);
    if (!window.confirm(tr('¿Eliminar este aviso de «{c}»?\n\n{t}\n\nSe puede recuperar con Respaldos.', { c: a.categoria, t: a.texto.split('\n')[0]!.slice(0, 120) }))) return;
    void sinTomarEn(r.clave, d => borrarAviso(d, r.id, e.usuario), 'el cambio').then(ok => { if (ok) sesion.avisar(tr('Aviso eliminado')); });
  };
  const marcarAvisoApp = (id: number, hecha: boolean) => { const r = resolverAviso(id); void sinTomarEn(r.clave, d => marcarAviso(d, r.id, hecha, e.usuario), 'el cambio'); };
  const resolverHito = (id: number): Ref | null => { if (!enP) return { clave: '', id }; const o = ep.fusion.origenHito.get(id); return o ? { clave: o.clave, id: o.id } : null; };
  /** Portafolio: un proyecto que tiene otra persona no se puede cambiar (se avisa antes de abrir el formulario) */
  const ocupadoPor = (clave: string): string => {
    if (!enP || editor.tomado(clave)) return '';
    const c = docDe(clave)?.candado; return c && c.usuario !== e.usuario && candadoVigente(c) ? c.usuario : '';
  };
  const avisarOcupado = (clave: string, u: string) => sesion.avisar(tr('«{p}» lo está editando {u}: no puedes cambiar sus hitos por ahora.', { p: ep.fusion.nombres.get(clave) ?? '', u }));
  const abrirHito = (id: number) => {
    if (!editando) { setDlg('hitos'); return; }
    const r = resolverHito(id); if (!r) return;
    const u = ocupadoPor(r.clave); if (u) { avisarOcupado(r.clave, u); return; }
    setFormHito(r);
  };
  /** «Nuevo hito»: en el Portafolio se elige primero el proyecto dueño */
  const nuevoHito = () => { if (enP) setPideProy({ tipo: 'hito' }); else setFormHito({ clave: '', id: null }); };
  const proyectoDeHito = (h: Hito): string => ep.fusion.nombres.get(ep.fusion.origenHito.get(h.id)?.clave ?? '') ?? '';
  /** El hito tal como está en el documento de su proyecto (ids y negocios originales) */
  const hitoReal = (h: Hito) => { const r = resolverHito(h.id), o = r && docDe(r.clave)?.hitos.find(x => x.id === r.id); return r && o ? { r, o } : null; };
  const trasHito = (p: Promise<boolean> | undefined, msg: string) => { void Promise.resolve(p).then(ok => { if (ok !== false) sesion.avisar(msg); }); };
  const cumplirHito = (h: Hito) => {
    const x = hitoReal(h); if (!x) return;
    trasHito(editarEn(x.r.clave, d => { const r = guardarHito(d, { ...(d.hitos.find(y => y.id === x.r.id) ?? x.o), cumplido: hoy }, e.usuario); return 'doc' in r ? r.doc : d; }), tr('Hito cumplido'));
  };
  const borrarHitoApp = (h: Hito) => { const x = hitoReal(h); if (x) trasHito(editarEn(x.r.clave, d => borrarHito(d, x.r.id, e.usuario)), tr('Hito eliminado')); };
  const incluirEnHito = (h: Hito, ids: Set<number>) => {
    const x = hitoReal(h); if (!x) return;
    const reales = new Set([...ids].map(i => resolver(i)).filter((r): r is Ref => !!r && r.clave === x.r.clave).map(r => r.id));
    trasHito(editarEn(x.r.clave, d => { const r = guardarHito(d, d.hitos.find(y => y.id === x.r.id) ?? x.o, e.usuario, reales); return 'doc' in r ? r.doc : d; }), tr('{n} {n|actividad agregada|actividades agregadas} a «{h}»', { n: ids.size - doc!.actividades.filter(a => a.hito === h.id).length, h: h.nombre }));
  };
  const cambiarFechaHito = (id: number, fecha: string) => {
    const h = doc?.hitos.find(x => x.id === id), r = resolverHito(id);
    if (!h || !r || h.fecha === fecha) return;
    editarEn(r.clave, d => moverHito(d, r.id, fecha, e.usuario));
    sesion.avisar(tr('Hito «{n}»: {f}', { n: h.nombre, f: fecha }));
  };
  const lote = (fn: (d: Documento) => Documento, desc: string) => {
    const n = seleccion.size; if (!n) return;
    editar(fn); if (!enP) sesion.avisar(tr('{d} · {n} {n|actividad|actividades}', { d: desc, n }));
  };
  const cambiarEstado = (est: Estado) => {
    const bl = doc ? bloqueadasAlMover(doc, seleccion, est) : [];
    if (bl.length && !window.confirm(`${tr('{n} de las actividades elegidas {n|depende|dependen} de otras que aún no terminan:', { n: bl.length })}\n\n${bl.slice(0, 8).map(a => tr('• #{id} {nom} (espera a {l})', { id: a.id, nom: nomCorto(a), l: pendientesAlMover(doc!.actividades, a, est).map(d => '#' + d.id).join(', ') })).join('\n')}${bl.length > 8 ? '\n' + tr('… y {n} más', { n: bl.length - 8 }) : ''}\n\n${tr('¿Pasarlas a {e} de todos modos?', { e: tr(est) })}`)) return;
    lote(d => loteEstado(d, seleccion, est), tr('Estado: {e}', { e: tr(est) }));
  };
  const masivas = {
    etiquetas: (el: HTMLElement) => { setMasivo(null); setEtqMasivo(x => (x ? null : el)); },
    menu: (tipo: TipoMasivo, ancla: HTMLElement) => { setEtqMasivo(null); setMasivo(m => (m?.tipo === tipo ? null : { tipo, ancla })); },
    favoritas: () => { ui.alternarFavs([...seleccion]); const n = seleccion.size; sesion.avisar(tr([...seleccion].every(i => ui.favs.has(i)) ? 'Quitadas de tus favoritas · {n} {n|actividad|actividades}' : 'Agregadas a tus favoritas · {n} {n|actividad|actividades}', { n })); },
    eliminar: () => {
      if (!doc || !seleccion.size) return;
      const l = doc.actividades.filter(a => seleccion.has(a.id)), nn = doc.notas.filter(n => seleccion.has(n.act)).length;
      if (!window.confirm(`${nn ? tr('¿Eliminar {n} {n|actividad|actividades} y {m} {m|nota|notas}?', { n: l.length, m: nn }) : tr('¿Eliminar {n} {n|actividad|actividades}?', { n: l.length })}\n\n${l.slice(0, 8).map(a => '• ' + a.actividad.split('\n')[0]).join('\n')}${l.length > 8 ? '\n' + tr('… y {n} más', { n: l.length - 8 }) : ''}\n\n${tr('Si te equivocas, puedes recuperarlas con Deshacer (Ctrl+Z) o desde Respaldos.')}`)) return;
      const k = l.length; editar(d => loteEliminar(d, seleccion)); setSeleccion(new Set()); if (!enP) sesion.avisar(tr('{n} {n|actividad eliminada|actividades eliminadas}', { n: k }));
    },
    mover: enP ? () => moverActs([...seleccion]) : undefined,
    todas: () => setSeleccion(s => new Set([...s, ...ordenVisible])),
    limpiar: () => setSeleccion(new Set()),
  };
  const aplicarMasivo = (c: CambioMasivo) => {
    setMasivo(null);
    if (c.tipo === 'duplicar') {
      if (!doc) return;
      const r = loteDuplicar(doc, seleccion, c.opciones), k = r.nuevas.length;
      editar(d => loteDuplicar(d, seleccion, c.opciones).doc);
      (c.opciones.negocios ?? []).forEach(n => ui.abrirGrupo(n));
      if (enP) setSeleccion(new Set()); else { setSeleccion(new Set(r.nuevas)); sesion.avisar(tr('{n} {n|copia creada|copias creadas}', { n: k })); }
    } else if (c.tipo === 'estado') cambiarEstado(c.valor);
    else if (c.tipo === 'tamano') lote(d => loteTamano(d, seleccion, c.valor), c.valor ? tr('Tamaño: {v}', { v: tr(c.valor) }) : tr('Sin tamaño'));
    else if (c.tipo === 'prioridad') lote(d => lotePrioridad(d, seleccion, c.valor), c.valor ? tr('Prioridad: {v}', { v: tr(c.valor) }) : tr('Sin prioridad'));
    else if (c.tipo === 'responsable') lote(d => loteResponsable(d, seleccion, c.valor), c.valor ? tr('Responsable: {v}', { v: c.valor }) : tr('Sin responsable'));
    else if (c.tipo === 'negocio') { lote(d => loteNegocio(d, seleccion, c.valor), tr('Negocio: {v}', { v: c.valor })); ui.abrirGrupo(c.valor); }
    else lote(d => loteFechas(d, seleccion, c.cambio), c.cambio.op === 'mover' ? tr('Fechas movidas {d} días', { d: (c.cambio.dias > 0 ? '+' : '') + c.cambio.dias }) : c.cambio.op === 'quitar' ? tr('Fechas quitadas') : c.cambio.op === 'ini' ? tr('Inicio: {f}', { f: c.cambio.fecha }) : tr('Fin: {f}', { f: c.cambio.fecha }));
  };
  const importar = async (filas: FilaImp[], mapa: Mapa) => {
    const clave = enP ? proyAdm : '';
    if (!docDe(clave) || !filas.some(f => f.accion !== 'omitir')) return;
    setDlg(null);
    let r = { nuevas: 0, actualizadas: 0 };
    if (enP) {
      // el proyecto se toma solo; antes de cargar se guarda una copia, como en la vista normal
      if (!(await editor.tomar(clave))) return;
      await editor.respaldar(clave, 'Antes de importar');
      await editor.editarEn(clave, d => { const x = aplicarImportacion(d, filas, mapa); r = x; return x.doc; });
    } else {
      if (modo !== 'edicion') { await sesion.tomar(); if (sesion.getSnapshot().modo !== 'edicion') return; }
      await sesion.respaldar('Antes de importar');
      sesion.editar(d => { const x = aplicarImportacion(d, filas, mapa); r = x; return x.doc; });
    }
    sesion.avisar(tr('Importación lista: {n} {n|actividad nueva|actividades nuevas}', { n: r.nuevas }) + (r.actualizadas ? tr(', {n} {n|actualizada|actualizadas}', { n: r.actualizadas }) : ''));
  };
  /** Los documentos reales de todos los proyectos (ids originales) para exportar */
  const docsReales = () => new Map(pf.proyectos.map(p => [p.ref, editor.docDe(p.ref)] as const).filter((x): x is [string, Documento] => !!x[1]));
  const slug = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const exportar = (que: 'todas' | 'filtradas', conNotas: boolean) => {
    if (!docRep) return;
    const l = que === 'filtradas' ? lista : docRep.actividades, nombre = `${slug(docRep.meta.proyecto || e.nombre.replace(/\.md$/i, '')) || 'actividades'}-${hoy}.csv`;
    const csv = enP ? exportarCsvPortafolio(ep.fusion, docsReales(), l, conNotas, hoy) : exportarCsv(docRep, l, conNotas, hoy);
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setDlg(null); sesion.avisar(tr('{n} {n|actividad exportada|actividades exportadas}', { n: l.length }));
  };

  /* ---------- modo presentación ---------- */
  const negociosPres = ['', ...unicos((doc?.actividades ?? []).map(negocioDe)).sort((a, b) => (a === SIN_NEGOCIO ? 1 : b === SIN_NEGOCIO ? -1 : a.localeCompare(b, 'es')))];
  /** Portafolio: en la presentación se pasa de PROYECTO (no de negocio) en las vistas combinadas; el Resumen no se filtra */
  const proyectosPres = enP ? ['', ...[...ep.fusion.nombres.values()].sort((a, b) => a.localeCompare(b, 'es'))] : [];
  const negociosDeProyecto = (nombre: string) => unicos((doc?.actividades ?? []).filter(a => partesNegocio(a.negocio).proyecto === nombre).map(negocioDe));
  const proyectoPresActual = () => { const ps = new Set(ui.filtros.neg.map(n => partesNegocio(n).proyecto)); return ps.size === 1 ? [...ps][0]! : ''; };
  const entrarPres = () => {
    if (!doc) { sesion.avisar(tr('Abre primero un archivo .md')); return; }
    if (pres) return;
    presNeg.current = [...ui.filtros.neg]; presFs.current = !!document.fullscreenElement;
    if (ui.vista === 'mias') ui.setVista('kanban');
    setSeleccion(new Set()); setPres(true);
    if (!presFs.current) void document.documentElement.requestFullscreen?.().catch(() => {});
    sesion.avisar(tr('Modo presentación · ← → para pasar de negocio · Esc para salir'));
  };
  const salirPres = () => {
    if (!pres) return;
    setPres(false);
    if (document.fullscreenElement && !presFs.current) void document.exitFullscreen?.().catch(() => {});
    presFs.current = false;
    if (presNeg.current) { ui.setFiltros({ neg: presNeg.current }); presNeg.current = null; }
  };
  const pasarNegocio = (d: number) => {
    if (enP) {
      if (resumen) { sesion.avisar(tr('Pasar de proyecto sólo está en las vistas combinadas: elige una vista en la barra.')); return; }
      const i = Math.max(0, proyectosPres.indexOf(proyectoPresActual())), sig = proyectosPres[(i + d + proyectosPres.length) % proyectosPres.length]!;
      ui.setFiltros({ neg: sig ? negociosDeProyecto(sig) : [] }); window.scrollTo(0, 0); return;
    }
    const act = ui.filtros.neg.length === 1 ? ui.filtros.neg[0] : '', i = Math.max(0, negociosPres.indexOf(act)), sig = negociosPres[(i + d + negociosPres.length) % negociosPres.length];
    ui.setFiltros({ neg: sig ? [sig] : [] }); window.scrollTo(0, 0);
  };
  const zoomPres = (d: number) => {
    const z = Math.round(Math.min(2, Math.max(1, presZoom + d)) * 10) / 10;
    setPresZoom(z); try { localStorage.setItem('mdexa.presZoom', String(z)); } catch { /* sin almacenamiento local */ }
    sesion.avisar(tr('Tamaño {p}%', { p: Math.round(z * 100) }));
  };
  useEffect(() => {
    document.body.classList.toggle('presentando', pres);
    document.documentElement.style.setProperty('--pres-zoom', String(presZoom));
    if (!pres) return;
    const id = setInterval(() => setReloj(x => x + 1), 30e3);
    const fs = () => { if (!document.fullscreenElement) salirPres(); };
    document.addEventListener('fullscreenchange', fs);
    return () => { clearInterval(id); document.removeEventListener('fullscreenchange', fs); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pres, presZoom]);

  /* ---------- atajos de teclado ---------- */
  useEffect(() => {
    const VT = ['lista', 'gantt', 'kanban', 'cal', 'mias', 'carga'] as const;
    const tecla = (ev: KeyboardEvent) => {
      if (ev.isComposing) return;
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') { ev.preventDefault(); if (editando) { if (enP) editor.guardarAhora(); else sesion.guardarAhora(); sesion.avisar(tr('Guardado')); } return; }
      // Ctrl/Cmd+K: cambiar de proyecto o portafolio (también escribiendo en un campo, como una paleta)
      if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && ev.key.toLowerCase() === 'k') {
        ev.preventDefault();
        if (document.querySelector('dialog[open]') || pres) return;
        const cab = document.querySelector<HTMLElement>('header .sel-btn'), flot = document.querySelector<HTMLElement>('#flotante .flot-btn');
        const visible = !!cab && cab.getBoundingClientRect().bottom > 0;
        const ancla = (visible ? cab : flot ?? cab);
        if (ancla) alternarSelector(ancla);
        return;
      }
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const t = ev.target as HTMLElement;
      if (t.closest?.('input, textarea, select, [contenteditable="true"]')) {
        if (ev.key === 'Escape' && t.closest('.buscar') && ui.filtros.texto) { ui.setFiltros({ texto: '' }); (t as HTMLInputElement).blur(); }
        return;
      }
      const hayDialogo = !!document.querySelector('dialog[open]');
      if (ev.key === '?') { ev.preventDefault(); if (dlg === 'atajos') setDlg(null); else if (!hayDialogo) setDlg('atajos'); return; }
      if (pres && !hayDialogo) {
        if (ev.key === 'ArrowRight') { ev.preventDefault(); pasarNegocio(1); return; }
        if (ev.key === 'ArrowLeft') { ev.preventDefault(); pasarNegocio(-1); return; }
        if (ev.key === 'Escape') { ev.preventDefault(); salirPres(); return; }
        if (ev.key === '+' || ev.key === '=') { ev.preventDefault(); zoomPres(0.1); return; }
        if (ev.key === '-') { ev.preventDefault(); zoomPres(-0.1); return; }
      }
      if (hayDialogo || subs || etq || document.querySelector('.ms-pop, .sel-pop')) return;
      const k = ev.key.toLowerCase();
      if (ev.key === '/') { ev.preventDefault(); const i = document.querySelector<HTMLInputElement>('.filtros .buscar input'); i?.focus(); i?.select(); }
      else if (k === 'f') { ev.preventDefault(); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); else void document.documentElement.requestFullscreen?.().catch(() => {}); }
      else if (k === 'p') { ev.preventDefault(); if (pres) salirPres(); else entrarPres(); }
      else if (k === 'n') { ev.preventDefault(); if (enP) { if (editando && !pres) abrirForm(null); return; } if (!doc) sesion.avisar(tr('Abre primero un archivo .md')); else if (!editando) sesion.avisar(tr('Toma el archivo para agregar actividades')); else abrirForm(null); }
      else if (ev.key === '0' && enP) { ev.preventDefault(); setResumen(true); }
      else if (/^[1-6]$/.test(ev.key) && doc) { ev.preventDefault(); verVista(VT[+ev.key - 1]!); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  /** Portafolio: abre una acción de administración sobre UN proyecto (primero se elige cuál) */
  const pedirProyecto = (tipo: 'importar' | 'renombrar' | 'etqadmin' | 'respaldos' | 'copia' | 'sprint', neg?: string) => {
    if (!pf.disponible) { sesion.avisar(tr('Este navegador no permite escribir archivos. Usa Chrome o Edge.')); return; }
    setPideProy({ tipo, neg });
  };
  const proyectoElegido = (ref: string) => {
    const q = pideProy; setPideProy(null);
    if (!q) return;
    if (q.tipo === 'mover') { void moverA(q.ids, ref); return; }
    if (q.tipo === 'hito') { setFormHito({ clave: ref, id: null }); return; }
    if (q.tipo === 'respaldos') { abrirRespaldosPf(ref); return; }
    if (q.tipo === 'copia') { descargarCopiaPf(ref); return; }
    if (q.tipo === 'sprint') { setSprintPf(ref); return; }
    setProyAdm(ref); setRenNeg(q.neg); setDlg(q.tipo);
  };
  const textosProyecto = (tipo: 'importar' | 'renombrar' | 'etqadmin' | 'mover' | 'hito' | 'respaldos' | 'copia' | 'sprint'): TextosProyecto => ({
    respaldos: { icono: 'capas', titulo: tr('Respaldos'), texto: tr('¿De qué proyecto quieres ver los respaldos? Cada proyecto guarda los suyos en este equipo.'), boton: tr('Continuar') },
    copia: { icono: 'descargar', titulo: tr('Descargar copia .md'), texto: tr('¿De qué proyecto quieres descargar una copia?'), boton: tr('Descargar') },
    sprint: { icono: 'sprint', titulo: tr('Nuevo sprint'), texto: tr('¿De qué proyecto se copian las actividades al sprint? El sprint se crea como un archivo nuevo.'), boton: tr('Continuar') },
    importar: { icono: 'subir', titulo: tr('Importar desde Excel o CSV'), texto: tr('¿A qué proyecto se importan las actividades? Se toma solo ese proyecto al cargarlas.'), boton: tr('Continuar') },
    renombrar: { icono: 'tienda', titulo: tr('Administrar negocios'), texto: tr('¿En qué proyecto está el negocio? Sólo cambia ese proyecto.'), boton: tr('Continuar') },
    etqadmin: { icono: 'etiqueta', titulo: tr('Administrar etiquetas'), texto: tr('¿De qué proyecto son las etiquetas? Cada proyecto tiene las suyas.'), boton: tr('Continuar') },
    hito: { icono: 'bandera', titulo: tr('Nuevo hito'), texto: tr('¿En qué proyecto va el hito? Un hito es de un solo proyecto; se toma solo ese proyecto al guardarlo.'), boton: tr('Continuar') },
    mover: { icono: 'portafolio', titulo: tr('Mover a proyecto…'), texto: tr('¿A qué proyecto se pasan? Se toman los dos proyectos.'), boton: tr('Continuar') },
  })[tipo];
  /** El proyecto sobre el que trabajan Importar, Administrar negocios y Administrar etiquetas ('' = el abierto en la vista normal) */
  const cAdm = enP ? proyAdm : '';
  const pref = (n: string) => (enP ? (n ? (ep.fusion.nombres.get(cAdm) ?? '') + SEPARADOR_PORTAFOLIO + n : ep.fusion.nombres.get(cAdm) ?? '') : n || SIN_NEGOCIO);
  const abrirRenombrar = (g?: string) => {
    if (!doc) return;
    if (enP) { pedirProyecto('renombrar'); return; }
    if (!editando) { sesion.avisar(tr('Toma el archivo para administrar negocios')); return; }
    setRenNeg(g); setDlg('renombrar');
  };
  const renombrarNeg = (viejo: string, nuevo: string) => {
    const d0 = docDe(cAdm)!, r = renombrarNegocio(d0, viejo, nuevo);
    if (r.doc === d0) return;
    const inf = infoRenombrarNegocio(d0, viejo, nuevo);
    if (inf.existente && !window.confirm(tr('El negocio «{e}» ya existe. ¿Juntar «{v}» con él?', { e: inf.existente, v: viejo || SIN_NEGOCIO }))) return;
    editarEn(cAdm, d => renombrarNegocio(d, viejo, nuevo).doc);
    const vg = enP ? pref(viejo) : viejo || SIN_NEGOCIO, nuevoVg = enP ? pref(r.nombre) : r.nombre;
    if (ui.filtros.neg.includes(vg)) ui.setFiltros({ neg: ui.filtros.neg.map(x => (x === vg ? nuevoVg : x)) });
    ui.abrirGrupo(nuevoVg);
    sesion.avisar(tr('{a} → {b} · {n} {n|actividad|actividades}', { a: viejo || SIN_NEGOCIO, b: r.nombre, n: r.n }));
  };
  const colorearNeg = (negocio: string, color: ColorEtiqueta | null) => editarEn(cAdm, d => conColorNegocio(d, negocio, color));
  const renombrarEtq = (viejo: string, nuevo: string) => {
    const d0 = docDe(cAdm)!, r = renombrarEtiqueta(d0, viejo, nuevo);
    if (r.doc === d0) return;
    if (r.existente && !window.confirm(tr('La etiqueta «{e}» ya existe. ¿Juntar «{v}» con ella?', { e: r.existente, v: viejo }))) return;
    editarEn(cAdm, d => renombrarEtiqueta(d, viejo, nuevo).doc);
    const k = ui.filtros.etq.find(x => normaliza(x) === normaliza(viejo)); if (k) ui.setFiltros({ etq: ui.filtros.etq.map(x => (x === k ? r.nombre : x)) });
    sesion.avisar(tr('«{a}» → «{b}» · {n} {n|actividad|actividades}', { a: viejo, b: r.nombre, n: r.n }));
  };
  const borrarEtq = (t: string) => {
    const n = docDe(cAdm)!.actividades.filter(a => a.etiquetas.some(x => normaliza(x) === normaliza(t))).length;
    if (!window.confirm(tr('¿Quitar la etiqueta «{t}» de {n} {n|actividad|actividades}?\n\nSe puede deshacer con Ctrl+Z.', { t, n }))) return;
    editarEn(cAdm, d => borrarEtiqueta(d, t));
    ui.setFiltros({ etq: ui.filtros.etq.filter(x => normaliza(x) !== normaliza(t)) });
    sesion.avisar(tr('Etiqueta «{t}» borrada', { t }));
  };
  /** Portafolio: pasa actividades (ids del documento combinado) a otro proyecto; antes explica qué cambia y pide confirmar */
  const moverActs = (ids: number[]) => {
    if (!enP || !ids.length) return;
    if (!pf.disponible) { sesion.avisar(tr('Este navegador no permite escribir archivos. Usa Chrome o Edge.')); return; }
    setPideProy({ tipo: 'mover', ids });
  };
  const moverA = async (ids: number[], destino: string) => {
    const porOrigen = new Map<string, number[]>();
    for (const id of ids) { const o = ep.fusion.origen.get(id); if (o && o.clave !== destino) porOrigen.set(o.clave, [...(porOrigen.get(o.clave) ?? []), o.id]); }
    const n = [...porOrigen.values()].reduce((x, l) => x + l.length, 0), nomD = ep.fusion.nombres.get(destino) ?? '';
    if (!n) { sesion.avisar(tr('Esas actividades ya están en «{p}».', { p: nomD })); return; }
    if (!window.confirm(`${tr('¿Mover {n} {n|actividad|actividades} a «{p}»?', { n, p: nomD })}\n\n${tr('Se toman los dos proyectos y se escribe primero el destino y luego se borra del origen. En el destino reciben un número nuevo y NO llevan sus dependencias ni su hito (son del proyecto de origen); sí llevan etiquetas, subtareas y notas. Las que tienen imágenes no se mueven.')}\n\n${tr('Se puede deshacer con Ctrl+Z mientras tengas los dos proyectos tomados.')}`)) return;
    let movidas = 0, sinDeps = 0, sinHito = 0, rech = 0;
    for (const [origen, lista] of porOrigen) {
      const r = await editor.moverActividades(origen, lista, destino);
      movidas += r.movidas; sinDeps += r.sinDependencias; sinHito += r.sinHito; rech += r.rechazadas.length;
      if (!r.ok) break;
    }
    if (movidas) {
      sesion.avisar(tr('{n} {n|actividad movida|actividades movidas} a «{p}»', { n: movidas, p: nomD }) + (sinDeps || sinHito ? tr(' · {n} {n|perdió|perdieron} dependencias o hito' , { n: Math.max(sinDeps, sinHito) }) : '') + (rech ? tr(' · {n} {n|no se movió|no se movieron} (tienen imágenes)', { n: rech }) : ''));
      setSeleccion(new Set()); setForm(null);
    }
  };
  const crearSprintDe = async (o: OpcionesSprint) => {
    setDlg(null);
    const nuevo = crearSprint(doc!, o, e.usuario, e.nombre);
    const nombre = (o.nombre || 'sprint').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.md';
    if (await sesion.nuevoArchivo(nuevo, nombre, 'Antes de crear el sprint')) {
      // Sin acceso a archivos (copia local) el sprint también se descarga, y sigue marcado como sin descargar, como en el HTML original
      if (sesion.getSnapshot().copiaLocal) bajarMd(sesion.getSnapshot().doc!, nombre);
      sesion.avisar(tr('Sprint creado con {n} {n|actividad|actividades}. Ya estás editando el archivo nuevo.', { n: nuevo.actividades.length }));
    }
  };

  /** Lleva a la actividad en la vista actual (quita filtros o abre su grupo si hace falta) y la resalta */
  const irA = (id: number) => {
    const a = doc?.actividades.find(x => x.id === id);
    if (!a) return;
    if (ui.vista === 'mias' && (a.responsable || '') !== (ui.persona || e.usuario)) ui.setVista('lista');
    if (!lista.some(x => x.id === id)) { ui.limpiarFiltros(); ui.setFiltros({ verBacklog: true }); }
    ui.abrirGrupo(negocioDe(a)); ui.abrirGrupo('__fav');
    if (ui.agrupar) gruposDe(a, ui.agrupar, doc!.actividades, doc!.hitos).forEach(ui.abrirGrupo);
    if (ui.agrupar === 'proyecto') ui.abrirGrupo(claveSubNegocio(a.negocio));
    setTimeout(() => {
      const el = document.querySelector(`#tabla tr[data-id="${id}"], .k-tarjeta[data-id="${id}"], .c-chip[data-id="${id}"], .g-fila[data-id="${id}"]`);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('destello'); setTimeout(() => el.classList.remove('destello'), 2400);
    }, 60);
  };
  /* ---------- Portafolio ---------- */
  /** Al cerrar el Portafolio se sueltan los proyectos que tenías tomados (lo pendiente se termina de escribir antes) */
  const cerrarPortafolio = () => { setEnP(false); void editor.soltarTodos(); };
  const abrirPortafolio = async () => {
    if (enP) { cerrarPortafolio(); return; }
    // el archivo abierto en la vista normal se suelta: dos sesiones sobre el mismo archivo se pisarían
    if (e.modo === 'edicion') await sesion.soltar();
    setEnP(true); setResumen(true);
    void (pf.listo ? portafolio.refrescar() : portafolio.iniciar());
  };
  useEffect(() => { if (!enP) return; return portafolio.iniciarAuto(AUTO_REFRESCO); }, [enP, portafolio]);
  const abrirProyecto = async (ref: string, act?: number, deQue = portafolio.getSnapshot().activoId) => {
    await editor.soltar(ref);   // una sola sesión por archivo: la del Portafolio se cierra antes de abrirlo en la vista normal
    if (await sesion.abrirRef(ref)) {
      // se recuerda de qué portafolio vienes para las migas de la cabecera
      const o: OrigenGuardado = { portafolio: deQue, nombre: portafolio.getSnapshot().portafolios.find(x => x.id === deQue)?.nombre ?? '', ref, archivo: sesion.getSnapshot().nombre };
      guardarOrigen(o); setOrigenPf(o);
      cerrarPortafolio(); if (act) setIrAlAbrir(act);
    }
  };
  /** Abre el Resumen de ESE portafolio (desde el selector o las migas), venga de donde venga */
  const irAPortafolio = async (id: string) => {
    if (!enPRef.current && sesion.getSnapshot().modo === 'edicion') await sesion.soltar();
    setEnP(true); setResumen(true);
    if (!portafolio.getSnapshot().listo) await portafolio.iniciar();
    if (portafolio.getSnapshot().activoId !== id) await portafolio.elegir(id); else void portafolio.refrescar();
  };
  const alternarSelector = (ancla: HTMLElement) => {
    if (selAncla) { setSelAncla(null); return; }
    setSelAncla(ancla);
    void sesion.almacen.recientes?.().then(l => setRecSel(l.map((r, indice) => ({ indice, nombre: r.nombre, proyecto: r.proyecto, actual: r.actual })))).catch(() => {});
    if (!pf.disponible) return;
    setLeyendoSel(true);
    void (async () => {
      if (!portafolio.getSnapshot().listo) await portafolio.iniciar(); else void portafolio.refrescarCambios();
      await portafolio.cargarTodos();
    })().finally(() => setLeyendoSel(false));
  };
  // con migas por validar, se listan los portafolios (una lectura, la de siempre) para saber si el proyecto sigue en ese portafolio
  useEffect(() => { if (origenPf && pf.disponible && !pf.listo) void portafolio.iniciar(); }, [origenPf, pf.disponible, pf.listo, portafolio]);
  useEffect(() => {
    if (irAlAbrir === null || enP || !docSesion) return;
    const id = irAlAbrir; setIrAlAbrir(null); irA(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [irAlAbrir, enP, docSesion]);
  const quitarOrigenPf = (o: OrigenVista) => {
    const n = o.proyectos.length;
    const msg = o.origen.tipo === 'carpeta'
      ? tr('¿Quitar la carpeta «{c}» del portafolio?\n\nSe quitan todos los proyectos de esa carpeta ({n}). Los archivos no se borran.', { c: o.origen.nombre, n })
      : tr('¿Quitar «{c}» del portafolio?\n\nEl archivo no se borra.', { c: o.origen.nombre });
    if (window.confirm(pfActivo?.compartido && o.origen.rutaRel ? msg + '\n\n' + tr('Es un portafolio compartido: se quita para todo el equipo.') : msg)) void portafolio.quitarOrigen(o.origen.id).then(resultadoPf);
  };
  const eliminarPf = () => {
    if (window.confirm(tr('¿Eliminar el portafolio «{n}»?\n\nSólo se borra la lista; los archivos de los proyectos no se tocan.', { n: nombrePf }))) void portafolio.eliminar(pf.activoId);
  };
  /** Un aviso de lo compartido (permiso, fuera de la carpeta, cambios simultáneos) va después del mensaje normal, para que se lea */
  const avisoCompartido = () => { const a = portafolio.tomarAviso(); if (a) window.setTimeout(() => sesion.avisar(a), 50); };
  const agregarArchivosPf = () => { void portafolio.agregarArchivos().then(n => { if (n) { setResumen(true); sesion.avisar(tr('{n} {n|archivo agregado|archivos agregados} al portafolio', { n })); avisoCompartido(); } }); };
  const agregarCarpetaPf = () => { void portafolio.agregarCarpeta().then(ok => { if (ok) { setResumen(true); sesion.avisar(tr('Carpeta agregada al portafolio')); avisoCompartido(); } }); };
  const resultadoPf = (r: Awaited<ReturnType<StorePortafolios['renombrar']>>) => { if (r && !r.ok && r.aviso) sesion.avisar(r.aviso); else if (r?.conflictos?.length) sesion.avisar(r.conflictos.join('\n')); };
  /** Portafolio compartido: publicar en la carpeta del equipo, abrir uno publicado, desvincular */
  const publicarPf = async (opc?: Parameters<StorePortafolios['publicar']>[0]) => {
    const r = await portafolio.publicar(opc);
    if (r.ok) { sesion.avisar(tr('Portafolio publicado en la carpeta compartida: {a}. Quien la elija con «Abrir portafolio compartido» lo verá igual y se mantendrá al día.', { a: r.archivo })); if (r.fuera.length) window.setTimeout(() => sesion.avisar(tr('{n|Este proyecto sigue|Estos proyectos siguen} sólo en tu equipo: {a}', { n: r.fuera.length, a: r.fuera.join(', ') })), 50); return; }
    if (r.cancelado) return;
    if (r.fuera?.length && r.carpeta && !r.aviso) { setFueraPf({ fuera: r.fuera, carpeta: r.carpeta }); return; }
    if (r.aviso) sesion.avisar(r.aviso);
  };
  const abrirCompartidoPf = async () => {
    if (!portafolio.getSnapshot().listo) await portafolio.iniciar();
    const r = await portafolio.abrirCompartido();
    if (r.cancelado) return;
    if (r.ok) {
      await irAPortafolio(portafolio.getSnapshot().activoId);
      sesion.avisar(tr('Portafolio compartido abierto: {n}. No hay que reconectar nada: se actualiza solo.', { n: (r.abiertos ?? []).join(', ') }));
      if (r.aviso) window.setTimeout(() => sesion.avisar(r.aviso!), 50);
    } else if (r.aviso) sesion.avisar(r.aviso);
  };
  const desvincularPf = () => {
    if (window.confirm(tr('¿Desvincular «{n}»?\n\nQueda como portafolio sólo de este equipo, con lo que tiene ahora. La definición compartida y los archivos no se tocan, y ya no recibirás los cambios del equipo.', { n: nombrePf }))) void portafolio.desvincular(pf.activoId).then(() => sesion.avisar(tr('Portafolio desvinculado: ahora es sólo de este equipo')));
  };
  /** Portafolio: editar nombre y meta de UN proyecto (toma el proyecto al guardar). `false` deja el formulario abierto con lo escrito. */
  const cambiarMetaPf = async (ref: string, r: { proyecto: string; inicio: string; fin: string }): Promise<boolean> => {
    const antes = ep.fusion.nombres.get(ref) ?? '';
    const ok = await editor.editarMeta(ref, d => conMeta(d, r, e.usuario));
    if (!ok) return false;
    const despues = r.proyecto.trim() || archivoDe(ref).replace(/\.md$/i, '');
    if (antes && despues !== antes) {   // los filtros por negocio llevan el nombre del proyecto: se siguen
      const mapa = (x: string) => (x === antes ? despues : x.startsWith(antes + SEPARADOR_PORTAFOLIO) ? despues + x.slice(antes.length) : x);
      if (ui.filtros.neg.some(x => mapa(x) !== x)) ui.setFiltros({ neg: ui.filtros.neg.map(mapa) });
    }
    sesion.avisar(tr('Meta de «{p}» actualizada', { p: despues }));
    return true;
  };
  /** Portafolio: «Nuevo proyecto». Con una sola carpeta se crea ahí; con varias se pregunta; sin carpetas se elige al guardar. */
  const nuevoProyectoPf = () => {
    if (!pf.disponible) { sesion.avisar(tr('Este navegador no permite escribir archivos. Usa Chrome o Edge.')); return; }
    const carpetas = pf.origenes.filter(o => o.origen.tipo === 'carpeta' && o.estado === 'ok');
    setNuevoPf(carpetas.length > 1 ? 'destino' : { carpeta: carpetas[0]?.origen.id ?? null });
  };
  const crearProyectoPf = async (r: { proyecto: string; inicio: string; fin: string }, carpeta: string | null): Promise<boolean> => {
    const res = await portafolio.crearProyecto(documentoNuevo(r), carpeta);
    if (res.ok) { setResumen(true); sesion.avisar(tr('Proyecto «{p}» creado en {a}. Queda libre para quien lo tome.', { p: r.proyecto || res.archivo || '', a: res.archivo ?? '' })); return true; }
    if (res.aviso) sesion.avisar(res.aviso);
    return false;
  };
  const exportarPf = async (conRutas: boolean) => {
    const r = await portafolio.exportar(conRutas);
    if (r) { descargar(r.archivo, r.texto, 'application/json'); sesion.avisar(tr('Portafolio exportado: {a}', { a: r.archivo })); }
  };
  const importarPf = async (c: PortafolioCompartido, modo: Parameters<StorePortafolios['importar']>[1]) => {
    if (!portafolio.getSnapshot().listo) await portafolio.iniciar();
    const p = await portafolio.importar(c, modo);
    if (!p) return;
    await irAPortafolio(p.id);
    sesion.avisar(tr('Portafolio «{n}» importado. Elige en este equipo el archivo o la carpeta de cada origen.', { n: p.nombre }));
  };
  const reconectarPf = async (id: string) => {
    const r = await portafolio.reconectar(id);
    if (r.aviso) sesion.avisar(r.aviso); else if (r.ok) sesion.avisar(tr('Origen reconectado'));
  };
  /* Alertas del Resumen: reglas puras del core (hoy inyectado); cada una lleva a la vista con el filtro puesto */
  const [alertasAbiertas, setAlertasAbiertas] = useState(() => { try { return localStorage.getItem('mdexa.portafolioAlertas') !== '0'; } catch { return true; } });
  const alertasPf = useMemo(() => (enP ? alertasResumen({
    proyectos: pf.proyectos.filter(p => p.doc).map(p => ({ ref: p.ref, nombre: ep.fusion.nombres.get(p.ref) ?? p.nombre, doc: editor.docDe(p.ref) })),
    actividades: ep.fusion.doc.actividades, hoy, ahora: Date.now(), capacidad: leerCapacidad(),
  }) : []),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [enP, pf.proyectos, ep.fusion, hoy]);
  const [avanceAbierto, setAvanceAbierto] = useState(() => { try { return localStorage.getItem('mdexa.portafolioAvance') === '1'; } catch { return false; } });
  const cambiarAvanceAbierto = (v: boolean) => { setAvanceAbierto(v); try { localStorage.setItem('mdexa.portafolioAvance', v ? '1' : '0'); } catch { /* sin almacenamiento local */ } };
  const cambiarAlertasAbiertas = (v: boolean) => { setAlertasAbiertas(v); try { localStorage.setItem('mdexa.portafolioAlertas', v ? '1' : '0'); } catch { /* sin almacenamiento local */ } };
  const irAlerta = (a: Alerta) => {
    if (a.tipo === 'hito') { setDlg('hitos'); return; }
    const negocios = [...new Set(ep.fusion.doc.actividades.filter(x => partesNegocio(x.negocio).proyecto === a.proyecto).map(negocioDe))];
    setResumen(false); ui.limpiarFiltros();
    if (a.tipo === 'sobrecarga') { ui.setVista('carga'); ui.setFiltros({ resp: [a.persona ?? ''] }); return; }
    ui.setVista('lista'); ui.setFiltros({ neg: negocios, verBacklog: true, ...(a.tipo === 'sinResponsable' ? { resp: [SIN_RESP] } : {}) });
  };
  /** Portafolio: respaldos de UN proyecto (la lista es la misma, por archivo, de la vista normal) */
  const abrirRespaldosPf = (ref: string) => { void editor.sesionPara(ref).then(async s => { if (s && s.getSnapshot().modo === 'lectura') await s.refrescar({ silencioso: true }); if (s) setRespPf({ ref, sesion: s }); else sesion.avisar(tr('No se pudo abrir el proyecto: no se encuentra o falta el permiso.')); }); };
  /** Archivar o desarchivar un proyecto del portafolio (sólo en este equipo). Uno que tienes tomado hay que soltarlo antes. */
  const archivarPf = (ref: string, si: boolean) => {
    const nom = ep.fusion.nombres.get(ref) ?? pf.archivados.find(p => p.ref === ref)?.nombre ?? pf.proyectos.find(p => p.ref === ref)?.nombre ?? archivoDe(ref);
    if (si && ep.tomados.has(ref)) { sesion.avisar(tr('«{p}» lo tienes tomado: suéltalo antes de archivarlo.', { p: nom })); return; }
    void portafolio.archivar(ref, si).then(() => sesion.avisar(si ? tr('«{p}» archivado: ya no cuenta en el Resumen, las vistas, las alertas ni los reportes. Lo encuentras en «Archivados».', { p: nom }) : tr('«{p}» desarchivado: vuelve con su color y todo lo suyo.', { p: nom })));
  };
  /** Reporte ejecutivo del Portafolio. Lo archivado no cuenta salvo que se pida (o que «Mostrar archivados» esté activo). */
  const ejecutivoDe = (incluirArchivados: boolean) => {
    const todos = [...pf.proyectos, ...pf.archivados.filter(a => !pf.proyectos.some(p => p.ref === a.ref))].filter(p => p.doc);
    const arch = (ref: string) => portafolio.esArchivado(ref);
    const entradas = todos.filter(p => incluirArchivados || !arch(p.ref)).map(p => ({ ref: p.ref, nombre: p.nombre, doc: editor.docDe(p.ref) ?? p.doc!, archivado: arch(p.ref) }));
    return reporteEjecutivo(entradas, { titulo: nombrePf, hoy, ahora: Date.now(), colores: coloresElegidos, capacidad: leerCapacidad(), excluidos: todos.filter(p => !incluirArchivados && arch(p.ref)).map(p => p.nombre) });
  };
  const archivoEjecutivo = () => { const r = ejecutivoDe(pf.verArchivados); return { titulo: tr('Reporte ejecutivo'), md: mdEjecutivo(r), html: htmlEjecutivo(r) }; };
  const descargarCopiaPf = (ref: string) => {
    const d = editor.docDe(ref); if (!d) return;
    bajarMd({ ...d, candado: null }, archivoDe(ref));
    sesion.avisar(tr('Copia de «{p}» descargada', { p: ep.fusion.nombres.get(ref) ?? archivoDe(ref) }));
  };
  /** Portafolio: nuevo sprint a partir de UN proyecto: se crea como archivo nuevo con la capa de almacenamiento y entra al portafolio */
  const crearSprintPf = async (ref: string, o: OpcionesSprint) => {
    setSprintPf(null);
    const d = editor.docDe(ref); if (!d) return;
    const nuevo = crearSprint(d, o, e.usuario, archivoDe(ref));
    const carpeta = ref.includes('/') ? ref.split('/')[0]! : null, nomCarpeta = carpeta ? pf.origenes.find(x => x.origen.id === carpeta)?.origen.nombre ?? '' : '';
    if (!window.confirm(carpeta
      ? tr('Se crea un archivo nuevo para el sprint «{n}» ({a} {a|actividad|actividades}) en la carpeta «{c}» y se agrega al portafolio. El proyecto de origen no cambia. ¿Continuar?', { n: o.nombre, a: nuevo.actividades.length, c: nomCarpeta })
      : tr('Se crea un archivo nuevo para el sprint «{n}» ({a} {a|actividad|actividades}) donde elijas y se agrega al portafolio. El proyecto de origen no cambia. ¿Continuar?', { n: o.nombre, a: nuevo.actividades.length }))) return;
    await editor.sesionPara(ref); await editor.respaldar(ref, 'Antes de crear el sprint');
    const r = await portafolio.crearProyecto(nuevo, carpeta);
    if (r.ok) { setResumen(true); sesion.avisar(tr('Sprint «{n}» creado con {a} {a|actividad|actividades} en {f}', { n: o.nombre, a: nuevo.actividades.length, f: r.archivo ?? '' })); }
    else if (r.aviso) sesion.avisar(r.aviso);
  };
  const cambiarOrdenPf = (o: OrdenProyectos) => { setOrdenPf(o); try { localStorage.setItem('mdexa.portafolioOrden', o); } catch { /* sin almacenamiento local */ } };
  const acc: Acciones = {
    notas: id => { const r = resolver(id); if (r) abrirNotas(r); },
    imgs: id => { const r = resolver(id); if (r) { setSubs(null); setEtq(null); setImgId(r); } },
    subs: (id, ancla) => { const r = resolver(id); if (!r) return; setEtq(null); setSubs(s => (s && s.id === r.id && s.clave === r.clave ? null : { ...r, ancla })); },
    etq: (id, ancla) => {
      if (!editando) { sesion.avisar(tr('Toma el archivo para editar las etiquetas')); return; }
      const r = resolver(id); if (!r) return;
      setSubs(null); setEtq(s => (s && s.id === r.id && s.clave === r.clave ? null : { ...r, ancla }));
    },
    ir: irA,
  };
  const abrirNotas = (r: Ref) => { setSubs(null); setEtq(null); setNotasRef(r); };
  const agregarNotaA = async (r: Ref, texto: string) => {
    const ok = await sinTomarEn(r.clave, d => agregarNota(d, r.id, e.usuario || 'Sin nombre', texto), 'la nota');
    if (ok) {
      const ms = [...new Set(mencionesEn(texto, personasConocidas(docDe(r.clave)!, e.usuario)).map(m => m.nombre))].filter(p => p !== e.usuario);
      sesion.avisar(ms.length ? tr('Nota agregada · {l} {n|la verá|la verán} en sus Novedades', { l: ms.join(', '), n: ms.length }) : tr('Nota agregada'));
    }
    return ok;
  };
  const borrarNota = async (r: Ref, n: Nota) => {
    if (window.confirm(tr('¿Eliminar tu nota?')) && (await sinTomarEn(r.clave, d => quitarNota(d, n), 'el cambio'))) sesion.avisar(tr('Nota eliminada'));
  };
  const cambiarSubs = (r: Ref, fn: (l: Subtarea[]) => Subtarea[], aviso?: string) =>
    sinTomarEn(r.clave, d => ({ ...d, actividades: d.actividades.map(a => (a.id === r.id ? conSubtareas(a, fn(subtareasDe(a).map(x => ({ ...x })))) : a)) }), 'la subtarea')
      .then(ok => { if (ok && aviso) sesion.avisar(aviso); return ok; });
  const terminarDesdeSubs = async (r: Ref) => {
    const d0 = docDe(r.clave), a = d0?.actividades.find(x => x.id === r.id);
    if (!a || !d0) return;
    const pend = pendientesAlMover(d0.actividades, a, 'Terminado');
    if (pend.length && !window.confirm(tr('"{a}" depende de:\n\n{l}\n\nAún no terminan. ¿Pasarla a Terminado de todos modos?', { a: nomCorto(a), l: pend.map(d => `• #${d.id} ${nomCorto(d)} (${tr(d.estado)})`).join('\n') }))) return;
    if (await sinTomarEn(r.clave, d => ({ ...d, actividades: d.actividades.map(x => (x.id === r.id ? conEstado(x, 'Terminado') : x)) }), 'el cambio')) { sesion.avisar(tr('#{id} marcada como Terminado', { id: r.id })); setSubs(null); }
  };

  /** Descarga el .md (en la copia local, además, ya no quedan cambios sin descargar) */
  const bajarMd = (d: Documento, nombre: string) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([toMD(d)], { type: 'text/markdown' })); a.download = nombre || 'actividades.md'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const descargarCopia = (d: Documento, nombre: string) => { bajarMd(d, nombre); sesion.marcarDescargado(); };
  const msgVacio = !e.nombre ? tr('Abre un .md.') : doc?.actividades.length ? tr('Nada coincide con los filtros.')
    : editando ? tr('Aún no hay actividades. Usa "Nueva actividad".') : tr('Aún no hay actividades. Toma el archivo para agregar.');
  const novIds = novedades.porId;
  
  const banner = <Banner hayArchivo={!!doc} modo={modo} masNuevo={e.masNuevo} versionArchivo={doc?.meta.versionTxt || String(doc?.meta.version ?? '')} puedeEscribir={e.puedeEscribir} copiaLocal={e.copiaLocal ? { restaurada: e.copiaRestaurada, sinDescargar: e.sinDescargar } : undefined}
        candado={doc?.candado ?? null} usuario={e.usuario} guardado={e.guardado} sueltaEn={enP ? null : e.sueltaEn} puedeDeshacer={e.puedeDeshacer} puedeRehacer={e.puedeRehacer}
        onTomar={() => sesion.tomar()} onSoltar={() => sesion.soltar()} onLiberar={() => sesion.liberar()} onDeshacer={() => sesion.deshacer()} onRehacer={() => sesion.rehacer()} onAbrir={abrirArchivo} onManual={() => setDlg('manual')} pendiente={e.pendiente} onAbrirPendiente={() => void sesion.abrirPendiente()}
        portafolio={enP ? { proyectos: pf.proyectos.filter(p => p.doc).length, hayProyecto: !!docSesion, onVolver: cerrarPortafolio, tomados: ep.tomados.size, minutos: Math.round(INACTIVIDAD_SUELTA / 60e3), onSoltarTodos: () => void editor.soltarTodos(),
          puedeDeshacer: ep.puedeDeshacer, puedeRehacer: ep.puedeRehacer, onDeshacer: () => editor.deshacer(), onRehacer: () => editor.rehacer() } : undefined} />;
  const cabecera = <Cabecera estado={banner}
        logo={marca.logo} titulo={enP ? nombrePf : doc?.meta.proyecto || (e.nombre ? e.nombre.replace(/\.md$/i, '') : tr('Sin proyecto abierto'))} archivo={enP ? tr('{n} {n|proyecto|proyectos}', { n: pf.proyectos.length }) : e.nombre} hayArchivo={!!doc} usuario={e.usuario}
        novedades={novedades.total} menciones={novedades.menciones.length} tema={ui.tema}
        portafolio={{ activo: enP, onClick: () => void abrirPortafolio(), noDisponible: !pf.disponible }}
        selector={{ abierto: !!selAncla, onAbrir: alternarSelector, migas: arbolSel?.migas ? { nombre: arbolSel.migas.nombre, onClick: () => void irAPortafolio(arbolSel.migas!.portafolio) } : undefined }}
        onAbrir={() => { if (enP) cerrarPortafolio(); abrirArchivo(); }} onRefrescar={() => (enP ? portafolio.refrescar() : sesion.refrescar())} onNovedades={() => setDlg(dlg === 'novedades' ? null : 'novedades')} avisos={novedades.avisos.length} avisosMen={novedades.avisosMenciones.length > 0} onAvisos={abrirAvisos} onBitacora={() => { setBitAct(null); setDlg('bitacora'); }} onHitos={() => setDlg('hitos')} onManual={() => setDlg('manual')}
        onReporte={async () => { if (enP) await portafolio.refrescar(); else if (modo === 'lectura') await sesion.refrescar({ silencioso: true }); setDlg('reporte'); }}
        onTema={ui.setTema} onUsuario={() => sesion.cambiarUsuario()}
        extras={enP ? [{ titulo: tr('Reporte ejecutivo'), desc: tr('Una sola hoja para dirección: semáforo por proyecto, hitos, riesgos y carga'), onClick: () => setDlg('ejecutivo') }, { titulo: tr('Respaldos'), desc: tr('Ver o restaurar versiones anteriores de un proyecto'), onClick: () => pedirProyecto('respaldos') }, { titulo: tr('Descargar copia .md'), desc: tr('Guarda la versión actual de un proyecto en tu computadora'), onClick: () => pedirProyecto('copia') }, { titulo: tr('Nuevo sprint'), desc: tr('Copia actividades elegidas de un proyecto a un archivo nuevo'), onClick: () => pedirProyecto('sprint') }, { titulo: tr('Nuevo proyecto'), desc: tr('Crea un archivo .md nuevo y lo suma al portafolio'), onClick: nuevoProyectoPf }, { titulo: tr('Importar portafolio'), desc: tr('Abre un portafolio que te compartieron'), onClick: () => setDlgCompartir('importar') }, { titulo: tr('Exportar portafolio'), desc: tr('Un archivo pequeño para compartir este portafolio'), onClick: () => setDlgCompartir('exportar') }, ...(portafolio.puedeCompartir ? [{ titulo: tr('Abrir portafolio compartido…'), desc: tr('Abre el portafolio que tu equipo mantiene en su carpeta compartida'), onClick: () => void abrirCompartidoPf() }, ...(pfActivo?.compartido ? [{ titulo: tr('Desvincular portafolio compartido'), desc: tr('Lo deja sólo en este equipo, tal como está ahora'), onClick: desvincularPf }] : [{ titulo: tr('Publicar en carpeta compartida…'), desc: tr('Comparte este portafolio con el equipo sin pasar archivos'), onClick: () => void publicarPf() }])] : []), { titulo: tr('Importar desde Excel o CSV'), desc: tr('Carga actividades en el proyecto que elijas'), onClick: () => pedirProyecto('importar') }, { titulo: tr('Exportar a CSV'), desc: tr('Las actividades de todos los proyectos en un archivo para Excel'), onClick: () => setDlg('exportar') }, { titulo: tr('Reporte semanal'), desc: tr('Resumen de la semana de todos los proyectos'), onClick: () => setDlg('semanal') }, { titulo: tr('Exportar al calendario (.ics)'), desc: tr('Fechas fin de todos los proyectos para Outlook, Google o Apple'), onClick: () => setDlg('ics') }, { titulo: tr('Administrar negocios'), desc: tr('Nombre y color de los negocios de un proyecto'), onClick: () => abrirRenombrar() }, { titulo: tr('Administrar etiquetas'), desc: tr('Renombrar, recolorear o borrar etiquetas de un proyecto'), onClick: () => pedirProyecto('etqadmin') }, { titulo: tr('Atajos de teclado'), desc: tr('Tecla ? en cualquier momento'), onClick: () => setDlg('atajos') }] : [{ titulo: tr('Nuevo .md'), desc: tr('Archivo vacío para un proyecto nuevo'), onClick: () => setFormMeta('nuevo') }, ...(doc ? [{ titulo: tr('Nuevo sprint'), desc: tr('Copia actividades elegidas a un archivo nuevo'), onClick: () => setDlg('sprint') }, { titulo: tr('Importar desde Excel o CSV'), desc: tr('Carga actividades de un archivo o pegadas de Excel'), onClick: () => setDlg('importar') }, { titulo: tr('Exportar a CSV'), desc: tr('Las actividades en un archivo para Excel'), onClick: () => setDlg('exportar') }, { titulo: tr('Reporte semanal'), desc: tr('Resumen de la semana listo para un correo'), onClick: () => setDlg('semanal') }, { titulo: tr('Administrar negocios'), desc: tr('Nombre y color de los negocios'), onClick: () => abrirRenombrar() }, { titulo: tr('Administrar etiquetas'), desc: tr('Renombrar, recolorear o borrar etiquetas'), onClick: () => setDlg('etqadmin') } ] : []), { titulo: tr('Atajos de teclado'), desc: tr('Tecla ? en cualquier momento'), onClick: () => setDlg('atajos') }, ...(doc ? [{ titulo: tr('Exportar al calendario (.ics)'), desc: tr('Fechas fin para Outlook, Google o Apple'), onClick: () => setDlg('ics') }, { titulo: tr('Respaldos'), desc: tr('Ver o restaurar versiones anteriores'), onClick: () => setDlg('respaldos') }, { titulo: tr('Descargar copia .md'), desc: tr('Guarda la versión actual en tu computadora'), onClick: () => descargarCopia(doc, e.nombre) }] : [])]} />;

  return (
    <ProveedorProyectos value={coloresPf}>
    <div className="wrap">
      {pres && doc && analisis && <BarraPresentacion proyecto={enP ? nombrePf : doc.meta.proyecto || e.nombre.replace(/\.md$/i, '')} pct={analisis.pctAv} ritmo={analisis.ritmo?.txt} vencidas={analisis.vencidas} vista={ui.vista}
        onVista={v => { if (enP) setResumen(false); ui.setVista(v); }}
        resumen={enP ? { activo: resumen, onResumen: () => setResumen(true) } : undefined}
        etiquetaNeg={enP ? { anterior: tr('Proyecto anterior (←)'), siguiente: tr('Proyecto siguiente (→)'), pista: tr('Pasar de proyecto sólo está en las vistas combinadas: elige una vista en la barra.') } : undefined}
        fecha={(() => { const f = new Date().toLocaleDateString(regional(), { weekday: 'long', day: 'numeric', month: 'long' }); return f.charAt(0).toUpperCase() + f.slice(1) + ' · ' + new Date().toLocaleTimeString(regional(), { hour: '2-digit', minute: '2-digit' }); })()}
        negocio={enP ? (proyectoPresActual() ? tr('{a} · {i} de {n}', { a: proyectoPresActual(), i: proyectosPres.indexOf(proyectoPresActual()), n: proyectosPres.length - 1 }) : tr('Todos los proyectos')) : ui.filtros.neg.length > 1 ? tr('{n} negocios', { n: ui.filtros.neg.length }) : ui.filtros.neg.length === 1 ? tr('{a} · {i} de {n}', { a: ui.filtros.neg[0], i: negociosPres.indexOf(ui.filtros.neg[0]), n: negociosPres.length - 1 }) : tr('Todos los negocios')}
        onNegocio={pasarNegocio} onZoom={zoomPres} onSalir={salirPres} />}
      {cabecera}
      {selAncla && arbolSel && <SelectorProyecto arbol={arbolSel} elegidos={id => { const x = pf.portafolios.find(y => y.id === id); return x?.coloresEquipo ? coloresEfectivos(x.coloresEquipo, x.colores) : x?.colores; }} ancla={selAncla} cargando={pf.cargando || leyendoSel} disponible={pf.disponible} onCerrar={() => setSelAncla(null)}
        onPortafolio={id => void irAPortafolio(id)} onProyecto={(pid, ref) => void abrirProyecto(ref, undefined, pid)}
        onReciente={i => { if (enP) cerrarPortafolio(); void sesion.abrirReciente(i); }} onNuevo={() => setDlgPf('nuevo')} onImportar={() => setDlgCompartir('importar')} onAbrirCompartido={portafolio.puedeCompartir ? () => void abrirCompartidoPf() : undefined} onAbrir={() => { if (enP) cerrarPortafolio(); abrirArchivo(); }} />}
      <Flotante estado={banner.props} cab={cabecera.props} onNueva={editando ? () => abrirForm(null) : undefined} />
      {e.error && <div className="banner otro" role="alert"><span className="b-ico" /><div>{e.error}</div></div>}

      <div className={`layout ${doc && !(enP && (resumen || !pf.proyectos.length)) ? (ui.compacto ? 'compacto' : '') : 'sin-lateral'}`}>
        {doc && !(enP && (resumen || !pf.proyectos.length)) && <PanelNegocios coloresNeg={doc.coloresNeg} onAdministrar={() => abrirRenombrar()} stats={stats} total={doc.actividades.length} compacto={ui.compacto} onCompacto={ui.setCompacto} activo={activoPanel} filtra={filtraPanel}
          onElegir={elegirNegocio} favs={ui.favs.size && ui.vista !== 'mias' ? { n: ui.favs.size, visible: lista.some(a => ui.favs.has(a.id)) } : null} />}
        <main>
          {enP && <BarraPortafolio portafolios={pf.portafolios} activoId={pf.activoId} cargando={pf.cargando} ultimaLectura={pf.ultimaLectura} disponible={pf.disponible}
            onElegir={id => void portafolio.elegir(id)} onNuevo={() => setDlgPf('nuevo')} onRenombrar={() => setDlgPf('renombrar')} onEliminar={eliminarPf}
            onArchivos={agregarArchivosPf} onCarpeta={agregarCarpetaPf} onRefrescar={() => void portafolio.refrescar()}
            onImportar={() => setDlgCompartir('importar')} onExportar={() => setDlgCompartir('exportar')} onNuevoProyecto={nuevoProyectoPf} puedeCrear={pf.disponible}
            puedeCompartir={portafolio.puedeCompartir} info={pfActivo?.compartido ? pf.compartidos[pfActivo.id] ?? { estado: 'ok', soloLectura: false, aviso: '' } : null}
            onPublicar={() => void publicarPf()} onAbrirCompartido={() => void abrirCompartidoPf()} onDesvincular={desvincularPf} onReconfirmarCompartido={() => void portafolio.reconfirmarCompartido(pf.activoId)} />}
          {enP && !pf.proyectos.length && !pf.origenes.length && <div className="card"><VacioPortafolio onAbrirCompartido={portafolio.puedeCompartir ? () => void abrirCompartidoPf() : undefined} disponible={pf.disponible} onArchivos={agregarArchivosPf} onCarpeta={agregarCarpetaPf} onNuevoProyecto={nuevoProyectoPf} onImportar={() => setDlgCompartir('importar')} /></div>}
          {doc && analisis && !enP && <TarjetaMeta compacta={ui.metaCompacta} onCompacta={ui.setMetaCompacta} doc={doc} a={analisis} editando={editando} onEditar={() => setFormMeta('editar')} verAvance={ui.verAvance} onVerAvance={ui.setVerAvance}
          unidad={ui.unidadAvance} onUnidad={ui.setUnidadAvance} avance={datosAvance(doc, ui.unidadAvance, hoy)} hoy={hoy} onHito={abrirHito} onHitos={() => setDlg('hitos')} onNuevoHito={nuevoHito} />}
          {!(enP && !pf.proyectos.length && !pf.origenes.length) && <div className="card">
            {doc ? (
              <>
                <BarraFiltros doc={doc} ui={ui} personas={personas} persona={ui.persona || e.usuario} editando={editando} nBacklog={nBacklog} onNueva={() => abrirForm(null)} onPresentar={entrarPres}
                  resumen={enP ? { activo: resumen, onResumen: () => setResumen(true), onVista: () => setResumen(false) } : undefined} />
                {enP && resumen && <TableroProyectos proyectos={proyectosPf} origenes={pf.origenes} hoy={hoy} orden={ordenPf} onOrden={cambiarOrdenPf}
                  edicion={pf.disponible ? { tomados: ep.tomados, sinPermiso: ep.sinPermiso, usuario: e.usuario, inactividadMin: Math.round(INACTIVIDAD_SUELTA / 60e3), onTomar: ref => void editor.tomar(ref), onSoltar: ref => void (ep.tomados.has(ref) ? editor.soltar(ref) : editor.liberarPropio(ref)) } : undefined}
                  onAbrir={ref => void abrirProyecto(ref)} onQuitar={quitarOrigenPf} onReconfirmar={id => void portafolio.reconfirmar(id)} onReconectar={id => void reconectarPf(id)} onEditarMeta={pf.disponible ? ref => setMetaPf(ref) : undefined}
                  alertas={alertasPf} alertasAbiertas={alertasAbiertas} onAlertasAbiertas={cambiarAlertasAbiertas} onAlerta={irAlerta}
                  onRespaldos={pf.disponible ? abrirRespaldosPf : undefined} onCopia={descargarCopiaPf} onSprint={pf.disponible ? ref => setSprintPf(ref) : undefined}
                  avance={<PanelAvance combinado={datosAvance(doc, ui.unidadAvance, hoy)} unidad={ui.unidadAvance} onUnidad={ui.setUnidadAvance} abierto={avanceAbierto} onAbierto={cambiarAvanceAbierto}
                    proyectos={proyectosPf.map(x => ({ ref: x.ref, nombre: ep.fusion.nombres.get(x.ref) ?? x.nombre, d: x.doc ? datosAvance(x.doc, ui.unidadAvance, hoy) : null }))} />}
                  archivados={pf.archivados} verArchivados={pf.verArchivados} onVerArchivados={v => portafolio.mostrarArchivados(v)} onArchivar={archivarPf} esArchivado={ref => portafolio.esArchivado(ref)}
                  colorElegido={ref => coloresElegidos?.[ref]} onColor={(ref, c) => void portafolio.colorear(ref, c)}
                  onColorEquipo={pfActivo?.compartido ? (ref, c) => void portafolio.colorearEquipo(ref, c).then(resultadoPf) : undefined} />}
                {vistaAct === 'lista' && <Lista sel={sel} renombrar={editando && !enP && porNegocio ? abrirRenombrar : undefined} doc={doc} bloques={bloques} texto={ui.filtros.texto} edicion={ed} novIds={novIds} orden={ui.orden} onOrden={ui.setOrden}
                  colsOcultas={ui.colsOcultas} agrupaPorNegocio={porNegocio} hayAgrupacion={!!ui.agrupar} colapsados={ui.colapsados} onGrupo={ui.alternarGrupo}
                  favs={ui.favs} onFav={ui.alternarFav} acc={acc} onEditar={id => abrirForm(id)} onDuplicar={duplicar} onEliminar={eliminar}
                  onFiltrarEtq={t => ui.setFiltros({ etq: [t] })} msgVacio={msgVacio} />}
                {vistaAct === 'kanban' && <Tablero sel={sel} renombrar={editando && !enP && porNegocio ? abrirRenombrar : undefined} doc={doc} bloques={bloques} texto={ui.filtros.texto} agrupar={ui.agrupar} ocultaBacklog={backlogOculto(ui.filtros)} edicion={ed} novIds={novIds}
                  colapsados={ui.colapsados} onGrupo={ui.alternarGrupo} favs={ui.favs} onFav={ui.alternarFav} acc={acc} onEditar={id => abrirForm(id)} aviso={m => sesion.avisar(m)} abrirProyecto={enP}
                  msgVacio={msgVacio} icono={b => <IconoBloque b={b} doc={doc} />} />}
                {vistaAct === 'gantt' && <Gantt sel={sel} renombrar={editando && !enP && porNegocio ? abrirRenombrar : undefined} doc={doc} bloques={bloques} texto={ui.filtros.texto} zoom={ui.zoom} hoy={hoy} edicion={ed} novIds={novIds} colapsados={ui.colapsados} onGrupo={ui.alternarGrupo}
                  favs={ui.favs} onFav={ui.alternarFav} acc={acc} onEditar={id => abrirForm(id)} aviso={m => sesion.avisar(m)} msgVacio={msgVacio} agrupaPorNegocio={porNegocio}
                  icono={b => <IconoBloque b={b} doc={doc} />} hitos={hitosVista} onHito={abrirHito} onMoverHito={cambiarFechaHito} cruzada={enP ? (a, b) => dependenciaCruzada(ep.fusion, a, b) : undefined} />}
                {vistaAct === 'cal' && <Calendario hitos={hitosVista} onHito={abrirHito} onMoverHito={cambiarFechaHito} doc={doc} lista={lista} hoy={hoy} edicion={ed} novIds={novIds} favs={ui.favs} onEditar={id => abrirForm(id)} onNotas={acc.notas}
                  onNueva={fin => abrirForm(null, { fin })} aviso={m => sesion.avisar(m)} msgVacio={msgVacio} />}
                {vistaAct === 'carga' && <Carga doc={doc} lista={lista} hoy={hoy} onIr={id => { ui.setVista('lista'); setTimeout(() => irA(id), 80); }} msgVacio={msgVacio} />}
                {vistaAct === 'mias' && <Mias onHito={abrirHito} sel={sel} doc={doc} lista={lista} quien={ui.persona || e.usuario} usuario={e.usuario} hoy={hoy} edicion={ed} novIds={novIds} favs={ui.favs} onFav={ui.alternarFav}
                  acc={acc} abrirProyecto={enP} onEditar={id => abrirForm(id)} onNombre={() => sesion.cambiarUsuario()} hayFiltros={false} msgVacio={msgVacio} />}
                {vistaAct && <div className="resumen">
                  <span>{tr('Total: {n}', { n: analisis?.total ?? 0 })}</span><span>{tr('Negocios: {n}', { n: unicos(doc.actividades.map(a => a.negocio)).length })}</span>
                  {ESTADOS.map(s => <span key={s}><i className={`f-${({ Backlog: 'gris', Planeado: 'azul', 'En progreso': 'amar', Terminado: 'verde', Cancelado: 'rojo' } as Record<string, string>)[s]}`} />{tr(s)}: {analisis?.cuenta[s]}</span>)}
                  <span className="es-rojo">{tr('Vencidas: {n}', { n: analisis?.vencidas ?? 0 })}</span>
                </div>}
              </>
            ) : <div className="vacio"><p>{tx('Abre el archivo {c} de tu proyecto para empezar.', { c: <code>.md</code> })}</p></div>}
          </div>}
        </main>
      </div>

      {notasRef && docDe(notasRef.clave) && <DialogoNotas key={`${notasRef.clave}|${notasRef.id}`} doc={docDe(notasRef.clave)!} id={notasRef.id} usuario={e.usuario} escritura={escrituraDe(notasRef.clave)} nuevas={new Set(enP ? [] : e.novedades.notas.map(claveNota))}
        onAgregar={t => agregarNotaA(notasRef, t)} onBorrar={n => void borrarNota(notasRef, n)} onCerrar={() => setNotasRef(null)} />}
      {doc && dlg === 'novedades' && <DialogoNovedades doc={doc} nov={novedades} usuario={e.usuario} vistoFecha={vistoFecha} acc={acc}
        vistoDe={comb ? id => comb.vistoPorClave.get((comb.borradas.get(id) ?? resolver(id))?.clave ?? '') ?? '' : undefined} vistoDeProyecto={comb ? nombre => comb.vistoPorClave.get([...ep.fusion.nombres].find(([, n]) => n === nombre)?.[0] ?? '') ?? '' : undefined}
        onVisto={id => { if (!enP) { sesion.marcarVisto(id); return; } const r = comb?.borradas.get(id) ?? resolver(id); if (r) void novPf.marcarVisto(r.clave, r.id); }}
        onNotaVista={n => { if (!enP) { sesion.marcarNotasVistas([n]); return; } const r = resolver(n.act); if (r) void novPf.marcarNotasVistas(r.clave, [{ ...n, act: r.id }]); }}
        onTodo={() => { if (enP) void novPf.marcarTodo(); else sesion.marcarVisto(); setDlg(null); sesion.avisar(tr('Todo marcado como visto')); }}
        onAvisos={abrirAvisos} onBitacora={() => { setBitAct(null); setDlg('bitacora'); }} onSoloNovedades={() => { ui.setFiltros({ est: ['Con novedades'] }); setDlg(null); sesion.avisar(tr('Mostrando solo actividades con novedades')); }} onCerrar={() => setDlg(null)} />}
      {imgId && docDe(imgId.clave) && <DialogoImagenes key={`${imgId.clave}|${imgId.id}`} doc={docDe(imgId.clave)!} id={imgId.id} archivo={archivoDe(imgId.clave)} almacen={enP ? editor.almacenDe(imgId.clave) : sesion.almacen} escritura={escrituraDe(imgId.clave)}
        onAgregar={f => (enP ? editor.agregarImagenes(imgId.clave, imgId.id, f) : sesion.agregarImagenes(imgId.id, f))}
        onBorrar={img => { if (window.confirm(tr('¿Eliminar la imagen "{n}"?\n\nTambién se borra el archivo de la carpeta {c}.', { n: img.nombre, c: carpetaImagenes(archivoDe(imgId.clave)) }))) void (enP ? editor.borrarImagen(imgId.clave, img.archivo) : sesion.borrarImagen(img.archivo)); }} onCerrar={() => setImgId(null)} />}
      {doc && dlg === 'bitacora' && <DialogoBitacora key={bitAct ? `${bitAct.clave}|${bitAct.id}` : 'todas'} doc={(bitAct && docDe(bitAct.clave)) || doc} act={bitAct?.id ?? null} onIr={id => irA(bitAct ? idVista({ clave: bitAct.clave, id }) : id)} onCerrar={() => setDlg(null)} />}
      {enP && dlg === 'ejecutivo' && <DialogoEjecutivo generar={ejecutivoDe} hayArchivados={pf.archivados.length > 0} incluirInicial={pf.verArchivados} nombre={nombrePf} onCerrar={() => setDlg(null)} />}
      {docRep && dlg === 'reporte' && <DialogoReporte doc={docRep} usuario={e.usuario} archivo={archivoRep} proyectos={enP ? bloquesProyectos(ep.fusion, docsReales(), hoy, undefined, coloresElegidos) : undefined} ejecutivo={enP ? archivoEjecutivo : undefined} onEjecutivo={enP ? () => setDlg('ejecutivo') : undefined} onSemanal={() => setDlg('semanal')} onCerrar={() => setDlg(null)} />}
      {docRep && dlg === 'semanal' && <DialogoSemanal doc={docRep} archivo={archivoRep} proyectos={enP ? cual => bloquesSemanales(ep.fusion, docsReales(), cual, undefined, coloresElegidos) : undefined} aviso={m => sesion.avisar(m)} onCerrar={() => setDlg(null)} />}
      {docRep && dlg === 'ics' && <DialogoIcs doc={docRep} archivo={enP ? nombrePf : e.nombre} usuario={e.usuario} visibles={lista}
        generar={enP ? (acts, alarma, hitos) => generarICSPortafolio(ep.fusion, docsReales(), acts, hitos, alarma, nombrePf) : undefined} onCerrar={() => setDlg(null)}
        onExportar={(nombre, contenido, n) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([contenido], { type: 'text/calendar' })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); setDlg(null); sesion.avisar(tr('{n} {n|evento|eventos} en {f}. Ábrelo para agregarlo a Outlook', { n, f: nombre })); }} />}
      {doc && dlg === 'avisos' && <DialogoAvisos doc={doc} usuario={e.usuario} hoy={hoy} escritura={enP ? { ok: pf.disponible, msg: tr('Este navegador no permite escribir archivos. Usa Chrome o Edge.') } : escritura} nuevos={avisosNuevos} portafolio={enP ? { proyectos: [...ep.fusion.nombres].map(([clave, nombre]) => ({ clave, nombre })), de: id => ep.fusion.origenAviso.get(id)?.clave ?? '', puede: clave => escrituraDe(clave).ok } : undefined}
        onGuardar={guardarAvisoApp} onMarcar={marcarAvisoApp} onBorrar={borrarAvisoApp} onCerrar={() => setDlg(null)} />}
      {doc && dlg === 'hitos' && <DialogoHitos doc={doc} editando={editando} onNuevo={nuevoHito} onEditarHito={abrirHito} onCumplir={cumplirHito} onBorrar={borrarHitoApp} onIncluir={incluirEnHito} proyectoDe={enP ? proyectoDeHito : undefined} onCerrar={() => setDlg(null)} />}
      {formHito && editando && docDe(formHito.clave) && <FormHito key={`${formHito.clave}|${formHito.id ?? 'nuevo'}`} doc={docDe(formHito.clave)!} id={formHito.id} usuario={e.usuario} onGuardar={fn => editarEn(formHito.clave, fn)} aviso={m => sesion.avisar(m)} onCerrar={() => setFormHito(null)} />}
      {dlg === 'manual' && <DialogoManual onCerrar={() => setDlg(null)} />}
      {dlg === 'abrir' && <DialogoAbrir sesion={sesion} onCerrar={() => setDlg(null)} />}
      {dlg === 'atajos' && <DialogoAtajos onCerrar={() => setDlg(null)} />}
      {docDe(cAdm) && dlg === 'importar' && <DialogoImportar doc={docDe(cAdm)!} editando={editando} onImportar={(f, m) => void importar(f, m)} onCerrar={() => setDlg(null)} />}
      {doc && dlg === 'exportar' && <DialogoExportar total={doc.actividades.length} visibles={lista.length} onExportar={exportar} onCerrar={() => setDlg(null)} />}
      {doc && editando && <BarraMasiva n={seleccion.size} todasFav={seleccion.size > 0 && [...seleccion].every(i => ui.favs.has(i))} nVisibles={ordenVisible.length} hayMasVisibles={ordenVisible.some(i => !seleccion.has(i))} abierto={masivo?.tipo} acc={masivas} />}
      {doc && masivo && editando && seleccion.size > 0 && <MenuMasivo key={masivo.tipo} doc={doc} ids={seleccion} tipo={masivo.tipo} ancla={masivo.ancla} onAplicar={aplicarMasivo} onCerrar={cerrarMenu} />}
      {doc && etqMasivo && editando && seleccion.size > 0 && <PopEtiquetas onAdministrar={enP ? undefined : () => setDlg('etqadmin')} doc={doc} ids={[...seleccion]} ancla={etqMasivo} onPoner={(t, poner) => editar(d => ponerEtiqueta(d, [...seleccion], t, poner))}
        onColor={(t, c) => { if (!enP) { sesion.editar(d => conColorEtiqueta(d, t, c)); return; } for (const clave of new Set([...seleccion].map(i => resolver(i)?.clave).filter((k): k is string => !!k))) editarEn(clave, d => conColorEtiqueta(d, t, c)); }} onCerrar={() => setEtqMasivo(null)} />}
      {doc && dlg === 'respaldos' && <DialogoRespaldos sesion={sesion} nombre={e.nombre} onCerrar={() => setDlg(null)} />}
      {subs && docDe(subs.clave) && <PopSubtareas doc={docDe(subs.clave)!} id={subs.id} ancla={subs.ancla} escritura={escrituraDe(subs.clave)} editando={editando} onCambiar={(fn, av) => cambiarSubs(subs, fn, av)}
        onTerminar={() => void terminarDesdeSubs(subs)} onCerrar={() => setSubs(null)} />}
      {etq && editando && docDe(etq.clave) && <PopEtiquetas onAdministrar={enP ? undefined : () => setDlg('etqadmin')} doc={docDe(etq.clave)!} ids={[etq.id]} ancla={etq.ancla} onPoner={(t, poner) => editarEn(etq.clave, d => ponerEtiqueta(d, [etq.id], t, poner))}
        onColor={(t, c) => editarEn(etq.clave, d => conColorEtiqueta(d, t, c))} onCerrar={() => setEtq(null)} />}
      {form && docDe(form.clave) && <FormActividad key={`${form.clave}|${form.id ?? (form.preset?.copia ? `copia-${form.preset.copia.de}` : 'nueva')}`} onDuplicar={id => duplicarEn(form.clave, id)} onMover={enP ? id => moverActs([idVista({ clave: form.clave, id })]) : undefined} doc={docDe(form.clave)!} id={form.id} preset={form.preset} nNotas={form.id ? docDe(form.clave)!.notas.filter(n => n.act === form.id).length : 0}
        onCerrar={() => setForm(null)} onGuardar={fn => editarEn(form.clave, fn)} onEliminar={id => eliminarEn(form.clave, id)} onNotas={id => { const c = form.clave; setForm(null); abrirNotas({ clave: c, id }); }} onImagenes={id => { setForm(null); acc.imgs(enP ? idVista({ clave: form.clave, id }) : id); }} nImgs={form.id ? docDe(form.clave)!.imagenes.filter(x => x.act === form.id).length : 0} onHistorial={id => { const c = form.clave; setForm(null); setBitAct({ clave: c, id }); setDlg('bitacora'); }} />}
      {elegirProy && <DialogoProyecto inicial={(() => { const u = ui.filtros.neg.length === 1 ? ui.filtros.neg[0]! : ''; return [...ep.fusion.nombres].find(([, nom]) => u === nom || u.startsWith(nom + SEPARADOR_PORTAFOLIO))?.[0] ?? ''; })()}
        opciones={pf.proyectos.filter(p => p.doc).map(p => ({ ref: p.ref, nombre: ep.fusion.nombres.get(p.ref) ?? p.nombre, ocupado: !editor.tomado(p.ref) && p.doc!.candado && p.doc!.candado.usuario !== e.usuario && candadoVigente(p.doc!.candado) ? p.doc!.candado.usuario : '' }))}
        onElegir={ref => nuevaEnProyecto(ref, elegirProy)} onCerrar={() => setElegirProy(null)} />}
      {pideProy && <DialogoProyecto inicial="" textos={textosProyecto(pideProy.tipo)}
        opciones={pf.proyectos.filter(p => p.doc).map(p => ({ ref: p.ref, nombre: ep.fusion.nombres.get(p.ref) ?? p.nombre, ocupado: !editor.tomado(p.ref) && p.doc!.candado && p.doc!.candado.usuario !== e.usuario && candadoVigente(p.doc!.candado) ? p.doc!.candado.usuario : '' }))}
        onElegir={proyectoElegido} onCerrar={() => setPideProy(null)} />}
      {enP && respPf && <DialogoRespaldos sesion={respPf.sesion} nombre={archivoDe(respPf.ref)} restaurar={r => editor.restaurarRespaldo(respPf.ref, r)} onCerrar={() => setRespPf(null)} />}
      {enP && sprintPf && editor.docDe(sprintPf) && <DialogoSprint doc={editor.docDe(sprintPf)!} archivo={archivoDe(sprintPf)} hoy={hoy} onCrear={o => void crearSprintPf(sprintPf, o)} onCerrar={() => setSprintPf(null)} />}
      {enP && metaPf && docDe(metaPf) && <FormMeta key={metaPf} meta={docDe(metaPf)!.meta} titulo={tr('Meta de «{p}»', { p: ep.fusion.nombres.get(metaPf) ?? '' })} texto={tr('Nombre del proyecto y periodo en el que se debe completar. Se toma solo este proyecto al guardar; si lo edita otra persona, no se pierde lo que escribiste.')}
        onCerrar={() => setMetaPf(null)} onGuardar={r => cambiarMetaPf(metaPf, r)} />}
      {enP && nuevoPf === 'destino' && <DialogoDestinoProyecto carpetas={pf.origenes.filter(o => o.origen.tipo === 'carpeta' && o.estado === 'ok').map(o => ({ id: o.origen.id, nombre: o.origen.nombre }))} onElegir={c => setNuevoPf({ carpeta: c })} onCerrar={() => setNuevoPf(null)} />}
      {enP && nuevoPf && nuevoPf !== 'destino' && <FormMeta meta={{ proyecto: '', inicio: hoy, fin: '' }} titulo={tr('Nuevo proyecto')} texto={tr('Crea un archivo .md nuevo con este nombre y lo suma al portafolio. Si ya existe uno con ese nombre en el mismo lugar, no se toca.')}
        onCerrar={() => setNuevoPf(null)} onGuardar={r => crearProyectoPf(r, nuevoPf.carpeta)} />}
      {fueraPf && <DialogoFueraDeCarpeta fuera={fueraPf.fuera} carpeta={fueraPf.carpeta.nombre} onCerrar={() => setFueraPf(null)} onOtra={() => { setFueraPf(null); void publicarPf(); }} onDejar={() => { const c = fueraPf.carpeta; setFueraPf(null); void publicarPf({ carpeta: c, dejarFuera: true }); }} />}
      {dlgCompartir === 'importar' && <DialogoImportarPortafolio portafolios={pf.portafolios} onImportar={importarPf} onCerrar={() => setDlgCompartir(null)} />}
      {dlgCompartir === 'exportar' && pf.activoId && <DialogoExportarPortafolio nombre={nombrePf} origenes={pf.origenes.length} rutasDisponibles={portafolio.puedeRutas} onExportar={exportarPf} onCerrar={() => setDlgCompartir(null)} />}
      {formMeta === 'editar' && doc && <FormMeta meta={doc.meta} onCerrar={() => setFormMeta(null)} onGuardar={r => sesion.editar(d => conMeta(d, r, e.usuario))} />}
      {formMeta === 'nuevo' && <FormMeta meta={{ proyecto: '', inicio: hoy, fin: '' }} onCerrar={() => setFormMeta(null)} onGuardar={r => void sesion.nuevoArchivo(documentoNuevo(r), 'actividades.md')} />}
      {docDe(cAdm) && dlg === 'renombrar' && <DialogoNegocios doc={docDe(cAdm)!} editando={editando} inicial={renNeg} onRenombrar={renombrarNeg} onColor={colorearNeg} onCerrar={() => setDlg(null)} />}
      {docDe(cAdm) && dlg === 'etqadmin' && <DialogoEtiquetasAdmin doc={docDe(cAdm)!} editando={editando} onRenombrar={renombrarEtq} onColor={(t, c) => editarEn(cAdm, d => conColorEtiqueta(d, t, c))} onBorrar={borrarEtq} onCerrar={() => setDlg(null)} />}
      {doc && dlg === 'sprint' && <DialogoSprint doc={doc} archivo={e.nombre} hoy={hoy} onCrear={o => void crearSprintDe(o)} onCerrar={() => setDlg(null)} />}
      {dlgPf && <DialogoNombrePortafolio inicial={dlgPf === 'renombrar' ? nombrePf : ''} onCerrar={() => setDlgPf(null)} onListo={n => void (dlgPf === 'renombrar' ? portafolio.renombrar(pf.activoId, n).then(resultadoPf) : portafolio.crear(n).then(() => { if (!enPRef.current) void irAPortafolio(portafolio.getSnapshot().activoId); }))} />}
      {!enP && e.soltadoPorInactividad !== null && <DialogoInactividad minutos={e.soltadoPorInactividad} onCerrar={() => sesion.cerrarAvisoInactividad()} onTomar={() => { sesion.cerrarAvisoInactividad(); void sesion.tomar(); }} />}
      {pideUsuario && <DialogoUsuario inicial={e.usuario} onListo={n => { pideUsuario.resolver(n); setPideUsuario(null); }} />}
      {toast && <div id="toast" className="ver" role="status">{toast}</div>}
    </div>
    </ProveedorProyectos>
  );
}
