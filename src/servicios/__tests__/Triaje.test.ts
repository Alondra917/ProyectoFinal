import { decidirNivel } from '../Triaje';
import type { EstadoModelo, RespuestasTriaje } from '../../tipos/triaje';
import { TEXTO_PERSONAS_CERCA } from '../../datos/textos';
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
  personas_cerca: 'no',
};

describe('decidirNivel (F11)', () => {
  // Tabla de casos: [descripción, ficha, estado, respuestas, nivel esperado, regla esperada]
  const casos: [string, FichaPrueba, EstadoModelo | null, Partial<RespuestasTriaje>, string, string][] = [
    ['R1: ballena con respuestas de animal sano', ballena, vivo, sano, 'emergencia', 'R1'],
    ['R1: ballena sin respuestas', ballena, null, {}, 'emergencia', 'R1'],
    ['R2: no se mueve y el modelo dice muerto', loboMarino, muerto, { ...sano, se_mueve: 'no' }, 'reportar', 'R2'],
    ['R2: no se mueve y huele mal, sin modelo', loboMarino, null, { ...sano, se_mueve: 'no', olor_o_hinchado: 'si' }, 'reportar', 'R2'],
    ['R3: herido o enredado', loboMarino, vivo, { ...sano, heridas_o_redes: 'si' }, 'reportar', 'R3'],
    ['R4: se mueve pero el modelo dice muerto con confianza', loboMarino, muerto, sano, 'reportar', 'R4'],
    ['R5: tres "No sé"', loboMarino, vivo, { se_mueve: 'no_se', heridas_o_redes: 'no_se', olor_o_hinchado: 'no_se', personas_cerca: 'no' }, 'reportar', 'R5'],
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
    expect(decidirNivel(ballena, null, {}).advertencia).toBe('riesgo ballena');
    expect(decidirNivel(loboMarino, muerto, { ...sano, se_mueve: 'no' }).advertencia).toBe('riesgo lobo');
    expect(decidirNivel(loboMarino, vivo, { ...sano, heridas_o_redes: 'si' }).advertencia).toBeNull();
  });

  test('con personas cerca se agrega el aviso, salvo en "observar"', () => {
    const herido = decidirNivel(loboMarino, vivo, { ...sano, heridas_o_redes: 'si', personas_cerca: 'si' });
    expect(herido.textos).toContain(TEXTO_PERSONAS_CERCA);
    const descansando = decidirNivel(loboMarino, vivo, { ...sano, personas_cerca: 'si' });
    expect(descansando.nivel).toBe('observar');
    expect(descansando.textos).not.toContain(TEXTO_PERSONAS_CERCA);
  });

  test('completo solo cuando están las 4 respuestas', () => {
    expect(decidirNivel(loboMarino, null, sano).completo).toBe(true);
    const { personas_cerca, ...sinPersonas } = sano;
    expect(decidirNivel(loboMarino, null, sinPersonas).completo).toBe(false);
  });

  test('nunca devuelve "observar" si alguna señal indica problema', () => {
    const valores = ['si', 'no', 'no_se'] as const;
    for (const se_mueve of valores)
      for (const heridas_o_redes of valores)
        for (const olor_o_hinchado of valores) {
          const d = decidirNivel(loboMarino, null, { se_mueve, heridas_o_redes, olor_o_hinchado, personas_cerca: 'no' });
          if (heridas_o_redes === 'si' || (se_mueve === 'no' && olor_o_hinchado === 'si')) {
            expect(d.nivel).not.toBe('observar');
          }
        }
  });
});
