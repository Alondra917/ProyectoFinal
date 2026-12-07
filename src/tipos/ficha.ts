// src/tipos/ficha.ts

export type NivelRiesgo = 'seguro' | 'precaucion' | 'peligro';

export type FuenteFicha = {
  nombre: string;
  url: string | null;
  consultado: string | null;
};

export type Ficha = {
  clase: string;
  nombre_visible: string;
  nivel_riesgo: NivelRiesgo;
  descripcion: string;
  precaucion: string[];
  si_hay_problema: string | null;
  fuente: FuenteFicha;

  // v2 (specs/02-data-model.md)
  grupo: GrupoFicha;
  requiere_triaje: boolean; // pinnípedos, cetáceos y tortugas (D16)
  riesgo_cadaver: string | null; // advertencia si está muerto o enfermo (D18)
  autoridades: string[]; // ids de autoridades.json, en orden de prioridad
  articulo: 'un' | 'una'; // para el guion del reporte: "Encontré una ballena gris…"
};

export type GrupoFicha =
  | 'basura'
  | 'invertebrado'
  | 'pez'
  | 'ave'
  | 'pinnipedo'
  | 'cetaceo'
  | 'tortuga';