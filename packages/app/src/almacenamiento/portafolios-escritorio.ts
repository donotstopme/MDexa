import { tr, type ApiEscritorio } from '@mdexa/core';
import type { Local } from './local';
import { CLAVE_PORTAFOLIOS, type AlmacenCompartido, type AlmacenPortafolios, type Portafolio } from './portafolios';
import { esArchivoMDexa } from './portafolios-validar';

/** Mensaje limpio de un error de IPC ("Error invoking remote method 'x': Error: texto") */
const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']*':\s*(Error:\s*)?/, '') || 'No se pudo escribir el archivo';

/** Escritorio: el proceso principal guarda id -> ruta; aquí sólo hay ids y nombres. `local` guarda la lista de portafolios. */
export function crearPortafoliosEscritorio(api: ApiEscritorio, local: Local): AlmacenPortafolios {
  const urls = new Map<string, string | null>();
  const liberar = (ref?: string) => { for (const [k, u] of urls) if (!ref || k.startsWith(ref + '\0')) { if (u) URL.revokeObjectURL(u); urls.delete(k); } };
  const cs = api.portafolio.compartido;
  const compartido: AlmacenCompartido | undefined = cs ? {
    async elegirCarpeta() { try { return await cs.elegirCarpeta(); } catch { return null; } },
    async definiciones(dir) { try { return await cs.definiciones(dir); } catch { return []; } },
    async leerDefinicion(dir, archivo) { try { return await cs.leer(dir, archivo); } catch { return { estado: 'falta' }; } },
    async sondear(dir, archivo) { try { return await cs.sondear(dir, archivo); } catch { return null; } },
    async resolver(dir, tipo, ruta) { try { return await cs.resolver(dir, tipo, ruta); } catch { return null; } },
    async rutaRelativa(dir, origen) { try { return await cs.rutaRelativa(dir, origen); } catch { return null; } },
    async escribirDefinicion(dir, archivo, texto, esperado) { try { return await cs.escribir(dir, archivo, texto, esperado); } catch (e) { return { ok: false, motivo: 'error', aviso: mensajeDe(e) }; } },
    async puedeEscribir(dir) { try { return await cs.puedeEscribir(dir); } catch { return false; } },
    async pedirPermiso(dir) { try { await cs.definiciones(dir); return true; } catch { return false; } },
  } : undefined;
  return {
    ...(compartido ? { compartido } : {}),
    imagenes: {
      disponible: () => !!api.portafolio?.imagen,
      acceso: async () => true,
      pedirCarpeta: async () => ({ ok: true }),
      async guardar(ref, ruta, datos) {
        try { await api.portafolio.imagen.guardar(ref, ruta, await datos.arrayBuffer()); } catch (e) { throw new Error(mensajeDe(e)); }
        urls.set(ref + '\0' + ruta, URL.createObjectURL(datos));
      },
      async url(ref, ruta) {
        const k = ref + '\0' + ruta;
        if (urls.has(k)) return urls.get(k) ?? null;
        const b = await api.portafolio.imagen.leer(ref, ruta);
        const u = b ? URL.createObjectURL(new Blob([b])) : null;
        urls.set(k, u); return u;
      },
      async borrar(ref, ruta) { await api.portafolio.imagen.borrar(ref, ruta); const k = ref + '\0' + ruta, u = urls.get(k); if (u) URL.revokeObjectURL(u); urls.delete(k); },
      liberar,
    },
    disponible: () => !!api.portafolio,
    async listar() { try { return (await local.get<Portafolio[]>(CLAVE_PORTAFOLIOS)) ?? []; } catch { return []; } },
    guardar: ps => local.set(CLAVE_PORTAFOLIOS, ps),
    async agregarArchivos() { try { return await api.portafolio.agregarArchivos(); } catch { return null; } },
    async agregarCarpeta() { try { return await api.portafolio.agregarCarpeta(); } catch { return null; } },
    async quitarOrigen(id) { try { await api.portafolio.quitar(id); } catch { /* ya no estaba */ } },
    async leer(origen) {
      try {
        const r = await api.portafolio.leer(origen);
        return { estado: r.estado, proyectos: r.proyectos.filter(p => esArchivoMDexa(p.texto)) };
      } catch { return { estado: 'falta', proyectos: [] }; }
    },
    async modificados(refs) { try { return await api.portafolio.modificados(refs); } catch { return {}; } },
    async releer(ref) { try { return await api.portafolio.releer(ref); } catch { return null; } },
    async escribir(ref, texto) {
      try { await api.portafolio.escribir(ref, texto); }
      catch (e) { throw new Error(mensajeDe(e)); }
    },
    async pistas(ids) { try { return await api.portafolio.pistas(ids); } catch { return {}; } },
    async reconectar(o) {
      try {
        const r = await api.portafolio.reconectar({ tipo: o.tipo, nombre: o.nombre, ...(o.pista ? { pista: o.pista } : {}) });
        if (r?.elegido) return { aviso: tr('Elegiste «{h}», pero el portafolio esperaba «{n}».', { h: r.elegido, n: o.nombre }) };
        return r ? { origen: r.origen } : null;
      } catch (e) { throw new Error(mensajeDe(e)); }
    },
    async crearProyecto(p) {
      try { return await api.portafolio.crear(p.nombre, p.texto, p.carpeta); }
      catch (e) { throw new Error(mensajeDe(e)); }
    },
    async permisoEscritura(ref) { try { return !!(await api.portafolio.releer(ref)); } catch { return false; } },
    async pedirPermiso(origen) { try { return (await api.portafolio.leer(origen)).estado === 'ok'; } catch { return false; } },
  };
}
