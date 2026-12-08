export const INDICACION_CAPTURA =
  'Acércate y centra el objeto: que ocupe casi todo el recuadro.';

export const AVISO_ORIENTATIVO =
  'Identificación orientativa. Ante la duda, no toques el hallazgo y avisa a las autoridades locales.';

export const MENSAJE_NO_IDENTIFICADO = 'No se pudo identificar';

export const PRECAUCION_GENERAL =
  'Mantén la distancia, no lo toques con las manos y aleja a niños y mascotas.';

export const MENSAJE_CAMARA_DENEGADA =
  'Sin acceso a tu cámara no puedes tomar fotos de hallazgos. Actívalo en Ajustes o usa "Elegir de galería".';

export const MENSAJE_FICHA_NO_DISPONIBLE =
  'Ficha no disponible para este hallazgo.';
  
export const MENSAJE_ERROR_GUARDADO =
  'No se pudo guardar el hallazgo. Inténtalo de nuevo.';

export const ETIQUETA_NO_IDENTIFICADO = 'No identificado';

export const MENSAJE_HISTORIAL_VACIO = 'Aún no has guardado hallazgos.';

export const MENSAJE_ERROR_HISTORIAL = 'No se pudo cargar el historial.';

export const MENSAJE_HALLAZGO_NO_ENCONTRADO = 'No se encontró este hallazgo.';

export const MENSAJE_UBICACION_NO_REGISTRADA = 'Ubicación no registrada';

export const TITULO_APP = 'Identificador de Hallazgos de Playa';
export const SUBTITULO_APP = 'Descubre qué encontraste y cuida nuestro mar';
export const TOMAR_FOTO_TITULO = 'Tomar una foto';
export const TOMAR_FOTO_DETALLE = 'Identifica lo que encuentres en la playa';
export const GALERIA_TITULO = 'Elegir de la galería';
export const GALERIA_DETALLE = 'Selecciona una foto de tu dispositivo';
export const SIN_CONEXION_TITULO = 'Funciona sin conexión';
export const SIN_CONEXION_DETALLE = 'Tu información se procesa en tu teléfono';

export const ETIQUETA_DESCRIPCION = 'Descripción';
export const ETIQUETA_PRECAUCION = 'Precaución';
export const ETIQUETA_FUENTE = 'Fuente';
export const ETIQUETA_CONFIANZA = 'Confianza';


import type { NivelRiesgo } from '../tipos/ficha';

export const ETIQUETA_SI_HAY_PROBLEMA = 'Si hay un problema';

// El título de la tarjeta de precauciones cambia según el riesgo:
// "Precaución" sobre una colilla es correcto, sobre una tapa no.
export const ETIQUETA_POR_RIESGO: Record<NivelRiesgo, string> = {
  seguro: 'Qué hacer',
  precaucion: 'Precaución',
  peligro: 'Peligro',
};

// Caso `otro` (D1): la foto no coincide con ninguna de las clases del modelo (puede ser arena, una concha u otro objeto).
export const MENSAJE_NO_ES_HALLAZGO = 'Esta foto no coincide con ninguno de los hallazgos que reconoce la app';
// Caso confianza baja
export const SUGERENCIA_FOTO = 'Acércate, busca buena luz y un fondo simple.';

// Historial
export const FILTRO_TODOS = 'Todos';
export const FILTRO_IDENTIFICADOS = 'Identificados';
export const MENSAJE_SIN_IDENTIFICADOS = 'Aún no tienes hallazgos identificados.';
// Permisos: explicación previa al diálogo de la cámara (mientras el permiso está sin determinar)
export const PERMISOS_TEXTO =
  'Para identificar un hallazgo necesitamos tu cámara. También puedes elegir una foto de tu galería: la app solo recibe la que escojas y no accede al resto de tus fotos. Todo se procesa en tu teléfono, sin internet.';
export const PERMISOS_BOTON = 'Continuar';
// ── v2: triaje (F11) ─────────────────────────────────────────────
// Textos provisionales: revisarlos contra el protocolo de varamientos de PROFEPA/SEMARNAT.
import type { NivelAccion, PreguntaTriaje } from '../tipos/triaje';

export const TITULO_TRIAJE = '¿Cómo está el animal?';

export const PREGUNTAS_TRIAJE: Record<PreguntaTriaje, string> = {
  se_mueve: '¿Se mueve o respira?',
  heridas_o_redes: '¿Ves heridas, redes, anzuelos o plástico enredado?',
  olor_o_hinchado: '¿Huele mal o se ve hinchado?',
  personas_cerca: '¿Hay personas o perros cerca de él?',
};

export const RESPUESTA_SI = 'Sí';
export const RESPUESTA_NO = 'No';
export const RESPUESTA_NO_SE = 'No sé';

export const ETIQUETA_NIVEL_ACCION: Record<NivelAccion, string> = {
  observar: 'Observa a distancia',
  reportar: 'Reporta a PROFEPA',
  emergencia: 'Llama al 911 y aléjate',
};

export const TEXTO_R1_CETACEO = 'Llama al 911 y aléjate. No lo empujes al mar ni te subas a él.';
export const TEXTO_R2_MUERTO = 'Parece muerto. No lo toques; reporta a PROFEPA con tu ubicación.';
export const TEXTO_R3_HERIDO =
  'Parece herido o enredado. No intentes ayudarlo tú; reporta a PROFEPA con tu ubicación.';
export const TEXTO_DUDA = 'No estamos seguros de su estado. Ante la duda, repórtalo.';
export const TEXTO_R6_OBSERVAR =
  'Parece estar descansando. Obsérvalo a distancia; si cambia, repórtalo.';
export const TEXTO_PROVISIONAL =
  'Contesta las preguntas para una recomendación más precisa. Mientras, no te acerques.';
export const TEXTO_PERSONAS_CERCA = 'Pide a la gente que se aleje y mantén a los perros con correa.';

export const PISTA_ESTADO = {
  vivo: 'Parece vivo',
  muerto: 'Parece muerto',
} as const;
export const ACLARACION_PISTA = 'Pista del modelo, orientativa. Tus respuestas pesan más.';

// Red de seguridad cuando no se identifica el hallazgo (F11, paso 3)
export const RED_SEGURIDAD =
  'Si es un animal marino varado, herido o muerto, no te acerques y avisa a PROFEPA.';

// ── v2: reporte (F12) ────────────────────────────────────────────
export const TITULO_REPORTE = 'Avisar a las autoridades';
export const ETIQUETA_GUION = 'Lee esto al llamar:';
export const BOTON_COMPARTIR_REPORTE = 'Compartir reporte';
export const AYUDA_SIN_UBICACION =
  'No tenemos tu ubicación: describe el lugar (nombre de la playa o una referencia cercana).';
export const MENSAJE_NO_SE_PUEDE_LLAMAR =
  'Este dispositivo no puede hacer llamadas. Marca desde un teléfono:';
export const ETIQUETA_REPORTE_PENDIENTE = 'Reporte pendiente';
export const ETIQUETA_REPORTADO = 'Reportado';

// Reporte discreto en "observar" (D16, ajuste)
export const TEXTO_SI_CAMBIA =
  'Si cambia (se ve herido, enredado o deja de moverse), avisa a PROFEPA.';
