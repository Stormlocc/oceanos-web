// Los 14 integrantes del StoryMap. Roles y fotos por confirmar: no se inventan.
export const EQUIPO = [
  'Juan L. Torres-Pérez', 'Liane S. Guild', 'Roy A. Armstrong', 'William J. Hernández', 'Samuel Suleiman',
  'Edwin Hernández-Delgado', 'Carlos Ramos Scharon', 'Luis E. Santiago', 'Julio C. Verdejo', 'Nathaniel Swanson',
  'Katiana García-Rosado', 'Alba L. Guzmán-Morales', 'Raymond Infante', 'Angeli Torres',
];
export const iniciales = (n: string) => n.split(/\s+/).filter((p) => /^[A-ZÁÉÍÓÚÑ]/.test(p) && !p.endsWith('.')).slice(0, 2).map((p) => p[0]).join('');

export const PUBLICACIONES = [
  { titulo: 'Bio-optical water quality trends and back-reef benthic community structure in southwestern Puerto Rico', tipo: 'articulo', revisar: true },
];
