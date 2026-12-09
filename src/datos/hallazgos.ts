// Hallazgos del mes para la portada: qué costa tuvo el agua más clara, más
// clorofila, más días con mapa de sargazo… Todo sale del manifiesto; nada se
// escribe a mano. Funciones puras: el texto se arma aparte, con i18n.
import type { Capa, Manifiesto, Sensor, Vista } from './tipos';
import type { Familia } from './variables';
import { capaPara, diasConImagen, diasConMapaSargazo, luzPorZona, medianaMes } from './manifiesto';
import { ZONAS } from './zonas';

export type IdHallazgo = 'clara' | 'turbia' | 'clorofila' | 'luz' | 'sargazo' | 'nubes' | 'mejor_dia' | 'olci';

export interface Hallazgo {
  id: IdHallazgo;
  zona: string;
  sensor: Sensor;
  familia: Familia;           // la familia que cuenta el hallazgo
  valor?: number;             // la cifra principal (mediana, profundidad o n.º de días)
  otro?: { zona: string; valor: number; sensor: Sensor };   // la comparación, si la hay
  n?: number;                 // costas comparadas
  imagen: Imagen | null;
}

export interface Imagen {
  vista: Vista;
  capa: Capa;
  familia: Familia;           // lo que muestra la imagen (puede no ser la del hallazgo)
  dia?: string;               // AAAA-MM-DD si es una escena diaria
  porDia: boolean;            // el compuesto tenía poca agua visible y se muestra el mejor día
}

/** Por debajo de esta cobertura el compuesto del mes casi no se ve: se usa el mejor día. */
export const COBERTURA_MINIMA = 0.05;

export const vistaDe = (m: Manifiesto, capa: Capa | null): Vista | null =>
  (capa && m.vistas?.find((v) => v.capa === capa.ruta)) || null;

/** La imagen diaria de turbidez con más agua visible de una zona (un sensor o cualquiera). */
export function mejorDia(m: Manifiesto, zona: string, sensor?: Sensor): Imagen | null {
  let mejor: Imagen | null = null;
  for (const c of m.capas) {
    if (c.zona !== zona || c.tipo !== 'escena_diaria' || (sensor && c.sensor !== sensor) || !c.variable.startsWith('TUR_')) continue;
    const vista = vistaDe(m, c);
    if (vista && (!mejor || vista.cobertura > mejor.vista.cobertura)) mejor = { vista, capa: c, familia: 'turbidez', dia: c.periodo, porDia: true };
  }
  return mejor;
}

/** Imagen del compuesto del mes de una capa; si casi no tiene agua visible, el mejor día de esa zona y sensor. */
export function imagenMes(m: Manifiesto, capa: Capa | null, familia: Familia): Imagen | null {
  if (!capa) return null;
  const vista = vistaDe(m, capa);
  if (vista && vista.cobertura >= COBERTURA_MINIMA) return { vista, capa, familia, porDia: false };
  return mejorDia(m, capa.zona, capa.sensor) ?? (vista ? { vista, capa, familia, porDia: false } : null);
}

/** La imagen de FAI del día con más agua visible de una zona. */
function mejorSargazo(m: Manifiesto, zona: string): Imagen | null {
  let mejor: Imagen | null = null;
  for (const c of m.capas) {
    if (c.zona !== zona || c.tipo !== 'sargazo_diario' || c.variable !== 'fai') continue;
    const vista = vistaDe(m, c);
    if (vista && (!mejor || vista.cobertura > mejor.vista.cobertura)) mejor = { vista, capa: c, familia: 'sargazo', dia: c.periodo, porDia: false };
  }
  return mejor;
}

type Valor = { zona: string; valor: number; sensor: Sensor };
const extremos = (vs: Valor[]) => {
  const orden = [...vs].sort((a, b) => a.valor - b.valor);
  return { min: orden[0], max: orden[orden.length - 1] };
};

