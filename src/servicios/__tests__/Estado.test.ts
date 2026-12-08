import { estadoGuardado, interpretarEstado, UMBRAL_ESTADO, usaModeloEstado } from '../Estado';
import clasesEstado from '../../../assets/modelos/clases_estado.json';

describe('modelo de estado (D25, D26)', () => {
  test('clases_estado.json es ["muerto", "vivo"], en el orden de la salida del modelo', () => {
    expect(clasesEstado).toEqual(['muerto', 'vivo']);
  });

  test('el umbral es 0.7', () => {
    expect(UMBRAL_ESTADO).toBe(0.7);
  });

  test('interpreta la salida según clases_estado.json', () => {
    expect(interpretarEstado([0.9, 0.1])).toEqual({ estado: 'muerto', confianza: 0.9, confiable: true });
    expect(interpretarEstado([0.2, 0.8])).toEqual({ estado: 'vivo', confianza: 0.8, confiable: true });
  });

  test('por debajo del umbral, no es confiable (el triaje no le hace caso)', () => {
    expect(interpretarEstado([0.65, 0.35]).confiable).toBe(false);
  });

  test('respeta otro orden de clases', () => {
    expect(interpretarEstado([0.9, 0.1], ['vivo', 'muerto']).estado).toBe('vivo');
  });

  test('falla si el modelo y clases_estado.json no coinciden', () => {
    expect(() => interpretarEstado([0.5, 0.3, 0.2])).toThrow();
  });

  test('solo se usa con pinnípedos con triaje', () => {
    expect(usaModeloEstado({ grupo: 'pinnipedo', requiere_triaje: true })).toBe(true);
    expect(usaModeloEstado({ grupo: 'cetaceo', requiere_triaje: true })).toBe(false);
    expect(usaModeloEstado({ grupo: 'pez', requiere_triaje: false })).toBe(false);
    expect(usaModeloEstado(null)).toBe(false);
  });

  test('reconstruye la pista guardada con el mismo umbral', () => {
    expect(estadoGuardado('muerto', 0.6)).toEqual({ estado: 'muerto', confianza: 0.6, confiable: false });
    expect(estadoGuardado(null, null)).toBeNull();
  });
});
