// Una sola lectura del mes publicado para toda la portada (el arco y el álbum). La portada siempre
// muestra lo público, también en modo expertos.
import { urlDatos } from '../config';
import type { Manifiesto } from '../datos/tipos';

/** URL de un archivo del mes publicado (vistas), con su ruta relativa al árbol. */
export const urlPublico = (ruta: string) => urlDatos(`publico/${ruta}`);

export const manifiesto: Promise<Manifiesto> = fetch(urlDatos('publico/ultimo.json')).then((r) => {
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<Manifiesto>;
});
