// src/tipos/autoridad.ts — ver specs/02-data-model.md (Autoridad)

export type Autoridad = {
  id: string;
  nombre: string;
  telefono: string; // solo dígitos, para tel:
  telefono_visible: string;
  correo: string | null;
  cuando_llamar: string;
  fuente: { nombre: string; url: string; consultado: string };
};
