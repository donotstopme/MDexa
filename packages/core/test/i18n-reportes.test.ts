import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { analizarReporte, datosSemana, fijarIdiomaCore, generarICS, parseMD, reporteMd, textoSemanal } from '../src';

import { readFileSync } from 'node:fs';

const doc = parseMD(readFileSync(new URL('./fixtures/demo.md', import.meta.url), 'utf8'));
const hoy = '2026-11-30';

describe('reportes en inglés', () => {
  beforeEach(() => fijarIdiomaCore('en'));
  afterEach(() => fijarIdiomaCore('es'));

  it('el reporte .md sale en inglés y conserva estados y datos', () => {
    const md = reporteMd(doc, analizarReporte(doc, hoy), { nombreApp: 'MDexa', version: '1', ahora: new Date('2026-11-30T10:00:00') });
    expect(md).toContain('## Overview');
    expect(md).toContain('## Who did what');
    expect(md).toContain('| Business | Activity | Size | Owner |');
    expect(md).toContain('Definir alcance del portal');
    expect(md).toContain('| In progress |');
    expect(md).toContain('Overdue by');
    expect(md).not.toContain('Resumen general');
  });
  it('el reporte semanal sale en inglés', () => {
    const r = textoSemanal(doc, datosSemana(doc, 0, hoy), false, { archivo: 'demo.md', nombreApp: 'MDexa', hoy });
    expect(r.titulo).toContain('Weekly progress');
    expect(r.cuerpo).toContain('OVERDUE');
    expect(r.cuerpo).toContain('Generated with MDexa');
  });
  it('el .ics traduce la descripción pero no el PRODID ni los UID', () => {
    const ics = generarICS(doc, doc.actividades, false, 'demo.md', new Date('2026-11-30T10:00:00Z'));
    expect(ics).toContain('Owner: Marta');
    expect(ics).toContain('PRODID:-//MDexa//ES');
    expect(ics).toContain('@mdexa');
    expect(ics).not.toContain('Responsable:');
  });
  it('en español no cambia', () => {
    fijarIdiomaCore('es');
    const md = reporteMd(doc, analizarReporte(doc, hoy), { nombreApp: 'MDexa', version: '1' });
    expect(md).toContain('## Resumen general');
  });
});
