// Raíz de los datos publicados. Dentro hay dos árboles: publico/ (el mes que ve todo el mundo, con
// ultimo.json) e historial/ (todos los meses, con meses.json; solo expertos). En desarrollo, el
// middleware local la sirve en /datos/; en producción, CloudFront o S3 (PUBLIC_DATOS_URL).
export const DATOS_URL: string = (import.meta.env.PUBLIC_DATOS_URL as string | undefined) ?? '/datos/';
export const urlDatos = (rel: string) => DATOS_URL.replace(/\/?$/, '/') + rel.replace(/^\//, '');

/** publico: portada y mapa del mes publicado. expertos: el mapa también recorre el historial.
 *  Hoy lo fija la compilación (PUBLIC_MODO=expertos en la previa); con el inicio de sesión se decidirá en el navegador. */
export type Modo = 'publico' | 'expertos';
export const modo = (): Modo => (import.meta.env.PUBLIC_MODO === 'expertos' ? 'expertos' : 'publico');
export const CORREOS = ['anthony.lopez7@upr.edu', 'roy.armstrong@upr.edu', 'william.hernandez@upr.edu'];
