import { armarGuion, autoridadesPorNivel, describirEstado, enlaceMapa, reporteDiscreto, reporteSegunNivel, textoCompartir } from '../Reporte';
import type { DecisionTriaje } from '../../tipos/triaje';

const decision = (regla: DecisionTriaje['regla']): DecisionTriaje => ({
  nivel: 'reportar',
  regla,
  textos: [],
  advertencia: null,
  completo: true,
});

const base = {
  nombre: 'un lobo marino californiano',
  decision: decision('R2'),
  respuestas: { se_mueve: 'no', personas_cerca: 'si' } as const,
  ubicacion: { latitud: 31.8667123, longitud: -116.5964456 },
  fecha: new Date(2026, 11, 4, 10, 30),
};

describe('Reporte (F12)', () => {
  test('el guion incluye especie, estado, coordenadas y personas', () => {
    const g = armarGuion(base);
    expect(g).toContain('Encontré un lobo marino californiano que');
    expect(g).toContain('parece muerto');
    expect(g).toContain('31.86671, -116.59645');
    expect(g).toContain('Hay personas cerca.');
  });

  test('sin ubicación lo dice y el texto compartido no trae mapa', () => {
    const d = { ...base, ubicacion: null };
    expect(armarGuion(d)).toContain('ubicación no disponible');
    expect(textoCompartir(d)).not.toContain('maps.google.com');
    expect(enlaceMapa(null)).toBeNull();
  });

  test('con ubicación el texto compartido trae enlace de mapa', () => {
    expect(textoCompartir(base)).toContain('https://maps.google.com/?q=31.86671,-116.59645');
  });

  test('describe el estado según la regla y las respuestas', () => {
    expect(describirEstado(decision('R3'), {})).toBe('parece herido o enredado');
    expect(describirEstado(decision('R6'), { se_mueve: 'si' })).toBe('está vivo y se mueve');
    expect(describirEstado(null, {})).toBe('no sé si está vivo');
  });

  test('autoridades por nivel', () => {
    expect(autoridadesPorNivel('emergencia', {})).toEqual({ principal: 'emergencias_911', secundarias: ['profepa'] });
    expect(autoridadesPorNivel('reportar', { personas_cerca: 'no' }).secundarias).toEqual([]);
    expect(autoridadesPorNivel('reportar', { personas_cerca: 'si' }).secundarias).toEqual(['emergencias_911']);
    expect(autoridadesPorNivel('observar', {}).principal).toBe('profepa');
  });
});

describe('reporteSegunNivel (F11 paso 6)', () => {
  test('conserva un reporte ya hecho', () => {
    expect(reporteSegunNivel('observar', 'llamada_iniciada')).toBe('llamada_iniciada');
    expect(reporteSegunNivel('reportar', 'compartido')).toBe('compartido');
  });
  test('sin reportar: pendiente si hay que reportar, no_aplica si solo observar', () => {
    expect(reporteSegunNivel('reportar', 'no_aplica')).toBe('pendiente');
    expect(reporteSegunNivel('emergencia', 'no_aplica')).toBe('pendiente');
    expect(reporteSegunNivel('observar', 'pendiente')).toBe('no_aplica');
  });
});

describe('reporteDiscreto (D16, ajuste)', () => {
  const vivo = { estado: 'vivo' as const, confianza: 0.95, confiable: true };
  const muertoDudoso = { estado: 'muerto' as const, confianza: 0.55, confiable: false };

  test('en "observar" con modelo vivo o sin modelo, el reporte es discreto', () => {
    expect(reporteDiscreto('observar', vivo)).toBe(true);
    expect(reporteDiscreto('observar', null)).toBe(true);
  });

  test('si el modelo dice "muerto", aunque sea con poca confianza, se queda la tarjeta completa', () => {
    expect(reporteDiscreto('observar', muertoDudoso)).toBe(false);
  });

  test('en "reportar" y "emergencia" nunca es discreto', () => {
    expect(reporteDiscreto('reportar', vivo)).toBe(false);
    expect(reporteDiscreto('emergencia', null)).toBe(false);
  });
});
