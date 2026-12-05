import autoridadesJson from '../datos/autoridades.json';
import type { Autoridad } from '../tipos/autoridad';

const autoridades = autoridadesJson as Autoridad[];

// D17: este número circula en internet pero está mal; el oficial es 800 776 3372.
const TELEFONO_PROFEPA_INCORRECTO = '8007703372';

const vacio = (v: unknown) => typeof v !== 'string' || v.trim() === '';

// Devuelve la lista de errores (vacía si todo está bien). Se exporta para las pruebas.
export function validarAutoridades(lista: Autoridad[]): string[] {
  const errores: string[] = [];
  const vistas = new Set<string>();

  for (const a of lista) {
    for (const campo of ['id', 'nombre', 'telefono_visible', 'cuando_llamar'] as const) {
      if (vacio(a[campo])) errores.push(`Autoridad "${a.id}": el campo ${campo} está vacío`);
    }
    if (!/^\d+$/.test(a.telefono ?? '')) {
      errores.push(`Autoridad "${a.id}": telefono debe tener solo dígitos`);
    }
    if (a.telefono === TELEFONO_PROFEPA_INCORRECTO) {
      errores.push(`Autoridad "${a.id}": 800 770 3372 es incorrecto; PROFEPA es 800 776 3372`);
    }
    if (!a.fuente || vacio(a.fuente.nombre) || vacio(a.fuente.url) || vacio(a.fuente.consultado)) {
      errores.push(`Autoridad "${a.id}": la fuente necesita nombre, url y fecha de consulta`);
    }
    if (vistas.has(a.id)) errores.push(`Autoridad duplicada: ${a.id}`);
    vistas.add(a.id);
  }
  return errores;
}

if (__DEV__) validarAutoridades(autoridades).forEach((e) => console.error(e));

export const ID_EMERGENCIAS = 'emergencias_911';
export const ID_PROFEPA = 'profepa';

export function obtenerAutoridad(id: string): Autoridad | null {
  return autoridades.find((a) => a.id === id) ?? null;
}

export function obtenerAutoridades(): Autoridad[] {
  return autoridades;
}
