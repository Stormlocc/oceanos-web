// Visor del mapa: une el manifiesto, la fuente de datos y la interfaz.
import maplibregl, { type Map as MapaML, type StyleSpecification, type LayerSpecification } from 'maplibre-gl';
import { FuenteCOG } from './fuente-datos';
import { leerEstado, escribirEstado, type Estado } from './estado';
import { mesesLinea, mesVecino } from './meses';
import { mesValido } from './fuente-datos';
import { tabla, gradienteCss, type Estilo } from './color';
import { aMercator, EXT } from './teselas';
import { valoresDentro, estadisticas, areaKm2, csv, type Punto } from './area';
import { buscar } from './lugares';
import { capaPara, auxiliar, existeFamilia, diasDe, variablesDe, capasDe, origen, SENSORES_VISOR } from '../datos/manifiesto';
import { FAMILIAS, ORDEN_PANEL, etiqueta, umbralesDe, posicion, cifra, nombreAlgoritmo, type Familia } from '../datos/variables';
import { profundidadLuz } from '../datos/luz';
import { ZONAS, SENSORES, zonaPorId } from '../datos/zonas';
import type { Capa, Manifiesto, Sensor, IndiceMeses } from '../datos/tipos';

type Idioma = 'es' | 'en';
const raiz = document.querySelector<HTMLElement>('.visor')!;
const lang = (raiz.dataset.lang ?? 'es') as Idioma;
const TEXTOS: Record<string, string> = JSON.parse(raiz.dataset.textos ?? '{}');
const tt = (k: string, v: Record<string, string | number> = {}) => (TEXTOS[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => String(v[x] ?? `{${x}}`));
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = raiz) => r.querySelector<T>(s)!;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = raiz) => [...r.querySelectorAll<T>(s)];
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const fuente = new FuenteCOG();
let m: Manifiesto;
let indice: IndiceMeses | null = null;   // historial (modo expertos); null = solo el mes publicado
let publicadoMes = '';
let estado: Estado = leerEstado(location.hash, ZONAS.map((z) => z.id));
let mapa: MapaML;
let mapaB: MapaML | null = null;

// ───────────── textos de fechas y lugares
const mesNombre = (mes: string) => { const [a, n] = mes.split('-'); return lang === 'es' ? `${tt(`mes.${n}`)} de ${a}` : `${tt(`mes.${n}`)} ${a}`; };
const mesCorto = (mes: string) => tt(`mes.${mes.slice(5, 7)}`).slice(0, 3);
const diaNombre = (f: string) => { const [, n, d] = f.split('-'); return lang === 'es' ? `${Number(d)} de ${tt(`mes.${n}`)}` : `${tt(`mes.${n}`)} ${Number(d)}`; };
const coordTxt = (lon: number, lat: number) => `${cifra(Math.abs(lat), lang, 4)}° ${lat >= 0 ? 'N' : 'S'}, ${cifra(Math.abs(lon), lang, 4)}° ${lon < 0 ? (lang === 'es' ? 'O' : 'W') : 'E'}`;
const sensorTxt = (s: Sensor) => { const d = SENSORES.find((x) => x.id === s)!; return `${s === 'Fusion' ? tt('mapa.fase2') : d.nombre} ${d.detalle}`; };
// sensor_origen de la superimagen: 1 S2, 2 Landsat, 3 OLCI.
const SENSOR_DE_CODIGO: Record<number, Sensor> = { 1: 'S2', 2: 'Landsat', 3: 'OLCI' };
const fechaDeCodigo = (v: number | null) => (v ? `${String(v).slice(0, 4)}-${String(v).slice(4, 6)}-${String(v).slice(6, 8)}` : null);
const fechaDeEscena = (id: string) => { const r = /(20\d{2})(\d{2})(\d{2})/.exec(id); return r ? `${r[1]}-${r[2]}-${r[3]}` : null; };

let avisoT = 0;
function aviso(msg: string, error = false) {
  const a = $('[data-aviso]');
  a.textContent = msg; a.classList.toggle('error', error);
  clearTimeout(avisoT); avisoT = window.setTimeout(() => (a.textContent = ''), 4200);
}

// ───────────── capas COG en MapLibre (protocolo cog://)
const registro = new Map<string, { capa: Capa; estilo: Estilo }>();
let contador = 0;
const VACIO = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='), (c) => c.charCodeAt(0)).buffer;
maplibregl.addProtocol('cog', async (params, ac) => {
  const [, key, z, x, y] = /^cog:\/\/([^/]+)\/(\d+)\/(\d+)\/(\d+)/.exec(params.url) ?? [];
  const r = registro.get(key);
  if (!r) return { data: VACIO };
  const buf = await fuente.tesela(r.capa, +z, +x, +y, r.estilo, ac.signal);
  return { data: buf ?? VACIO };
});

const familiaDef = (f: Familia) => FAMILIAS[f];

function estiloDe(capa: Capa, obs = false): Estilo {
  if (obs || capa.variable === 'n_observaciones') {
    const max = Math.max(4, capa.resumen?.maximo ?? 10);
    return { dominio: [0.5, max + 0.5], escala: 'lineal', tabla: tabla(['#124B52', '#1FB3AE', '#A6F2E6', '#F3D58A']), nodata: 0, discreto: true };
  }
  const def = familiaDef(estado.familia);
  const dominio: [number, number] = estado.min !== undefined && estado.max !== undefined ? [estado.min, estado.max] : def.dominio;
  return { dominio, escala: def.escala, tabla: tabla(def.rampa), nodata: null };
}

