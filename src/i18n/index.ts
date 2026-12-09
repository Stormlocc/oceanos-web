import es from './es.json';
import en from './en.json';

export const IDIOMAS = ['es', 'en'] as const;
export type Idioma = (typeof IDIOMAS)[number];
export const DICCIONARIOS: Record<Idioma, Record<string, string>> = { es, en };

/** Texto de la interfaz, con {variables} reemplazadas. Una clave que falta se ve tal cual. */
export function t(lang: Idioma, clave: string, vars: Record<string, string | number> = {}): string {
  const s = DICCIONARIOS[lang][clave] ?? DICCIONARIOS.es[clave] ?? clave;
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

export const otroIdioma = (lang: Idioma): Idioma => (lang === 'es' ? 'en' : 'es');

/** "2026-09" → "septiembre de 2026" / "September 2026". */
export function nombreMes(lang: Idioma, mes: string): string {
  const [a, m] = mes.split('-');
  return lang === 'es' ? `${t(lang, `mes.${m}`)} de ${a}` : `${t(lang, `mes.${m}`)} ${a}`;
}

/** "2026-09-03" → "3 de septiembre" / "September 3". */
export function nombreDia(lang: Idioma, fecha: string): string {
  const [, m, d] = fecha.split('-');
  return lang === 'es' ? `${Number(d)} de ${t(lang, `mes.${m}`)}` : `${t(lang, `mes.${m}`)} ${Number(d)}`;
}

/** Ruta con prefijo de idioma: ruta('en', 'mapa') → /en/mapa/ */
export const ruta = (lang: Idioma, pagina = '') => `/${lang}/${pagina ? pagina.replace(/^\/|\/$/g, '') + '/' : ''}`;
