---
titulo: Data and methods
entrada: Where every colour on the map comes from, what it means and how far you can trust it.
revisar: true
---

<h2 id="sensores">Three satellites, three levels of detail</h2>

| Satellite | Detail | Passes | What it brings |
|---|---|---|---|
| Sentinel-2 (A, B and C) | 10 m | every 2–5 days | Fine detail of bays, reefs and river mouths |
| Landsat 8 and 9 | 30 m | every 8 days | A second fine look from another orbit |
| Sentinel-3 OLCI | 300 m | almost daily | Many passes, but each pixel covers 9 hectares |

Each sensor is published at its native resolution: they are neither mixed nor resampled into each other. Sensor fusion comes in Phase 2.

<h2 id="variables">What each variable measures</h2>

- **Turbidity** (FNU, Nechad 2009). How murky the water is from suspended particles. It rises with river plumes after rain.
- **Suspended sediment** (g/m³, Nechad 2010). The mass of particles in the water; pick it under “Advanced options”.
- **Chlorophyll** (mg/m³). Phytoplankton in the water. Several algorithms exist and each sensor has its own: OC3 (Sentinel-2 and Landsat), OC2, OC4 (OLCI), Gons (Sentinel-2 only) and Hu's CI (all). The map uses OC3 on Sentinel-2 and Landsat and OC4 on OLCI; the others are under “Advanced options”.
- **NDCI.** A unitless chlorophyll index using the red-edge band. Sentinel-2 and OLCI only.
- **Light attenuation, Kd490** (m⁻¹, QAA v6). How much blue-green light fades per metre of water. Sentinel-2 and Landsat only.
- **Sargassum, FAI.** The Floating Algae Index compares near-infrared with a baseline between red and shortwave infrared. Sargassum mats raise it. OLCI lacks the 1610 nm band it needs.

All come from ACOLITE, with dark-spectrum atmospheric correction and sun glint correction from the shortwave infrared bands.

<h2 id="compuesto">How the monthly composite is built</h2>

1. **One observation per day.** If two images from the same pass cover a pixel, the one with less sun glint is kept, so the same moment is not counted twice.
2. **Glint-weighted mean.** Days are averaged with a weight that depends on the reference glint in the shortwave infrared: full weight up to 0.005, falling linearly to 0 at 0.02; above that the observation is left out.
3. **What is kept.** Each composite pixel stores how many observations it combines and the date of the heaviest one. The map shows both when you tap the water.

**Daily scenes** use the same masks and criteria as the composite, applied to a single day.

<h2 id="mascaras">Clouds, sun glint and land</h2>

A pixel is left out when ACOLITE flags it as high shortwave infrared (not water, or uncorrected glint), cirrus, cloud (high top-of-atmosphere reflectance), negative water reflectance or outside the scene. It is also left out if ACOLITE could not correct the glint. On OLCI, which has no shortwave infrared, observations with a glint angle below 20° are discarded.

Land is removed with a fixed ESA WorldCover mask at 10 m, not a band threshold.

**What has no colour on the map is not murky water: it is land, cloud or glint.** That is why some days have few pixels: the satellite passed but the sky did not let it see.

<h2 id="luz">“Light reaches N m”</h2>

Light fades with depth following I(z) = I₀ · e<sup>−Kd·z</sup>. The depth where 10 % of 490 nm light remains is:

> z₁₀ = ln(10) / Kd490 ≈ 2.3 / Kd490

The home page uses the **monthly composite median Kd490** of each zone: Sentinel-2's or, if missing, Landsat's. Never OLCI's, because OCEANOS does not compute Kd490 for OLCI.

Limits to keep in mind:

- It is the median of **the whole coastal zone**, with bays, river mouths and shallow water. Offshore, light reaches much deeper.
- Where the bottom shows through the water, Kd490 can be biased.
- It is a single wavelength; corals use a wider range of light.
- If the result exceeds 60 m, the home page shows “more than 60 m”.

<h2 id="escala">The words in the legend</h2>

Every colour scale has word labels (“clear”, “slightly turbid”, “turbid”…). The breaks are a proposal from the literature, pending review by the science team:

| Variable | Breaks |
|---|---|
| Turbidity (FNU) | 1 · 2 · 5 · 20 |
| Sediment (g/m³) | 1 · 3 · 10 · 30 |
| Chlorophyll (mg/m³) | 0.2 · 0.5 · 1 · 3 |
| Kd490 (m⁻¹) | 0.06 · 0.12 · 0.25 · 0.5 |
| FAI | 0.02 · 0.05 |

<h2 id="sargazo">Sargassum</h2>

Every day with a Sentinel-2 or Landsat image has its own FAI map. If two scenes of the day cover the same pixel, the higher FAI is kept. The site does **not yet flag “sargassum days”**: background FAI changes from day to day and a zone-wide threshold would raise false alarms. That criterion is left to the science team.

<h2 id="preguntas">Frequently asked questions</h2>

**Why only one month?** The site publishes the latest closed month. Earlier months will come with sign-in.

**Why does one satellite say one thing and another something else?** They see at different resolutions, pass on different days and their algorithms use different bands. The curtain comparison helps understand those differences.

**Is the value on the map the real one?** Yes. Tapping the water reads the pixel value exactly as OCEANOS computed it, without resampling. Zoomed out, the map shows averages to draw faster.

**Why are there gaps?** They are land, clouds or sun glint. See above.

<h2 id="descarga">Download</h2>

On the map, the download button gives you the image of the view (PNG), the values of a drawn area (CSV) and the full layer as a Cloud Optimized GeoTIFF (COG, EPSG:3857). Data are processed with OCEANOS and ACOLITE from Sentinel-2 and Sentinel-3 (Copernicus) and Landsat 8/9 (USGS/NASA).
