// src/tipos/triaje.ts — ver specs/02-data-model.md (Triaje) y specs/features/F11-estado-y-triaje.md

export type NivelAccion = 'observar' | 'reportar' | 'emergencia';

export type RespuestaTriaje = 'si' | 'no' | 'no_se';

export type RespuestasTriaje = {
  se_mueve: RespuestaTriaje;
  heridas_o_redes: RespuestaTriaje; // heridas visibles, redes, anzuelos o plástico enredado
  olor_o_hinchado: RespuestaTriaje; // señales de descomposición
  personas_cerca: 'si' | 'no'; // hay gente o perros junto al animal
};

export type PreguntaTriaje = keyof RespuestasTriaje;

// Pista del modelo de estado (03-model.md, Versión 2). null si no hay modelo o falló.
export type EstadoModelo = {
  estado: 'vivo' | 'muerto';
  confianza: number; // 0-1
  confiable: boolean; // confianza >= umbral
};

export type ReglaTriaje = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'provisional';

export type DecisionTriaje = {
  nivel: NivelAccion;
  regla: ReglaTriaje; // qué regla decidió; sirve para pruebas y para explicar la decisión
  textos: string[]; // qué hacer, en orden
  advertencia: string | null; // riesgo_cadaver de la ficha, cuando aplica
  completo: boolean; // false mientras falten respuestas
};