// ───────────── estilos base
const GLIFOS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
function estiloBase(base: Estado['base']): string | StyleSpecification {
  if (base === 'claro') return 'https://tiles.openfreemap.org/styles/positron';
  if (base === 'oscuro') return 'https://tiles.openfreemap.org/styles/dark';
  return {
    version: 8, glyphs: GLIFOS,
    sources: { esri: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 19,
      attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' } },
    layers: [{ id: 'esri', type: 'raster', source: 'esri' }],
  };
}

const PROPIAS = ['datos', 'zona-borde', 'dibujo-relleno', 'dibujo-linea', 'dibujo-puntos', 'pixel-punto'];
function capasPropias(): LayerSpecification[] {
  return [
    { id: 'zona-borde', type: 'line', source: 'zona', paint: { 'line-color': '#F2F2EF', 'line-width': 1.2, 'line-dasharray': [3, 3], 'line-opacity': 0.75 } },
    { id: 'dibujo-relleno', type: 'fill', source: 'dibujo', filter: ['==', '$type', 'Polygon'], paint: { 'fill-color': '#F2F2EF', 'fill-opacity': 0.1 } },
    { id: 'dibujo-linea', type: 'line', source: 'dibujo', paint: { 'line-color': '#F2F2EF', 'line-width': 2, 'line-dasharray': [2, 1.5] } },
    { id: 'dibujo-puntos', type: 'circle', source: 'dibujo', filter: ['==', '$type', 'Point'], paint: { 'circle-radius': 5, 'circle-color': '#F2F2EF', 'circle-stroke-color': '#0D0D0D', 'circle-stroke-width': 1.5 } },
    { id: 'pixel-punto', type: 'circle', source: 'pixel', paint: { 'circle-radius': 7, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#F2F2EF', 'circle-stroke-width': 2.5 } },
  ];
}
const geojsonVacio = { type: 'FeatureCollection' as const, features: [] };

/** Cambia el mapa base conservando las capas de datos y de dibujo. */
function ponerBase(map: MapaML, base: Estado['base']) {
  estiloListo.set(map, false);
  map.setStyle(estiloBase(base), {
    transformStyle: (prev, next) => {
      const fuentes = { ...next.sources };
      const capas = [...next.layers];
      for (const id of ['datos', 'zona', 'dibujo', 'pixel']) if (prev?.sources[id]) fuentes[id] = prev.sources[id];
      fuentes.zona ??= { type: 'geojson', data: geojsonVacio };
      fuentes.dibujo ??= { type: 'geojson', data: geojsonVacio };
      fuentes.pixel ??= { type: 'geojson', data: geojsonVacio };
      const previaDatos = prev?.layers.find((l) => l.id === 'datos');
      const primerSimbolo = capas.findIndex((l) => l.type === 'symbol');
      if (previaDatos) capas.splice(primerSimbolo < 0 ? capas.length : primerSimbolo, 0, previaDatos);
      return { ...next, sources: fuentes, layers: [...capas, ...capasPropias()] };
    },
  });
}

// isStyleLoaded() es falso mientras cargan teselas; 'style.load' solo llega una vez por estilo.
// Por eso se lleva la cuenta propia: el estilo está listo desde su 'style.load' hasta el próximo setStyle.
const estiloListo = new WeakMap<MapaML, boolean>();
const pendiente = new WeakMap<MapaML, () => void>();
function cuandoListo(map: MapaML, f: () => void) {
  if (estiloListo.get(map)) { f(); return; }
  pendiente.set(map, f);
}

function ponerDatos(map: MapaML, capa: Capa | null, estilo: Estilo | null) {
  const aplicar = () => {
    if (map.getLayer('datos')) map.removeLayer('datos');
    if (map.getSource('datos')) map.removeSource('datos');
    if (!capa || !estilo) return;
    const key = `k${++contador}`;
    registro.set(key, { capa, estilo });
    if (registro.size > 80) registro.delete(registro.keys().next().value!);
    map.addSource('datos', { type: 'raster', tiles: [`cog://${key}/{z}/{x}/{y}`], tileSize: 256, bounds: capa.limites_wgs84, maxzoom: 18 });
    const simbolos = map.getStyle().layers.find((l) => l.type === 'symbol' && !PROPIAS.includes(l.id));
    map.addLayer({ id: 'datos', type: 'raster', source: 'datos', paint: { 'raster-opacity': estado.opacidad, 'raster-resampling': 'nearest', 'raster-fade-duration': quieto ? 0 : 250 } }, simbolos?.id ?? (map.getLayer('zona-borde') ? 'zona-borde' : undefined));
  };
  cuandoListo(map, aplicar);
}

/** Tiñe el estilo oscuro de OpenFreeMap con la familia teal del sitio (agua honda, tierra un escalón más clara). */
function tenir(map: MapaML) {
  for (const l of map.getStyle().layers) {
    if (PROPIAS.includes(l.id) || l.id === 'datos') continue;
    const id = l.id.toLowerCase();
    try {
      if (l.type === 'background') map.setPaintProperty(l.id, 'background-color', '#141414');
      else if (l.type === 'fill') map.setPaintProperty(l.id, 'fill-color', /water|ocean|sea/.test(id) ? '#0B0B0B' : '#1C1C1B');
      else if (l.type === 'line') map.setPaintProperty(l.id, 'line-color', /water|river|stream/.test(id) ? '#141414' : /boundary|admin/.test(id) ? '#5A5A58' : '#2C2C2A');
      else if (l.type === 'symbol' && l.layout && 'text-field' in l.layout) { map.setPaintProperty(l.id, 'text-color', '#B4B4B0'); map.setPaintProperty(l.id, 'text-halo-color', '#0B0B0B'); }
    } catch { /* capa sin esa propiedad */ }
  }
}

function crearMapa(id: string, interactivo = true): MapaML {
  const z = zonaPorId(estado.zona)!;
  const map = new maplibregl.Map({
    container: id, style: estiloBase(estado.base), center: estado.vista ? [estado.vista[0], estado.vista[1]] : z.centro, zoom: estado.vista?.[2] ?? z.zoom,
    minZoom: 6, maxZoom: 19, maxBounds: [[-69.5, 16.2], [-63.2, 19.8]], attributionControl: interactivo ? { compact: true } : false, interactive: interactivo,
    canvasContextAttributes: { preserveDrawingBuffer: true }, dragRotate: false, pitchWithRotate: false, fadeDuration: quieto ? 0 : 200,
    locale: lang === 'es' ? { 'NavigationControl.ZoomIn': 'Acercar', 'NavigationControl.ZoomOut': 'Alejar' } : {},
  });
  map.touchZoomRotate.disableRotation();
  map.on('style.load', () => {
    for (const s of ['zona', 'dibujo', 'pixel']) if (!map.getSource(s)) map.addSource(s, { type: 'geojson', data: geojsonVacio });
    for (const l of capasPropias()) if (!map.getLayer(l.id)) map.addLayer(l);
    if (estado.base === 'oscuro') tenir(map);
    estiloListo.set(map, true);
    const f = pendiente.get(map); pendiente.delete(map); f?.();
  });
  return map;
}

// ───────────── panel
function pintarPanel() {
  for (const b of $$<HTMLButtonElement>('[data-familia]')) {
    const f = b.dataset.familia as Familia;
    const ok = existeFamilia(m, estado.zona, estado.sensor, f);
    b.setAttribute('aria-checked', String(f === estado.familia));
    b.setAttribute('aria-disabled', String(!ok));
    b.title = ok ? '' : (familiaDef(f).motivo?.[lang] ?? tt('mapa.no_disponible'));
  }
  for (const b of $$<HTMLButtonElement>('[data-sensor]')) {
    const s = b.dataset.sensor as Sensor;
    const ok = existeFamilia(m, estado.zona, s, estado.familia);
    b.setAttribute('aria-checked', String(s === estado.sensor));
    b.setAttribute('aria-disabled', String(!ok));
    b.title = ok ? sensorTxt(s) : (familiaDef(estado.familia).motivo?.[lang] ?? tt('mapa.no_disponible'));
  }
  const noSensor = SENSORES_VISOR.filter((s) => !familiaDef(estado.familia).sensores.includes(s));
  const motivo = $('[data-motivo]');
  motivo.hidden = noSensor.length === 0;
  motivo.textContent = noSensor.length ? familiaDef(estado.familia).motivo?.[lang] ?? '' : '';
  for (const b of $$<HTMLButtonElement>('[data-zona]')) b.setAttribute('aria-pressed', String(b.dataset.zona === estado.zona));
  // Algoritmo: familias que comparten la pregunta (turbidez ↔ sedimentos, clorofila ↔ NDCI).
  const sel = $<HTMLSelectElement>('[data-algoritmo]');
  const capas = capasDe(m, estado.zona, estado.sensor, 'mensual');
  const grupo: Familia[] = estado.familia === 'turbidez' || estado.familia === 'sedimentos' ? ['turbidez', 'sedimentos'] : estado.familia === 'clorofila' || estado.familia === 'ndci' ? ['clorofila', 'ndci'] : [estado.familia];
  const opciones = grupo.flatMap((f) => variablesDe(capas, f, estado.sensor).map((v) => ({ f, v })));
  const actual = capaActual();
  sel.innerHTML = opciones.map(({ f, v }) => `<option value="${esc(`${f}|${v}`)}" ${actual?.variable === v ? 'selected' : ''}>${esc(familiaDef(f).nombre[lang].replace(/ \(.*\)$/, ''))}: ${esc(nombreAlgoritmo(v))}</option>`).join('');
  sel.disabled = opciones.length < 2;
  const def = familiaDef(estado.familia);
  $<HTMLInputElement>('[data-min]').value = String(estado.min ?? def.dominio[0]);
  $<HTMLInputElement>('[data-max]').value = String(estado.max ?? def.dominio[1]);
  $<HTMLInputElement>('[data-obs]').checked = !!estado.obs;
  $<HTMLInputElement>('[data-obs]').disabled = !!estado.dia;
  $<HTMLInputElement>('[data-opacidad]').value = String(Math.round(estado.opacidad * 100));
}

function capaActual(): Capa | null {
  if (estado.obs && !estado.dia) return auxiliar(m, estado.zona, estado.sensor, 'n_observaciones');
  return capaPara(m, { zona: estado.zona, sensor: estado.sensor, familia: estado.familia, variable: estado.variable, dia: estado.dia });
}

// ───────────── leyenda
function ticksDe(dominio: [number, number], escala: 'log' | 'lineal'): number[] {
  if (escala === 'log') return [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200].filter((v) => v >= dominio[0] * 0.999 && v <= dominio[1] * 1.001);
  return Array.from({ length: 5 }, (_, i) => dominio[0] + ((dominio[1] - dominio[0]) * i) / 4);
}

function pintarLeyenda(capa: Capa | null) {
  const def = familiaDef(estado.familia);
  const obs = !!estado.obs && !estado.dia;
  $('[data-l-titulo]').textContent = obs ? tt('mapa.observaciones').replace(/^Mostrar |^Show /, '') : def.nombre[lang];
  const periodo = estado.dia ? diaNombre(estado.dia) : mesNombre(m.mes);
  const unidad = obs ? '' : def.unidad || tt('unidad.sin');
  $('[data-l-sub]').textContent = [unidad, sensorTxt(estado.sensor), periodo, capa && !obs ? nombreAlgoritmo(capa.variable) : ''].filter(Boolean).join('\n');
  $('[data-l-sub]').style.whiteSpace = 'pre-line';
  const est = capa ? estiloDe(capa, obs) : null;
  const barra = $('[data-l-barra]');
  const nums = $('[data-l-num]'), pals = $('[data-l-pal]');
  if (!est) { barra.style.background = 'none'; nums.innerHTML = ''; pals.innerHTML = ''; }
  else {
    const rampa = obs ? ['#124B52', '#1FB3AE', '#A6F2E6', '#F3D58A'] : def.rampa;
    barra.style.background = gradienteCss(rampa);
    const ts = obs ? Array.from({ length: Math.min(6, Math.round(est.dominio[1] - 0.5)) }, (_, i) => i + 1) : ticksDe(est.dominio, est.escala);
    nums.innerHTML = ts.map((v) => `<li style="bottom:${(posicion(v, est.dominio, est.escala)! * 100).toFixed(1)}%">${cifra(v, lang)}</li>`).join('');
    const u = obs ? null : umbralesDe(estado.familia);
    if (u) {
      const bordes = [est.dominio[0], ...u.cortes, est.dominio[1]];
      const items: string[] = [];
      for (let i = 0; i < bordes.length - 1; i++) {
        const a = posicion(Math.max(bordes[i], est.dominio[0]), est.dominio, est.escala)!, b = posicion(Math.min(bordes[i + 1], est.dominio[1]), est.dominio, est.escala)!;
        if (b - a < 0.06) continue;
        items.push(`<li style="bottom:${(((a + b) / 2) * 100).toFixed(1)}%">${esc(u[lang][i])}</li>`);
      }
      pals.innerHTML = items.join('');
    } else pals.innerHTML = '';
  }
  const fusion = estado.sensor === 'Fusion' && !obs;
  $('[data-l-metodo]').textContent = obs || !estado.dia ? tt(fusion ? 'mapa.superimagen_mes' : 'mapa.compuesto')
    : estado.familia === 'sargazo' ? tt('mapa.sargazo_dia', { dia: diaNombre(estado.dia) })
    : tt(fusion ? 'mapa.superimagen_dia' : 'mapa.escena_dia', { dia: diaNombre(estado.dia) });
}

// ───────────── línea de tiempo
let reproduciendo = 0;
function pintarTiempo() {
  const [a, n] = m.mes.split('-').map(Number);
  const tira = $('[data-meses]');
  tira.classList.toggle('navegable', !!indice);
  if (indice) {
    // Expertos: los meses del historial, con flechas para recorrerlos todos.
    const linea = mesesLinea(indice, m.mes);
    const antes = mesVecino(indice, m.mes, -1), despues = mesVecino(indice, m.mes, 1);
    const flecha = (destino: string | null, clave: string, dir: string) =>
      `<li><button type="button" class="t-flecha" ${destino ? `data-mes="${destino}"` : 'disabled'} aria-label="${esc(tt(clave))}" title="${esc(tt(clave))}">${dir}</button></li>`;
    tira.innerHTML = flecha(antes, 'mapa.mes_anterior', '‹')
      + linea.map((x, k) => {
        const anio = k === 0 || x.endsWith('-01') ? ` <small>${x.slice(2, 4)}</small>` : '';
        if (x === m.mes) return `<li class="actual" aria-current="true">${esc(mesNombre(x))}${x === publicadoMes ? `, ${esc(tt('mapa.ultimo_mes'))}` : ''}</li>`;
        return `<li><button type="button" data-mes="${x}" title="${esc(mesNombre(x))}">${esc(mesCorto(x))}${anio}</button></li>`;
      }).join('')
      + flecha(despues, 'mapa.mes_siguiente', '›');
  } else {
    const meses: string[] = [];
    for (let i = 5; i >= 1; i--) { const d = new Date(Date.UTC(a, n - 1 - i, 1)); meses.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`); }
    tira.innerHTML = meses.map((x) => `<li title="${esc(tt('mapa.mes_bloqueado'))}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-candado"/></svg><span>${esc(mesCorto(x))}</span><span class="vh">${esc(tt('mapa.mes_bloqueado'))}</span></li>`).join('')
      + `<li class="actual">${esc(mesNombre(m.mes))}, ${esc(tt('mapa.ultimo_mes'))}</li>`;
  }
  const dias = diasDe(m, estado.zona, estado.sensor, estado.familia, estado.variable);
  const porFecha = new Map(dias.map((d) => [d.fecha, d]));
  const total = new Date(Date.UTC(a, n, 0)).getUTCDate();
  const marcas = new Set([1, 7, 14, 21, 28, total]);
  const html: string[] = [];
  for (let d = 1; d <= total; d++) {
    const f = `${m.mes}-${String(d).padStart(2, '0')}`;
    const x = porFecha.get(f);
    const etiq = marcas.has(d) ? `<small aria-hidden="true">${d}</small>` : '';
    if (!x) { html.push(`<li><button class="nada" tabindex="-1" aria-hidden="true" disabled></button>${etiq}</li>`); continue; }
    const nombre = diaNombre(f);
    if (!x.capa) html.push(`<li><button class="vacio" data-dia="${esc(f)}" aria-label="${esc(`${nombre}: ${tt('mapa.dia_sin_agua')}`)}" title="${esc(`${nombre}: ${tt('mapa.dia_sin_agua')}`)}"></button>${etiq}</li>`);
    else html.push(`<li><button data-dia="${esc(f)}" style="--c:${x.cobertura.toFixed(2)}" aria-pressed="${estado.dia === f}" aria-label="${esc(nombre)}" title="${esc(nombre)}"></button>${etiq}</li>`);
  }
  $('[data-dias]').innerHTML = html.join('');
  for (const b of $$<HTMLButtonElement>('[data-modo]')) b.setAttribute('aria-checked', String((b.dataset.modo === 'dia') === !!estado.dia));
  $<HTMLButtonElement>('[data-play]').disabled = dias.filter((d) => d.capa).length < 2;
}

function diasConCapa(): string[] {
  return diasDe(m, estado.zona, estado.sensor, estado.familia, estado.variable).filter((d) => d.capa).map((d) => d.fecha);
}

function alternarPlay(forzarPausa = false) {
  const b = $<HTMLButtonElement>('[data-play]');
  if (reproduciendo || forzarPausa) {
    clearInterval(reproduciendo); reproduciendo = 0;
    b.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-play"/></svg>';
    b.setAttribute('aria-label', tt('mapa.reproducir'));
    return;
  }
  const dias = diasConCapa();
  if (dias.length < 2) return;
  let i = estado.dia ? dias.indexOf(estado.dia) : -1;
  if (i >= dias.length - 1) i = -1; // desde el último día, vuelve a empezar
  const paso = () => {
    i++;
    if (i >= dias.length) { alternarPlay(true); return; }
    cambiar({ dia: dias[i], obs: false }, false);
  };
  b.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-pausa"/></svg>';
  b.setAttribute('aria-label', tt('mapa.pausar'));
  reproduciendo = window.setInterval(paso, quieto ? 2600 : 1800);
  paso();
}

// ───────────── aplicar estado
let zonaPintada = '';
function normalizar() {
  if (!existeFamilia(m, estado.zona, estado.sensor, estado.familia)) {
    const otro = SENSORES_VISOR.find((s) => existeFamilia(m, estado.zona, s, estado.familia));
    if (otro) { aviso(`${familiaDef(estado.familia).motivo?.[lang] ?? ''} ${sensorTxt(otro)}.`.trim()); estado.sensor = otro; }
    else estado.familia = 'turbidez';
  }
  if (estado.dia && !m.dias[`${estado.zona}/${estado.sensor}`]?.includes(estado.dia)) estado.dia = undefined;
  // Límites a mano solo si son válidos para la escala (p. ej. desde un enlace editado).
  const { min, max } = estado;
  if (min !== undefined || max !== undefined) {
    const log = familiaDef(estado.familia).escala === 'log';
    if (!(Number.isFinite(min) && Number.isFinite(max) && max! > min! && (!log || min! > 0))) { estado.min = undefined; estado.max = undefined; }
  }
}

function cambiar(p: Partial<Estado>, pausar = true) {
  if (pausar && reproduciendo) alternarPlay(true);
  const familiaCambio = p.familia && p.familia !== estado.familia;
  estado = { ...estado, ...p };
  if (familiaCambio) {
    if (!('variable' in p)) estado.variable = undefined;
    if (!('min' in p)) { estado.min = undefined; estado.max = undefined; }
  }
  aplicar();
}

/** Carga otro mes del historial. Conserva zona, familia y vista; borra el día (es del otro mes) y, si
 *  el sensor no tiene datos ese mes, pasa a Sentinel-2 con un aviso. */
let mesPedido = '';
async function cambiarMes(mes: string, base: Estado = estado) {
  if (reproduciendo) alternarPlay(true);
  mesPedido = mes;
  let nuevo: Manifiesto;
  try { nuevo = await fuente.manifiesto(mes); } catch { aviso(tt('mapa.error'), true); return; }
  if (mesPedido !== mes) return;                         // otro clic llegó antes
  m = nuevo;
  estado = { ...base, mes: mes === publicadoMes ? undefined : mes, dia: undefined };
  const sensores = indice?.meses.find((x) => x.mes === mes)?.sensores ?? [];
  if (!sensores.includes(estado.sensor)) {
    aviso(tt('mapa.sin_sensor_mes', { sensor: sensorTxt(estado.sensor), mes: mesNombre(mes) }));
    estado.sensor = 'S2';
  }
  if (estado.cortina?.sensor && !sensores.includes(estado.cortina.sensor)) estado.cortina = { ...estado.cortina, sensor: 'S2' };
  aplicar();
}

function aplicar() {
  normalizar();
  const capa = capaActual();
  if (estado.dia && !capa) aviso(`${diaNombre(estado.dia)}: ${tt('mapa.dia_sin_agua')}`);
  else if (!capa) aviso(tt('mapa.sin_capa'));
  ponerDatos(mapa, capa, capa ? estiloDe(capa, !!estado.obs && !estado.dia) : null);
  pintarPanel(); pintarLeyenda(capa); pintarTiempo();
  const lim = capasDe(m, estado.zona, 'S2', 'mensual')[0]?.limites_wgs84 ?? capasDe(m, estado.zona, estado.sensor, 'mensual')[0]?.limites_wgs84;
  if (lim) {
    const borde = { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: [[lim[0], lim[1]], [lim[2], lim[1]], [lim[2], lim[3]], [lim[0], lim[3]], [lim[0], lim[1]]] } };
    const poner = () => (mapa.getSource('zona') as maplibregl.GeoJSONSource | undefined)?.setData(borde);
    if (mapa.getSource('zona')) poner(); else mapa.once('idle', poner);
    if (zonaPintada !== estado.zona) {
      const movil = innerWidth <= 820;
      mapa.fitBounds([[lim[0], lim[1]], [lim[2], lim[3]]], { padding: movil ? { top: 70, bottom: 230, left: 20, right: 60 } : { top: 40, bottom: 130, left: 340, right: 250 }, duration: quieto || !zonaPintada ? 0 : 1400 });
    }
  }
  zonaPintada = estado.zona;
  if (mapaB) actualizarCortina();
  cerrarPixel();
  // Si hay un área abierta, se recalcula con la capa nueva (valores, unidad y umbral coherentes).
  if (!$('[data-area]').hidden && vertices.length > 2 && !dibujando) cerrarArea();
  guardarUrl();
}

let urlT = 0;
function guardarUrl() {
  clearTimeout(urlT);
  urlT = window.setTimeout(() => {
    const c = mapa.getCenter();
    estado.vista = [c.lng, c.lat, mapa.getZoom()];
    history.replaceState(null, '', escribirEstado(estado));
  }, 300);
}

// ───────────── valor por píxel
const pixelEl = () => $('[data-pixel]');
function cerrarPixel() {
  pixelEl().hidden = true;
  (mapa.getSource('pixel') as maplibregl.GeoJSONSource | undefined)?.setData(geojsonVacio);
}

function ubicarFlotante(el: HTMLElement, x: number, y: number) {
  const r = raiz.getBoundingClientRect();
  const w = el.offsetWidth || 300, h = el.offsetHeight || 260;
  let left = x + 18, top = y - 30;
  if (left + w > r.width - 240) left = x - w - 18;
  left = Math.max(330, Math.min(left, r.width - w - 230));
  top = Math.max(12, Math.min(top, r.height - h - 120));
  el.style.left = `${left}px`; el.style.top = `${top}px`;
}

let consulta = 0;
async function mostrarPixel(lon: number, lat: number, x: number, y: number) {
  const yo = ++consulta;
  const el = pixelEl();
  const capa = capaActual();
  (mapa.getSource('pixel') as maplibregl.GeoJSONSource).setData({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [lon, lat] } });
  const def = familiaDef(estado.familia);
  const periodo = `${sensorTxt(estado.sensor)}, ${estado.dia ? diaNombre(estado.dia) : mesNombre(m.mes)}`;
  const cab = `<div class="f-cab"><span>${esc(def.nombre[lang])}<br><span class="mono">${esc(periodo)}</span><br><span class="mono">${esc(coordTxt(lon, lat))}</span></span><button class="f-cerrar" data-cerrar aria-label="${esc(tt('mapa.cerrar'))}"><svg class="ic" viewBox="0 0 24 24"><use href="#i-cerrar"/></svg></button></div>`;
  el.innerHTML = `${cab}<p class="f-txt">${esc(tt('area.calculando'))}</p>`;
  el.hidden = false; ubicarFlotante(el, x, y);
  if (!capa) { el.innerHTML = `${cab}<p class="f-txt">${esc(tt('mapa.sin_capa'))}</p>`; return; }
  try {
    const capaVar = capaPara(m, { zona: estado.zona, sensor: estado.sensor, familia: estado.familia, variable: estado.variable, dia: estado.dia })!;
    const [v, n, fo] = await Promise.all([
      capaVar ? fuente.valorEn(capaVar, lon, lat) : Promise.resolve(null),
      estado.dia ? Promise.resolve(null) : (auxiliar(m, estado.zona, estado.sensor, 'n_observaciones') ? fuente.valorEn(auxiliar(m, estado.zona, estado.sensor, 'n_observaciones')!, lon, lat) : null),
      estado.dia ? Promise.resolve(null) : (auxiliar(m, estado.zona, estado.sensor, 'fecha_origen') ? fuente.valorEn(auxiliar(m, estado.zona, estado.sensor, 'fecha_origen')!, lon, lat) : null),
    ]);
    if (yo !== consulta) return;
    const partes: string[] = [cab];
    let copia = `${def.nombre[lang]} (${nombreAlgoritmo(capaVar.variable)}), ${coordTxt(lon, lat)}\n${sensorTxt(estado.sensor)}, ${estado.dia ? diaNombre(estado.dia) : mesNombre(m.mes)}\n`;
    if (v === null) {
      partes.push(`<p class="f-txt">${esc(tt('pixel.sin_valor'))}</p>`);
      copia += tt('pixel.sin_valor');
    } else {
      const pal = etiqueta(estado.familia, v, lang);
      partes.push(`<p class="f-valor mono">${esc(cifra(v, lang))}<small>${esc(def.unidad || tt('unidad.sin'))}</small></p>`);
      if (pal) partes.push(`<span class="chip ${estado.familia === 'sargazo' ? 'oro' : ''}">${esc(pal)}</span>`);
      if (estado.familia === 'luz') { const p = profundidadLuz(v); if (p) partes.push(`<p class="f-txt">${esc(tt('pixel.luz', { m: cifra(p, lang, 1) }))}</p>`); }
      copia += `${cifra(v, lang)} ${def.unidad}${pal ? ` (${pal})` : ''}`;
      if (!estado.dia && n) {
        const fecha = fo ? `${String(fo).slice(0, 4)}-${String(fo).slice(4, 6)}-${String(fo).slice(6, 8)}` : null;
        const txt = n === 1 ? tt('pixel.obs1', { mes: tt(`mes.${m.mes.slice(5)}`), fecha: fecha ? diaNombre(fecha) : '—' }) : tt('pixel.obs', { n, mes: tt(`mes.${m.mes.slice(5)}`), fecha: fecha ? diaNombre(fecha) : '—' });
        partes.push(`<p class="f-txt">${esc(txt)}</p>`); copia += `\n${txt}`;
      } else if (estado.dia && estado.sensor !== 'Fusion') partes.push(`<p class="f-txt">${esc(tt('pixel.escena', { fecha: diaNombre(estado.dia) }))}</p>`);
    }
    // Superimagen: de qué satélite y de qué día viene este píxel.
    if (estado.sensor === 'Fusion' && v !== null) {
      const cs = origen(m, estado.zona, 'sensor_origen', estado.dia, estado.familia === 'sargazo');
      const cf = estado.familia === 'sargazo' || !estado.dia ? null : origen(m, estado.zona, 'fecha_origen', estado.dia);
      const [so, fd] = await Promise.all([cs ? fuente.valorEn(cs, lon, lat).catch(() => null) : null,
                                          cf ? fuente.valorEn(cf, lon, lat).catch(() => null) : null]);
      if (yo !== consulta) return;
      const sat = so ? SENSOR_DE_CODIGO[Math.round(so)] : undefined;
      const fecha = fechaDeCodigo(fd ? Math.round(fd) : null) ?? (estado.familia === 'sargazo' ? estado.dia ?? null : null);
      if (sat) {
        // En el mes el valor es el compuesto de ese satélite (la fecha ya va en la línea de observaciones).
        const txt = estado.dia ? tt('pixel.origen', { sat: sensorTxt(sat), fecha: fecha ? diaNombre(fecha) : '—' }) : tt('pixel.origen_mes', { sat: sensorTxt(sat) });
        partes.push(`<p class="f-txt">${esc(txt)}</p>`); copia += `\n${txt}`;
      }
    }
    // El mismo punto en los otros satélites (mismo periodo).
    const otros = SENSORES_VISOR.filter((s) => s !== estado.sensor && existeFamilia(m, estado.zona, s, estado.familia));
    const filas = await Promise.all(otros.map(async (s) => {
      const c = capaPara(m, { zona: estado.zona, sensor: s, familia: estado.familia, variable: estado.variable, dia: estado.dia });
      const val = c ? await fuente.valorEn(c, lon, lat).catch(() => null) : null;
      return { s, val, hay: !!c };
    }));
    if (yo !== consulta) return;
    if (filas.length) {
      partes.push(`<p class="f-txt" style="margin-top:10px">${esc(tt('pixel.otros'))}</p><ul class="f-lista">${filas.map((f) => `<li><span>${esc(sensorTxt(f.s))}</span><span class="mono">${f.val === null ? '—' : esc(`${cifra(f.val, lang)} ${def.unidad}`.trim())}</span></li>`).join('')}</ul>`);
      copia += '\n' + filas.map((f) => `${sensorTxt(f.s)}: ${f.val === null ? '—' : cifra(f.val, lang)}`).join('\n');
    }
    // Linaje: observación principal y escenas del mes o del día.
    const fecha = fo ? `${String(fo).slice(0, 4)}-${String(fo).slice(4, 6)}-${String(fo).slice(6, 8)}` : null;
    const principales = fecha ? capaVar.escenas.filter((e) => fechaDeEscena(e) === fecha) : [];
    partes.push(`<details class="f-escenas"><summary>${esc(tt('pixel.escenas'))} (${capaVar.n_escenas})</summary><ul>`
      + (principales.length ? `<li><b>${esc(tt('pixel.principal'))}</b></li>${principales.map((e) => `<li>${esc(e)}</li>`).join('')}<li><b>${esc(tt('pixel.escenas_mes'))}</b></li>` : '')
      + capaVar.escenas.map((e) => `<li>${esc(e)}</li>`).join('') + '</ul></details>');
    partes.push(`<div class="f-acciones"><button class="enlace" data-copiar>${esc(tt('pixel.copiar'))}</button></div>`);
    el.innerHTML = partes.join('');
    el.querySelector<HTMLButtonElement>('[data-copiar]')!.onclick = async (e) => {
      try { await navigator.clipboard.writeText(copia); (e.target as HTMLElement).textContent = tt('pixel.copiado'); } catch { aviso(copia); }
    };
    ubicarFlotante(el, x, y);
  } catch (err) {
    if (yo === consulta) el.innerHTML = `${cab}<p class="f-txt">${esc(tt('mapa.error'))}</p>`;
  }
}

// ───────────── dibujar un área
let dibujando = false;
let vertices: [number, number][] = [];
let ultimoCsv: { nombre: string; texto: string } | null = null;

function pintarDibujo(cerrado = false) {
  const pts = vertices.map((c) => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'Point' as const, coordinates: c } }));
  const geom = cerrado && vertices.length > 2
    ? { type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [[...vertices, vertices[0]]] } }
    : { type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: vertices } };
  (mapa.getSource('dibujo') as maplibregl.GeoJSONSource).setData({ type: 'FeatureCollection', features: [geom, ...(cerrado ? [] : pts)] });
}

function modoDibujo(on: boolean) {
  dibujando = on;
  $('[data-dibujo]').hidden = !on;
  $('[data-h="dibujar"]').setAttribute('aria-pressed', String(on));
  mapa.getCanvas().style.cursor = on ? 'crosshair' : '';
  mapa.doubleClickZoom[on ? 'disable' : 'enable']();
  if (on) { vertices = []; pintarDibujo(); cerrarPixel(); $('[data-area]').hidden = true; }
}

let consultaArea = 0;
async function cerrarArea() {
  if (vertices.length < 3) { modoDibujo(false); pintarDibujo(); return; }
  const yo = ++consultaArea;
  ultimoCsv = null;
  modoDibujo(false);
  pintarDibujo(true);
  const el = $('[data-area]');
  const capa = capaPara(m, { zona: estado.zona, sensor: estado.sensor, familia: estado.familia, variable: estado.variable, dia: estado.dia });
  const cab = `<div class="f-cab"><span>${esc(tt('area.titulo'))}<br><span class="mono">${esc(`${familiaDef(estado.familia).nombre[lang]}, ${sensorTxt(estado.sensor)}, ${estado.dia ? diaNombre(estado.dia) : mesNombre(m.mes)}`)}</span></span><button class="f-cerrar" data-cerrar aria-label="${esc(tt('mapa.cerrar'))}"><svg class="ic" viewBox="0 0 24 24"><use href="#i-cerrar"/></svg></button></div>`;
  el.innerHTML = cab + `<p class="f-txt">${esc(tt('area.calculando'))}</p>`;
  el.hidden = false;
  const pt = mapa.project(vertices[vertices.length - 1]);
  ubicarFlotante(el, pt.x, pt.y);
  if (!capa) { el.innerHTML = cab + `<p class="f-txt">${esc(tt('mapa.sin_capa'))}</p>`; return; }
  const poli: Punto[] = vertices.map(([lo, la]) => aMercator(lo, la));
  const bbox: [number, number, number, number] = [Math.min(...poli.map((p) => p[0])), Math.min(...poli.map((p) => p[1])), Math.max(...poli.map((p) => p[0])), Math.max(...poli.map((p) => p[1]))];
  const latMedia = vertices.reduce((s, v) => s + v[1], 0) / vertices.length;
  const km2 = areaKm2(poli, latMedia);
  try {
    const v = await fuente.ventana(capa, bbox, 3_000_000);
    if (yo !== consultaArea) return;
    const def = familiaDef(estado.familia);
    const vals = v ? valoresDentro(v, poli) : [];
    const umb = umbralesDe(estado.familia);
    const corte = umb ? umb.cortes[Math.min(2, umb.cortes.length - 1)] : def.dominio[1];
    const palabra = umb ? umb[lang][Math.min(3, umb[lang].length - 1)] : '';
    const e = estadisticas(vals, corte, estiloDe(capa).dominio, def.escala);
    const partes = [cab, `<p class="f-txt mono">${esc(tt('area.km2', { a: cifra(km2, lang, 2) }))}</p>`];
    if (!e.n) partes.push(`<p class="f-txt">${esc(tt('area.vacia'))}</p>`);
    else {
      const u = def.unidad;
      partes.push(`<table class="f-tabla"><tr><td>${esc(tt('area.media'))}</td><td>${cifra(e.media, lang)} ${esc(u)}</td></tr><tr><td>${esc(tt('area.mediana'))}</td><td>${cifra(e.mediana, lang)} ${esc(u)}</td></tr>`
        + `<tr><td>${esc(tt('area.rango'))}</td><td>${cifra(e.p10, lang)}–${cifra(e.p90, lang)} ${esc(u)}</td></tr><tr><td>${esc(tt('area.sobre', { u: `«${palabra}» (> ${cifra(corte, lang)})` }))}</td><td>${cifra(e.sobre * 100, lang, 0)} %</td></tr></table>`);
      const max = Math.max(...e.histograma.map((h) => h.n));
      partes.push(`<div class="histo" role="img" aria-label="${esc(tt('area.histograma'))}">${e.histograma.map((h) => `<i class="${h.desde >= corte ? 'sobre' : ''}" style="height:${((h.n / max) * 100).toFixed(1)}%" title="${cifra(h.desde, lang)}–${cifra(h.hasta, lang)}: ${h.n}"></i>`).join('')}</div>`);
      partes.push(`<p class="f-txt">${esc(tt('area.pixeles', { n: e.n.toLocaleString(lang) }))}</p>`);
      if (v && v.res > (capa.sensor === 'S2' || capa.sensor === 'Fusion' ? 11 : capa.sensor === 'Landsat' ? 33 : 330)) partes.push(`<p class="f-txt">${esc(tt('area.grande', { m: cifra(v.res, lang, 0) }))}</p>`);
      const nombre = `water2coast_${estado.zona}_${estado.sensor}_${capa.variable}_${estado.dia ?? m.mes}.csv`;
      ultimoCsv = { nombre, texto: csv(vals, [`Water2Coast ${def.nombre[lang]} (${capa.variable}) ${u}`, `${sensorTxt(estado.sensor)} ${estado.dia ?? m.mes}`, `${tt('area.titulo')}: ${cifra(km2, lang, 3)} km²`, `poligono lon/lat: ${vertices.map((p) => p.map((x) => x.toFixed(5)).join(' ')).join(', ')}`, `n=${e.n} media=${e.media} mediana=${e.mediana} p10=${e.p10} p90=${e.p90}`]) };
      partes.push(`<div class="f-acciones"><button class="enlace" data-csv>${esc(tt('mapa.descargar.csv'))}</button></div>`);
    }
    el.innerHTML = partes.join('');
    el.querySelector<HTMLButtonElement>('[data-csv]')?.addEventListener('click', bajarCsv);
    ubicarFlotante(el, pt.x, pt.y);
  } catch { if (yo === consultaArea) el.innerHTML = cab + `<p class="f-txt">${esc(tt('mapa.error'))}</p>`; }
}

function bajarCsv() {
  if (!ultimoCsv) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ultimoCsv.texto], { type: 'text/csv;charset=utf-8' }));
  a.download = ultimoCsv.nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ───────────── cortina
function opcionesCortina(): { sensor: Sensor; familia: Familia } {
  const c = estado.cortina ?? {};
  let sensor = c.sensor ?? estado.sensor;
  let familia = c.familia ?? estado.familia;
  if (sensor === estado.sensor && familia === estado.familia) sensor = SENSORES_VISOR.find((s) => s !== estado.sensor && existeFamilia(m, estado.zona, s, estado.familia)) ?? sensor;
  if (!existeFamilia(m, estado.zona, sensor, familia)) familia = estado.familia;
  return { sensor, familia };
}

function actualizarCortina() {
  if (!mapaB) return;
  const { sensor, familia } = opcionesCortina();
  const capa = capaPara(m, { zona: estado.zona, sensor, familia, dia: estado.dia });
  const def = familiaDef(familia);
  const est: Estilo | null = capa ? { dominio: familia === estado.familia && estado.min !== undefined ? [estado.min!, estado.max!] : def.dominio, escala: def.escala, tabla: tabla(def.rampa), nodata: null } : null;
  ponerDatos(mapaB, capa, est);
  $('[data-cortina-etiqueta]').textContent = `${tt('mapa.cortina.lado')}: ${def.nombre[lang].replace(/ \(.*\)$/, '')}, ${sensorTxt(sensor)}${capa ? '' : ` (${tt('mapa.no_disponible')})`}`;
}

function sincronizar(a: MapaML, b: MapaML) {
  let moviendo = false;
  const mover = (de: MapaML, a2: MapaML) => () => {
    if (moviendo) return; moviendo = true;
    a2.jumpTo({ center: de.getCenter(), zoom: de.getZoom(), bearing: de.getBearing(), pitch: de.getPitch() });
    moviendo = false;
  };
  a.on('move', mover(a, b));
}

function modoCortina(on: boolean) {
  $('[data-h="cortina"]').setAttribute('aria-pressed', String(on));
  const elB = document.getElementById('mapa-b')!;
  const mango = $('.cortina-mango');
  if (on && !mapaB) {
    elB.hidden = false; mango.hidden = false;
    mapaB = crearMapa('mapa-b', false);
    mapaB.jumpTo({ center: mapa.getCenter(), zoom: mapa.getZoom() });
    sincronizar(mapa, mapaB);
    actualizarCortina();
    ponerCorte(50);
  } else if (!on && mapaB) {
    mapaB.remove(); mapaB = null; elB.hidden = true; mango.hidden = true;
    estado.cortina = undefined; guardarUrl();
  }
}

function ponerCorte(pct: number) {
  const p = Math.max(5, Math.min(95, pct));
  raiz.style.setProperty('--corte', `${p}%`);
}

// ───────────── menús (mapa base, descargas, cortina)
function abrirMenu(boton: HTMLElement, html: string, alAbrir: (el: HTMLElement) => void) {
  const el = $('[data-menu]');
  if (!el.hidden && el.dataset.de === boton.dataset.h) { el.hidden = true; return; }
  el.dataset.de = boton.dataset.h; el.innerHTML = html; el.hidden = false;
  const r = boton.getBoundingClientRect(), rr = raiz.getBoundingClientRect();
  el.style.left = `${Math.max(8, r.left - rr.left - el.offsetWidth - 10)}px`;
  el.style.top = `${Math.min(r.top - rr.top, rr.height - el.offsetHeight - 110)}px`;
  alAbrir(el);
  el.querySelector<HTMLElement>('button, a')?.focus();
}

function menuBase(b: HTMLElement) {
  const ops = (['satelite', 'claro', 'oscuro'] as const).map((x) => `<button role="menuitemradio" aria-checked="${estado.base === x}" data-base="${x}">${esc(tt(`mapa.base.${x}`))}</button>`).join('');
  abrirMenu(b, `<h3>${esc(tt('mapa.base'))}</h3>${ops}`, (el) => {
    for (const o of el.querySelectorAll<HTMLButtonElement>('[data-base]')) o.onclick = () => {
      estado.base = o.dataset.base as Estado['base']; ponerBase(mapa, estado.base); if (mapaB) ponerBase(mapaB, estado.base);
      el.hidden = true; guardarUrl();
    };
  });
}

function menuDescargar(b: HTMLElement) {
  const capa = capaActual();
  const html = `<h3>${esc(tt('mapa.descargar'))}</h3><button data-d="png">${esc(tt('mapa.descargar.png'))}</button>`
    + (capa ? `<a href="${esc(fuente.url(capa))}" download>${esc(tt('mapa.descargar.cog'))}</a>` : '')
    + `<button data-d="csv" ${ultimoCsv ? '' : 'disabled aria-disabled="true" style="opacity:.45"'}>${esc(tt('mapa.descargar.csv'))}</button>`;
  abrirMenu(b, html, (el) => {
    el.querySelector<HTMLButtonElement>('[data-d="png"]')!.onclick = () => {
      mapa.once('render', () => {
        const a = document.createElement('a');
        a.href = mapa.getCanvas().toDataURL('image/png');
        a.download = `water2coast_${estado.zona}_${estado.sensor}_${estado.familia}_${estado.dia ?? m.mes}.png`; a.click();
      });
      mapa.triggerRepaint(); el.hidden = true;
    };
    el.querySelector<HTMLButtonElement>('[data-d="csv"]')!.onclick = () => { bajarCsv(); el.hidden = true; };
  });
}

function menuCortina(b: HTMLElement) {
  if (mapaB) { modoCortina(false); $('[data-menu]').hidden = true; return; }
  const sensores = SENSORES_VISOR.filter((s) => s !== estado.sensor && existeFamilia(m, estado.zona, s, estado.familia));
  const familias = ORDEN_PANEL.filter((f) => f !== estado.familia && existeFamilia(m, estado.zona, estado.sensor, f));
  const html = `<h3>${esc(tt('mapa.cortina.otro_sensor'))}</h3>${sensores.map((s) => `<button data-cs="${s}">${esc(sensorTxt(s))}</button>`).join('')}`
    + `<hr><h3>${esc(tt('mapa.cortina.otra_variable'))}</h3>${familias.map((f) => `<button data-cv="${f}">${esc(familiaDef(f).nombre[lang])}</button>`).join('')}`;
  abrirMenu(b, html, (el) => {
    for (const o of el.querySelectorAll<HTMLButtonElement>('[data-cs],[data-cv]')) o.onclick = () => {
      estado.cortina = o.dataset.cs ? { sensor: o.dataset.cs as Sensor } : { familia: o.dataset.cv as Familia };
      el.hidden = true; modoCortina(true); actualizarCortina(); guardarUrl();
    };
  });
}

// ───────────── buscador
function abrirBuscador() {
  const b = $('[data-buscador]');
  b.hidden = !b.hidden;
  $('[data-h="buscar"]').setAttribute('aria-pressed', String(!b.hidden));
  if (!b.hidden) $<HTMLInputElement>('#buscar-lugar').focus();
}

function iniciarBuscador() {
  const input = $<HTMLInputElement>('#buscar-lugar');
  const lista = $('#buscar-res');
  let sel = -1;
  let res: ReturnType<typeof buscar> = [];
  const ir = (i: number) => {
    const l = res[i]; if (!l) return;
    $('[data-buscador]').hidden = true; $('[data-h="buscar"]').setAttribute('aria-pressed', 'false');
    if (l.z !== estado.zona) { zonaPintada = l.z; cambiar({ zona: l.z, dia: undefined }); }
    mapa.flyTo({ center: l.c, zoom: 13, duration: quieto ? 0 : 1600 });
  };
  const pintar = () => {
    lista.innerHTML = res.length ? res.map((l, i) => `<li role="option" id="lg-${i}" aria-selected="${i === sel}" data-i="${i}"><span>${esc(l.n)}</span><small>${esc(zonaPorId(l.z)!.nombre)}</small></li>`).join('')
      : input.value.trim() ? `<li class="vacio">${esc(tt('mapa.buscar.vacio'))}</li>` : '';
    input.setAttribute('aria-expanded', String(res.length > 0));
    input.setAttribute('aria-activedescendant', sel >= 0 ? `lg-${sel}` : '');
  };
  input.addEventListener('input', () => { res = buscar(input.value); sel = res.length ? 0 : -1; pintar(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { sel = Math.min(res.length - 1, sel + 1); pintar(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); pintar(); e.preventDefault(); }
    else if (e.key === 'Enter') { ir(sel); }
    else if (e.key === 'Escape') { abrirBuscador(); $<HTMLButtonElement>('[data-h="buscar"]').focus(); }
  });
  lista.addEventListener('click', (e) => { const li = (e.target as HTMLElement).closest<HTMLElement>('[data-i]'); if (li) ir(Number(li.dataset.i)); });
}

// ───────────── eventos
function enlazar() {
  raiz.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const fam = t.closest<HTMLButtonElement>('[data-familia]');
    if (fam) {
      if (fam.getAttribute('aria-disabled') === 'true') { aviso(fam.title); return; }
      const f = fam.dataset.familia as Familia;
      const p: Partial<Estado> = { familia: f, obs: false };
      if (f === 'sargazo' && !estado.dia) { const d = diasDe(m, estado.zona, estado.sensor === 'OLCI' ? 'S2' : estado.sensor, 'sargazo').filter((x) => x.capa); if (d.length) p.dia = d[d.length - 1].fecha; }
      cambiar(p); return;
    }
    const sen = t.closest<HTMLButtonElement>('[data-sensor]');
    if (sen) { if (sen.getAttribute('aria-disabled') === 'true') { aviso(sen.title); return; } cambiar({ sensor: sen.dataset.sensor as Sensor, dia: undefined }); return; }
    const zon = t.closest<HTMLButtonElement>('[data-zona]');
    if (zon && zon.closest('.zonas')) { cambiar({ zona: zon.dataset.zona!, dia: undefined }); return; }
    const mesB = t.closest<HTMLButtonElement>('[data-mes]');
    if (mesB) { void cambiarMes(mesB.dataset.mes!); return; }
    const dia = t.closest<HTMLButtonElement>('[data-dia]');
    if (dia) { cambiar({ dia: dia.dataset.dia, obs: false }); return; }
    const modo = t.closest<HTMLButtonElement>('[data-modo]');
    if (modo) {
      if (modo.dataset.modo === 'mes') cambiar({ dia: undefined });
      else if (!estado.dia) { const d = diasConCapa(); if (d.length) cambiar({ dia: d[d.length - 1] }); else aviso(tt('mapa.sin_capa')); }
      return;
    }
    if (t.closest('[data-play]')) { alternarPlay(); return; }
    if (t.closest('[data-cerrar]')) { const f = t.closest<HTMLElement>('.flotante')!; f.hidden = true; if (f.matches('[data-pixel]')) cerrarPixel(); else { vertices = []; pintarDibujo(); } return; }
    const h = t.closest<HTMLButtonElement>('[data-h]');
    if (h) {
      const id = h.dataset.h;
      if (id !== 'base' && id !== 'descargar' && id !== 'cortina') $('[data-menu]').hidden = true;
      if (id === 'buscar') abrirBuscador();
      else if (id === 'acercar') mapa.zoomIn();
      else if (id === 'alejar') mapa.zoomOut();
      else if (id === 'ubicacion') ubicar();
      else if (id === 'dibujar') modoDibujo(!dibujando);
      else if (id === 'cortina') menuCortina(h);
      else if (id === 'base') menuBase(h);
      else if (id === 'compartir') compartir();
      else if (id === 'descargar') menuDescargar(h);
      else if (id === 'ayuda') $<HTMLDialogElement>('[data-guia]').showModal();
      return;
    }
    if (!t.closest('[data-menu]') && !$('[data-menu]').hidden) $('[data-menu]').hidden = true;
  });
  $<HTMLSelectElement>('[data-algoritmo]').addEventListener('change', (e) => {
    const [f, v] = (e.target as HTMLSelectElement).value.split('|');
    cambiar({ familia: f as Familia, variable: v });
  });
  const lim = () => {
    const a = Number($<HTMLInputElement>('[data-min]').value), b = Number($<HTMLInputElement>('[data-max]').value);
    const def = familiaDef(estado.familia);
    if (!(Number.isFinite(a) && Number.isFinite(b) && b > a) || (def.escala === 'log' && a <= 0)) { aviso(lang === 'es' ? 'Límites no válidos: el máximo debe ser mayor que el mínimo (y positivo en escala log).' : 'Invalid limits: maximum must exceed minimum (and be positive on a log scale).', true); return; }
    cambiar({ min: a, max: b });
  };
  $('[data-min]').addEventListener('change', lim);
  $('[data-max]').addEventListener('change', lim);
  $('[data-restablecer]').addEventListener('click', () => cambiar({ min: undefined, max: undefined }));
  $('[data-obs]').addEventListener('change', (e) => cambiar({ obs: (e.target as HTMLInputElement).checked }));
  $('[data-opacidad]').addEventListener('input', (e) => {
    estado.opacidad = Number((e.target as HTMLInputElement).value) / 100;
    if (mapa.getLayer('datos')) mapa.setPaintProperty('datos', 'raster-opacity', estado.opacidad);
    if (mapaB?.getLayer('datos')) mapaB.setPaintProperty('datos', 'raster-opacity', estado.opacidad);
    guardarUrl();
  });
  $('[data-terminar]').addEventListener('click', cerrarArea);
  $('[data-cancelar]').addEventListener('click', () => { modoDibujo(false); vertices = []; pintarDibujo(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (dibujando) { modoDibujo(false); vertices = []; pintarDibujo(); }
    else if (!$('[data-menu]').hidden) $('[data-menu]').hidden = true;
    else if (!pixelEl().hidden) cerrarPixel();
    else if (!$('[data-area]').hidden) { $('[data-area]').hidden = true; vertices = []; pintarDibujo(); }
  });
  // Hoja del panel en el móvil.
  const asa = $<HTMLButtonElement>('.panel-asa');
  asa.addEventListener('click', () => { const p = $('.panel'); const ab = p.classList.toggle('abierto'); asa.setAttribute('aria-expanded', String(ab)); });
  if (innerWidth <= 820) asa.setAttribute('aria-expanded', 'false');
  // Mango de la cortina.
  const mango = $('.cortina-mango button');
  let arrastre = false;
  mango.addEventListener('pointerdown', (e) => { arrastre = true; mango.setPointerCapture(e.pointerId); });
  mango.addEventListener('pointermove', (e) => { if (arrastre) { const r = raiz.getBoundingClientRect(); ponerCorte(((e.clientX - r.left) / r.width) * 100); } });
  mango.addEventListener('pointerup', () => (arrastre = false));
  mango.addEventListener('keydown', (e) => {
    const actual = parseFloat(getComputedStyle(raiz).getPropertyValue('--corte')) || 50;
    if (e.key === 'ArrowLeft') ponerCorte(actual - 5); if (e.key === 'ArrowRight') ponerCorte(actual + 5);
  });
  addEventListener('hashchange', () => {
    const n = leerEstado(location.hash, ZONAS.map((z) => z.id));
    if (escribirEstado(n) === escribirEstado(estado)) return;
    const cambioDatos = escribirEstado({ ...n, vista: undefined }) !== escribirEstado({ ...estado, vista: undefined });
    const mesN = mesValido(indice, publicadoMes, n.mes).mes;
    if (mesN !== m.mes) {
      if (n.vista) { zonaPintada = n.zona; mapa.jumpTo({ center: [n.vista[0], n.vista[1]], zoom: n.vista[2] }); }
      void cambiarMes(mesN, { ...n }).then(() => { modoCortina(!!estado.cortina); });
      return;
    }
    estado = { ...n, mes: n.mes === publicadoMes ? undefined : n.mes };
    if (n.vista) { zonaPintada = n.zona; mapa.jumpTo({ center: [n.vista[0], n.vista[1]], zoom: n.vista[2] }); }
    if (cambioDatos) aplicar();
    modoCortina(!!n.cortina);
    if (mapaB) actualizarCortina();
  });
}

let marcaUbicacion: maplibregl.Marker | undefined;
function ubicar() {
  if (!('geolocation' in navigator)) { aviso(tt('mapa.ubicacion.error'), true); return; }
  navigator.geolocation.getCurrentPosition(
    (p) => { mapa.flyTo({ center: [p.coords.longitude, p.coords.latitude], zoom: 13, duration: quieto ? 0 : 1400 }); (marcaUbicacion ??= new maplibregl.Marker({ color: '#F2F2EF' })).setLngLat([p.coords.longitude, p.coords.latitude]).addTo(mapa); },
    () => aviso(tt('mapa.ubicacion.error'), true), { enableHighAccuracy: true, timeout: 10000 });
}

async function compartir() {
  guardarUrl();
  await new Promise((r) => setTimeout(r, 320));
  const url = location.href;
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: document.title, url });
    else { await navigator.clipboard.writeText(url); aviso(tt('mapa.compartido')); }
  } catch { aviso(url); }
}

// ───────────── inicio
async function iniciar() {
  const cargando = $('[data-cargando]');
  mapa = crearMapa('mapa');
  enlazar();
  iniciarBuscador();
  try {
    const publicado = await fuente.publicado();
    publicadoMes = publicado.mes;
    indice = await fuente.meses();
    const pedido = mesValido(indice, publicadoMes, estado.mes);
    if (pedido.aviso) aviso(tt('mapa.mes_no_disponible', { mes: mesNombre(estado.mes!), publicado: mesNombre(publicadoMes) }));
    estado.mes = pedido.mes === publicadoMes ? undefined : pedido.mes;
    m = await fuente.manifiesto(pedido.mes);
  } catch {
    cargando.innerHTML = `<span></span>${esc(tt('mapa.error'))} <button class="boton oro" style="pointer-events:auto" onclick="location.reload()">${esc(tt('mapa.reintentar'))}</button>`;
    return;
  }
  zonaPintada = estado.vista ? estado.zona : '';
  // Sin enlace compartido: abrir en la zona con más agua válida este mes.
  if (!location.hash || !/[#&]z=/.test(location.hash)) {
    const mejor = ZONAS.map((z) => ({ z: z.id, n: capaPara(m, { zona: z.id, sensor: 'S2', familia: 'turbidez' })?.resumen?.n_validos ?? 0 })).sort((a, b) => b.n - a.n)[0];
    if (mejor?.n) estado.zona = mejor.z;
  }
  const arrancar = () => { aplicar(); cargando.classList.add('listo'); };
  cuandoListo(mapa, arrancar);
  mapa.on('click', (e) => {
    if (dibujando) {
      const p = [e.lngLat.lng, e.lngLat.lat] as [number, number];
      if (vertices.length > 2) { const a = mapa.project(vertices[0]); if (Math.hypot(a.x - e.point.x, a.y - e.point.y) < 14) { cerrarArea(); return; } }
      vertices.push(p); pintarDibujo(); return;
    }
    $('[data-menu]').hidden = true;
    mostrarPixel(e.lngLat.lng, e.lngLat.lat, e.point.x, e.point.y);
  });
  mapa.on('dblclick', (e) => { if (dibujando) { e.preventDefault(); cerrarArea(); } });
  mapa.on('moveend', guardarUrl);
  mapa.on('error', (e) => { if (String(e.error?.message ?? '').includes('cog')) aviso(tt('mapa.error'), true); });
  if (estado.cortina) modoCortina(true);
}

void EXT;
iniciar();
