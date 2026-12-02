/** Separador entre el proyecto y el negocio en el documento fusionado del Portafolio («Proyecto › Negocio») */
export const SEPARADOR_PORTAFOLIO = ' › ';

/** Proyecto al que pertenece un negocio del documento fusionado (lo que va antes del primer separador) */
export const proyectoDeNegocio = (negocio: string): string => {
  const i = (negocio || '').indexOf(SEPARADOR_PORTAFOLIO);
  return i < 0 ? negocio || '' : negocio.slice(0, i);
};
