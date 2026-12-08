// Arma el guion y el texto del reporte (specs/features/F12-reportar-autoridad.md).
// Funciones puras para poder probarlas.

import type { Coordenadas } from './Ubicacion';
import type { DecisionTriaje, EstadoModelo, NivelAccion, RespuestasTriaje } from '../tipos/triaje';
import type { EstadoReporte } from '../tipos/hallazgo';
import { ID_EMERGENCIAS, ID_PROFEPA } from './Autoridades';

export type DatosReporte = {
  nombre: string; // con artículo: "una ballena gris", o "un animal marino" en la red de seguridad
  decision: DecisionTriaje | null;
  respuestas: Partial<RespuestasTriaje>;
  ubicacion: Coordenadas | null;
  fecha: Date;
};

export function describirEstado(
  decision: DecisionTriaje | null,
  respuestas: Partial<RespuestasTriaje>,
): string {
  if (decision?.regla === 'R2') return 'parece muerto';
  if (decision?.regla === 'R3') return 'parece herido o enredado';
  if (respuestas.se_mueve === 'si') return 'está vivo y se mueve';
  if (respuestas.se_mueve === 'no') return 'no se mueve';
  return 'no sé si está vivo';
}

export function textoUbicacion(ubicacion: Coordenadas | null): string {
  if (!ubicacion) return 'ubicación no disponible';
  return `las coordenadas ${ubicacion.latitud.toFixed(5)}, ${ubicacion.longitud.toFixed(5)}`;
}

export function enlaceMapa(ubicacion: Coordenadas | null): string | null {
  if (!ubicacion) return null;
  return `https://maps.google.com/?q=${ubicacion.latitud.toFixed(5)},${ubicacion.longitud.toFixed(5)}`;
}

function fechaHora(fecha: Date): string {
  return fecha.toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
}

export function armarGuion(d: DatosReporte): string {
  const personas =
    d.respuestas.personas_cerca === 'si'
      ? 'Hay personas cerca.'
      : d.respuestas.personas_cerca === 'no'
        ? 'No hay personas cerca.'
        : '';
  return [
    `Encontré ${d.nombre} que ${describirEstado(d.decision, d.respuestas)}`,
    `en ${textoUbicacion(d.ubicacion)},`,
    `el ${fechaHora(d.fecha)}.`,
    personas,
  ]
    .filter(Boolean)
    .join(' ');
}

export function textoCompartir(d: DatosReporte): string {
  const mapa = enlaceMapa(d.ubicacion);
  return [`Reporte de animal marino: ${armarGuion(d)}`, mapa ? `Mapa: ${mapa}` : null]
    .filter(Boolean)
    .join('\n');
}

// Qué autoridades mostrar y cuál es la principal, según el nivel (F12, paso 1).
export function autoridadesPorNivel(
  nivel: NivelAccion,
  respuestas: Partial<RespuestasTriaje>,
): { principal: string; secundarias: string[] } {
  if (nivel === 'emergencia') return { principal: ID_EMERGENCIAS, secundarias: [ID_PROFEPA] };
  if (nivel === 'reportar') {
    return {
      principal: ID_PROFEPA,
      secundarias: respuestas.personas_cerca === 'si' ? [ID_EMERGENCIAS] : [],
    };
  }
  return { principal: ID_PROFEPA, secundarias: [] };
}

// Estado del reporte al guardar o al cambiar el triaje (F11 paso 6, F12 paso 6):
// si ya se reportó, se conserva; si no, queda pendiente cuando el nivel pide reportar.
export function reporteSegunNivel(nivel: NivelAccion, actual: EstadoReporte): EstadoReporte {
  if (actual === 'llamada_iniciada' || actual === 'compartido') return actual;
  return nivel === 'observar' ? 'no_aplica' : 'pendiente';
}

// D16 (ajuste 2026-12-07): en "observar", el reporte se muestra discreto (una línea y un botón secundario),
// salvo que el modelo de estado diga "muerto", con cualquier confianza: ahí modelo y respuestas no
// coinciden y se queda la tarjeta completa.
export function reporteDiscreto(nivel: NivelAccion, estado: EstadoModelo | null): boolean {
  return nivel === 'observar' && estado?.estado !== 'muerto';
}
