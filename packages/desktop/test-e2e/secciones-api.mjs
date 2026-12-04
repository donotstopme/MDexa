// Puntos 3 (parte de la API: imágenes, escritura por ref, crear) y 8 (seguridad): se llama a window.mdexaEscritorio desde la página, como lo haría código hostil.
import fs from 'node:fs';
import path from 'node:path';
import { nueva, datos, NOMBRES } from './secciones-base.mjs';

/** Árbol de archivos (relativo) para comprobar que no aparece nada fuera de lo esperado */
const arbol = (dir, omitir = []) => { const o = []; const rec = (x, rel) => { for (const e of fs.readdirSync(x, { withFileTypes: true })) { const r = rel ? rel + '/' + e.name : e.name; if (omitir.some(m => r.startsWith(m))) continue; o.push(r); if (e.isDirectory()) rec(path.join(x, e.name), r); } }; rec(dir, ''); return o.sort(); };

export async function seccionesApi(ctx, { raiz = ctx.base, etiqueta = '' } = {}) {
  const { L, quiere } = ctx, { chequeo, seccion, esperar } = L;
  const tag = etiqueta ? ` [${etiqueta.trim()}]` : '';
  if (!(quiere(3) || quiere(8) || quiere(4))) return;
  await seccion('3/8. API real: escritura, imágenes, crear y seguridad' + tag, async () => {
    const R = path.join(raiz, 'api' + etiqueta.replace(/\W/g, '')); fs.mkdirSync(R, { recursive: true });
    const D = datos(L, R), fuera = path.join(R, 'fuera'); fs.mkdirSync(fuera);
    fs.writeFileSync(path.join(fuera, 'secreto.md'), 'NO TOCAR');
    const i = await nueva(ctx, 'api' + etiqueta.replace(/\W/g, ''), R), { w } = i;
    const api = (fn, ...a) => w.evaluate(`(async()=>{ try { return {ok: await (${fn})(...${JSON.stringify(a)})}; } catch(e) { return {err: String(e && e.message || e)}; } })()`);
    await L.encolarAbrir(i, D.carpeta);
    const origen = (await api('() => window.mdexaEscritorio.portafolio.agregarCarpeta()')).ok;
    chequeo('3. API: agregar carpeta devuelve un id opaco sin ruta' + tag, origen && origen.id && !JSON.stringify(origen).includes(R), JSON.stringify(origen));
    const lect = (await api('(id) => window.mdexaEscritorio.portafolio.leer(id)', origen.id)).ok;
    chequeo('3. API: lee los 3 proyectos de una carpeta con acentos y espacios' + tag, lect.estado === 'ok' && lect.proyectos.length === 3 && lect.proyectos.every(p => !JSON.stringify(p).includes(R + '/')), lect.estado + lect.proyectos.length);
    const refUno = lect.proyectos.find(p => p.nombre === 'Uno.md').ref;
    const antesArbol = arbol(R, ['perfil-']);

    // escritura por ref: atómica, sin temporales
    const txt = L.leer(D.f('Uno')) + '\n<!-- e2e -->\n';
    const e1 = await api('(r,t) => window.mdexaEscritorio.portafolio.escribir(r,t)', refUno, txt);
    chequeo('3. API: escribir por ref cambia sólo ese archivo, atómico' + tag, !e1.err && L.leer(D.f('Uno')) === txt && L.temporales(R).length === 0 && L.leer(D.f('Dos')) === L.proyectoMd('Dos'), JSON.stringify(e1));

    // crear proyecto nuevo: nunca pisa, nombres reservados y con `..`
    const c1 = (await api('(t,x,c) => window.mdexaEscritorio.portafolio.crear(t,x,c)', 'Nuevo: plan ñ', L.proyectoMd('N1'), origen.id)).ok;
    const n1 = path.join(D.carpeta, 'Nuevo- plan ñ.md');
    chequeo('3. API: crear escribe un archivo real nuevo' + tag, c1 && c1.nombre === 'Nuevo- plan ñ.md' && fs.existsSync(n1) && L.leer(n1).includes('N1'), JSON.stringify(c1));
    const c2 = (await api('(t,x,c) => window.mdexaEscritorio.portafolio.crear(t,x,c)', 'Nuevo: plan ñ', 'OTRO CONTENIDO', origen.id)).ok;
    chequeo('3. API: crear sobre un nombre existente avisa y no pisa' + tag, c2 && c2.existe === true && L.leer(n1).includes('N1') && !L.leer(n1).includes('OTRO'), JSON.stringify(c2));
    const c3 = await api('(t,x,c) => window.mdexaEscritorio.portafolio.crear(t,x,c)', '../fuera/pwn', 'X', origen.id);
    const nuevos3 = fs.readdirSync(D.carpeta).filter(f => /pwn/.test(f));
    chequeo('3/8. API: un nombre con ../ se sanea y queda dentro de la carpeta' + tag, !fs.existsSync(path.join(fuera, 'pwn.md')) && (nuevos3.length === 1 || !!c3.err), JSON.stringify(c3) + nuevos3);
    const c4 = (await api('(t,x,c) => window.mdexaEscritorio.portafolio.crear(t,x,c)', 'CON', L.proyectoMd('con'), origen.id)).ok;
    chequeo('8. API: el nombre reservado de Windows "CON" se transforma' + tag, c4 && /^_CON\.md$/i.test(c4.nombre) && fs.existsSync(path.join(D.carpeta, c4.nombre)), JSON.stringify(c4));
    const c5 = await api('(t,x,c) => window.mdexaEscritorio.portafolio.crear(t,x,c)', 'x', 'y', 'id-que-no-existe');
    chequeo('8. API: crear en un origen desconocido se rechaza' + tag, !!c5.err && !fs.existsSync(path.join(D.carpeta, 'x.md')), JSON.stringify(c5));

    // imágenes por proyecto
    const png = [137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3];
    const g = await api('(r,p,d) => window.mdexaEscritorio.portafolio.imagen.guardar(r,p,new Uint8Array(d).buffer)', refUno, 'Uno-imagenes/a ñ.png', png);
    const imgAbs = path.join(D.carpeta, 'Uno-imagenes', 'a ñ.png');
    chequeo('3. API: la imagen se guarda en <archivo>-imagenes junto al .md' + tag, !g.err && fs.existsSync(imgAbs) && [...fs.readFileSync(imgAbs)].join() === png.join(), JSON.stringify(g));
    const lec = (await api('(r,p) => window.mdexaEscritorio.portafolio.imagen.leer(r,p).then(b => b && Array.from(new Uint8Array(b)))', refUno, 'Uno-imagenes/a ñ.png')).ok;
    chequeo('3. API: la imagen se lee de vuelta' + tag, Array.isArray(lec) && lec.join() === png.join());
    const b = await api('(r,p) => window.mdexaEscritorio.portafolio.imagen.borrar(r,p)', refUno, 'Uno-imagenes/a ñ.png');
    chequeo('3. API: borrar la imagen la quita del disco' + tag, !b.err && !fs.existsSync(imgAbs));

    /* ---------- 8. Seguridad ---------- */
    const rutasMalas = ['../x.png', '/etc/passwd', 'Uno-imagenes/../../x.png', 'Uno-imagenes/..', 'a/b/c.png', 'Uno-imagenes/CON.png:ads', 'Uno-imagenes/a:b.png', 'Uno-imagenes\\x.png', '', 'sin-sufijo/x.png', '..\\..\\x.png', 'Uno-imagenes/.', 'Uno-imagenes/a\u0000.png', 'C:\\Windows\\x.png'];
    let malas = 0, detalle = [];
    for (const r of rutasMalas) {
      const a = await api('(r,p,d) => window.mdexaEscritorio.portafolio.imagen.guardar(r,p,new Uint8Array(d).buffer)', refUno, r, png);
      const l = (await api('(r,p) => window.mdexaEscritorio.portafolio.imagen.leer(r,p)', refUno, r)).ok;
      const bb = await api('(r,p) => window.mdexaEscritorio.portafolio.imagen.borrar(r,p)', refUno, r);
      if (!a.err || l || !bb.err) { malas++; detalle.push(JSON.stringify(r)); }
    }
    chequeo('8. rutas de imagen hostiles (.., absolutas, ADS, NUL, \\) rechazadas en guardar/leer/borrar' + tag, malas === 0, detalle.join(' '));
    const refsMalos = ['inexistente', '../x', `${origen.id}/../x.md`, `${origen.id}/sub/x.md`, `${origen.id}\\x.md`, `${origen.id}/x.txt`, `${origen.id}/`, `${origen.id}`, 12345, null, { a: 1 }, '/etc/passwd'];
    let ml = 0, dd = [];
    for (const r of refsMalos) {
      const e = await api('(r) => window.mdexaEscritorio.portafolio.escribir(r,"HOLA")', r);
      const rl = (await api('(r) => window.mdexaEscritorio.portafolio.releer(r)', r)).ok;
      const ab = (await api('(r) => window.mdexaEscritorio.portafolio.abrir(r)', r)).ok;
      const im = await api('(r) => window.mdexaEscritorio.portafolio.imagen.guardar(r,"Uno-imagenes/z.png",new Uint8Array([1]).buffer)', r);
      if (!e.err || rl || ab || !im.err) { ml++; dd.push(JSON.stringify(r)); }
    }
    chequeo('8. refs inventados, con .., \\, subcarpetas o no .md se rechazan' + tag, ml === 0, dd.join(' '));
    const bad = await api('(i) => window.mdexaEscritorio.portafolio.leer(i)', 'no-existe');
    chequeo('8. leer un id inexistente da "falta" sin lanzar' + tag, bad.ok && bad.ok.estado === 'falta' && !bad.ok.proyectos.length, JSON.stringify(bad));
    // datos no binarios y demasiado grandes
    const nb = await api('(r) => window.mdexaEscritorio.portafolio.imagen.guardar(r,"Uno-imagenes/s.png","no soy binario")', refUno);
    const ob = await api('(r) => window.mdexaEscritorio.portafolio.imagen.guardar(r,"Uno-imagenes/o.png",{length:3})', refUno);
    const gr = await api('(r) => window.mdexaEscritorio.portafolio.imagen.guardar(r,"Uno-imagenes/g.png",new Uint8Array(21*1024*1024).buffer)', refUno);
    chequeo('8. datos no binarios y de más de 20 MB se rechazan (Portafolio)' + tag, !!nb.err && !!ob.err && !!gr.err && !fs.existsSync(path.join(D.carpeta, 'Uno-imagenes', 'g.png')) && !fs.existsSync(path.join(D.carpeta, 'Uno-imagenes', 's.png')), JSON.stringify([nb, ob, gr]).slice(0, 300));
    const txtNo = await api('(r) => window.mdexaEscritorio.portafolio.escribir(r,{no:"texto"})', refUno);
    chequeo('8. escribir con contenido que no es texto se rechaza' + tag, !!txtNo.err && L.leer(D.f('Uno')) === txt);

    // canal del archivo abierto: abrir uno y atacar imagen.*
    await L.encolarAbrir(i, D.f('Dos'));
    await api('() => window.mdexaEscritorio.abrir()');
    let m2 = 0, d2 = [];
    for (const r of rutasMalas) {
      const a = await api('(p,d) => window.mdexaEscritorio.imagen.guardar(p,new Uint8Array(d).buffer)', r, png);
      const l = (await api('(p) => window.mdexaEscritorio.imagen.leer(p)', r)).ok;
      if (!a.err || l) { m2++; d2.push(JSON.stringify(r)); }
    }
    chequeo('8. canal del archivo abierto: rutas de imagen hostiles rechazadas' + tag, m2 === 0, d2.join(' '));
    const gr2 = await api('() => window.mdexaEscritorio.imagen.guardar("Dos-imagenes/g.png",new Uint8Array(21*1024*1024).buffer)');
    chequeo('8. canal del archivo abierto: más de 20 MB se rechaza' + tag, !!gr2.err && !fs.existsSync(path.join(D.carpeta, 'Dos-imagenes', 'g.png')), JSON.stringify(gr2).slice(0, 200));
    const gnb = await api('() => window.mdexaEscritorio.imagen.guardar("Dos-imagenes/n.png","texto")');
    chequeo('8. canal del archivo abierto: datos no binarios rechazados' + tag, !!gnb.err);

    // enlaces simbólicos que escapan (no se crean en Windows sin privilegios)
    if (process.platform !== 'win32') {
      fs.symlinkSync(fuera, path.join(D.carpeta, 'Tres-imagenes'), 'dir');
      const refTres = lect.proyectos.find(p => p.nombre === 'Tres.md').ref;
      const s1 = await api('(r) => window.mdexaEscritorio.portafolio.imagen.guardar(r,"Tres-imagenes/e.png",new Uint8Array([1,2]).buffer)', refTres);
      const s1b = await api('() => window.mdexaEscritorio.imagen.guardar("Tres-imagenes/e2.png",new Uint8Array([1,2]).buffer)');
      chequeo('8. carpeta de imágenes que es enlace hacia fuera: no se escribe (Portafolio)' + tag, !!s1.err && !fs.existsSync(path.join(fuera, 'e.png')), JSON.stringify(s1));
      // imagen que es un enlace hacia un archivo fuera, dentro de una carpeta de imágenes normal
      fs.mkdirSync(path.join(D.carpeta, 'Uno-imagenes'), { recursive: true });
      fs.symlinkSync(path.join(fuera, 'secreto.md'), path.join(D.carpeta, 'Uno-imagenes', 'enlace.png'));
      const s2 = await api('(r) => window.mdexaEscritorio.portafolio.imagen.guardar(r,"Uno-imagenes/enlace.png",new Uint8Array([9,9,9]).buffer)', refUno);
      const s3 = (await api('(r) => window.mdexaEscritorio.portafolio.imagen.leer(r,"Uno-imagenes/enlace.png")', refUno)).ok;
      chequeo('8. una imagen que es enlace hacia un archivo ajeno no se sobrescribe ni se lee' + tag, L.leer(path.join(fuera, 'secreto.md')) === 'NO TOCAR' && !s3, JSON.stringify([s2, s3]));
      fs.rmSync(path.join(D.carpeta, 'Tres-imagenes')); void s1b;
    }
    // nada apareció fuera de lo esperado
    const despues = arbol(R, ['perfil-']);
    const raros = despues.filter(x => !antesArbol.includes(x) && !x.startsWith('p3/') && !/^Mis proyectos ñandú\/(Nuevo- plan ñ\.md|_CON\.md|.*pwn.*|Uno-imagenes(\/.*)?|Tres-imagenes|Dos-imagenes(\/.*)?)$/.test(x));
    chequeo('8. no se escribió nada fuera de lo esperado en todo el árbol' + tag, raros.length === 0 && fs.readdirSync(fuera).sort().join() === 'secreto.md', raros.join(','));
    const inesperados = i.errores.filter(e => !/Error occurred in handler for|^\s+at /.test(e));   // los rechazos de esta sección son esperados (Electron los registra)
    chequeo('8. sin errores inesperados en la API' + tag, inesperados.length === 0, inesperados.join(' || '));
    await i.cerrar();
  });
}
