// Raíz de los datos publicados (ultimo.json y los COG). En desarrollo, el
// middleware local la sirve en /datos/; en producción, CloudFront (PUBLIC_DATOS_URL).
export const DATOS_URL: string = (import.meta.env.PUBLIC_DATOS_URL as string | undefined) ?? '/datos/';
export const urlDatos = (rel: string) => DATOS_URL.replace(/\/?$/, '/') + rel.replace(/^\//, '');
export const CORREOS = ['anthony.lopez7@upr.edu', 'roy.armstrong@upr.edu', 'william.hernandez@upr.edu'];
