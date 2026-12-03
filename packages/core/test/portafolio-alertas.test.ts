import { describe, expect, it } from 'vitest';
import { alertasResumen, calcularCarga, conflictosDeCarga, documentoNuevo, type Actividad, type Documento } from '../src';

const HOY = '2026-12-07';   // lunes
const act = (p: Partial<Actividad>): Actividad => ({
  id: 1, negocio: '', actividad: 'x', tamano: 'M', prioridad: '', etiquetas: [], depende: [], repite: '', responsable: 'Marta',
  inicio: '2026-12-07', fin: '2026-12-11', estado: 'Planeado', terminada: '', ...p,
});
/** Una semana completa de trabajo de `h` horas en un proyecto (XL = 40 h, M = 8 h, S = 4 h) */
const en = (proyecto: string, id: number, tamano: string, extra: Partial<Actividad> = {}) => act({ id, negocio: `${proyecto} › Área`, tamano: tamano as Actividad['tamano'], ...extra });

describe('conflictos de carga entre proyectos', () => {
  it('suma lo que la persona tiene en cada proyecto: 3 en Alfa + 4 en Beta superan 40 h', () => {
    const acts = [en('Alfa', 1, 'L'), en('Alfa', 2, 'M'), en('Alfa', 3, 'M'), en('Beta', 4, 'L'), en('Beta', 5, 'M'), en('Beta', 6, 'M'), en('Beta', 7, 'S')];
    const c = conflictosDeCarga(acts, HOY);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ persona: 'Marta', semana: '2026-12-07', capacidad: 40, total: 68 });
    expect(c[0]!.desglose).toEqual([{ proyecto: 'Beta', h: 36, n: 4 }, { proyecto: 'Alfa', h: 32, n: 3 }]);
  });

  it('reutiliza el cálculo de Carga: el total de la semana es el mismo que muestra esa vista', () => {
    const acts = [en('Alfa', 1, 'XL'), en('Beta', 2, 'M')];
    const carga = calcularCarga(acts, HOY, 4).filas.find(f => f.p === 'Marta')!.celdas[0]!.h;
    expect(conflictosDeCarga(acts, HOY)[0]!.total).toBe(Math.round(carga * 10) / 10);
  });

  it('no avisa si cabe, si todo es de un solo proyecto o si falta responsable; el umbral es configurable', () => {
    expect(conflictosDeCarga([en('Alfa', 1, 'L'), en('Beta', 2, 'M')], HOY)).toEqual([]);                       // 24 h
    expect(conflictosDeCarga([en('Alfa', 1, 'XL'), en('Alfa', 2, 'XL')], HOY)).toEqual([]);                      // 80 h pero un solo proyecto
    expect(conflictosDeCarga([en('Alfa', 1, 'XL', { responsable: '' }), en('Beta', 2, 'XL', { responsable: '' })], HOY)).toEqual([]);
    expect(conflictosDeCarga([en('Alfa', 1, 'L'), en('Beta', 2, 'M')], HOY, 20)).toHaveLength(1);                // con 20 h de capacidad sí
    expect(conflictosDeCarga([en('Alfa', 1, 'L'), en('Beta', 2, 'M')], HOY, 0)).toEqual([]);                     // capacidad inválida: se usa la normal
  });

  it('no cuenta lo terminado ni las semanas fuera de la ventana; ordena por persona y semana', () => {
    const fuera = [en('Alfa', 1, 'XL', { inicio: '2027-02-01', fin: '2027-02-05' }), en('Beta', 2, 'XL', { inicio: '2027-02-01', fin: '2027-02-05' })];
    expect(conflictosDeCarga(fuera, HOY)).toEqual([]);
    expect(conflictosDeCarga([en('Alfa', 1, 'XL', { estado: 'Terminado' }), en('Beta', 2, 'XL')], HOY)).toEqual([]);
    const dos = conflictosDeCarga([en('Alfa', 1, 'XL', { responsable: 'Zoe' }), en('Beta', 2, 'XL', { responsable: 'Zoe' }), en('Alfa', 3, 'XL', { responsable: 'Ana' }), en('Beta', 4, 'XL', { responsable: 'Ana' })], HOY);
    expect(dos.map(x => x.persona)).toEqual(['Ana', 'Zoe']);
  });
});

