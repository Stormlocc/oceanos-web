// Álbum del mes: arma las teselas de las vistas, las filtra por costa y tipo,
// y oscurece la página (papel → negro) a medida que el álbum entra.
import { urlDatos } from '../config';
import { t, nombreMes, nombreDia, ruta, type Idioma } from '../i18n';
import { familiaDe, FAMILIAS } from '../datos/variables';
import { ZONAS, zonaPorId, SENSORES } from '../datos/zonas';
import { ORDEN_SENSORES } from '../datos/manifiesto';
import type { Capa, Manifiesto } from '../datos/tipos';
import { manifiesto } from './mes';

const ORDEN_FAMILIA = ['turbidez', 'clorofila', 'luz', 'sargazo'];
const corto = (id: string) => SENSORES.find((s) => s.id === id)?.nombre ?? id;

function tesela(m: Manifiesto, capa: Capa, ruta_: string, lang: Idioma): HTMLLIElement {
  const fam = familiaDe(capa.variable)!;
  const zona = zonaPorId(capa.zona);
  const cuando = capa.tipo === 'mensual' ? nombreMes(lang, m.mes) : nombreDia(lang, capa.periodo);
  const li = document.createElement('li');
  li.className = 'tesela';
  li.dataset.tipo = capa.tipo === 'mensual' ? 'mensual' : 'dia';
  li.dataset.costa = capa.zona;
  const p = new URLSearchParams({ z: capa.zona, s: capa.sensor, v: fam });
  if (capa.tipo !== 'mensual') p.set('d', capa.periodo);
  const nombre = FAMILIAS[fam].nombre[lang];
  li.innerHTML = `<a><figure><div class="marco"><img loading="lazy" decoding="async"></div><figcaption><span></span><span></span><span></span></figcaption></figure></a>`;
  const a = li.querySelector('a')!;
  a.href = ruta(lang, 'mapa') + '#' + p.toString();
  const img = li.querySelector('img')!;
  img.src = urlDatos(ruta_);
  img.alt = t(lang, 'hallazgo.alt', { familia: lang === 'es' ? nombre.toLowerCase() : nombre, zona: zona?.nombre ?? capa.zona, sensor: corto(capa.sensor), cuando });
  const [fam_, costa, detalle] = li.querySelectorAll('figcaption span');
  fam_.textContent = nombre;
  costa.textContent = zona?.corto ?? capa.zona;
  detalle.textContent = `${corto(capa.sensor)} · ${capa.tipo === 'mensual' ? t(lang, 'album.mes').toLowerCase() : nombreDia(lang, capa.periodo)}`;
  return li;
}

function iniciar(raiz: HTMLElement) {
  const lang = (raiz.dataset.lang ?? 'es') as Idioma;
  const rejilla = raiz.querySelector<HTMLElement>('[data-rejilla]')!;
  const cuenta = raiz.querySelector<HTMLElement>('[data-cuenta]')!;
  const vacio = raiz.querySelector<HTMLElement>('[data-vacio]')!;
  const filtro = { costa: '', tipo: 'mensual' };

  function aplicar() {
    let n = 0;
    for (const li of rejilla.querySelectorAll<HTMLElement>('.tesela')) {
      const ok = li.dataset.tipo === filtro.tipo && (filtro.tipo === 'campo' || !filtro.costa || li.dataset.costa === filtro.costa);
      li.hidden = !ok;
      if (ok) n++;
    }
    cuenta.textContent = t(lang, 'album.cuenta', { n });
    vacio.hidden = n > 0;
    for (const b of raiz.querySelectorAll<HTMLButtonElement>('[data-grupo="costa"] button')) b.disabled = filtro.tipo === 'campo';
  }

  for (const grupo of raiz.querySelectorAll<HTMLElement>('[data-grupo]')) {
    grupo.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!b || b.disabled) return;
      for (const x of grupo.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === b));
      filtro[grupo.dataset.grupo as 'costa' | 'tipo'] = b.dataset.valor ?? '';
      aplicar();
    });
  }

  // Papel → negro: --p va de 0 a 1 mientras el álbum sube hasta el tercio superior.
  const cuerpo = document.body;
  const fondo = () => {
    const r = raiz.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.65)));
    cuerpo.style.setProperty('--p', p.toFixed(3));
  };
  addEventListener('scroll', fondo, { passive: true });
  addEventListener('resize', fondo);
  fondo();
  aplicar();

  manifiesto.then((m) => {
    const capas = new Map(m.capas.map((c) => [c.ruta, c]));
    const orden = (c: Capa) => [
      ZONAS.findIndex((z) => z.id === c.zona), c.tipo === 'mensual' ? '' : c.periodo,
      ORDEN_SENSORES.indexOf(c.sensor), ORDEN_FAMILIA.indexOf(familiaDe(c.variable) ?? ''),
    ];
    const lista = (m.vistas ?? []).flatMap((v) => { const c = capas.get(v.capa); return c && familiaDe(c.variable) ? [{ v, c }] : []; });
    lista.sort((a, b) => {
      const x = orden(a.c), y = orden(b.c);
      for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
      return 0;
    });
    const primera = rejilla.firstChild;
    for (const { v, c } of lista) rejilla.insertBefore(tesela(m, c, v.ruta, lang), primera);
    aplicar();
  }).catch(() => {
    filtro.tipo = 'campo';
    for (const b of raiz.querySelectorAll<HTMLButtonElement>('[data-grupo="tipo"] button')) b.setAttribute('aria-pressed', String(b.dataset.valor === 'campo'));
    aplicar();
  });
}

const raiz = document.querySelector<HTMLElement>('[data-album]');
if (raiz) iniciar(raiz);
