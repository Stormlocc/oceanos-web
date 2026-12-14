// Álbum del mes. En la portada arma las ocho láminas destacadas y pone en el enlace cuántas
// hay en total. En la página del álbum arma todas y las filtra por costa y tipo. En los dos
// modos dibuja las olas del fondo, que avanzan con el scroll; las láminas quedan quietas.
import { urlDatos } from '../config';
import { t, nombreMes, nombreDia, ruta, type Idioma } from '../i18n';
import { familiaDe, FAMILIAS } from '../datos/variables';
import { ZONAS, zonaPorId, SENSORES } from '../datos/zonas';
import { ORDEN_SENSORES } from '../datos/manifiesto';
import { destacadas, filas, type Lamina } from '../datos/album';
import { FOTOS } from '../fotos';
import type { Capa, Manifiesto, Sensor, Vista } from '../datos/tipos';
import { manifiesto } from './mes';

const ORDEN_FAMILIA = ['turbidez', 'clorofila', 'luz', 'sargazo'];

function nombreSensor(id: Sensor, lang: Idioma): string {
  if (id === 'Fusion') return t(lang, 'mapa.fase2');
  return SENSORES.find((s) => s.id === id)?.nombre ?? id;
}

function tesela(m: Manifiesto, capa: Capa, vista: Vista, lang: Idioma): HTMLLIElement {
  const fam = familiaDe(capa.variable)!;
  const zona = zonaPorId(capa.zona);
  const cuando = capa.tipo === 'mensual' ? nombreMes(lang, m.mes) : nombreDia(lang, capa.periodo);
  const li = document.createElement('li');
  li.className = 'tesela';
  li.dataset.tipo = capa.tipo === 'mensual' ? 'mensual' : 'dia';
  li.dataset.costa = capa.zona;
  // Proporción de la lámina; las vistas anteriores al recorte eran cuadradas.
  li.style.setProperty('--r', vista.ancho && vista.alto ? (vista.ancho / vista.alto).toFixed(3) : '1');
  const p = new URLSearchParams({ z: capa.zona, s: capa.sensor, v: fam });
  if (capa.tipo !== 'mensual') p.set('d', capa.periodo);
  const nombre = FAMILIAS[fam].nombre[lang];
  li.innerHTML = '<a><figure><div class="recorte"><img loading="lazy" decoding="async"></div><figcaption><span></span><span></span><span></span></figcaption></figure></a>';
  li.querySelector('a')!.href = ruta(lang, 'mapa') + '#' + p.toString();
  const img = li.querySelector('img')!;
  img.src = urlDatos(vista.ruta);
  if (vista.ancho && vista.alto) { img.width = vista.ancho; img.height = vista.alto; }
  img.alt = t(lang, 'hallazgo.alt', { familia: lang === 'es' ? nombre.toLowerCase() : nombre, zona: zona?.nombre ?? capa.zona, sensor: nombreSensor(capa.sensor, lang), cuando });
  const [fam_, costa, detalle] = li.querySelectorAll('figcaption span');
  fam_.textContent = nombre;
  costa.textContent = zona?.corto ?? capa.zona;
  detalle.textContent = `${nombreSensor(capa.sensor, lang)} · ${capa.tipo === 'mensual' ? t(lang, 'album.mes').toLowerCase() : nombreDia(lang, capa.periodo)}`;
  return li;
}

/** Todas las láminas con familia conocida, por costa, fecha, sensor y familia. */
function todas(m: Manifiesto): Lamina[] {
  const capas = new Map(m.capas.map((c) => [c.ruta, c]));
  const orden = (c: Capa) => [
    ZONAS.findIndex((z) => z.id === c.zona), c.tipo === 'mensual' ? '' : c.periodo,
    // la superimagen, después de los tres satélites
    (ORDEN_SENSORES.indexOf(c.sensor) + 1 || ORDEN_SENSORES.length + 1), ORDEN_FAMILIA.indexOf(familiaDe(c.variable) ?? ''),
  ];
  const lista = (m.vistas ?? []).flatMap((vista) => { const capa = capas.get(vista.capa); return capa && familiaDe(capa.variable) ? [{ vista, capa }] : []; });
  return lista.sort((a, b) => {
    const x = orden(a.capa), y = orden(b.capa);
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
    return 0;
  });
}

