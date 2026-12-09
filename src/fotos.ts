// Fotos de campo del StoryMap Water2Coast. El autor de cada foto está por
// confirmar: el crédito dice "Water2Coast" hasta que el equipo lo indique.
import type { Idioma } from './i18n';

export interface Foto { archivo: string; ancho: number; alto: number; alt: Record<Idioma, string>; credito: string; revisar: boolean }

export const FOTOS: Record<string, Foto> = {
  equipoBote: { archivo: 'equipo-bote', ancho: 1600, alto: 1200, credito: 'Water2Coast', revisar: true,
    alt: { es: 'Dos integrantes del equipo preparan una sonda junto a una boya roja en un bote, en aguas costeras.', en: 'Two team members prepare a sonde next to a red buoy on a boat in coastal waters.' } },
  sondaPradera: { archivo: 'sonda-pradera', ancho: 1600, alto: 2340, credito: 'Water2Coast', revisar: true,
    alt: { es: 'Sonda multiparamétrica sumergida sobre una pradera de yerbas marinas.', en: 'Multiparameter sonde underwater above a seagrass meadow.' } },
  sondaArena: { archivo: 'sonda-arena', ancho: 1600, alto: 1977, credito: 'Water2Coast', revisar: true,
    alt: { es: 'Sonda colgando en agua turquesa sobre fondo de arena.', en: 'Sonde hanging in turquoise water above a sandy bottom.' } },
  boyasVerde: { archivo: 'boyas-verde', ancho: 1600, alto: 1200, credito: 'Water2Coast', revisar: true,
    alt: { es: 'Boyas rojas de muestreo en agua verdosa frente a la costa.', en: 'Red sampling buoys in greenish water off the coast.' } },
  boyasAzul: { archivo: 'boyas-azul', ancho: 1600, alto: 1199, credito: 'Water2Coast', revisar: true,
    alt: { es: 'Boya roja de muestreo en agua azul clara cerca de un cayo.', en: 'Red sampling buoy in clear blue water near a cay.' } },
  sondaSensores: { archivo: 'sonda-sensores', ancho: 1200, alto: 1600, credito: 'Water2Coast', revisar: true,
    alt: { es: 'Detalle de los sensores de la sonda multiparamétrica.', en: 'Close-up of the multiparameter sonde sensors.' } },
  landsatPluma: { archivo: 'landsat-pluma-parguera', ancho: 1600, alto: 1236, credito: 'Landsat 8 OLI (USGS/NASA), Water2Coast', revisar: false,
    alt: { es: 'Imagen Landsat 8 realzada: una pluma de turbidez marrón llega al área de La Parguera tras un evento de lluvia.', en: 'Enhanced Landsat 8 image: a brown turbidity plume reaches the La Parguera area after a rain event.' } },
  satelitePluma: { archivo: 'satelite-pluma-sur', ancho: 1600, alto: 1236, credito: 'Water2Coast', revisar: true,
    alt: { es: 'Imagen de satélite en falso color de la costa sur de Puerto Rico con plumas de sedimento.', en: 'False-colour satellite image of the south coast of Puerto Rico with sediment plumes.' } },
};

export const srcset = (f: Foto) => `/fotos/${f.archivo}-800.webp 800w, /fotos/${f.archivo}-1600.webp 1600w`;
