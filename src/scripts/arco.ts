// Carrusel en arco. El scroll de la página es la única fuente de verdad: la
// carta i está en el desplazamiento pistaTop + i·paso. Arrastrar, la rueda y
// las flechas solo mueven la página. Cada carta se ubica con una función pura
// de su distancia al centro.
import { urlDatos } from '../config';
import { t, nombreMes, nombreDia, ruta, type Idioma } from '../i18n';
import { hallazgos, enlaceVisor, type Hallazgo } from '../datos/hallazgos';
import { cifra, FAMILIAS } from '../datos/variables';
import { zonaPorId, SENSORES } from '../datos/zonas';
import type { Manifiesto } from '../datos/tipos';
import { manifiesto } from './mes';

export interface Texto { titulo: string; sub: string; texto: string; alt: string; enlace: string; imagen: string | null }

const nombreSensor = (id: string) => SENSORES.find((s) => s.id === id)?.nombre ?? id;
const nombreZona = (id: string) => zonaPorId(id)?.nombre ?? id;

/** La cifra de un hallazgo con su unidad, separada con espacio duro. */
function cifraDe(h: Hallazgo, v: number, lang: Idioma): string {
  if (h.id === 'sargazo' || h.id === 'nubes') return String(v);
  if (h.familia === 'luz') return `${cifra(v, lang, 1)} m`;
  const u = FAMILIAS[h.familia].unidad;
  return u ? `${cifra(v, lang)} ${u}` : cifra(v, lang);
}

export function textoDe(h: Hallazgo, m: Manifiesto, lang: Idioma): Texto {
  const i = h.imagen;
  // Las cifras son del mes; solo "el día más despejado" habla de un día.
  const cuando = h.id === 'mejor_dia' && i?.dia ? nombreDia(lang, i.dia) : nombreMes(lang, m.mes);
  const cuandoImg = i?.dia ? nombreDia(lang, i.dia) : nombreMes(lang, m.mes);
  const vars: Record<string, string | number> = {
    v: h.valor !== undefined ? cifraDe(h, h.valor, lang) : '—',
    w: h.otro ? cifraDe(h, h.otro.valor, lang) : '—',
    otra: h.otro ? nombreZona(h.otro.zona) : '',
    n: h.n ?? 0,
    sensor_otro: h.otro ? nombreSensor(h.otro.sensor) : '',
  };
  let texto = t(lang, `hallazgo.${h.id}.texto`, vars);
  if (i?.porDia) texto += ' ' + t(lang, 'hallazgo.por_dia', { dia: nombreDia(lang, i.dia!) });
  else if (i?.dia && h.id !== 'mejor_dia') texto += ' ' + t(lang, 'hallazgo.imagen_dia', { dia: nombreDia(lang, i.dia) });
  const sensor = i?.capa.sensor ?? h.sensor;
  const familiaImg = FAMILIAS[i?.familia ?? h.familia].nombre[lang];
  return {
    titulo: t(lang, `hallazgo.${h.id}.titulo`),
    sub: `${nombreZona(h.zona)} · ${nombreSensor(sensor)} · ${cuando}`,
    texto,
    alt: t(lang, 'hallazgo.alt', { familia: lang === 'es' ? familiaImg.toLowerCase() : familiaImg, zona: nombreZona(h.zona), sensor: nombreSensor(sensor), cuando: cuandoImg }),
    enlace: ruta(lang, 'mapa') + enlaceVisor(h),
    imagen: i ? urlDatos(i.vista.ruta) : null,
  };
}

function cartaDatos(x: Texto, lang: Idioma): HTMLAnchorElement {
  const a = document.createElement('a');
  a.className = 'carta datos';
  a.href = x.enlace;
  a.dataset.carta = '';
  a.dataset.htitulo = x.titulo; a.dataset.hsub = x.sub; a.dataset.htexto = x.texto;
  a.setAttribute('aria-label', `${x.titulo}. ${x.sub}`);
  const arte = document.createElement('span');
  arte.className = 'carta-arte lamina';
  if (x.imagen) {
    const img = document.createElement('img');
    img.src = x.imagen; img.alt = x.alt; img.draggable = false; img.decoding = 'async';
    arte.appendChild(img);
  } else {
    const v = document.createElement('span');
    v.className = 'carta-vacia';
    v.textContent = t(lang, 'arco.sin_imagen');
    arte.appendChild(v);
  }
  a.appendChild(arte);
  return a;
}