const SVG = 'http://www.w3.org/2000/svg';

/** Trazo de una ola: seno de `amplitud` y `longitud` px, de x = 0 a `ancho`, alrededor de y. */
function trazo(ancho: number, y: number, amplitud: number, longitud: number, fase = 0): string {
  const paso = 16;
  let d = '';
  for (let x = 0; x <= ancho + paso; x += paso) {
    const yy = y + amplitud * Math.sin((2 * Math.PI * x) / longitud + fase) + amplitud * 0.35 * Math.sin((2 * Math.PI * x) / (longitud * 0.47) + fase * 1.7);
    d += `${x ? 'L' : 'M'}${x} ${yy.toFixed(1)}`;
  }
  return d;
}

/**
 * Olas al fondo del álbum: líneas finas, cada una con su longitud y velocidad, que se desplazan de lado
 * al hacer scroll (las de más abajo, más lentas: lejanía). En la portada, la orilla sube con dos capas.
 * El scroll se sigue con retraso, como el agua, y el movimiento se asienta al dejar de bajar.
 * Con "reducir movimiento" se dibujan quietas.
 */
function olas(raiz: HTMLElement) {
  const capa = raiz.querySelector<SVGSVGElement>('[data-olas]');
  const orilla = raiz.querySelector<SVGSVGElement>('[data-orilla]');
  if (!capa) return;
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lineas: { el: SVGPathElement; longitud: number; velocidad: number }[] = [];
  let bordes: { el: SVGPathElement; longitud: number; velocidad: number }[] = [];
  let s = scrollY, cuadro = 0, visible = false, medidas = '';

  const dibujar = () => {
    const ancho = capa.clientWidth, alto = capa.clientHeight;
    if (!ancho || !alto || medidas === `${ancho}x${alto}`) return;
    medidas = `${ancho}x${alto}`;
    capa.setAttribute('viewBox', `0 0 ${ancho} ${alto}`);
    capa.replaceChildren();
    lineas = [];
    const sep = ancho < 700 ? 90 : 120;
    for (let y = sep * 0.6, k = 0; y < alto; y += sep, k++) {
      const longitud = 520 + ((k * 137) % 380);            // cada línea, su propia ola
      const el = document.createElementNS(SVG, 'path');
      el.setAttribute('d', trazo(ancho + longitud, y, 5 + ((k * 3) % 7), longitud, k * 0.9));
      el.style.opacity = (0.06 + ((k * 7) % 5) * 0.016).toFixed(3);
      capa.append(el);
      lineas.push({ el, longitud, velocidad: 0.16 + ((k * 5) % 7) * 0.035 });
    }
    if (orilla) {
      const h = orilla.clientHeight;
      orilla.setAttribute('viewBox', `0 0 ${ancho} ${h}`);
      const [atras, frente] = orilla.querySelectorAll('path');
      const capas: [SVGPathElement, number, number, number][] = [[atras, h * 0.38, 820, 0.22], [frente, h * 0.62, 640, 0.4]];
      bordes = capas.map(([el, y, longitud, velocidad]) => {
        el.setAttribute('d', `${trazo(ancho + longitud, y, h * 0.16, longitud, velocidad * 9)}L${ancho + longitud} ${h + 2}L0 ${h + 2}Z`);
        return { el, longitud, velocidad };
      });
    }
    mover();
  };
  const mover = () => {
    for (const l of [...lineas, ...bordes]) l.el.style.transform = `translate3d(${-((s * l.velocidad) % l.longitud).toFixed(1)}px, 0, 0)`;
  };
  const pintar = () => {
    cuadro = 0;
    s += (scrollY - s) * 0.1;
    mover();
    if (Math.abs(scrollY - s) > 0.4) cuadro = requestAnimationFrame(pintar);
  };
  const pedir = () => { if (!quieto && visible && !cuadro) cuadro = requestAnimationFrame(pintar); };

  new ResizeObserver(dibujar).observe(capa);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; pedir(); }, { rootMargin: '200px 0px' }).observe(raiz);
  addEventListener('scroll', pedir, { passive: true });
  dibujar();
}

