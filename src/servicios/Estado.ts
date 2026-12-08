// Interpreta la salida del modelo de vivo o muerto (specs/03-model.md, "Modelo de estado"; F11).
// Funciones puras: la carga del modelo está en Clasificador.ts.

import clasesEstado from '../../assets/modelos/clases_estado.json';
import type { Ficha } from '../tipos/ficha';
import type { EstadoModelo } from '../tipos/triaje';

// D26: el modelo "dice muerto" solo si P(muerto) >= 0.7 (validación: recall 0.94, precisión 0.98).
export const UMBRAL_ESTADO = 0.7;

// D25: la pista solo se usa con pinnípedos. En cetáceos el modelo aprendió el fondo (agua = vivo, arena = muerto).
export function usaModeloEstado(ficha: Pick<Ficha, 'grupo' | 'requiere_triaje'> | null): boolean {
  return ficha !== null && ficha.requiere_triaje && ficha.grupo === 'pinnipedo';
}

export function interpretarEstado(
  probabilidades: number[],
  clases: string[] = clasesEstado as string[],
): EstadoModelo {
  if (probabilidades.length !== clases.length) {
    throw new Error(
      `El modelo de estado devuelve ${probabilidades.length} valores y clases_estado.json tiene ${clases.length}`,
    );
  }
  const iMuerto = clases.indexOf('muerto');
  const iVivo = clases.indexOf('vivo');
  if (iMuerto < 0 || iVivo < 0) throw new Error('clases_estado.json debe tener "muerto" y "vivo"');

  const pMuerto = probabilidades[iMuerto];
  const pVivo = probabilidades[iVivo];
  const estado = pMuerto >= pVivo ? 'muerto' : 'vivo';
  const confianza = Math.max(pMuerto, pVivo);
  return { estado, confianza, confiable: confianza >= UMBRAL_ESTADO };
}

// Para hallazgos guardados: se reconstruye la pista con el mismo umbral.
export function estadoGuardado(
  estado: 'vivo' | 'muerto' | null,
  confianza: number | null,
): EstadoModelo | null {
  if (estado === null || confianza === null) return null;
  return { estado, confianza, confiable: confianza >= UMBRAL_ESTADO };
}
