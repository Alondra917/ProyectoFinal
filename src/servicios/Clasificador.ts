import { loadTensorflowModel } from 'react-native-fast-tflite';
import clases from '../../assets/modelos/clases.json';
import { interpretarEstado } from './Estado';
import type { EstadoModelo } from '../tipos/triaje';

type Modelo = Awaited<ReturnType<typeof loadTensorflowModel>>;

// v2: 0.6, elegido con la validación del modelo de 9 clases calibrado (ver F04 y 03-model.md, intento 2).
export const UMBRAL_CONFIANZA = 0.6;

export type Resultado = {
  clase: string;
  confianza: number;
  confiable: boolean;
  probabilidades: number[];
};

let modelo: Modelo | null = null;
let modeloEstado: Modelo | null = null;
let cargandoEstado: Promise<void> | null = null;

export async function cargarModelo(): Promise<void> {
  if (!modelo) {
    modelo = await loadTensorflowModel(
      require('../../assets/modelos/modelo.tflite'),
      []
    );
  }
  // v2 (F11): el modelo de estado se carga en segundo plano y no bloquea la captura.
  // Si falla, el triaje sigue solo con las preguntas.
  cargarModeloEstado();
}

function cargarModeloEstado(): void {
  if (modeloEstado || cargandoEstado) return;
  cargandoEstado = loadTensorflowModel(require('../../assets/modelos/modelo_estado.tflite'), [])
    .then((m) => {
      modeloEstado = m;
    })
    .catch((e) => {
      console.warn('No se pudo cargar el modelo de estado; el triaje usará solo las preguntas.', e);
    })
    .finally(() => {
      cargandoEstado = null;
    });
}

// v2 (F11, D25): corre el modelo de vivo o muerto sobre el mismo tensor de la foto.
// Devuelve null si el modelo no está cargado o falla: el triaje sigue sin la pista.
export function clasificarEstado(entrada: Float32Array<ArrayBuffer>): EstadoModelo | null {
  if (!modeloEstado) return null;
  try {
    const salida = modeloEstado.runSync([entrada.buffer]);
    return interpretarEstado(Array.from(new Float32Array(salida[0])));
  } catch (e) {
    console.warn('Falló el modelo de estado:', e);
    return null;
  }
}

export function clasificar(entrada: Float32Array<ArrayBuffer>): Resultado {
  if (!modelo) throw new Error('El modelo no está cargado');

  const salida = modelo.runSync([entrada.buffer]);

  const probabilidades = Array.from(new Float32Array(salida[0]));
  if (probabilidades.length !== clases.length) {
    throw new Error(
      `El modelo devuelve ${probabilidades.length} clases y clases.json tiene ${clases.length}`
    );
  }
  const confianza = Math.max(...probabilidades);
  const clase = clases[probabilidades.indexOf(confianza)];

  return { clase, confianza, confiable: confianza >= UMBRAL_CONFIANZA, probabilidades };
}