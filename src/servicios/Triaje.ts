// Motor de reglas del triaje (specs/features/F11-estado-y-triaje.md).
// Función pura: sin interfaz, sin modelo, sin base de datos, para poder probarla con una tabla de casos.

import type { Ficha } from '../tipos/ficha';
import type {
  DecisionTriaje,
  EstadoModelo,
  NivelAccion,
  ReglaTriaje,
  RespuestasTriaje,
} from '../tipos/triaje';
import {
  TEXTO_DUDA,
  TEXTO_PROVISIONAL,
  TEXTO_R1_CETACEO,
  TEXTO_R2_MUERTO,
  TEXTO_R3_HERIDO,
  TEXTO_R6_OBSERVAR,
} from '../datos/textos';

type FichaTriaje = Pick<Ficha, 'grupo' | 'riesgo_cadaver'>;

// Mínimo de respuestas "No sé" para que aplique R5.
const MINIMO_NO_SE = 3;

export function decidirNivel(
  ficha: FichaTriaje,
  estado: EstadoModelo | null,
  respuestas: Partial<RespuestasTriaje>,
): DecisionTriaje {
  const r = respuestas;
  const completo =
    r.se_mueve !== undefined && r.heridas_o_redes !== undefined && r.olor_o_hinchado !== undefined;
  const modeloDiceMuerto = estado?.estado === 'muerto' && estado.confiable;

  const decidir = (
    nivel: NivelAccion,
    regla: ReglaTriaje,
    texto: string,
    conAdvertencia: boolean,
  ): DecisionTriaje => {
    return {
      nivel,
      regla,
      textos: [texto],
      advertencia: conAdvertencia ? ficha.riesgo_cadaver : null,
      completo,
    };
  };

  // R2: no se mueve ni respira; o la persona no sabe, pero el modelo dice muerto o hay
  // señales de descomposición. R1 (D28): si es un cetáceo, sube a emergencia porque el
  // cadáver puede reventar.
  const pareceMuerto =
    r.se_mueve === 'no' ||
    (r.se_mueve === 'no_se' && (modeloDiceMuerto || r.olor_o_hinchado === 'si'));
  if (pareceMuerto) {
    return ficha.grupo === 'cetaceo'
      ? decidir('emergencia', 'R1', TEXTO_R1_CETACEO, true)
      : decidir('reportar', 'R2', TEXTO_R2_MUERTO, true);
  }

  // R3: heridas, redes o anzuelos.
  if (r.heridas_o_redes === 'si') return decidir('reportar', 'R3', TEXTO_R3_HERIDO, false);

  // R4: contradicción. La persona dice que se mueve, pero el modelo dice muerto con confianza.
  if (r.se_mueve === 'si' && modeloDiceMuerto) return decidir('reportar', 'R4', TEXTO_DUDA, false);

  // R5: demasiadas dudas.
  const noSe = [r.se_mueve, r.heridas_o_redes, r.olor_o_hinchado].filter((v) => v === 'no_se');
  if (noSe.length >= MINIMO_NO_SE) return decidir('reportar', 'R5', TEXTO_DUDA, false);

  // Faltan respuestas clave: nivel provisional "reportar" (ante la duda, D16).
  if (r.se_mueve === undefined || r.heridas_o_redes === undefined || r.olor_o_hinchado === undefined) {
    return decidir('reportar', 'provisional', TEXTO_PROVISIONAL, false);
  }

  // R6: ninguna señal de problema.
  return decidir('observar', 'R6', TEXTO_R6_OBSERVAR, false);
}
