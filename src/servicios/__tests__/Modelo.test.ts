import clases from '../../../assets/modelos/clases.json';
import fichas from '../../datos/fichas.json';

// El modelo de assets/modelos/ es el intento 2 de la v2 (specs/03-model.md, D27).
describe('modelo principal y sus fichas', () => {
  test('clases.json tiene las 9 clases de la v2, en el orden de la salida del modelo', () => {
    expect(clases).toEqual([
      'ballena_gris',
      'botella_plastico',
      'cangrejo_rayado',
      'colilla',
      'delfin',
      'erizo_morado',
      'lobo_marino',
      'otro',
      'raya',
    ]);
  });

  test('toda clase del modelo, salvo "otro", tiene ficha (F07)', () => {
    const conFicha = new Set(fichas.map((f) => f.clase));
    for (const c of clases) {
      if (c !== 'otro') expect(conFicha.has(c)).toBe(true);
    }
  });

  test('las clases con triaje son lobo marino, ballena y delfín', () => {
    const conTriaje = fichas.filter((f) => f.requiere_triaje).map((f) => f.clase).sort();
    expect(conTriaje).toEqual(['ballena_gris', 'delfin', 'lobo_marino']);
  });
});
