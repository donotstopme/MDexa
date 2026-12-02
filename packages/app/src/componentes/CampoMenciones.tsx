import { useRef, useState } from 'react';
import { colorAutor, iniciales, insertarMencion, mencionesEn, sugerirMencion } from '@mdexa/core';
import { t, useIdioma } from '../estado/idioma';

/** Texto con las @menciones resaltadas (y la tuya aparte) */
export function TextoMenciones({ texto, personas, usuario }: { texto: string; personas: string[]; usuario: string }) {
  const chars = [...texto], out: React.ReactNode[] = []; let pos = 0;
  mencionesEn(texto, personas).forEach((m, k) => {
    out.push(chars.slice(pos, m.i).join(''));
    const yo = !!usuario && m.nombre.toLowerCase() === usuario.toLowerCase();
    out.push(<span key={k} className={`mencion ${yo ? 'yo' : ''}`} title={yo ? t('Te mencionaron a ti') : t('Mención a {n}', { n: m.nombre })}>{chars.slice(m.i, m.i + m.len).join('')}</span>);
    pos = m.i + m.len;
  });
  out.push(chars.slice(pos).join(''));
  return <>{out}</>;
}

/** Cuadro de texto con @menciones y autocompletar de personas (lo usan las notas y los avisos) */
export function CampoMenciones({ valor, onChange, personas, usuario, placeholder, rows = 3, autoFocus, disabled, onEnviar }: {
  valor: string; onChange(v: string): void; personas: string[]; usuario: string; placeholder?: string; rows?: number; autoFocus?: boolean; disabled?: boolean; onEnviar?(): void;
}) {
  useIdioma();
  const [sug, setSug] = useState<{ ini: number; lista: string[]; sel: number } | null>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const revisar = (t: string, cursor: number) => { const s = sugerirMencion(t, cursor, personas); setSug(s ? { ...s, sel: 0 } : null); };
  const elegir = (nombre: string) => {
    if (!sug || !ta.current) return;
    const r = insertarMencion(valor, sug.ini, ta.current.selectionStart, nombre);
    onChange(r.texto); setSug(null);
    setTimeout(() => { ta.current?.setSelectionRange(r.cursor, r.cursor); ta.current?.focus(); }, 0);
  };
  const tecla = (e: React.KeyboardEvent) => {
    if (sug) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setSug({ ...sug, sel: (sug.sel + (e.key === 'ArrowDown' ? 1 : -1) + sug.lista.length) % sug.lista.length }); return; }
      if ((e.key === 'Enter' && !e.ctrlKey && !e.metaKey) || e.key === 'Tab') { e.preventDefault(); elegir(sug.lista[sug.sel]!); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setSug(null); return; }
    }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && onEnviar) { e.preventDefault(); onEnviar(); }
  };
  return (
    <div className="men-wrap">
      <textarea ref={ta} rows={rows} value={valor} disabled={disabled} autoFocus={autoFocus} placeholder={placeholder}
        onChange={e => { onChange(e.target.value); revisar(e.target.value, e.target.selectionStart); }} onKeyDown={tecla}
        onClick={e => revisar(valor, (e.target as HTMLTextAreaElement).selectionStart)} onBlur={() => setTimeout(() => setSug(null), 150)} />
      {sug && (
        <div className="men-sug" role="listbox" aria-label={t('Personas')}>
          <div className="men-tit">{t('Mencionar a…')}</div>
          {sug.lista.map((p, i) => (
            <button key={p} type="button" role="option" className={i === sug.sel ? 'sel' : ''} onMouseDown={e => { e.preventDefault(); elegir(p); }}>
              <span className="avatar" style={{ '--h': colorAutor(p) } as React.CSSProperties}>{iniciales(p)}</span>{p}{p === usuario && <span className="nd"> {t('(tú)')}</span>}</button>
          ))}
        </div>
      )}
    </div>
  );
}
