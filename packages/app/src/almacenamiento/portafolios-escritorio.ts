import type { ApiEscritorio } from '@mdexa/core';
import type { Local } from './local';
import { CLAVE_PORTAFOLIOS, type AlmacenPortafolios, type Portafolio } from './portafolios';
import { esArchivoMDexa } from './portafolios-validar';

/** Mensaje limpio de un error de IPC ("Error invoking remote method 'x': Error: texto") */
const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']*':\s*(Error:\s*)?/, '') || 'No se pudo escribir el archivo';

/** Escritorio: el proceso principal guarda id -> ruta; aquí sólo hay ids y nombres. `local` guarda la lista de portafolios. */
export function crearPortafoliosEscritorio(api: ApiEscritorio, local: Local): AlmacenPortafolios {
  return {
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
    async permisoEscritura(ref) { try { return !!(await api.portafolio.releer(ref)); } catch { return false; } },
    async pedirPermiso(origen) { try { return (await api.portafolio.leer(origen)).estado === 'ok'; } catch { return false; } },
  };
}
