// Punto 5: portafolio compartido vivo (dos perfiles), definiciones dañadas, escapes de carpeta, exportar/importar y pista.
import fs from 'node:fs';
import path from 'node:path';
import { nueva } from './secciones-base.mjs';

const DEF = 'mi-portafolio.mdexa-portafolio.json';

export async function seccionesCompartido(ctx, { raiz = ctx.base, etiqueta = '' } = {}) {
  const { L, quiere } = ctx, { chequeo, seccion, esperar } = L;
  if (!quiere(5)) return;
  const tag = etiqueta ? ` [${etiqueta.trim()}]` : '';
  const R = path.join(raiz, 'comp5' + etiqueta.replace(/\W/g, '')); fs.mkdirSync(R, { recursive: true });
  const comp = path.join(R, 'Compartida ñandú'), md = (...p) => path.join(comp, ...p);
  for (const d of ['sub', 'otro', 'x1', 'x2']) fs.mkdirSync(md(d), { recursive: true });
  fs.writeFileSync(md('Uno.md'), L.proyectoMd('Uno')); fs.writeFileSync(md('sub', 'Dos.md'), L.proyectoMd('Dos')); fs.writeFileSync(md('otro', 'Tres.md'), L.proyectoMd('Tres'));
  fs.writeFileSync(md('x1', 'X.md'), L.proyectoMd('ProyX')); fs.writeFileSync(md('x2', 'Y.md'), L.proyectoMd('ProyY'));
  const boton = (w, n) => w.getByRole('button', { name: n }).first();
  const avanzar = async (i, seg) => { for (let k = 0; k < Math.ceil(seg / 15); k++) { await i.w.clock.fastForward('00:15'); await L.dormir(300); } };
  const ver = async (i, re, seg = 90) => { for (let k = 0; k < 6; k++) { if (re.test(await L.textoPagina(i.w))) return true; await avanzar(i, seg / 6); } return re.test(await L.textoPagina(i.w)); };
  const nuevaConReloj = async (nombre) => { const i = await nueva(ctx, nombre + etiqueta.replace(/\W/g, ''), R); await L.capturarDescargas(i, R); await i.w.clock.install(); await i.w.getByLabel('Portafolio').click(); return i; };

  await seccion('5. Portafolio compartido' + tag, async () => {
    /* A publica */
    const A = await nuevaConReloj('A'), B = await nuevaConReloj('B');
    await L.encolarAbrir(A, comp); await boton(A.w, 'Agregar carpeta').click(); await L.dormir(600);
    await L.encolarAbrir(A, md('sub')); await boton(A.w, 'Agregar carpeta').click(); await L.dormir(600);
    await L.encolarAbrir(A, [md('otro', 'Tres.md')]); await boton(A.w, 'Agregar archivos').click(); await L.dormir(600);
    await L.encolarAbrir(A, comp); await A.w.getByLabel('Publicar en carpeta compartida…').click();
    const hay = await esperar(() => fs.existsSync(md(DEF)), 8000);
    chequeo('5. A publica la definición en la carpeta compartida' + tag, hay);
    const def = hay ? JSON.parse(L.leer(md(DEF))) : null;
    chequeo('5. la definición usa rutas relativas (".", "sub", "otro/Tres.md") y ninguna absoluta' + tag, def && def.origenes.map(o => o.ruta).sort().join('|') === '.|otro/Tres.md|sub' && !L.leer(md(DEF)).includes(R), def && JSON.stringify(def.origenes));
    chequeo('5. publicar no deja temporales' + tag, L.temporales(R).length === 0, L.temporales(R).join(','));

    /* B la abre con UN solo diálogo y lo ve todo sin reconectar */
    await L.encolarAbrir(B, comp);
    await B.w.getByLabel('Abrir portafolio compartido…').click();
    const vio = await esperar(async () => { const t = await L.textoPagina(B.w); return /Uno/.test(t) && /Dos/.test(t) && /Tres/.test(t) && /3 proyectos/.test(t); }, 15000);
    const tB = await L.textoPagina(B.w);
    chequeo('5. B ve los 3 proyectos (carpeta, subcarpeta y archivo)' + tag, vio, tB.slice(0, 300));
    chequeo('5. B lo abrió con un solo diálogo del sistema' + tag, (await L.dialogosVistos(B)).length === 1, JSON.stringify((await L.dialogosVistos(B)).map(d => d.tipo)));
    chequeo('5. sin pedir reconectar ni permisos' + tag, !/Por reconectar|Permiso pendiente|Confirmar acceso/.test(tB));
    chequeo('5. se marca como Compartido' + tag, /Compartido/.test(tB));
    await B.w.screenshot({ path: path.join(R, 'captura-5-B.png') });

    /* A agrega un proyecto y B lo ve */
    fs.writeFileSync(md('Cuatro.md'), L.proyectoMd('Cuatro'));
    chequeo('5. un .md nuevo en la carpeta aparece en B en ≤ 75 s de reloj (5 ciclos)' + tag, await ver(B, /Cuatro/, 75));
    chequeo('5. y también en A' + tag, await ver(A, /Cuatro/, 75));

    /* ediciones concurrentes de la definición */
    await boton(A.w, 'Agregar archivos').click().catch(() => {});   // (se reutiliza el portafolio compartido de A)
    await L.encolarAbrir(A, [md('x1', 'X.md')]); await boton(A.w, 'Agregar archivos').click();
    await L.encolarAbrir(B, [md('x2', 'Y.md')]); await boton(B.w, 'Agregar archivos').click();
    await L.dormir(1500); await avanzar(A, 45); await avanzar(B, 45);
    const final = JSON.parse(L.leer(md(DEF)));
    const rutas = final.origenes.map(o => o.ruta);
    chequeo('5. dos altas concurrentes de A y B se fusionan en la definición' + tag, rutas.includes('x1/X.md') && rutas.includes('x2/Y.md') && rutas.length === 5, rutas.join(','));
    chequeo('5. A y B ven ProyX y ProyY' + tag, await ver(A, /ProyX/, 60) && await ver(A, /ProyY/, 60) && await ver(B, /ProyX/, 60) && await ver(B, /ProyY/, 60));
    chequeo('5. la definición sigue siendo JSON válido y sin temporales' + tag, L.temporales(R).length === 0 && !!final.revision);

    /* edición del proyecto desde B (candado propio) y A lo ve tomado */
    await A.w.getByRole('tab', { name: 'Lista' }).click(); await B.w.getByRole('tab', { name: 'Lista' }).click(); await L.dormir(500);
    await B.w.locator('select.ed.est').first().selectOption('Backlog');
    const lockB = await esperar(() => ['Uno.md', 'sub/Dos.md', 'otro/Tres.md', 'Cuatro.md', 'x1/X.md', 'x2/Y.md'].some(f => /^- En edición: Ana Prueba/m.test(L.leer(md(...f.split('/'))))), 8000);
    chequeo('5. editar desde B toma el candado del proyecto en la carpeta compartida' + tag, lockB);
    await B.w.getByRole('button', { name: 'Soltar todos' }).click(); await L.dormir(1500);
    chequeo('5. "Soltar todos" quita los candados' + tag, !['Uno.md', 'sub/Dos.md', 'otro/Tres.md', 'Cuatro.md', 'x1/X.md', 'x2/Y.md'].some(f => /^- En edición:/m.test(L.leer(md(...f.split('/'))))));
    chequeo('5. sin errores de consola en A ni B' + tag, A.errores.length === 0 && B.errores.length === 0, A.errores.concat(B.errores).join(' || '));
    await A.cerrar(); await B.cerrar();
  });

  /* ---------- sólo lectura, definiciones dañadas y de versión futura ---------- */
  await seccion('5. Carpeta de sólo lectura, definición dañada y de versión futura' + tag, async () => {
    const ro = path.join(R, 'ro'); fs.mkdirSync(ro, { recursive: true });
    fs.writeFileSync(path.join(ro, 'Uno.md'), L.proyectoMd('Uno RO'));
    fs.writeFileSync(path.join(ro, DEF), JSON.stringify({ formato: 'mdexa-portafolio', version: 1, revision: 1, exportado: new Date().toISOString(), nombre: 'Solo lectura', origenes: [{ tipo: 'carpeta', nombre: 'ro', ruta: '.' }] }));
    const esRoot = typeof process.getuid === 'function' && process.getuid() === 0;
    if (process.platform === 'win32' || esRoot) console.log('  (aviso) se omite la carpeta de sólo lectura: ' + (esRoot ? 'se corre como root' : 'Windows'));
    else {
      fs.chmodSync(ro, 0o555);
      const C = await nuevaConReloj('C');
      try {
        await L.encolarAbrir(C, ro); await C.w.getByLabel('Abrir portafolio compartido…').click();
        const t = await esperar(async () => { const x = await L.textoPagina(C.w); return /Sólo lectura/.test(x) && x; }, 12000);
        chequeo('5. con carpeta de sólo lectura se avisa y se ve el portafolio' + tag, !!t && /Uno RO/.test(await L.textoPagina(C.w)), (await L.textoPagina(C.w)).slice(0, 300));
        const antes = fs.readFileSync(path.join(ro, DEF), 'utf8');
        await C.w.getByRole('tab', { name: 'Lista' }).click(); await L.dormir(300);
        await C.w.locator('select.ed.est').first().selectOption('Backlog').catch(() => {}); await L.dormir(1500);
        chequeo('5. no se escribe nada en la carpeta de sólo lectura' + tag, fs.readFileSync(path.join(ro, DEF), 'utf8') === antes && fs.readdirSync(ro).sort().join() === ['Uno.md', DEF].sort().join(), fs.readdirSync(ro).join(','));
      } finally { fs.chmodSync(ro, 0o755); }
      await C.cerrar();
    }
    const mala = path.join(R, 'mala'), futura = path.join(R, 'futura');
    fs.mkdirSync(mala); fs.mkdirSync(futura);
    fs.writeFileSync(path.join(mala, 'rota.mdexa-portafolio.json'), '{ esto no es json');
    fs.writeFileSync(path.join(futura, 'futura.mdexa-portafolio.json'), JSON.stringify({ formato: 'mdexa-portafolio', version: 99, revision: 1, nombre: 'Del futuro', origenes: [] }));
    const E = await nuevaConReloj('E');
    for (const [carp, etiq] of [[mala, 'dañada'], [futura, 'de versión futura']]) {
      await L.encolarAbrir(E, carp); await E.w.getByLabel('Abrir portafolio compartido…').click(); await L.dormir(1500);
      const t = await L.textoPagina(E.w);
      const vivo = await E.w.evaluate(() => document.body.innerText.length > 0);
      chequeo(`5. definición ${etiq}: la app sigue viva, avisa y no crea un portafolio` + tag, vivo && !/Del futuro|rota/.test((await E.w.locator('select[aria-label="Portafolio"]').allInnerTexts().catch(() => [''])).join('')), t.slice(0, 250));
      await E.w.keyboard.press('Escape'); await L.dormir(200);
    }
    const inesperados = E.errores.filter(e => !/^\s+at |Error occurred in handler/.test(e));
    chequeo('5. sin excepciones sin capturar con definiciones malas' + tag, inesperados.length === 0, inesperados.join(' || '));
    await E.cerrar();
  });

  /* ---------- escapes de la carpeta compartida (definición escrita a mano + API) ---------- */
  await seccion('5/8. Orígenes que escapan de la carpeta compartida' + tag, async () => {
    const T = path.join(R, 'trampa'), fuera = path.join(R, 'fuera5'), T2 = path.join(R, 'trampa-enlaces');
    fs.mkdirSync(path.join(T, 'dentro'), { recursive: true }); fs.mkdirSync(path.join(T2, 'dentro'), { recursive: true }); fs.mkdirSync(fuera, { recursive: true });
    fs.writeFileSync(path.join(fuera, 'Fuga.md'), L.proyectoMd('Fuga Secreta')); fs.writeFileSync(path.join(fuera, 'secreto.txt'), 'NO TOCAR');
    for (const d of [T, T2]) { fs.writeFileSync(path.join(d, 'ok.md'), L.proyectoMd('Interno OK')); fs.writeFileSync(path.join(d, 'dentro', 'Ya.md'), L.proyectoMd('Dentro Ya')); }
    if (process.platform !== 'win32') { fs.symlinkSync(fuera, path.join(T, 'enlace-carpeta'), 'dir'); fs.symlinkSync(path.join(fuera, 'Fuga.md'), path.join(T, 'enlace.md')); fs.symlinkSync(path.join(T, 'dentro'), path.join(T, 'enlace-interno'), 'dir');
      fs.symlinkSync(fuera, path.join(T2, 'enlace-carpeta'), 'dir'); fs.symlinkSync(path.join(fuera, 'Fuga.md'), path.join(T2, 'enlace.md')); }
    const malos = ['../fuera5', fuera, 'dentro/../../fuera5', 'enlace-carpeta', '..', 'a\\b', 'C:\\x', ''];
    const buenos = [{ tipo: 'archivo', nombre: 'ok.md', ruta: 'ok.md' }, { tipo: 'carpeta', nombre: 'dentro', ruta: 'dentro' }];
    const escribirDef = (dir, origenes) => fs.writeFileSync(path.join(dir, 'trampa.mdexa-portafolio.json'), JSON.stringify({ formato: 'mdexa-portafolio', version: 1, revision: 1, exportado: new Date().toISOString(), nombre: 'Trampa', origenes }));
    // 1) rutas sintácticamente malas (.., absolutas, \\, vacío): el core rechaza TODA la definición
    escribirDef(T, [...buenos, ...malos.filter(r => r !== 'enlace-carpeta').map(r => ({ tipo: 'carpeta', nombre: 'x', ruta: r }))]);
    // 2) enlaces simbólicos hacia fuera (la ruta es válida, el proceso principal la rechaza): sólo entran los orígenes legítimos
    escribirDef(T2, [...buenos, { tipo: 'carpeta', nombre: 'enlace-carpeta', ruta: 'enlace-carpeta' }, ...(process.platform !== 'win32' ? [{ tipo: 'archivo', nombre: 'enlace.md', ruta: 'enlace.md' }] : [])]);
    const F = await nuevaConReloj('F');
    await L.encolarAbrir(F, T); await F.w.getByLabel('Abrir portafolio compartido…').click(); await L.dormir(2000);
    let t = await L.textoPagina(F.w);
    chequeo('8. una definición con rutas .., absolutas o \\ se rechaza entera (no entra nada)' + tag, !/Fuga Secreta|Interno OK/.test(t) && /0 proyectos/.test(t), t.slice(0, 300));
    if (process.platform !== 'win32') {
      await L.encolarAbrir(F, T2); await F.w.getByLabel('Abrir portafolio compartido…').click();
      await esperar(async () => /Interno OK/.test(await L.textoPagina(F.w)), 12000);
      for (let k = 0; k < 3; k++) { await F.w.clock.fastForward('00:15'); await L.dormir(300); }
      t = await L.textoPagina(F.w);
      chequeo('8. enlaces simbólicos hacia fuera no entran; los orígenes legítimos sí' + tag, /Interno OK/.test(t) && /Dentro Ya/.test(t) && !/Fuga Secreta/.test(t), t.slice(0, 400));
      await F.w.screenshot({ path: path.join(R, 'captura-5-trampa.png') });
    }
    // API directa
    const api = (fn, ...a) => F.w.evaluate(`(async()=>{ try { return {ok: await (${fn})(...${JSON.stringify(a)})}; } catch(e) { return {err: String(e && e.message || e)}; } })()`);
    await L.encolarAbrir(F, T);
    const el = (await api('() => window.mdexaEscritorio.portafolio.compartido.elegirCarpeta()')).ok;
    chequeo('8. API compartido: elegir carpeta da id opaco y lista las definiciones' + tag, el && el.dir && el.definiciones.join() === 'trampa.mdexa-portafolio.json' && !JSON.stringify(el).includes(R), JSON.stringify(el));
    const res = async (tipo, ruta) => (await api('(d,t,r) => window.mdexaEscritorio.portafolio.compartido.resolver(d,t,r)', el.dir, tipo, ruta)).ok;
    let escapan = [];
    for (const r of malos) if (await res('carpeta', r)) escapan.push(r);
    chequeo('8. API compartido: resolver rechaza .., absolutas, \\, vacío y enlace hacia fuera' + tag, escapan.length === 0, escapan.join(' '));
    if (process.platform !== 'win32') {
      chequeo('8. API compartido: un archivo que es enlace hacia fuera se rechaza' + tag, !(await res('archivo', 'enlace.md')));
      chequeo('8. API compartido: un enlace que apunta dentro de la carpeta sí vale' + tag, !!(await res('carpeta', 'enlace-interno')));
    }
    chequeo('8. API compartido: una subcarpeta real vale y se devuelve su nombre, no su ruta' + tag, (await res('carpeta', 'dentro'))?.nombre === 'dentro');
    // leer/escribir definiciones con nombres hostiles
    const leerD = async n => (await api('(d,n) => window.mdexaEscritorio.portafolio.compartido.leer(d,n)', el.dir, n)).ok;
    const malosN = ['../trampa.mdexa-portafolio.json', '/etc/passwd', 'x.json', 'a/b.mdexa-portafolio.json', '.mdexa-portafolio.json', 'a\\b.mdexa-portafolio.json'];
    let leyo = [];
    for (const n of malosN) { const r = await leerD(n); if (r && r.estado === 'ok') leyo.push(n); }
    chequeo('8. API compartido: nombres de definición hostiles no se leen' + tag, leyo.length === 0, leyo.join(' '));
    let escribio = [];
    for (const n of malosN) { const r = (await api('(d,n) => window.mdexaEscritorio.portafolio.compartido.escribir(d,n,"{}",null)', el.dir, n)).ok; if (!r || r.ok) escribio.push(n); }
    chequeo('8. API compartido: nombres hostiles no se escriben' + tag, escribio.length === 0 && !fs.existsSync(path.join(R, 'trampa.mdexa-portafolio.json')) && fs.readdirSync(T).filter(f => /json/.test(f)).join() === 'trampa.mdexa-portafolio.json', escribio.join(' '));
    const dr = await leerD('trampa.mdexa-portafolio.json');
    const w1 = (await api('(d,t,h) => window.mdexaEscritorio.portafolio.compartido.escribir(d,"trampa.mdexa-portafolio.json",t,h)', el.dir, '{"a":1}', 'huella-vieja')).ok;
    chequeo('8. API compartido: escribir con huella vieja da "cambio" y no escribe' + tag, w1 && w1.ok === false && w1.motivo === 'cambio' && L.leer(path.join(T, 'trampa.mdexa-portafolio.json')).includes('Trampa'), JSON.stringify(w1));
    const w2 = (await api('(d,t) => window.mdexaEscritorio.portafolio.compartido.escribir(d,"trampa.mdexa-portafolio.json",t,null)', el.dir, '{"a":1}')).ok;
    chequeo('8. API compartido: crear sobre una definición existente da "existe"' + tag, w2 && w2.ok === false && w2.motivo === 'existe');
    const w3 = (await api('(d,t,h) => window.mdexaEscritorio.portafolio.compartido.escribir(d,"trampa.mdexa-portafolio.json",t,h)', el.dir, JSON.stringify({ formato: 'mdexa-portafolio', version: 1, revision: 2, nombre: 'Trampa', origenes: buenos }), dr.hash)).ok;
    chequeo('8. API compartido: escribir con la huella correcta funciona (atómico)' + tag, w3 && w3.ok === true && L.temporales(T).length === 0, JSON.stringify(w3));
    if (process.platform !== 'win32') {
      fs.symlinkSync(path.join(fuera, 'secreto.txt'), path.join(T, 'enlace.mdexa-portafolio.json'));
      const w4 = (await api('(d,t,h) => window.mdexaEscritorio.portafolio.compartido.escribir(d,"enlace.mdexa-portafolio.json",t,h)', el.dir, 'PWN', 'x')).ok;
      const w5 = (await api('(d,t) => window.mdexaEscritorio.portafolio.compartido.escribir(d,"enlace.mdexa-portafolio.json",t,null)', el.dir, 'PWN')).ok;
      chequeo('8. API compartido: una definición que es enlace simbólico no se escribe' + tag, w4 && !w4.ok && w5 && !w5.ok && L.leer(path.join(fuera, 'secreto.txt')) === 'NO TOCAR', JSON.stringify([w4, w5]));
    }
    const pe = (await api('(d) => window.mdexaEscritorio.portafolio.compartido.puedeEscribir(d)', 'id-falso')).ok;
    chequeo('8. API compartido: id de carpeta desconocido no concede nada' + tag, pe === false && !(await api('(d) => window.mdexaEscritorio.portafolio.compartido.definiciones(d)', 'id-falso')).ok.length);
    chequeo('8. el árbol de fuera sigue intacto' + tag, fs.readdirSync(fuera).sort().join() === 'Fuga.md,secreto.txt' && L.leer(path.join(fuera, 'secreto.txt')) === 'NO TOCAR');
    const inesperados = F.errores.filter(e => !/^\s+at |Error occurred in handler/.test(e));
    chequeo('5. sin errores inesperados' + tag, inesperados.length === 0, inesperados.join(' || '));
    await F.cerrar();
  });

  /* ---------- exportar / importar y "pista" ---------- */
  await seccion('5. Exportar, importar y reconectar por pista' + tag, async () => {
    const P = path.join(R, 'exp'); const c1 = path.join(P, 'Carpeta ñ'); fs.mkdirSync(c1, { recursive: true });
    fs.writeFileSync(path.join(c1, 'Uno.md'), L.proyectoMd('Uno E')); fs.writeFileSync(path.join(P, 'Suelto E.md'), L.proyectoMd('Suelto E'));
    const G = await nuevaConReloj('G');
    await L.encolarAbrir(G, c1); await boton(G.w, 'Agregar carpeta').click(); await L.dormir(600);
    await L.encolarAbrir(G, [path.join(P, 'Suelto E.md')]); await boton(G.w, 'Agregar archivos').click(); await L.dormir(600);
    const descargar = async conRutas => {
      const n0 = (await L.descargasVistas(G)).length;
      await G.w.getByLabel('Exportar portafolio').click(); await L.dormir(400);
      if (conRutas) await G.w.locator('dialog[open] input[type=checkbox]').check();
      await G.w.getByRole('button', { name: 'Descargar' }).last().click();
      await esperar(async () => (await L.descargasVistas(G)).length > n0, 6000); await L.dormir(1000);
      const d = await L.descargasVistas(G); return d[d.length - 1];
    };
    const f1 = await descargar(false);
    const j1 = f1 && JSON.parse(L.leer(f1));
    chequeo('5. exportar sin rutas: sólo nombres' + tag, j1 && j1.origenes.length === 2 && !L.leer(f1).includes(P) && j1.origenes.every(o => !o.pista), f1 && L.leer(f1).slice(0, 300));
    const f2 = await descargar(true);
    const j2 = f2 && JSON.parse(L.leer(f2));
    chequeo('5. exportar con rutas: trae la pista de cada origen' + tag, j2 && j2.origenes.every(o => typeof o.pista === 'string' && o.pista.includes(P)), f2 && L.leer(f2).slice(0, 400));
    await G.cerrar();

    // otro equipo (perfil): importa y reconecta
    const H = await nuevaConReloj('H');
    await H.w.getByLabel('Importar portafolio').click(); await L.dormir(400);
    await H.w.locator('input[aria-label="Archivo de portafolio"]').setInputFiles(f2);
    await L.dormir(600);
    await H.w.locator('dialog[open] button[type=submit]').click(); await L.dormir(1500);
    const tH = await L.textoPagina(H.w);
    chequeo('5. el portafolio importado queda "por reconectar" (sin acceso a nada)' + tag, /Por reconectar/.test(tH) && !/Uno E/.test(tH), tH.slice(0, 250));
    // 1) elegir la carpeta EQUIVOCADA (otro nombre) → aviso y no se registra
    const mal = path.join(P, 'OtraCosa'); fs.mkdirSync(mal); fs.writeFileSync(path.join(mal, 'Z.md'), L.proyectoMd('Zeta'));
    await L.encolarAbrir(H, mal);
    await H.w.getByRole('button', { name: 'Elegir carpeta…' }).first().click(); await L.dormir(1200);
    const vistos = await L.dialogosVistos(H);
    chequeo('5. la pista sólo posiciona el diálogo (defaultPath = ruta exportada)' + tag, vistos.length > 0 && vistos[vistos.length - 1].opciones.defaultPath === c1, JSON.stringify(vistos.map(v => v.opciones.defaultPath)));
    const t2 = await L.textoPagina(H.w);
    chequeo('5. elegir una carpeta con otro nombre se rechaza y no entra Zeta' + tag, !/Zeta/.test(t2) && /Por reconectar/.test(t2), t2.slice(0, 250));
    // 2) la correcta, copiada a otra ruta (otro equipo no usa la misma ruta)
    const copia = path.join(R, 'otro-equipo', 'Carpeta ñ'); fs.mkdirSync(copia, { recursive: true }); fs.copyFileSync(path.join(c1, 'Uno.md'), path.join(copia, 'Uno.md'));
    await L.encolarAbrir(H, copia);
    await H.w.getByRole('button', { name: 'Elegir carpeta…' }).first().click();
    chequeo('5. con el nombre correcto se reconecta y se ve el proyecto' + tag, await esperar(async () => /Uno E/.test(await L.textoPagina(H.w)), 12000), (await L.textoPagina(H.w)).slice(0, 250));
    const ids = fs.readFileSync(path.join(H.userData, 'portafolio-origenes.json'), 'utf8');
    chequeo('5. el registro del main sólo guarda lo elegido, no la pista' + tag, ids.includes(copia) && !ids.includes(c1) && !ids.includes(mal), ids.slice(0, 300));
    const inesperados = H.errores.filter(e => !/^\s+at |Error occurred in handler/.test(e));
    chequeo('5. sin errores inesperados en importar/reconectar' + tag, inesperados.length === 0, inesperados.join(' || '));
    await H.cerrar();
  });
}
