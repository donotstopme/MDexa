import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { calcularNovedades, firmaAviso, foto, parseMD } from '@mdexa/core';
import { DialogoAvisos } from '../src/componentes/DialogoAvisos';
import { DialogoNovedades } from '../src/componentes/DialogoNovedades';

const MD = `# P

- Proyecto: P
- Versión de MDexa: 18 (v1.37.1)

| ID | Negocio | Actividad | Estado |
|---|---|---|---|
| 1 | Tienda | Uno | Planeado |

## Avisos

- A1 | Vacaciones | 2026-12-15 | 2026-12-19 | Ana López | 2026-12-01T10:00:00.000Z | pendiente | Viaje familiar. @Luis cubre
- A2 | Guardias | 2026-12-07 |  | Sofía | 2026-12-01T11:00:00.000Z | hecha | Semana del 7: @Luis
- A3 | Vacaciones |  | 2026-11-20 | Marta | 2026-11-01T09:00:00.000Z | pendiente | Cierre de año
`;
const doc = parseMD(MD), sin = (h: string) => h.replaceAll('<!-- -->', '');
const aviso = (o: Partial<Parameters<typeof DialogoAvisos>[0]> = {}) => sin(renderToStaticMarkup(<DialogoAvisos doc={doc} usuario="Luis" hoy="2026-12-02" escritura={{ ok: true, msg: '' }} nuevos={new Set()}
  onGuardar={async () => true} onMarcar={() => {}} onBorrar={() => {}} onCerrar={() => {}} {...o} />));

describe('Avisos (tablón del equipo)', () => {
  it('muestra los vigentes por categoría, con fechas, mención y autor; los hechos y vencidos quedan aparte', () => {
    const h = aviso();
    expect(h).toContain('1 vigente'); expect(h).toContain('Vacaciones'); expect(h).toMatch(/15.dic – 19.dic/); expect(h).toContain('class="mencion yo"');
    expect(h).toContain('Ana López'); expect(h).toContain('me-mencionan');
    expect(h).not.toContain('Cierre de año'); expect(h).not.toContain('Semana del 7');
    expect(h).toContain('Ver hechos y vencidos (2)'); expect(h).toContain('>Todas <');
  });
  it('las categorías son dinámicas (con sus contadores) y se sugieren al escribir', () => {
    const h = aviso();
    expect(h).toContain('aria-label="Categorías"'); expect(h).toContain('aria-pressed="true"');
    expect(aviso({ nuevos: new Set(doc.avisos.map(firmaAviso)) })).toContain('Nuevo');
  });
  it('sin permiso de escritura no se puede agregar, marcar ni borrar', () => {
    const h = aviso({ escritura: { ok: false, msg: 'Ana está editando' } });
    expect(h).toContain('Ana está editando'); expect(h).not.toContain('aria-label="Eliminar aviso"'); expect(h).toContain('disabled=""');
    expect(aviso()).toContain('aria-label="Eliminar aviso"'); expect(aviso()).toContain('aria-label="Editar aviso"');
  });
  it('sin avisos explica para qué sirve', () => {
    expect(aviso({ doc: { ...doc, avisos: [] } })).toContain('Todavía no hay avisos');
  });
  it('Novedades lista los avisos sin ver, con mención', () => {
    const nov = calcularNovedades(doc, foto(doc.actividades, doc.hitos), new Set(), 'Luis', new Set(), '2026-12-02');
    const h = sin(renderToStaticMarkup(<DialogoNovedades doc={doc} nov={nov} usuario="Luis" vistoFecha="2026-12-01T00:00:00.000Z" acc={{ ir() {}, notas() {} }}
      onVisto={() => {}} onNotaVista={() => {}} onTodo={() => {}} onSoloNovedades={() => {}} onBitacora={() => {}} onCerrar={() => {}} />));
    expect(h).toContain('Avisos'); expect(h).toContain('@ Mención'); expect(h).toContain('Vacaciones'); expect(h).toContain('Ana López');
  });
});
