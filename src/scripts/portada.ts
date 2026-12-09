// Portada: lee ultimo.json, cuelga cada costa a la profundidad de su luz y
// llena la tabla de la termoclina con los valores del mes.
import { urlDatos } from '../config';
import { t, nombreMes, ruta, type Idioma } from '../i18n';
import { ejeProfundidad, TOPE_M } from '../datos/luz';
import { luzPorZona, medianaMes, diasConMapaSargazo, diasDe } from '../datos/manifiesto';
import { cifra, etiqueta, FAMILIAS } from '../datos/variables';
import { ZONAS, SENSORES } from '../datos/zonas';
import type { Manifiesto } from '../datos/tipos';

const sup = document.querySelector<HTMLElement>('.sup');
const lang = (sup?.dataset.lang ?? 'es') as Idioma;
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const nombreSensor = (id: string) => SENSORES.find((s) => s.id === id)?.nombre ?? id;

function elegir(li: HTMLElement) {
  for (const b of document.querySelectorAll<HTMLButtonElement>('.lampara button')) b.setAttribute('aria-pressed', 'false');
  li.querySelector('button')!.setAttribute('aria-pressed', 'true');
  const cta = document.querySelector<HTMLAnchorElement>('[data-cta]')!;
  cta.textContent = (cta.dataset.plantilla ?? '').replace('{costa}', li.dataset.corto ?? '');
  cta.href = ruta(lang, 'mapa') + `#z=${li.dataset.zona}&v=luz`;
}

function pintarEje(max: number) {
  const eje = document.querySelector<HTMLOListElement>('[data-eje]')!;
  const paso = max <= 10 ? 2 : max <= 30 ? 5 : 10;
  eje.innerHTML = '';
  for (let d = 0; d <= max; d += paso) {
    const li = document.createElement('li');
    const f = d / max;
    li.style.setProperty('--y', `${f * 100}%`);
    if (f < 0.3) li.classList.add('claro');
    li.innerHTML = `<span>${d} m</span>`;
    eje.appendChild(li);
  }
}

function colgar(m: Manifiesto) {
  const luces = ZONAS.map((z) => ({ z, l: luzPorZona(m, z.id) }));
  const max = ejeProfundidad(luces.map((x) => x.l?.profundidad ?? null));
  pintarEje(max);
  document.querySelector<HTMLElement>('[data-agua]')!.style.setProperty('--termo', 'calc(100% + 46px)');
  const agua = document.querySelector<HTMLElement>('[data-agua]')!;
  const alto = agua.getBoundingClientRect().height;
  // Diagonal: la costa de luz menos honda a la izquierda.
  const orden = [...luces].sort((a, b) => (a.l?.profundidad ?? 1e9) - (b.l?.profundidad ?? 1e9));
  let masHonda: HTMLElement | null = null; let hondo = -1;
  orden.forEach(({ z, l }, i) => {
    const li = document.querySelector<HTMLElement>(`.lampara[data-zona="${z.id}"]`)!;
    const em = li.querySelector<HTMLElement>('[data-luz]')!;
    li.style.setProperty('--x', `${4 + i * 23}%`);
    li.dataset.rango = String(i);
    li.style.setProperty('--retraso', quieto ? '0s' : `${0.25 + i * 0.22}s`);
    if (!l) {
      em.textContent = t(lang, 'portada.sin_dato');
      li.style.setProperty('--y', '0%');
      li.classList.add('claro');
      return;
    }
    const p = Math.min(l.profundidad, TOPE_M);
    const f = Math.min(1, p / max);
    li.style.setProperty('--y', `${f * 100}%`);
    li.style.setProperty('--hilo', `${f * alto}px`);
    li.classList.toggle('claro', f < 0.3);
    em.textContent = l.profundidad > TOPE_M
      ? t(lang, 'portada.mas_de', { m: TOPE_M })
      : t(lang, 'portada.luz_llega', { m: cifra(l.profundidad, lang, 1) }).replace(/ ([\d.,]+) m$/, '\u00a0$1\u00a0m');
    li.querySelector('button')!.setAttribute('aria-label', `${z.nombre}: ${em.textContent}`);
    if (l.profundidad > hondo) { hondo = l.profundidad; masHonda = li; }
  });
  if (masHonda) elegir(masHonda);
  const sensores = [...new Set(luces.map((x) => x.l?.sensor).filter(Boolean))].map((s) => nombreSensor(s!)).join(' / ');
  document.querySelector('[data-fuente]')!.textContent = t(lang, 'portada.fuente', { sensor: sensores });
  const mes = document.querySelector<HTMLElement>('[data-mes]')!;
  mes.textContent = t(lang, 'portada.mes', { mes: nombreMes(lang, m.mes) });
  mes.hidden = false;
}

