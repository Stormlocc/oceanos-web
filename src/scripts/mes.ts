// Una sola lectura de ultimo.json para toda la portada (el arco y el álbum).
import { urlDatos } from '../config';
import type { Manifiesto } from '../datos/tipos';

export const manifiesto: Promise<Manifiesto> = fetch(urlDatos('ultimo.json')).then((r) => {
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<Manifiesto>;
});
