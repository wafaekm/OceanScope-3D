# OceanScope 3D · Crossing the Strait of Gibraltar

**Is the shortest crossing from Spain to Morocco also the shallowest?** Not on these two example routes. The **Tarifa axis is 17.6 km long and reaches 703 m of sampled water depth**. The **western axis is 30.5 km long but reaches only 363 m**. OceanScope lets you change routes, take away the water and inspect the difference in a CesiumJS scene.

## Watch the demo

**38 seconds · English captions · no sound needed.** Switch axes, detach and reset the fictional bridge deck, rotate a railway cutaway, then watch the modelled surface currents move. The recorded application interface is in French.

https://github.com/user-attachments/assets/a8658544-3308-47b6-8b48-39c6fe80097b

[French guide](README.fr.md) · [Data credits](CREDITS.md) · [Cesium submission PDF and runnable review ZIP](https://github.com/wafaekm/OceanScope-3D/releases/tag/v1.0-submission)

## Explore the crossing

### 1. Where would a bridge need support?

![Tarifa bridge workshop: a gold deck and supports cross the channel; the green seabed profile reaches 703 metres below sea level.](docs/media/bridge.jpg)

*The green profile comes from an elevation model; the gold structure is illustrative.* The **Pont** (bridge) tab removes the water. **Franchir la limite** detaches a segment at notch 3; **Réinitialiser** resets it. The notch has no units of force, and nothing about the sequence predicts an actual structural failure. The archive readout beside it is one surface forecast at one hour, not a design load.

### 2. What would a railway tunnel pass through?

![Cutaway between the Spanish and Moroccan coasts: a sea-level marker, the sampled seabed, an unclassified grey subsurface and a dashed gallery.](docs/media/tunnel.jpg)

*The boundary is modelled; the material underneath it is unknown here.* In **Tunnel**, drag the scene to look along the cut, then choose **Recadrer** to restore the camera. The dashed gallery is drawn 80 m below the lowest sample so the symbols stay separate. It does not specify a tunnel depth, cover, gradient or portals. A [historical UN fixed-link report](https://digitallibrary.un.org/record/749817/files/E_2013_21-EN.pdf) describes breccias in buried channels investigated elsewhere in the study area; the app does not project those findings onto either route.

The **Bilan** (decision brief) tab turns the comparison into questions: where could foundations bear, how much navigation clearance is needed, and what would seismic imaging, boreholes and permeability tests tell us? Neither line is an official alignment or a feasibility recommendation.

### 3. What is moving at the surface?

![Surface-current view between Tarifa and Tangier: white streaks run through the channel, with the archived forecast timeline visible below.](docs/media/currents.jpg)

*The streaks show an interpolated surface field, not boats or drifting objects.* Open **Carte libre** (free map), enable **Courants**, click offshore, then press ▶ to change the forecast hour. The panel reports the **nearest model cell**; the animation blends velocities from nearby cells. Surface trails disappear when you select **Plonger** (dive) and return when you resurface. The luminous particles underwater are decorative, not a deep-current measurement.

## Run it locally

Use Node.js 22.12+ from the 22 line or Node.js 24, npm and a WebGL 2 browser. From the repository root:

```sh
npm ci
npm run dev
```

Open the address printed by Vite. First installation needs internet. **No Cesium ion token is required** for the workshop, currents, dive, globe or port. The app attempts a live Open-Meteo forecast and labels its fallback **Archive 16/12/26** when the service is unavailable. The bundled archive covers **16–18 December 2026 UTC**. The bridge chapter always identifies its fixed archive example; it is not live weather.

| Route on your local server | What to try |
|---|---|
| `/` | Choose **Site**, then switch **Axe Tarifa** / **Axe Ouest**. Distances include land approaches, not just open water. |
| `/#traversee/tunnel/ouest` | Open the western cross-section directly. Compare its bottom depth with Tarifa’s. |
| `/#courants` | Show surface currents. Switch between satellite, bathymetry, temperature and wave height; the timeline has 72 hourly fields. **Comparer à cette heure** pins the nearest-cell values for comparison. |
| `/#coupe` | Inspect an independent **water-only** transect: 15,867 m long and 701 m deepest, rounded. Move the chart cursor, use **Retracer** to pick new offshore endpoints, or export CSV. |
| `/#port` | Toggle **Bâtiments 3D** and select a footprint for its OpenStreetMap source and height method. Drag to pan, Shift-drag to rotate and scroll to zoom. |
| `/#globe` · `/#recit` | Explore the token-free Natural Earth globe or take the guided port-to-channel story. Arrow keys move between chapters; Escape leaves the tour. |

The **Cartes** panel includes eight optional data layers. Map markers cluster within 26 pixels; select a cluster and use its counter to cycle through records. The GeoJSON export contains 210 static features. Wind and marine values are separate hourly datasets. Local search covers named places and preset views. The [older public demo](https://oceanscope-gibraltar.ovalcockatoo8.chatgpt.site) predates the submitted workshop; use this checkout or the review ZIP to reproduce it.

## How Cesium represents the strait

| Implementation | What it does, and where the evidence stops |
|---|---|
| **Profiles** · [`src/profile.js`](src/profile.js), [`src/crossing-model.js`](src/crossing-model.js) | `EllipsoidGeodesic` measures on WGS84. Elevation is bilinearly interpolated from the original ETOPO grid every 150 m or less, **before** land substitution or display exaggeration. More samples do not increase the resolution of the 15-arcsecond source. The water-only tool rejects routes under 500 m, land samples and samples outside the grid; sub-grid islands can be missed. |
| **Regional mesh and cutaway** · [`src/terrain.js`](src/terrain.js), [`src/crossing-scene.js`](src/crossing-scene.js) | A georeferenced local mesh uses two levels of detail: 691,200 triangles nearby and 172,800 from 80 km camera–target range in regional relief mode. A material cut and `WallGeometry` expose the section. Underwater relief is enlarged ×9 and land ×3 in this view; the satellite view uses ×1.65 for land. None of these factors changes the reported depths. This mesh is **not** a 3D Tiles terrain service. |
| **Forecast and particles** · [`src/marine.js`](src/marine.js), [`src/current.js`](src/current.js) | Speeds and destination bearings become east/north vectors at 13 model locations. A distance-weighted field, midpoint step and sea mask drive WebGL 2 transform feedback using separate read/write buffers. The 14,500 tracers (4,800 on small screens) are graphic choices. At a fixed field, one simulation second depicts 0.27 hours of advection (×972), independent of hourly playback. The field is not a drift prediction. Wave direction is **from**; current direction is **toward**. |
| **Camera and fallback** · [`src/main.js`](src/main.js), [`src/dive.js`](src/dive.js), [`src/software.js`](src/software.js) | The dive lasts about 2.35 s, with eased motion, shortest-heading interpolation and reduced-motion support. A nine-point terrain check estimates clearance; it does not guarantee collision avoidance. Without WebGL 2 a software renderer draws the scene and fewer CPU tracers. **Vue initiale** restores the starting view. |
| **Port and globe** · [`scripts/tiles.mjs`](scripts/tiles.mjs), [`public/tiles/tileset.json`](public/tiles/tileset.json) | Gibraltar’s buildings are actual local **3D Tiles 1.1**: 19 child GLBs placed in an east–north–up frame and loaded by `Cesium3DTileset.fromUrl`. Of 2,147 footprints, only three heights are explicit; 105 are inferred from storeys and 2,039 estimated by area/type. IDs refer back to `harbour.json`. Baked quay shading remains when volumes are hidden. Near the port, detail switches below 8.2 km; outside the region or above 126 km the satellite view switches to the globe. |

**Optional ion services.** World Terrain, Cesium OSM Buildings and ion imagery require an authorized read-only token and suitable asset permissions. Supply one only through the optional dialog, limited to necessary assets and domains; it stays in memory until reload. Connected ion layers were not verified with an active account. Do not mix the port tiles with a different terrain datum without checking alignment.

## Development and data preparation

```sh
npm test
npm run build
npm run preview
```

The Node tests cover transects, terrain resolution, camera clearance, current units, archive shape and tile placement. For the graphical regression, start the **dev** server and open `/tests/courants-webgl.html`: channel pixels must move after 48 steps of 0.1 s and disappear when the field is empty. The production build copies Cesium’s distribution into `dist/Cesium/`; deploy **all** of `dist/` together. No secret file is needed.

The datasets are included; regeneration is optional. `npm run tiles` rebuilds the port tiles from the local harbour data. [`scripts/relief.py`](scripts/relief.py) resamples the regional Copernicus raster and derives hillshade. [`scripts/harbour.py`](scripts/harbour.py) uses the GLO-30 N36 W006 tile and four OSM XML extracts; rebuilding the quay image needs GDAL, NumPy, SciPy, Pillow and Shapely 2.1+. With those inputs:

```sh
gdalwarp -te -5.440125 36.072875 -5.259875 36.193125 -ts 721 481 -r bilinear -of ENVI -ot Float32 rock.tif ground
python scripts/harbour.py ground area.osm area2.osm east.osm south.osm
```

The [French reference](README.fr.md) preserves the input raster extents, OSM extraction rectangles and acquisition URLs. For a different region, replace the grids, dimensions, origins, bounds, stations, archive, labels and camera presets together.

## Sources, rights and limits

- **Seabed:** [NOAA NCEI ETOPO 2022](https://doi.org/10.25921/fd45-gt74), 15 arcseconds. The 721 × 481 regional extract is rounded to metres and stored north-to-south as little-endian Int16. The zero contour only approximates the coast. **Not for navigation, site investigation or engineering design.**
- **Land:** [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/), resampled for the region and the finer Gibraltar grid. Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30. [WorldDEM-30 licence](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf).
- **Imagery:** EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017). The **2016** mosaic uses [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); images are cropped, shaded and recolored, with synthetic water and decorative reflections. The imagery date is independent of the forecast. Coastal offsets and saturated thematic colors are possible.
- **Marine and wind:** [Open-Meteo Marine](https://open-meteo.com/en/docs/marine-weather-api) and [weather](https://open-meteo.com/en/docs), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); sources include DWD and Météo-France. Generated using E.U. Copernicus Marine Service Information: [waves](https://doi.org/10.48670/moi-00017), [currents and temperature](https://doi.org/10.48670/moi-00016). Interpolation is not a coastal circulation model; away from the sample points it extrapolates. Wind is joined by exact UTC hour. Check API terms and quotas before non-personal or large-scale use.
- **Harbour and buildings:** [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [derived database](public/harbour.json) is provided under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The extract includes 1,159 road segments and excludes multipolygon relations. Building heights, facades and road detail are not an as-built survey.
- **Context layers:** [GeoNames](https://www.geonames.org/export/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) and [GBIF](https://www.gbif.org/) (31 selected [CC0](https://creativecommons.org/publicdomain/zero/1.0/) cetacean occurrences with reported uncertainty of at most 5 km). Dates are independent of forecast time; occurrences do not show live presence or abundance. The [NASA MODIS overview](https://modis.gsfc.nasa.gov/gallery/individual.php?db_date=2026-01-11) informs the guided tour’s schematic of mean exchanges, **not** a forecast of the deep return flow.
