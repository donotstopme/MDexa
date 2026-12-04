// Preload (sandbox): sólo puede usar `electron`; expone una API mínima y fija a la página.
import { contextBridge, ipcRenderer } from 'electron';
import type { ApiEscritorio } from '@mdexa/core';

const api: ApiEscritorio = {
  plataforma: process.platform,
  abrir: () => ipcRenderer.invoke('archivo:abrir'),
  abrirUltimo: () => ipcRenderer.invoke('archivo:ultimo'),
  releer: () => ipcRenderer.invoke('archivo:releer'),
  escribir: texto => ipcRenderer.invoke('archivo:escribir', texto),
  crear: (nombre, texto) => ipcRenderer.invoke('archivo:crear', nombre, texto),
  imagen: {
    guardar: (ruta, datos) => ipcRenderer.invoke('imagen:guardar', ruta, datos),
    leer: ruta => ipcRenderer.invoke('imagen:leer', ruta),
    borrar: ruta => ipcRenderer.invoke('imagen:borrar', ruta),
  },
  portafolio: {
    agregarArchivos: () => ipcRenderer.invoke('portafolio:archivos'),
    agregarCarpeta: () => ipcRenderer.invoke('portafolio:carpeta'),
    quitar: id => ipcRenderer.invoke('portafolio:quitar', id),
    leer: id => ipcRenderer.invoke('portafolio:leer', id),
    modificados: refs => ipcRenderer.invoke('portafolio:modificados', refs),
    abrir: ref => ipcRenderer.invoke('portafolio:abrir', ref),
    releer: ref => ipcRenderer.invoke('portafolio:releer', ref),
    escribir: (ref, texto) => ipcRenderer.invoke('portafolio:escribir', ref, texto),
    pistas: ids => ipcRenderer.invoke('portafolio:pistas', ids),
    reconectar: o => ipcRenderer.invoke('portafolio:reconectar', o),
    crear: (nombre, texto, carpeta) => ipcRenderer.invoke('portafolio:crear', nombre, texto, carpeta),
    compartido: {
      elegirCarpeta: () => ipcRenderer.invoke('compartido:elegir'),
      definiciones: dir => ipcRenderer.invoke('compartido:definiciones', dir),
      leer: (dir, archivo) => ipcRenderer.invoke('compartido:leer', dir, archivo),
      sondear: (dir, archivo) => ipcRenderer.invoke('compartido:sondear', dir, archivo),
      resolver: (dir, tipo, ruta) => ipcRenderer.invoke('compartido:resolver', dir, tipo, ruta),
      rutaRelativa: (dir, origen) => ipcRenderer.invoke('compartido:ruta-relativa', dir, origen),
      escribir: (dir, archivo, texto, esperado) => ipcRenderer.invoke('compartido:escribir', dir, archivo, texto, esperado),
      puedeEscribir: dir => ipcRenderer.invoke('compartido:puede-escribir', dir),
    },
    imagen: {
      guardar: (ref, ruta, datos) => ipcRenderer.invoke('portafolio:imagen-guardar', ref, ruta, datos),
      leer: (ref, ruta) => ipcRenderer.invoke('portafolio:imagen-leer', ref, ruta),
      borrar: (ref, ruta) => ipcRenderer.invoke('portafolio:imagen-borrar', ref, ruta),
    },
  },
  dato: {
    leer: clave => ipcRenderer.invoke('dato:leer', clave),
    guardar: (clave, valor) => ipcRenderer.invoke('dato:guardar', clave, valor),
  },
  marca: () => ipcRenderer.invoke('marca:leer'),
  alCerrar: cb => {
    ipcRenderer.removeAllListeners('ventana:cerrar');
    ipcRenderer.on('ventana:cerrar', () => { void Promise.resolve().then(cb).catch(() => {}).finally(() => ipcRenderer.send('ventana:lista')); });
  },
  alCambiarArchivo: cb => {
    const f = () => cb();
    ipcRenderer.on('archivo:cambio', f);
    return () => { ipcRenderer.removeListener('archivo:cambio', f); };
  },
};
contextBridge.exposeInMainWorld('mdexaEscritorio', api);
