// Integrantes que aparecen en la página Equipo. Roles y fotos por confirmar: no se inventan.
export const EQUIPO = [
  'Roy A. Armstrong', 'William J. Hernández', 'Raymond Infante', 'Anthony M. Lopez',
];
export const iniciales = (n: string) => n.split(/\s+/).filter((p) => /^[A-ZÁÉÍÓÚÑ]/.test(p) && !p.endsWith('.')).slice(0, 2).map((p) => p[0]).join('');

export const PUBLICACIONES = [
  { titulo: 'Bio-optical water quality trends and back-reef benthic community structure in southwestern Puerto Rico', tipo: 'articulo', revisar: true },
];