function llenarTabla(m: Manifiesto) {
  for (const celda of document.querySelectorAll<HTMLElement>('[data-celda]')) {
    const [zona, fam] = celda.dataset.celda!.split('|');
    const valor = celda.querySelector<HTMLElement>('[data-v]')!;
    const palabra = celda.querySelector<HTMLElement>('[data-p]')!;
    if (fam === 'sargazo') {
      const n = diasConMapaSargazo(m, zona).length;
      valor.textContent = String(n);
      const sens = [...new Set((['S2', 'Landsat'] as const).filter((s) => diasDe(m, zona, s, 'sargazo').some((d) => d.capa)))].map((s) => nombreSensor(s)).join(' / ');
      palabra.textContent = n ? `${t(lang, 'termo.dias_sargazo')}, ${sens}` : t(lang, 'termo.sin_sargazo');
      celda.classList.toggle('oro', n > 0);
      continue;
    }
    if (fam === 'luz') {
      const l = luzPorZona(m, zona);
      if (!l) { valor.textContent = '—'; continue; }
      valor.textContent = `${cifra(l.profundidad, lang, 1)} m`;
      palabra.textContent = `Kd490 ${cifra(l.kd, lang)} m⁻¹`;
      continue;
    }
    const r = medianaMes(m, zona, fam as 'turbidez' | 'clorofila');
    if (!r) { valor.textContent = '—'; continue; }
    const def = FAMILIAS[fam as 'turbidez'];
    valor.textContent = `${cifra(r.valor, lang)} ${def.unidad}`;
    palabra.textContent = `${etiqueta(def.id, r.valor, lang) ?? ''}, ${nombreSensor(r.sensor)}`;
  }
  const mes = document.querySelector<HTMLElement>('[data-tabla-mes]');
  if (mes) mes.textContent = nombreMes(lang, m.mes);
}

async function iniciar() {
  for (const li of document.querySelectorAll<HTMLElement>('.lampara')) {
    li.querySelector('button')!.addEventListener('click', () => elegir(li));
  }
  // En el móvil el botón fijo se oculta al llegar al pie.
  const cta = document.querySelector<HTMLElement>('[data-cta]');
  const pie = document.querySelector('.pie');
  if (cta && pie && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => cta.classList.toggle('oculto', e.isIntersecting)).observe(pie);
  }
  try {
    const r = await fetch(urlDatos('ultimo.json'));
    if (!r.ok) throw new Error(String(r.status));
    const m: Manifiesto = await r.json();
    // Un cuadro para que las lámparas arranquen en la superficie y bajen.
    requestAnimationFrame(() => requestAnimationFrame(() => colgar(m)));
    llenarTabla(m);
  } catch {
    const e = document.querySelector<HTMLElement>('[data-estado]')!;
    e.textContent = t(lang, 'portada.error');
    for (const em of document.querySelectorAll<HTMLElement>('[data-luz]')) em.textContent = t(lang, 'portada.sin_dato');
    pintarEje(20);
  }
}

iniciar();