/**
 * Reparte las láminas visibles en filas justificadas: cada una conserva su forma y la fila llena el ancho.
 * En pantallas angostas, una por fila, sin pasar de un alto cómodo.
 */
function justificar(rejilla: HTMLElement, completo: boolean) {
  const lis = [...rejilla.querySelectorAll<HTMLElement>('.tesela')].filter((li) => !li.hidden);
  const ancho = rejilla.clientWidth;
  if (!ancho) return;
  const r = lis.map((li) => Number(li.style.getPropertyValue('--r')) || 1);
  const hueco = parseFloat(getComputedStyle(rejilla).columnGap) || 32;
  const medidas = ancho < 600 ? r.map((x) => ({ w: Math.min(ancho, x * 420) }))
    : filas(r, ancho, ancho >= 1100 ? 250 : 200, hueco, 1.3, !completo);
  // hacia abajo, para que el redondeo no empuje la última lámina a la fila siguiente
  lis.forEach((li, i) => { li.style.width = `${Math.floor(medidas[i].w * 100) / 100}px`; });
  rejilla.classList.add('justo');
}

function iniciar(raiz: HTMLElement) {
  const lang = (raiz.dataset.lang ?? 'es') as Idioma;
  const completo = raiz.dataset.modo === 'completo';
  const rejilla = raiz.querySelector<HTMLElement>('[data-rejilla]')!;
  const vacio = raiz.querySelector<HTMLElement>('[data-vacio]')!;
  const cuenta = raiz.querySelector<HTMLElement>('[data-cuenta]');
  const filtro = { costa: '', tipo: 'mensual' };
  let medida = 0;
  addEventListener('resize', () => { cancelAnimationFrame(medida); medida = requestAnimationFrame(() => justificar(rejilla, completo)); });

  function aplicar() {
    let n = 0;
    for (const li of rejilla.querySelectorAll<HTMLElement>('.tesela')) {
      const ok = !completo || (li.dataset.tipo === filtro.tipo && (filtro.tipo === 'campo' || !filtro.costa || li.dataset.costa === filtro.costa));
      li.hidden = !ok;
      if (ok) n++;
    }
    if (cuenta) cuenta.textContent = t(lang, 'album.cuenta', { n });
    vacio.hidden = !completo || n > 0;        // en la portada no hay filtros que vacíen la lista
    for (const b of raiz.querySelectorAll<HTMLButtonElement>('[data-grupo="costa"] button')) b.disabled = filtro.tipo === 'campo';
    justificar(rejilla, completo);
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

  olas(raiz);
  aplicar();

  manifiesto.then((m) => {
    const lista = completo ? todas(m) : destacadas(m);
    const primera = rejilla.firstChild;
    for (const { vista, capa } of lista) rejilla.insertBefore(tesela(m, capa, vista, lang), primera);
    if (!completo) {
      const total = todas(m).length + Object.keys(FOTOS).length;
      const texto = raiz.querySelector<HTMLElement>('[data-todas-texto]');
      if (texto) texto.textContent = t(lang, 'album.ver_todas', { n: total });
    }
    aplicar();
  }).catch(() => {
    if (!completo) return;                     // sin manifiesto, la portada deja solo el enlace al álbum
    filtro.tipo = 'campo';
    for (const b of raiz.querySelectorAll<HTMLButtonElement>('[data-grupo="tipo"] button')) b.setAttribute('aria-pressed', String(b.dataset.valor === 'campo'));
    aplicar();
  });
}

const raiz = document.querySelector<HTMLElement>('[data-album]');
if (raiz) iniciar(raiz);
