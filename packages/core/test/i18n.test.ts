import { describe, expect, it } from 'vitest';
import { detectarIdioma, EN, traducir } from '../src/i18n';

describe('idioma', () => {
  it('detecta el idioma del equipo y cae a español', () => {
    expect(detectarIdioma(['en-US', 'es'])).toBe('en');
    expect(detectarIdioma(['es-MX'])).toBe('es');
    expect(detectarIdioma(['fr-FR', 'en-GB'])).toBe('en');
    expect(detectarIdioma(['fr-FR'])).toBe('es');
    expect(detectarIdioma([])).toBe('es');
    expect(detectarIdioma(undefined)).toBe('es');
  });
  it('traduce, deja en español lo que no tiene traducción y rellena valores', () => {
    expect(traducir('en', 'Reporte')).toBe('Report');
    expect(traducir('es', 'Reporte')).toBe('Reporte');
    expect(traducir('en', 'texto sin traducir')).toBe('texto sin traducir');
    expect(traducir('en', 'Guardado {h}', { h: '10:00' })).toBe('Saved 10:00');
  });
  it('elige singular o plural', () => {
    expect(traducir('es', '{n} {n|aviso|avisos} sin ver', { n: 1 })).toBe('1 aviso sin ver');
    expect(traducir('es', '{n} {n|aviso|avisos} sin ver', { n: 3 })).toBe('3 avisos sin ver');
    expect(traducir('en', '{n} {n|aviso|avisos} sin ver', { n: 1 })).toBe('1 unseen notice');
    expect(traducir('en', '{n} {n|aviso|avisos} sin ver', { n: 2 })).toBe('2 unseen notices');
  });
  it('cada traducción conserva los mismos marcadores que el original', () => {
    const marcas = (s: string) => [...s.matchAll(/\{(\w+)/g)].map(m => m[1]).sort().join();
    for (const [es, en] of Object.entries(EN)) expect(marcas(en), es).toBe(marcas(es));
  });
});