function iniciar(raiz: HTMLElement) {
  const lang = (raiz.dataset.lang ?? 'es') as Idioma;
  const escena = raiz.querySelector<HTMLElement>('[data-escena]')!;
  const fijo = raiz.querySelector<HTMLElement>('.arco-fijo')!;
  const el = {
    titulo: raiz.querySelector<HTMLElement>('.flanco [data-titulo]')!,
    sub: raiz.querySelector<HTMLElement>('.flanco [data-sub]')!,
    texto: raiz.querySelector<HTMLElement>('.flanco [data-texto]')!,
    ver: raiz.querySelector<HTMLAnchorElement>('[data-ver]')!,
    cuenta: raiz.querySelector<HTMLElement>('[data-cuenta]')!,
    anuncio: raiz.querySelector<HTMLElement>('[data-anuncio]')!,
    estado: raiz.querySelector<HTMLElement>('[data-estado]')!,
  };
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let cartas: HTMLAnchorElement[] = [...escena.querySelectorAll<HTMLAnchorElement>('[data-carta]')];
  let n = cartas.length;
  let pos = 0, meta = 0, activa = -1, unidad = 0, lado = 0, paso = 1;

  const mod = (a: number, b: number) => ((a % b) + b) % b;
  const desfase = (i: number) => { let d = mod(i - pos, n); if (d > n / 2) d -= n; return d; };
  const acotar = (i: number) => Math.min(n - 1, Math.max(0, i));
  const pistaTop = () => raiz.getBoundingClientRect().top + scrollY;
  const pad = (v: number) => String(v).padStart(2, '0');

  function medir() {
    unidad = Math.max(innerWidth, 820);
    const movil = innerWidth < 760;
    lado = movil ? Math.min(innerWidth * 0.56, 260) : Math.min(Math.max(unidad * 0.15, 160), 300, fijo.clientHeight * 0.36);
    fijo.style.setProperty('--lado', `${lado}px`);
    paso = Math.max(180, innerHeight * 0.32);
    raiz.style.height = `calc(max(100svh, 560px) + ${(n - 1) * paso}px)`;
    sincronizar();
  }

  function ubicar() {
    const movil = innerWidth < 760;
    const ancho = movil ? innerWidth * 1.45 : unidad;
    for (let i = 0; i < n; i++) {
      const d = desfase(i), a = Math.abs(d), s = Math.sign(d);
      const x = s * ancho * 0.24 * Math.pow(a, 0.8);
      const y = ancho * 0.046 * a;
      const r = s * 7.5 * Math.pow(a, 0.9);
      const k = 1 + 0.45 * Math.max(0, 1 - a);
      const c = cartas[i];
      c.style.transform = `translate(${x}px, ${y}px) rotate(${r}deg) scale(${k})`;
      c.style.zIndex = String(100 - Math.round(a * 10));
      c.style.opacity = a > n / 2 - 0.5 ? String(Math.max(0, (n / 2 - a) * 2)) : '1';
      c.tabIndex = a < 0.5 ? 0 : -1;
      c.setAttribute('aria-hidden', a < 0.5 ? 'false' : 'true');
    }
    const ahora = mod(Math.round(pos), n);
    if (ahora !== activa) activar(ahora);
  }

  let cambio: number | undefined;
  function activar(i: number) {
    const primera = activa === -1;
    activa = i;
    el.cuenta.textContent = `${pad(i + 1)} / ${pad(n)}`;
    const escribir = () => {
      const c = cartas[i].dataset;
      el.titulo.textContent = c.htitulo ?? '';
      el.sub.textContent = c.hsub ?? '';
      el.texto.textContent = c.htexto ?? '';
      const datos = !('campo' in c);
      el.ver.hidden = !datos;
      if (datos) el.ver.href = cartas[i].href;
      el.anuncio.textContent = `${i + 1} / ${n}. ${c.htitulo}. ${c.hsub}. ${c.htexto}`;
      raiz.classList.remove('cambiando');
    };
    clearTimeout(cambio);
    if (primera || quieto) return escribir();
    raiz.classList.add('cambiando');
    cambio = window.setTimeout(escribir, 200);
  }

  function sincronizar() { meta = acotar((scrollY - pistaTop()) / paso); }
  function ir(i: number) { scrollTo({ top: pistaTop() + acotar(i) * paso, behavior: quieto ? 'auto' : 'smooth' }); }

  let ultimo = performance.now();
  function cuadro(ahora: number) {
    const dt = Math.min(200, ahora - ultimo); ultimo = ahora;
    const dif = meta - pos;
    if (Math.abs(dif) > 0.0005) { pos = quieto ? meta : pos + dif * (1 - Math.exp(-dt / 140)); ubicar(); }
    else if (pos !== meta) { pos = meta; ubicar(); }
    requestAnimationFrame(cuadro);
  }

  // Arrastre horizontal.
  let arrastre = false, arrastro = false, x0 = 0, s0 = 0;
  escena.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    arrastre = true; arrastro = false; x0 = e.clientX; s0 = scrollY;
  });
  addEventListener('pointermove', (e) => {
    if (!arrastre) return;
    const dx = e.clientX - x0;
    if (Math.abs(dx) > 6) { arrastro = true; escena.classList.add('arrastrando'); }
    if (arrastro) {
      const ancho = innerWidth < 760 ? innerWidth * 1.45 : unidad;
      const top = s0 - (dx / (ancho * 0.24)) * paso;
      scrollTo(0, Math.min(pistaTop() + (n - 1) * paso, Math.max(pistaTop(), top)));
    }
  });
  const soltar = () => {
    if (!arrastre) return;
    arrastre = false;
    escena.classList.remove('arrastrando');
    if (arrastro) ir(Math.round(meta));
    setTimeout(() => { arrastro = false; }, 0);
  };
  addEventListener('pointerup', soltar);
  addEventListener('pointercancel', soltar);

  // Clic: la carta del centro abre su enlace; una lateral se trae al centro.
  escena.addEventListener('click', (e) => {
    const c = (e.target as HTMLElement).closest<HTMLAnchorElement>('[data-carta]');
    if (!c) return;
    const i = cartas.indexOf(c);
    if (arrastro || i !== activa) { e.preventDefault(); if (!arrastro) ir(i); }
  });

  // Rueda, trackpad, tacto y barra: al detenerse, siempre sobre una carta.
  let reposo: number | undefined;
  addEventListener('scroll', () => {
    sincronizar();
    clearTimeout(reposo);
    if (arrastre) return;
    reposo = window.setTimeout(() => {
      const y = scrollY - pistaTop();
      if (y <= 0 || y >= (n - 1) * paso) return;
      const cerca = Math.round(y / paso);
      if (Math.abs(y - cerca * paso) > 2) ir(cerca);
    }, 160);
  }, { passive: true });

  escena.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { ir(Math.round(meta) + 1); e.preventDefault(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { ir(Math.round(meta) - 1); e.preventDefault(); }
    if (e.key === 'Home') { ir(0); e.preventDefault(); }
    if (e.key === 'End') { ir(n - 1); e.preventDefault(); }
  });

  addEventListener('resize', () => { medir(); ubicar(); });
  medir(); ubicar(); requestAnimationFrame(cuadro);

  /** Pone las cartas de datos antes de la de campo y vuelve a medir. */
  function cargar(m: Manifiesto) {
    const campo = cartas[cartas.length - 1];
    const nuevas = hallazgos(m).map((h) => cartaDatos(textoDe(h, m, lang), lang));
    for (const c of nuevas) escena.insertBefore(c, campo);
    cartas = [...escena.querySelectorAll<HTMLAnchorElement>('[data-carta]')];
    n = cartas.length;
    activa = -1;
    raiz.querySelector('[data-h1]')!.textContent = t(lang, 'arco.h1', { mes: nombreMes(lang, m.mes) });
    medir(); ubicar();
  }
  return { cargar, error: (msg: string) => { el.estado.textContent = msg; } };
}

const raiz = document.querySelector<HTMLElement>('[data-arco]');
if (raiz) {
  const lang = (raiz.dataset.lang ?? 'es') as Idioma;
  const arco = iniciar(raiz);
  manifiesto
    .then((m) => { arco.cargar(m); arco.error(''); })
    .catch(() => arco.error(t(lang, 'arco.error')));
}
