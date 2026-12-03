import { useEffect, useRef, useState } from 'react';
import { Ico } from '../original/iconos';
import { t, useIdioma } from '../estado/idioma';

export function FormMeta({ meta, onCerrar, onGuardar, titulo, texto }: { meta: { proyecto: string; inicio: string; fin: string }; onCerrar(): void; onGuardar(r: { proyecto: string; inicio: string; fin: string }): void | Promise<boolean>;
  /** Para el Portafolio (título y texto propios) */
  titulo?: string; texto?: string }) {
  useIdioma();
  const dlg = useRef<HTMLDialogElement>(null);
  const [ocupado, setOcupado] = useState(false);
  const [f, setF] = useState({ proyecto: meta.proyecto, inicio: meta.inicio, fin: meta.fin });
  useEffect(() => { dlg.current?.showModal(); }, []);
  return (
    <dialog ref={dlg} onClose={onCerrar}>
      <form noValidate onSubmit={async e => {
        e.preventDefault();
        if (!f.inicio || !f.fin) { window.alert(t('Las fechas de inicio y fin de la meta son obligatorias.')); return; }
        if (f.fin < f.inicio) { window.alert(t('La meta fin no puede ser anterior a la meta inicio.')); return; }
        // Si quien guarda es asíncrono (Portafolio: toma el proyecto antes), un `false` deja el formulario abierto con lo escrito
        const r = onGuardar({ ...f, proyecto: f.proyecto.trim() });
        if (r && typeof (r as Promise<boolean>).then === 'function') { setOcupado(true); const ok = await r; setOcupado(false); if (!ok) return; }
        onCerrar();
      }}>
        <h2><Ico n="bandera" t={20} /> {titulo ?? t('Meta del proyecto')}</h2>
        <p>{texto ?? t('Periodo en el que se debe completar el desarrollo. Las fechas son obligatorias.')}</p>
        <div className="grid">
          <label className="todo">{t('Nombre del proyecto')}<input placeholder={t('Opcional')} value={f.proyecto} onChange={e => setF({ ...f, proyecto: e.target.value })} /></label>
          <label><span>{t('Meta inicio')} <b>*</b></span><input type="date" value={f.inicio} autoFocus={!f.inicio} onChange={e => setF({ ...f, inicio: e.target.value })} /></label>
          <label><span>{t('Meta fin')} <b>*</b></span><input type="date" value={f.fin} autoFocus={!!f.inicio} onChange={e => setF({ ...f, fin: e.target.value })} /></label>
        </div>
        <div className="pie"><span /><div className="barra"><button type="button" onClick={onCerrar}><Ico n="x" /> {t('Cancelar')}</button><button type="submit" className="prim" disabled={ocupado}><Ico n="check" /> {t('Guardar')}</button></div></div>
      </form>
    </dialog>
  );
}