/** Hallazgos del mes, en el orden del carrusel. Un hallazgo sin datos se omite. */
export function hallazgos(m: Manifiesto): Hallazgo[] {
  const out: Hallazgo[] = [];
  const zonas = ZONAS.map((z) => z.id).filter((id) => m.capas.some((c) => c.zona === id));
  const mediana = (familia: Familia): Valor[] =>
    zonas.flatMap((zona) => {
      const r = medianaMes(m, zona, familia);
      return r ? [{ zona, valor: r.valor, sensor: r.sensor }] : [];
    });

  const tur = mediana('turbidez');
  if (tur.length >= 2) {
    const { min, max } = extremos(tur);
    out.push({ id: 'clara', familia: 'turbidez', ...min, otro: max, n: tur.length,
      imagen: imagenMes(m, capaPara(m, { zona: min.zona, sensor: min.sensor, familia: 'turbidez' }), 'turbidez') });
    if (max.zona !== min.zona) out.push({ id: 'turbia', familia: 'turbidez', ...max, otro: min, n: tur.length,
      imagen: imagenMes(m, capaPara(m, { zona: max.zona, sensor: max.sensor, familia: 'turbidez' }), 'turbidez') });
  }

  const chl = mediana('clorofila');
  if (chl.length >= 2) {
    const { min, max } = extremos(chl);
    out.push({ id: 'clorofila', familia: 'clorofila', ...max, otro: min, n: chl.length,
      imagen: imagenMes(m, capaPara(m, { zona: max.zona, sensor: max.sensor, familia: 'clorofila' }), 'clorofila') });
  }

  const luz = zonas.flatMap((zona) => {
    const l = luzPorZona(m, zona);
    return l ? [{ zona, valor: l.profundidad, sensor: l.sensor, capa: l.capa }] : [];
  });
  if (luz.length >= 2) {
    const { min, max } = extremos(luz);
    out.push({ id: 'luz', familia: 'luz', zona: max.zona, valor: max.valor, sensor: max.sensor,
      otro: { zona: min.zona, valor: min.valor, sensor: min.sensor }, n: luz.length,
      imagen: imagenMes(m, (max as (typeof luz)[number]).capa, 'luz') });
  }

  const sarg = zonas.map((zona) => ({ zona, valor: diasConMapaSargazo(m, zona).length })).filter((x) => x.valor > 0);
  if (sarg.length) {
    const max = sarg.reduce((a, b) => (b.valor > a.valor ? b : a));
    const imagen = mejorSargazo(m, max.zona);
    out.push({ id: 'sargazo', familia: 'sargazo', zona: max.zona, valor: max.valor,
      sensor: (imagen?.capa.sensor ?? 'S2') as Sensor, n: zonas.length, imagen });
  }

  const dias = zonas.map((zona) => ({ zona, valor: diasConImagen(m, zona, ['S2', 'Landsat']) }));
  if (dias.length >= 2) {
    const min = dias.reduce((a, b) => (b.valor < a.valor ? b : a));
    const max = dias.reduce((a, b) => (b.valor > a.valor ? b : a));
    if (min.valor < max.valor) {
      const imagen = mejorDia(m, min.zona, 'S2') ?? mejorDia(m, min.zona);
      out.push({ id: 'nubes', familia: 'turbidez', zona: min.zona, valor: min.valor, sensor: imagen?.capa.sensor ?? 'S2',
        otro: { zona: max.zona, valor: max.valor, sensor: 'S2' }, n: zonas.length,
        imagen: imagen && { ...imagen, porDia: false } });   // aquí el mejor día es la imagen elegida, no un reemplazo
    }
  }

  let mejor: Imagen | null = null;
  for (const zona of zonas) {
    const d = mejorDia(m, zona, 'S2');
    if (d && (!mejor || d.vista.cobertura > mejor.vista.cobertura)) mejor = d;
  }
  if (mejor) out.push({ id: 'mejor_dia', familia: 'turbidez', zona: mejor.capa.zona, sensor: mejor.capa.sensor,
    valor: mejor.capa.resumen?.mediana, imagen: { ...mejor, porDia: false } });

  const clara = out.find((h) => h.id === 'clara');
  if (clara && clara.sensor !== 'OLCI') {
    const capa = capaPara(m, { zona: clara.zona, sensor: 'OLCI', familia: 'turbidez' });
    const vista = vistaDe(m, capa);
    if (capa?.resumen && vista) out.push({ id: 'olci', familia: 'turbidez', zona: clara.zona, sensor: 'OLCI',
      valor: capa.resumen.mediana, otro: { zona: clara.zona, valor: clara.valor!, sensor: clara.sensor },
      imagen: { vista, capa, familia: 'turbidez', porDia: false } });
  }
  return out;
}

/** Fragmento del visor que abre la imagen del hallazgo tal cual. */
export function enlaceVisor(h: Hallazgo): string {
  const i = h.imagen;
  const p = new URLSearchParams({ z: h.zona, s: i?.capa.sensor ?? h.sensor, v: i?.familia ?? h.familia });
  if (i?.dia) p.set('d', i.dia);
  return '#' + p.toString();
}
