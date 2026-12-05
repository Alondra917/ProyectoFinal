import type { NivelAccion, RespuestasTriaje } from './triaje';

export type EstadoReporte = 'no_aplica' | 'pendiente' | 'llamada_iniciada' | 'compartido';

export type Hallazgo = {
  id: number;
  foto: string; // URI completa lista para <Image>; en la base solo se guarda el nombre del archivo
  clase_predicha: string;
  confianza: number;
  confiable: boolean;
  fecha: string;
  latitud: number | null;
  longitud: number | null;

  // v2 (F11, F12): null en hallazgos de la v1 o sin triaje
  estado_modelo: 'vivo' | 'muerto' | null;
  confianza_estado: number | null;
  respuestas_triaje: Partial<RespuestasTriaje> | null;
  nivel_accion: NivelAccion | null;
  reporte: EstadoReporte;
};
