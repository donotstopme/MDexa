import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { manualHtml, normaliza } from '../src/original/manual';
import { DialogoManual } from '../src/componentes/DialogoManual';

describe('Manual de uso', () => {
  const h = manualHtml();
  it('no deja marcadores sin resolver y trae íconos, insignias y teclas reales', () => {
    expect(h).not.toMatch(/\{\{/); expect(h).toContain('<svg class="ic"'); expect(h).toContain('class="tam tam-L"'); expect(h).toContain('class="pri pri-Alta"'); expect(h).toContain('<kbd>');
  });
  it('tiene las 49 secciones con su índice', () => {
    expect((h.match(/<h2 id="man-\d+"/g) || []).length).toBe(49);
    expect((h.match(/<nav>.*?<\/nav>/s)![0].match(/<a href="#man-\d+"/g) || []).length).toBe(49);
    for (const s of ['Para qué sirve', 'Trabajo en equipo', 'Tamaños', 'Línea de tiempo', 'Tablero', 'Calendario', 'Notas', 'Bitácora', 'Respaldos', 'Nuevo sprint', 'Importar y exportar', 'Imágenes', 'Dependencias', 'Subtareas', 'Deshacer', 'Reporte semanal', 'Menciones', 'Actividades recurrentes', 'Modo presentación', 'Carga por persona', 'Exportar al calendario', 'Idioma']) expect(h).toContain(s);
  });
  it('la versión inglesa tiene las mismas secciones (mismos ids) y sin marcadores', () => {
    const en = manualHtml('en'), ids = (x: string) => [...x.matchAll(/<h2 id="(man-\d+)"/g)].map(m => m[1]);
    expect(ids(en)).toEqual(ids(h)); expect(ids(en).length).toBe(49);
    expect(en).not.toMatch(/\{\{/); expect(en).toContain('Language'); expect(en).toContain('Take to edit'); expect(en).toContain('What’s new');
    const marc = (x: string) => (x.match(/\{\{[a-zA-Z]+(:[A-Za-z]+(:\d+)?)?\}\}/g) || []).length;
    expect(marc(manualHtml('en'))).toBe(0);
  });
  it('está adaptado a esta aplicación (sin referencias al HTML original ni a funciones que no existen)', () => {
    expect(h).not.toContain('mdexa.html'); expect(h).not.toContain('Explorar…'); expect(h).not.toContain('Archivos recientes'); expect(h).not.toContain('el HTML más reciente');
    expect(h).toContain('Al abrir la aplicación'); expect(h).toContain('aplicación de escritorio'); expect(h).toContain('<kbd>1</kbd> a <kbd>6</kbd>');
  });
  it('la ventana tiene buscador, resultado, imprimir y cerrar', () => {
    const d = renderToStaticMarkup(<DialogoManual onCerrar={() => {}} />);
    for (const s of ['Manual de uso', 'type="search"', 'Buscar en el manual', 'Imprimir', 'Cerrar', 'aria-live="polite"']) expect(d).toContain(s);
  });
  it('normaliza para buscar sin acentos ni mayúsculas', () => expect(normaliza('  Línea de TIEMPO ')).toBe('linea de tiempo'));
});