describe('alertas del Resumen', () => {
  const doc = (nombre: string, extra: Partial<Documento> = {}, acts: Actividad[] = []): Documento => ({ ...documentoNuevo({ proyecto: nombre, inicio: '2026-10-01', fin: '2026-12-31' }), actividades: acts, ...extra });
  const base = (a: Partial<Actividad>) => act({ negocio: 'N', ...a });

  it('sin nada que avisar, ninguna alerta', () => {
    const d = doc('Alfa', {}, [base({ id: 1, estado: 'Terminado', terminada: '2026-11-01', fin: '2026-11-01' })]);
    expect(alertasResumen({ proyectos: [{ ref: 'a', nombre: 'Alfa', doc: d }], actividades: d.actividades, hoy: HOY })).toEqual([]);
  });

  it('proyecto atrasado, vencidas sin responsable y dependencias bloqueadas', () => {
    const d = doc('Beta', {}, [
      base({ id: 1, fin: '2026-11-20', responsable: '' }),                              // vencida sin responsable
      base({ id: 2, fin: '2026-12-20', depende: [1] }),                                  // bloqueada por la 1
      ...[3, 4, 5].map(i => base({ id: i, fin: '2026-11-25', estado: 'En progreso' })),  // más vencidas: el ritmo se pone en rojo
    ]);
    const a = alertasResumen({ proyectos: [{ ref: 'b', nombre: 'Beta', doc: d }], actividades: d.actividades, hoy: HOY });
    const tipos = a.map(x => x.tipo);
    expect(tipos).toContain('sinResponsable'); expect(tipos).toContain('bloqueadas');
    expect(a.find(x => x.tipo === 'sinResponsable')).toMatchObject({ proyecto: 'Beta', n: 1, id: 'sinResponsable:b' });
    expect(a.find(x => x.tipo === 'bloqueadas')).toMatchObject({ proyecto: 'Beta', n: 1 });
    // las altas van primero
    const i = a.findIndex(x => x.gravedad === 'media'); expect(a.slice(0, i < 0 ? a.length : i).every(x => x.gravedad === 'alta')).toBe(true);
  });

  it('hitos vencidos (alta) y en riesgo (media) de cualquier proyecto', () => {
    const d = doc('Gamma', { hitos: [
      { id: 1, nombre: 'Entrega', fecha: '2026-12-01', negocios: [], cumplido: '', descripcion: '' },      // venció
      { id: 2, nombre: 'Cierre', fecha: '2026-12-30', negocios: [], cumplido: '', descripcion: '' },      // en tiempo
      { id: 3, nombre: 'Ya hecho', fecha: '2026-11-01', negocios: [], cumplido: '2026-11-01', descripcion: '' },
    ] });
    const a = alertasResumen({ proyectos: [{ ref: 'g', nombre: 'Gamma', doc: d }], actividades: [], hoy: HOY }).filter(x => x.tipo === 'hito');
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ gravedad: 'alta', estadoHito: 'Vencido', texto: 'Entrega', proyecto: 'Gamma', hitoId: 1 });
  });

  it('personas sobrecargadas en varios proyectos: una alerta por persona con el desglose de su peor semana', () => {
    const acts = [en('Alfa', 1, 'XL'), en('Beta', 2, 'XL'), en('Beta', 3, 'M', { inicio: '2026-12-14', fin: '2026-12-18' })];
    const a = alertasResumen({ proyectos: [], actividades: acts, hoy: HOY }).filter(x => x.tipo === 'sobrecarga');
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ persona: 'Marta', id: 'sobrecarga:Marta', n: 1, semana: '2026-12-07', total: 80, capacidad: 40, gravedad: 'alta' });
    expect(a[0]!.desglose!.map(x => x.proyecto).sort()).toEqual(['Alfa', 'Beta']);
  });

  it('es determinista: la misma entrada da lo mismo, sin depender del reloj', () => {
    const d = doc('Beta', {}, [base({ id: 1, fin: '2026-11-20', responsable: '' })]);
    const e = { proyectos: [{ ref: 'b', nombre: 'Beta', doc: d }], actividades: d.actividades, hoy: HOY, ahora: 1 };
    expect(alertasResumen(e)).toEqual(alertasResumen(e));
  });
});
