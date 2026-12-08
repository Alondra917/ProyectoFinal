import { decidirNivel } from '../Triaje';
import type { EstadoModelo, RespuestasTriaje } from '../../tipos/triaje';
import type { Ficha } from '../../tipos/ficha';

type FichaPrueba = Pick<Ficha, 'grupo' | 'riesgo_cadaver'>;

const loboMarino: FichaPrueba = { grupo: 'pinnipedo', riesgo_cadaver: 'riesgo lobo' };
const ballena: FichaPrueba = { grupo: 'cetaceo', riesgo_cadaver: 'riesgo ballena' };

const muerto: EstadoModelo = { estado: 'muerto', confianza: 0.9, confiable: true };
const muertoDudoso: EstadoModelo = { estado: 'muerto', confianza: 0.4, confiable: false };
const vivo: EstadoModelo = { estado: 'vivo', confianza: 0.9, confiable: true };

const sano: RespuestasTriaje = {
  se_mueve: 'si',
  heridas_o_redes: 'no',
  olor_o_hinchado: 'no',
};

describe('decidirNivel (F11)', () => {
  // Tabla de casos: [descripción, ficha, estado, respuestas, nivel esperado, regla esperada]
  const casos: [string, FichaPrueba, EstadoModelo | null, Partial<RespuestasTriaje>, string, string][] = [
    ['R1: ballena que no se mueve y huele mal', ballena, null, { ...sano, se_mueve: 'no', olor_o_hinchado: 'si' }, 'emergencia', 'R1'],
    ['R1: delfín que no se mueve, sin heridas ni olor (probado en iPhone)', ballena, null, { ...sano, se_mueve: 'no' }, 'emergencia', 'R1'],
    ['R6: ballena que se mueve sin problemas (puede estar en el mar)', ballena, null, sano, 'observar', 'R6'],
    ['R3: ballena enredada', ballena, null, { ...sano, heridas_o_redes: 'si' }, 'reportar', 'R3'],
    ['Provisional: ballena sin respuestas (sin alarma de 911)', ballena, null, {}, 'reportar', 'provisional'],
    ['R2: no se mueve y el modelo dice muerto', loboMarino, muerto, { ...sano, se_mueve: 'no' }, 'reportar', 'R2'],
    ['R2: no se mueve, sin heridas ni olor, sin modelo', loboMarino, null, { ...sano, se_mueve: 'no' }, 'reportar', 'R2'],
    ['R2: no sabe si se mueve y huele mal', loboMarino, null, { ...sano, se_mueve: 'no_se', olor_o_hinchado: 'si' }, 'reportar', 'R2'],
    ['R2: no se mueve y huele mal, sin modelo', loboMarino, null, { ...sano, se_mueve: 'no', olor_o_hinchado: 'si' }, 'reportar', 'R2'],
    ['R3: herido o enredado', loboMarino, vivo, { ...sano, heridas_o_redes: 'si' }, 'reportar', 'R3'],
    ['R4: se mueve pero el modelo dice muerto con confianza', loboMarino, muerto, sano, 'reportar', 'R4'],
    ['R5: tres "No sé"', loboMarino, vivo, { se_mueve: 'no_se', heridas_o_redes: 'no_se', olor_o_hinchado: 'no_se' }, 'reportar', 'R5'],
    ['R6: se mueve, sin heridas, sin olor', loboMarino, vivo, sano, 'observar', 'R6'],
    ['R6: modelo dice muerto pero sin confianza no contradice', loboMarino, muertoDudoso, sano, 'observar', 'R6'],
    ['R6: funciona sin modelo de estado', loboMarino, null, sano, 'observar', 'R6'],
    ['Provisional: sin respuestas', loboMarino, vivo, {}, 'reportar', 'provisional'],
    ['Provisional: faltan respuestas clave', loboMarino, vivo, { se_mueve: 'si' }, 'reportar', 'provisional'],
  ];

  test.each(casos)('%s', (_desc, ficha, estado, respuestas, nivel, regla) => {
    const d = decidirNivel(ficha, estado, respuestas);
    expect(d.nivel).toBe(nivel);
    expect(d.regla).toBe(regla);
  });

  test('R2 y R1 incluyen la advertencia de la ficha; R3 no', () => {
    expect(decidirNivel(ballena, null, { ...sano, se_mueve: 'no', olor_o_hinchado: 'si' }).advertencia).toBe('riesgo ballena');
    expect(decidirNivel(loboMarino, muerto, { ...sano, se_mueve: 'no' }).advertencia).toBe('riesgo lobo');
    expect(decidirNivel(loboMarino, vivo, { ...sano, heridas_o_redes: 'si' }).advertencia).toBeNull();
  });

  test('completo solo cuando están las 3 respuestas', () => {
    expect(decidirNivel(loboMarino, null, sano).completo).toBe(true);
    expect(decidirNivel(ballena, null, sano).completo).toBe(true);
    expect(decidirNivel(ballena, null, { se_mueve: 'no' }).completo).toBe(false);
  });

  test('un cetáceo solo sale "emergencia" cuando parece muerto (D28)', () => {
    const valores = ['si', 'no', 'no_se'] as const;
    for (const se_mueve of valores)
      for (const heridas_o_redes of valores)
        for (const olor_o_hinchado of valores) {
          const d = decidirNivel(ballena, null, { se_mueve, heridas_o_redes, olor_o_hinchado });
          const pareceMuerto = se_mueve === 'no' || (se_mueve === 'no_se' && olor_o_hinchado === 'si');
          expect(d.nivel === 'emergencia').toBe(pareceMuerto);
        }
  });

  test('nunca devuelve "observar" si no se mueve o tiene heridas', () => {
    const valores = ['si', 'no', 'no_se'] as const;
    for (const se_mueve of valores)
      for (const heridas_o_redes of valores)
        for (const olor_o_hinchado of valores) {
          const d = decidirNivel(loboMarino, null, { se_mueve, heridas_o_redes, olor_o_hinchado });
          if (heridas_o_redes === 'si' || se_mueve === 'no') {
            expect(d.nivel).not.toBe('observar');
          }
        }
  });
});
