import { useEffect, useRef, useState } from 'react';
import { Ico } from '../original/iconos';
import { t, useIdioma } from '../estado/idioma';

export function FormMeta({ meta, onCerrar, onGuardar }: { meta: { proyecto: string; inicio: string; fin: string }; onCerrar(): void; onGuardar(r: { proyecto: string; inicio: string; fin: string }): void }) {
  useIdioma();
  const dlg = useRef<HTMLDialogElement>(null);
  const [f, setF] = useState({ proyecto: meta.proyecto, inicio: meta.inicio, fin: meta.fin });
  useEffect(() => { dlg.current?.showModal(); }, []);
  return (
    <dialog ref={dlg} onClose={onCerrar}>
      <form noValidate onSubmit={e => {
        e.preventDefault();
        if (!f.inicio || !f.fin) { window.alert(t('Las fechas de inicio y fin de la meta son obligatorias.')); return; }
        if (f.fin < f.inicio) { window.alert(t('La meta fin no puede ser anterior a la meta inicio.')); return; }
        onGuardar({ ...f, proyecto: f.proyecto.trim() }); onCerrar();
      }}>
        <h2><Ico n="bandera" t={20} /> {t('Meta del proyecto')}</h2>
        <p>{t('Periodo en el que se debe completar el desarrollo. Las fechas son obligatorias.')}</p>
        <div className="grid">
          <label className="todo">{t('Nombre del proyecto')}<input placeholder={t('Opcional')} value={f.proyecto} onChange={e => setF({ ...f, proyecto: e.target.value })} /></label>
          <label><span>{t('Meta inicio')} <b>*</b></span><input type="date" value={f.inicio} autoFocus={!f.inicio} onChange={e => setF({ ...f, inicio: e.target.value })} /></label>
          <label><span>{t('Meta fin')} <b>*</b></span><input type="date" value={f.fin} autoFocus={!!f.inicio} onChange={e => setF({ ...f, fin: e.target.value })} /></label>
        </div>
        <div className="pie"><span /><div className="barra"><button type="button" onClick={onCerrar}><Ico n="x" /> {t('Cancelar')}</button><button type="submit" className="prim"><Ico n="check" /> {t('Guardar')}</button></div></div>
      </form>
    </dialog>
  );
}
