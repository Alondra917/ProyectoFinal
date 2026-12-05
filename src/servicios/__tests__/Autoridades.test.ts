import { obtenerAutoridad, obtenerAutoridades, validarAutoridades } from '../Autoridades';
import fichas from '../../datos/fichas.json';

describe('autoridades.json (D17)', () => {
  test('no tiene errores de validación', () => {
    expect(validarAutoridades(obtenerAutoridades())).toEqual([]);
  });

  test('PROFEPA es 800 776 3372, no 800 770 3372', () => {
    expect(obtenerAutoridad('profepa')?.telefono).toBe('8007763372');
  });

  test('detecta el número incorrecto de PROFEPA', () => {
    const mala = { ...obtenerAutoridad('profepa')!, telefono: '8007703372' };
    expect(validarAutoridades([mala])).toHaveLength(1);
  });

  test('toda ficha con triaje tiene autoridades existentes y riesgo_cadaver', () => {
    for (const f of fichas) {
      for (const id of f.autoridades) expect(obtenerAutoridad(id)).not.toBeNull();
      if (f.requiere_triaje) {
        expect(f.autoridades.length).toBeGreaterThan(0);
        expect(f.riesgo_cadaver).toBeTruthy();
      }
    }
  });
});
