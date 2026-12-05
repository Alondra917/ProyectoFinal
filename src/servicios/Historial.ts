import { File } from 'expo-file-system';
import { obtenerBaseDatos } from './BaseDatos';
import { copiarFoto, uriDeFoto } from './Fotos';
import { obtenerUbicacion } from './Ubicacion';
import type { Coordenadas } from './Ubicacion';
import type { Resultado } from './Clasificador';
import type { EstadoReporte, Hallazgo } from '../tipos/hallazgo';
import type { EstadoModelo, NivelAccion, RespuestasTriaje } from '../tipos/triaje';

// Datos del triaje (F11) y del reporte (F12) que se guardan con el hallazgo. null si no hubo triaje.
export type DatosTriaje = {
  estado: EstadoModelo | null;
  respuestas: Partial<RespuestasTriaje>;
  nivel: NivelAccion;
  reporte: EstadoReporte;
};

export async function guardarHallazgo(
  uri: string,
  resultado: Resultado,
  triaje: DatosTriaje | null = null,
  ubicacionPrevia: Coordenadas | null = null,
): Promise<number> {
  const foto = await copiarFoto(uri);
  try {
    // Si ya se pidió la ubicación para el reporte, se reutiliza.
    const ubicacion = ubicacionPrevia ?? (await obtenerUbicacion());
    const db = await obtenerBaseDatos();
    const r = await db.runAsync(
      `INSERT INTO hallazgos
         (foto, clase_predicha, confianza, confiable, fecha, latitud, longitud,
          estado_modelo, confianza_estado, respuestas_triaje, nivel_accion, reporte)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        foto,
        resultado.clase,
        resultado.confianza,
        resultado.confiable ? 1 : 0,
        new Date().toISOString(),
        ubicacion?.latitud ?? null,
        ubicacion?.longitud ?? null,
        triaje?.estado?.estado ?? null,
        triaje?.estado?.confianza ?? null,
        triaje ? JSON.stringify(triaje.respuestas) : null,
        triaje?.nivel ?? null,
        triaje?.reporte ?? 'no_aplica',
      ],
    );
    return r.lastInsertRowId;
  } catch (e) {
    try {
      new File(uriDeFoto(foto)).delete();
    } catch {}
    throw e;
  }
}

type Fila = Omit<Hallazgo, 'confiable' | 'respuestas_triaje'> & {
  confiable: number;
  respuestas_triaje: string | null;
};

function leerRespuestas(json: string | null): Partial<RespuestasTriaje> | null {
  if (!json) return null;
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function aHallazgo(f: Fila): Hallazgo {
  return {
    ...f,
    foto: uriDeFoto(f.foto),
    confiable: f.confiable === 1,
    respuestas_triaje: leerRespuestas(f.respuestas_triaje),
    reporte: f.reporte ?? 'no_aplica',
  };
}

export async function obtenerHallazgos(): Promise<Hallazgo[]> {
  const db = await obtenerBaseDatos();
  const filas = await db.getAllAsync<Fila>(
    'SELECT * FROM hallazgos ORDER BY fecha DESC, id DESC',
  );
  return filas.map(aHallazgo);
}

export async function obtenerHallazgo(id: number): Promise<Hallazgo | null> {
  const db = await obtenerBaseDatos();
  const fila = await db.getFirstAsync<Fila>('SELECT * FROM hallazgos WHERE id = ?', [id]);
  return fila ? aHallazgo(fila) : null;
}

// F11, paso 6: guarda las respuestas editadas en el Detalle y el nivel recalculado.
export async function actualizarTriaje(
  id: number,
  respuestas: Partial<RespuestasTriaje>,
  nivel: NivelAccion,
  reporte: EstadoReporte,
): Promise<void> {
  const db = await obtenerBaseDatos();
  await db.runAsync(
    'UPDATE hallazgos SET respuestas_triaje = ?, nivel_accion = ?, reporte = ? WHERE id = ?',
    [JSON.stringify(respuestas), nivel, reporte, id],
  );
}

// F12: se llama al reportar desde el Detalle un hallazgo que quedó pendiente.
export async function actualizarReporte(id: number, reporte: EstadoReporte): Promise<void> {
  const db = await obtenerBaseDatos();
  await db.runAsync('UPDATE hallazgos SET reporte = ? WHERE id = ?', [reporte, id]);
}
