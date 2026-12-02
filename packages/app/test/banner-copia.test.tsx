import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Banner, type Props } from '../src/componentes/Banner';

const base: Props = { hayArchivo: true, modo: 'lectura', masNuevo: false, versionArchivo: '', puedeEscribir: true, candado: null, usuario: 'Ana', guardado: null, puedeDeshacer: false, puedeRehacer: false,
  onTomar() {}, onSoltar() {}, onLiberar() {}, onDeshacer() {}, onRehacer() {}, onAbrir() {} };

describe('Banner en copia local', () => {
  it('en lectura: Solo lectura con botón Editar (color solo)', () => {
    const h = renderToStaticMarkup(<Banner {...base} copiaLocal={{ restaurada: false, sinDescargar: false }} />);
    expect(h).toContain('estado solo'); expect(h).toContain('Solo lectura'); expect(h).toContain('Usa Chrome o Edge para trabajo en equipo'); expect(h).toContain('Editar');
  });
  it('copia restaurada: avisa que puede no ser la más reciente', () => {
    expect(renderToStaticMarkup(<Banner {...base} copiaLocal={{ restaurada: true, sinDescargar: false }} />)).toContain('Copia de este navegador; puede no ser la más reciente');
  });
  it('editando: «Editando una copia local», cambios sin descargar y Salir de edición (color mio)', () => {
    const h = renderToStaticMarkup(<Banner {...base} modo="edicion" copiaLocal={{ restaurada: false, sinDescargar: true }} />);
    expect(h).toContain('estado mio'); expect(h).toContain('Editando una copia local'); expect(h).toContain('Hay cambios sin descargar'); expect(h).toContain('Salir de edición');
    expect(renderToStaticMarkup(<Banner {...base} modo="edicion" copiaLocal={{ restaurada: false, sinDescargar: false }} />)).toContain('Guarda con Más → Descargar copia .md');
  });
  it('un archivo de versión más nueva sigue siendo sólo lectura', () => {
    expect(renderToStaticMarkup(<Banner {...base} masNuevo copiaLocal={{ restaurada: false, sinDescargar: false }} />)).toContain('versión más nueva');
  });
});
