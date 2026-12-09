# Rediseño "Arco": plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** sitio blanco/negro tipo álbum, con un carrusel en arco de hallazgos del mes y un álbum de vistas del mes; el
exportador pinta las vistas.

**Architecture:**
- El exportador genera WebP por capa y las lista en `ultimo.json`.
- El sitio calcula los hallazgos en TS a partir del manifiesto (funciones puras, probadas) y los presenta.
- Las escalas de color viven en un JSON compartido por Python y TS.

**Tech Stack:** Python (GDAL, numpy, Pillow), Astro, TypeScript, Vitest, pytest.

**Spec:** `docs/superpowers/specs/2026-12-09-rediseno-arco-design.md`

## Global Constraints

- No escribir en `~/projects/oceanos` ni en `/mnt/e`.
- ES/EN con las mismas claves.
- Cada cifra lleva unidad, sensor y fecha.
- Contraste AA.
- `prefers-reduced-motion` respetado.
- Fuentes: Spectral (títulos) y Hanken Grotesk (texto). Recursive sale del sitio.

## Review Focus

- Una costa sin capa de una familia no debe romper los hallazgos: ese hallazgo se omite.
- Un mes sin vistas (manifiesto viejo sin `vistas`): la portada muestra los hallazgos sin imagen, sobre un fondo neutro.
- Una vista casi vacía (< 5 % de agua visible) usa el mejor día y lo dice.
- Teclado y lector de pantalla en el arco: las flechas mueven, el texto activo se anuncia y solo la tarjeta central es
  tabulable.
- Filtro del álbum sin resultados para una costa.

---

### Task 1: Escalas compartidas y vistas en el exportador

**Files:**
- Create: `src/datos/escalas.json`, `exportador/vistas.py`, `tests/test_vistas.py`.
- Modify: `src/datos/variables.ts`, `exportador/__main__.py`, `exportador/exportar.py`, `exportador/subir.py`.

**Qué hace:**
- `familia(variable) -> str | None`: igual que `familiaDe`.
- `colorear(valores, escala) -> RGBA`: la escala lleva `escala`, `dominio` y `rampa`.
- `cuadro(validos) -> (x0, y0, lado)`: el cuadrado que contiene el agua válida.
- `pintar(cog, escala, salida, lado=1024) -> {cobertura, caja}`.
- `vistas(salida) -> list`: escribe `<mes>/vistas/...webp` y reescribe `ultimo.json` con `vistas`.

**Pruebas:**
- el color de un valor en el dominio coincide con la rampa;
- NaN da alfa 0;
- el cuadro contiene la caja válida;
- `vistas` sobre un COG pequeño sintético escribe el WebP y la entrada.

**Commit** cuando `pytest tests/test_vistas.py` pase.

### Task 2: Hallazgos del mes (TS)

**Files:**
- Create: `src/datos/hallazgos.ts`, `tests/sitio/hallazgos.test.ts`.
- Modify: `src/datos/tipos.ts` (`Vista`) y los JSON de i18n.

**Qué hace:**
- `vistaDe(m, capa) -> Vista | null`.
- `hallazgos(m, lang) -> Hallazgo[]`, donde `Hallazgo` tiene `id`, `titulo`, `sub`, `texto`, `imagen`, `alt` y
  `enlace`.

**Pruebas** con el fixture:
- la más clara es la de menor mediana;
- un hallazgo sin datos se omite;
- una vista con cobertura < 0,05 cae al mejor día.

### Task 3: Mundo visual base

- Fuentes y tokens nuevos en `base.css`.
- `Encabezado` y `Pie` al estilo de la referencia.
- `Lectura` y páginas de contenido.
- Quitar Recursive.

### Task 4: Portada en arco y álbum

- `src/components/portada/Arco.astro` y `Album.astro`, más `src/scripts/arco.ts` (el carrusel fijado al scroll) y
  `src/scripts/album.ts` (filtro y fondo de blanco a negro).
- Se borran los componentes de la portada anterior.

### Task 5: Visor en negro

- `visor.css`: variables a negro neutro.
- Mapa base teñido en neutro.

### Task 6: Verificación y cierre

- `vitest`, `pytest`, `astro check` y `build`.
- Capturas de escritorio y móvil.
- Revisión de acabado y DESIGN.md.
- Commit.
