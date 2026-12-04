import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BarraPortafolio, VacioPortafolio } from '../src/componentes/portafolio/BarraPortafolio';
import { DialogoFueraDeCarpeta } from '../src/componentes/portafolio/DialogosCompartir';
import { ColorProyecto } from '../src/componentes/portafolio/ColorProyecto';

const nada = () => {};
const barra = (extra: Partial<Parameters<typeof BarraPortafolio>[0]> = {}) => renderToStaticMarkup(
  <BarraPortafolio portafolios={[{ id: 'p', nombre: 'Equipo', origenes: [] }]} activoId="p" cargando={false} ultimaLectura={null} disponible
    onElegir={nada} onNuevo={nada} onRenombrar={nada} onEliminar={nada} onArchivos={nada} onCarpeta={nada} onRefrescar={nada} onImportar={nada} onExportar={nada} onNuevoProyecto={nada} puedeCrear
    puedeCompartir onPublicar={nada} onAbrirCompartido={nada} onDesvincular={nada} onReconfirmarCompartido={nada} {...extra} />);

describe('portafolio compartido: barra y diálogos', () => {
  it('local: ofrece abrir y publicar; sin etiqueta ni aviso', () => {
    const h = barra({ info: null });
    expect(h).toContain('Abrir portafolio compartido…'); expect(h).toContain('Publicar en carpeta compartida…');
    expect(h).not.toContain('pf-comp-ins'); expect(h).not.toContain('Desvincular');
  });
  it('compartido: etiqueta, Desvincular y sin «Publicar»', () => {
    const h = barra({ info: { estado: 'ok', soloLectura: false, aviso: '' } });
    expect(h).toContain('pf-comp-ins'); expect(h).toContain('Compartido'); expect(h).toContain('Desvincular');
    expect(h).not.toContain('Publicar en carpeta compartida…'); expect(h).not.toContain('pf-comp-aviso');
  });
  it('sólo lectura, falta, permiso y dañado avisan (permiso ofrece confirmar)', () => {
    expect(barra({ info: { estado: 'ok', soloLectura: true, aviso: '' } })).toContain('Sólo lectura');
    expect(barra({ info: { estado: 'falta', soloLectura: false, aviso: 'No se encuentra la definición' } })).toContain('No se encuentra la definición');
    expect(barra({ info: { estado: 'invalido', soloLectura: false, aviso: 'No es JSON válido' } })).toContain('No es JSON válido');
    const p = barra({ info: { estado: 'permiso', soloLectura: false, aviso: 'Falta confirmar el acceso' } });
    expect(p).toContain('Confirmar acceso'); expect(p).toContain('data-estado="permiso"');
  });
  it('sin soporte (navegador sin carpetas) no ofrece compartir', () => {
    const h = barra({ puedeCompartir: false });
    expect(h).not.toContain('Abrir portafolio compartido…'); expect(h).not.toContain('Publicar en carpeta compartida…');
  });
  it('el estado vacío ofrece abrir un portafolio compartido sólo si se puede', () => {
    const con = renderToStaticMarkup(<VacioPortafolio disponible onArchivos={nada} onCarpeta={nada} onNuevoProyecto={nada} onImportar={nada} onAbrirCompartido={nada} />);
    const sin = renderToStaticMarkup(<VacioPortafolio disponible onArchivos={nada} onCarpeta={nada} onNuevoProyecto={nada} onImportar={nada} />);
    expect(con).toContain('Abrir portafolio compartido…'); expect(sin).not.toContain('Abrir portafolio compartido…');
  });
  it('el diálogo de proyectos fuera nombra la carpeta y cada proyecto, en singular y plural', () => {
    const uno = renderToStaticMarkup(<DialogoFueraDeCarpeta fuera={['otro.md']} carpeta="Equipo" onOtra={nada} onDejar={nada} onCerrar={nada} />);
    expect(uno).toContain('otro.md'); expect(uno).toContain('«Equipo»'); expect(uno).toContain('Este proyecto está fuera:');
    expect(uno).toContain('Publicar sin ellos'); expect(uno).toContain('Elegir otra carpeta…');
    expect(renderToStaticMarkup(<DialogoFueraDeCarpeta fuera={['a.md', 'b.md']} carpeta="E" onOtra={nada} onDejar={nada} onCerrar={nada} />)).toContain('Estos proyectos están fuera:');
  });
  it('el color: la casilla «Sugerir a todo el equipo» sólo existe en portafolios compartidos', () => {
    const local = renderToStaticMarkup(<ColorProyecto proyecto="Alfa" actual={0} elegido={undefined} onElegir={nada} />);
    const comp = renderToStaticMarkup(<ColorProyecto proyecto="Alfa" actual={0} elegido={undefined} onElegir={nada} onEquipo={nada} />);
    expect(local).not.toContain('Sugerir este color'); expect(comp).toBeTruthy();
  });
});
