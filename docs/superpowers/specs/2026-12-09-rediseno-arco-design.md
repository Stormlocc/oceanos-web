# Rediseño "Arco": el sitio como álbum de hallazgos del mes

Aprobado por el usuario el 09-12-2026. Reemplaza el mundo visual "Inmersión"; la idea de profundidad del agua queda fuera.

## Intención

El usuario quiere que el sitio se parezca a la página de referencia https://claudecms.com/uploads/examples/37-arc.html y que
cada imagen sea una de las nuestras. La portada debe contar los hallazgos del último mes publicado.

## Referencia (lo que se toma de ella)

- **Fondo y tipografía:** fondo blanco silencioso, títulos en serif y texto en sans sobrio, navegación mínima centrada.
- **Carrusel en arco:** imágenes cuadradas en arco. La del centro es más grande; las laterales se inclinan y bajan.
- **Texto de la tarjeta activa:** título y una línea corta (categoría · fecha) a la izquierda de la central, un párrafo a
  la derecha.
- **Navegación del carrusel:**
  - el scroll de la página mueve el arco (sección fijada);
  - también responde a arrastrar y a las flechas del teclado;
  - siempre se detiene en una tarjeta;
  - muestra el contador "01 / 09".
- **Álbum:** rejilla de 4 columnas con imágenes 4:5, pie de foto a dos lados y un filtro flotante. El fondo pasa de blanco
  a negro mientras la rejilla entra en pantalla.

## Contenido

### Carrusel (portada)

Cada tarjeta es un hallazgo del mes, calculado del manifiesto (nunca escrito a mano), con una imagen nuestra:

1. **El agua más clara:** la costa con la menor mediana de turbidez (Sentinel-2 si existe), con su mapa de turbidez.
2. **El agua más turbia:** la costa con la mayor mediana de turbidez.
3. **Más clorofila:** la costa con la mayor mediana de clorofila, con su mapa de clorofila.
4. **Hasta dónde llega la luz:** la costa donde llega más hondo frente a la que llega menos (2,3/Kd490), con su mapa de
   Kd490.
5. **Sargazo:** la costa con más días con mapa de sargazo, con el mapa del FAI del día con más cobertura.
6. **Meses de nubes:** la costa con menos días con imagen, con el mapa de su mejor día.
7. **El mejor día:** la escena diaria con más agua visible del mes.
8. **Otro satélite:** la costa más clara vista por OLCI a 300 m, si existe.
9. **En el campo:** una foto de campo que cierra con el proyecto.

Si el mapa mensual de una tarjeta tiene menos del 5 % de agua visible, la tarjeta usa la vista del mejor día de esa costa
y lo dice en el texto.

Cada tarjeta enlaza al visor con la zona, la variable y la fecha de su imagen. Los textos son plantillas de i18n con
cifras, unidad, sensor y fecha.

### Álbum (portada, debajo)

Todas las vistas del mes (mensuales y diarias), filtrables por costa. El pie de foto dice variable · costa a la
izquierda y sensor · fecha a la derecha. Cada imagen abre el visor.

### Fotos de campo

Las ocho fotos existentes. Se muestran en color: la referencia usa blanco y negro, pero aquí el color es dato.

## Imágenes ("vistas") — exportador

- **Módulo nuevo:** `exportador/vistas.py` pinta cada COG web publicado como WebP cuadrado de 1024 px.
- **Cómo pinta:**
  - Usa la misma rampa, el mismo dominio y la misma escala que el visor (`src/datos/escalas.json`, compartido por el
    sitio y el exportador).
  - El píxel sin dato es transparente.
  - Recorta un cuadrado alrededor del agua válida.
- **Qué se publica:**
  - Capas mensuales: turbidez, clorofila preferida y Kd490.
  - Turbidez de cada escena diaria y FAI de cada sargazo diario.
- **Manifiesto:** `ultimo.json` gana `vistas: [{capa, ruta, cobertura, caja_wgs84}]`.
- **Subida:** `subir` incluye las vistas (`image/webp`, inmutables).
- **Comando:** `python -m exportador vistas`, y lo llama `exportar` al final.
- OCEANOS no se toca.

## Mundo visual

- **Superficie:** blanco #FFFFFF, tinta #141414, gris #8A8A88. Sin acentos de color en la interfaz: el color lo ponen las
  imágenes de datos.
- **Logo:** el logo W·2·C se conserva.
- **Tipografía:**
  - serif para títulos (Spectral);
  - sans para texto e interfaz (Hanken Grotesk);
  - cifras tabulares.
- **Recursive:** sale del sitio.
- **Páginas de lectura:** mismo blanco, títulos en serif y columna de lectura sobria.
- **Visor:**
  - conserva todas sus funciones;
  - se viste en el extremo negro del mundo: paneles casi negros sólidos y texto blanco;
  - mapa base oscuro neutro, sin teal.

## Restricciones que siguen

- ES/EN con paridad.
- AA de contraste.
- `prefers-reduced-motion`: arco sin animación, saltos directos.
- Cada cifra con unidad, sensor y fecha.
- Sin íconos de glifo; se mantiene el sprite propio.

## Fuera de alcance

- Comparaciones con meses anteriores: solo se publica el último mes.
- Cambios en OCEANOS.
