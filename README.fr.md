# OceanScope 3D

[Démonstration publique de la version précédente](https://oceanscope-gibraltar.ovalcockatoo8.chatgpt.site)
Explorateur du détroit de Gibraltar entre Tanger et Tarifa, développé en JavaScript avec CesiumJS et Vite. La scène régionale est construite à partir d’un maillage géoréférencé WGS84. Elle se lance sans jeton Cesium ion.

## Démarrer

Utiliser Node.js 22.12+ ou 24 avec npm et un navigateur WebGL 2. Dans le dossier extrait, au même niveau que package.json, exécuter

```sh
npm ci
npm run dev
```

Ouvrir l’URL locale affichée par Vite. Le premier téléchargement des dépendances nécessite Internet. Ensuite, le serveur local peut fonctionner avec l’archive intégrée.

## Atelier · Pont ou tunnel entre l’Espagne et le Maroc ?

L’accueil ouvre un atelier en quatre chapitres. **Site** compare deux axes pédagogiques de rive à rive ; **Pont** retire la surface et pose un ouvrage fictif au-dessus du chenal ; **Tunnel** ouvre une fenêtre sous le fond marin ; **Bilan** met en regard les reconnaissances nécessaires. « Carte libre » retrouve l’explorateur complet, et « Pont ou tunnel ? » rouvre l’atelier. L’adresse conserve le chapitre et l’axe, par exemple `/#traversee/tunnel/ouest`. En atelier, glisser fait pivoter la scène, la molette ou le pincement zoome et « Recadrer » revient à la planche.

- Les axes Tarifa et Ouest sont des géodésiques WGS84 entre deux repères terrestres choisis pour l’exercice, pas des projets officiels. Les distances incluent les amorces à terre. Les extrêmes proviennent d’une interpolation bilinéaire d’ETOPO 2022 sur le profil (pas maximal de 150 m, sans gain de résolution). Ni la profondeur relevée ni la longueur ne sont des dimensions d’ouvrage.
- L’essai du pont n’est **pas** un calcul de structure : les crans n’ont pas d’unité physique, la rupture visuelle au cran 3 est programmée, et Réinitialiser rétablit le tablier. Les tailles des éléments sont illustratives. L’exemple de vagues et de courant provient de la maille Open-Meteo la plus proche du milieu de l’axe dans l’archive du 16 décembre 2026 à 09 UTC. Cette échéance de surface ne décrit ni les efforts extrêmes ni les courants de fond.
- La coupe distingue le niveau marin, le relief interpolé et le volume de sous-sol dont la nature est **inconnue sur ces axes**. Le tronçon de galerie est dessiné horizontalement 80 m sous le point le plus bas pour séparer les symboles ; ni la couverture requise, ni les rampes, ni les portails ne sont étudiés. Le [rapport historique ONU E/2013/21](https://digitallibrary.un.org/record/749817/files/E_2013_21-FR.pdf) rapporte des brèches dans des paléochenaux reconnus par des forages antérieurs ; ces observations ne sont pas géoréférencées dans l’atelier. Aucun matériau local, verdict de faisabilité, coût ou délai ne s’en déduit.
- Pour la démonstration CesiumJS : la même géodésique alimente le profil annoté et les polylignes 3D. Le chapitre Tunnel découpe une fenêtre dans le matériau du maillage régional et révèle une paroi `WallGeometry` ; les primitives de l’atelier sont retirées en changeant de chapitre ou en revenant à la carte. Sans WebGL 2, la paroi est superposée en projection logicielle. La profondeur inscrite est en mètres réels, l’amplification des fonds (×9) concerne seulement la scène.

## Explorer

- Glisser pour déplacer la carte. Utiliser la molette ou deux doigts pour zoomer et Maj + glisser pour tourner et incliner la caméra. Les vues Détroit, Vue du dessus et Chenal permettent de se recentrer. Orbite lance une rotation automatique.
- Cliquer en mer pour lire la profondeur du maillage, la maille marine la plus proche et la courbe des vagues. Les heures sont en UTC.
- Basculer entre bathymétrie, température et hauteur significative des vagues. La barre de lecture parcourt 72 échéances horaires à partir de minuit UTC. Le bouton Prévisions en bas de carte relance la requête.
- « Plonger » place la caméra sous le niveau moyen de la mer à un endroit prédéfini. Glisser pour regarder autour de soi. « Surface » réinitialise la vue. Les indicateurs restent ceux du point sélectionné et de la surface. Les courants de surface sont masqués sous l’eau. Les points lumineux en suspension sont décoratifs.

## Données et limites

- [NOAA NCEI ETOPO 2022](https://doi.org/10.25921/fd45-gt74), résolution de 15 secondes d’arc. [Extraction NetCDF](https://www.ngdc.noaa.gov/thredds/ncss/grid/global/ETOPO2022/15s/15s_surface_elev_netcdf/ETOPO_2022_v1_15s_N45W015_surface.nc?var=z&north=37&south=35&west=-7&east=-4&accept=netcdf). Le fichier public/etopo.bin contient la variable z arrondie au mètre, en Int16 little-endian, 721 × 481 échantillons, lignes du nord au sud. L’exagération verticale (fonds ×9, terres ×3) affecte la vue uniquement. Le littoral est approximé par le zéro du relief.
- [Open-Meteo Marine](https://open-meteo.com/en/docs/marine-weather-api), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Prévisions de modèles, dont DWD et Météo-France. Generated using E.U. Copernicus Marine Service Information ([vagues](https://doi.org/10.48670/moi-00017), [courants et température](https://doi.org/10.48670/moi-00016)). L’archive JSON conserve la réponse du 16 décembre 2026 pour les 16, 17 et 18 décembre. L’API publique est utilisée pour ce projet personnel. Vérifier les conditions et quotas avant diffusion à grande échelle.
- Les cartes thématiques interpolent 13 points par pondération inverse du carré de la distance, sans barrière côtière. Les couleurs saturent aux bornes de la légende. Loin des points, il s’agit d’une extrapolation. Le panneau utilise la maille la plus proche. Les particules utilisent une interpolation des composantes est et nord des vitesses. Les tirets animés suivent la direction du courant à vitesse accélérée. La direction des vagues indique leur provenance. Les directions sont exprimées en degrés depuis le nord, dans le sens horaire.
- Démonstrateur visuel sans vocation de navigation. La plongée ajuste la hauteur de la caméra selon les points voisins du maillage. Une rotation extrême peut traverser le relief. Utiliser « Vue initiale » pour se recentrer.

## Développement

```sh
npm test
npm run build
npm run preview
```

Vite copie la distribution Cesium dans dist/Cesium. Pour un hébergement statique, déployer tout le contenu de dist, avec les chemins relatifs. Pour GitHub, versionner le contenu du dossier source, y compris public et package-lock.json. Aucun secret ni compte externe à configurer.

- src/terrain.js construit le maillage et ses textures.
- src/marine.js définit les points, la requête et la sélection de maille.
- src/main.js gère Cesium, les interactions, l’animation et la chronologie.
- tests/ocean.test.js contrôle les données hors réseau.

Pour ajouter une région, prévoir son relief, les dimensions et l’origine de sa grille, les positions de caméra, les libellés, les limites de déplacement, les points de prévision et une nouvelle archive.

## Animation GPU et compatibilité

`/#courants` ouvre la carte libre avec les courants de surface activés. Les tirets se déplacent vers la destination du courant de modèle. La plongée et l’atelier pont–tunnel ne les affichent pas.

src/current.js calcule les déplacements avec WebGL 2 et Transform Feedback. Deux tampons alternent lecture et écriture. Chacun conserve la tête de chaque particule et une queue lissée en temps de simulation ; une particule replacée démarre sans traînée, et un courant rapide n’est pas filtré parce que les images sont espacées. Les 14 500 particules (4 800 sur petit écran) sont un choix graphique. Elles ne représentent ni des observations individuelles ni une simulation hydrodynamique. Le masque terre-mer est dérivé du relief. Le champ est limité au voisinage des points disponibles. La vitesse visuelle est accélérée.

Quand WebGL 2 est indisponible, src/software.js projette les triangles en perspective locale avec un tampon de profondeur, une correction de courbure et une résolution réduite en mouvement. Le mode logiciel conserve la plongée. Les courants sont alors animés par le processeur, avec moins de particules et un libellé CPU.

Après `npm run dev`, ouvrir `/tests/courants-webgl.html` pour vérifier le calcul GPU : sur l’archive locale, les pixels du chenal doivent rester visibles et mobiles après 48 pas de 0,1 s, sans erreur WebGL, puis disparaître quand le champ est vide.

Ouvrir le bouton d’information pour les commandes, les sources et les limites. Un clic sur la courbe des vagues change l’heure.

## Vue de surface et imagerie

Surface montre le niveau moyen de la mer et les terres avec une amplification verticale de 1,65. Bathymétrie révèle le fond. Le zoom, les positions de caméra et les couches scientifiques restent indépendants de la date de prise de vue du satellite. La sélection du point utilise la grille ETOPO dans les deux modes.

Le fichier public/sentinel-2016.jpg est un extrait de [EOxCloudless](https://cloudless.eox.at/) par EOX IT Services GmbH. Contains modified Copernicus Sentinel data 2016. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Requête source](https://tiles.maps.eox.at/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=s2cloudless&STYLES=&SRS=EPSG:4326&BBOX=-7,35,-4,37&WIDTH=3840&HEIGHT=2560&FORMAT=image/jpeg). En mémoire, l’application rééchantillonne les couleurs, applique un ombrage du relief et remplace les zones marines par un rendu synthétique. Le masque ETOPO peut décaler la côte de plusieurs centaines de mètres.

Les reflets sont une animation décorative. Leur taille varie avec la hauteur des vagues au point choisi. Ils ne représentent ni la position réelle du soleil ni une simulation physique des vagues. Le bouton Courants active le champ interpolé, masqué au démarrage pour faciliter la lecture de la vue satellite.

## Couches de la version 0.5

Le bouton Couches ouvre huit couches. Les repères se regroupent à moins de 26 pixels. Cliquer sur un groupe puis sur le compteur pour parcourir les fiches. Le lien GeoJSON exporte les 210 entités statiques en coordonnées longitude, latitude WGS84. Le vent et les mailles horaires sont séparés dans wind.json et archive.json.

- [GeoNames](https://www.geonames.org/export/) sous [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Extraits MA, GI et ES du 16 décembre 2026, entre 35,60 et 36,36° N et 6,13 et 5,05° O. Sélection de 12 ports, 11 phares, 73 plages, 69 sommets et 14 hauts-fonds. Une entrée dupliquée du port de Tanger a été écartée. Les positions sont indicatives.
- [GBIF, requête Cetacea](https://api.gbif.org/v1/occurrence/search?taxon_key=733&decimalLatitude=35.7,36.25&decimalLongitude=-6.1,-5.1&limit=300&hasCoordinate=true&license=CC0_1_0). Extrait du 16 décembre 2026. Parmi 50 occurrences CC0, 31 détections ont une incertitude renseignée de 5 km maximum. Chaque fiche renvoie à sa notice et le GeoJSON conserve la clé du jeu de données. Les dates sont indépendantes de la chronologie marine. L’échantillon ne permet pas de déduire une abondance ou une présence en temps réel.
- [Open-Meteo](https://open-meteo.com/en/docs), vent à 10 m demandé sur les 13 positions du modèle marin. Les points renvoyés peuvent différer selon les modèles. Les flèches indiquent la destination, les fiches la provenance. Les archives sont jointes par heure UTC exacte, sans décalage d’un jour à l’autre.

## Relief et vue Gibraltar

Les altitudes terrestres sont dérivées de [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/). Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA, all rights reserved. The organisations in charge of the Copernicus programme by law or by delegation do not incur any liability for any use of the Copernicus WorldDEM-30.

Les six tuiles N35 et N36, W005 à W007, ont été assemblées et rééchantillonnées. Le relief régional utilise le pas ETOPO. L’ombrage de surface, calculé sur une grille plus fine, renforce les ombres du relief. Le script scripts/relief.py attend un raster brut Float32 little-endian 4326 × 2892 pixels couvrant −7, 34,9958333333, −3,9958333333, 37,0041666667. Il produit land.bin et shade.png avec NumPy, SciPy et Pillow.

La vue Gibraltar utilise une grille de surface spécifique de 721 × 481 valeurs Int16 little-endian, pas de 0,00025° (environ 23 × 28 m à cette latitude), de −5,44 et 36,193 à −5,26 et 36,073. La [seconde image EOxCloudless 2016](https://tiles.maps.eox.at/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=s2cloudless&STYLES=&SRS=EPSG:4326&BBOX=-5.44,36.073,-5.26,36.193&WIDTH=1800&HEIGHT=1200&FORMAT=image/jpeg) est soumise à la même attribution et à la même licence CC BY 4.0 que la vue régionale. Les textures de terre et d’eau sont retraitées. Les distances, les couleurs et les ombres ne conviennent pas à la navigation. Les profondeurs interrogées restent issues d’ETOPO. Changer de couche principale quitte la grille locale.

## Port de Gibraltar, version 0.6

La vue Port ouvre le front de mer. Glisser pour déplacer le centre, utiliser la molette pour approcher et Maj + glisser pour tourner. Un clic sur un volume ouvre sa fiche. Détroit retrouve le contexte régional.

Les 2 147 emprises, 1 159 tronçons de voirie, pontons et limites de côte proviennent de [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). La base dérivée [harbour.json](public/harbour.json) est distribuée sous [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Extraction partielle de chemins OSM, sans relations multipolygones. Les façades, fenêtres, ombres, détails de surface et reflets sont illustratifs. Le bâti comporte 3 hauteurs explicites, 105 conversions de niveaux à 3,1 m par étage et 2 039 estimations par surface et type. Le sol, filtré pour atténuer la présence des bâtiments dans le modèle de surface, est amplifié de 1,65 fois. Les hauteurs des bâtiments ne sont pas amplifiées. Des décalages entre le fond satellite 2016, les emprises et le relief restent possibles.

La texture quays.jpg est un rendu cartographique de ces données sur le fond EOxCloudless 2016 et le relief Copernicus crédités ci-dessus. Son pas graphique ne représente pas la résolution native du satellite. La régénération facultative demande NumPy, Shapely 2.1 ou ultérieur, SciPy, Pillow et GDAL. Utiliser la tuile GLO-30 N36 W006 et des exports XML OSM map couvrant les quatre rectangles ouest, sud, est, nord suivants en degrés.

- −5.365, 36.132, −5.348, 36.15
- −5.364, 36.117, −5.344, 36.132
- −5.348, 36.132, −5.337, 36.15
- −5.357, 36.106, −5.337, 36.117

```sh
gdalwarp -te -5.440125 36.072875 -5.259875 36.193125 -ts 721 481 -r bilinear -of ENVI -ot Float32 rock.tif ground
python scripts/harbour.py ground area.osm area2.osm east.osm south.osm
```

Le raccord du trait de côte dépend de ces extraits. Vérifier visuellement sa fermeture et actualiser les compteurs si les données changent.

## Version 0.7 · Parcours de démonstration

[Ouvrir directement la coupe](https://oceanscope-gibraltar.ovalcockatoo8.chatgpt.site/#coupe) ou choisir Coupe depuis le port. Le profil de référence va de 36,008° N à 35,865° N le long de 5,56° O. Survoler le graphique, déplacer son curseur ou utiliser les touches fléchées. Retracer permet de choisir les deux extrémités en mer. CSV exporte distance en mètres, longitude et latitude en degrés décimaux et profondeur positive en mètres.

Le module src/profile.js découple mesure et rendu. Cesium.EllipsoidGeodesic calcule une géodésique WGS84. La lecture bilinéaire utilise la grille ETOPO originale avant fusion des terres et amplification des profondeurs. L’espacement maximal de 150 m entre échantillons ne crée aucune observation supplémentaire. Les profils de moins de 500 m ou dont un échantillon touche la terre sont refusés. Une île plus petite que la maille peut échapper à ce filtre. La profondeur maximale est celle des échantillons. Le tracé superposé reste visible à travers le relief.

À partir de 80 km de distance caméra-cible, le fond régional passe de 691 200 à 172 800 triangles par sous-échantillonnage des deux axes. Les deux géométries partagent l'emprise et les coordonnées de texture. La mesure conserve la grille complète. Il s’agit de deux maillages locaux, sans flux 3D Tiles. Une coupure de détail reste possible au seuil et la mémoire des deux primitives est conservée après leur première utilisation.

Plonger et Surface animent la caméra vers le chenal et la vue régionale en 2,35 s. La préférence de réduction des animations est prise en charge. La transition de caméra utilise une interpolation cubique et le plus court angle de cap. Le modèle de surface est remplacé par le relief bathymétrique à l’entrée du parcours. Le calcul de garde estime la position horizontale de la caméra dans le repère local et contrôle neuf sommets voisins. Ce contrôle discret ne garantit pas l'absence de collisions entre les images. Les effets de lumière et la profondeur de caméra sont illustratifs.

Dans Détroit, choisir un point en mer puis Comparer à cette heure et déplacer la chronologie. Les écarts représentent la nouvelle valeur moins la référence pour la maille de modèle la plus proche du point courant. Une actualisation du jeu de données efface la référence.

Les particules de surface utilisent la vitesse et la direction des 13 points de modèle. Les composantes est et nord sont interpolées par pondération inverse des distances au carré régularisées. Le déplacement utilise la méthode du point milieu en deux évaluations avec contrôle du masque marin. Une seconde de calcul représente 0,27 h de déplacement à champ fixe, soit × 972. La vitesse de lecture des 72 échéances est indépendante. Les traces ne prédisent ni la dérive ni les courants de profondeur. Le bouton indique le moteur de particules actif. Le rendu CPU est un mode de secours. La validation graphique WebGL 2 sur matériel reste à réaliser.

Pour vérifier les calculs, lancer npm test. Les tests utilisent notamment Cesium pour calculer la géodésique et construire les deux maillages. Le test de référence attend 15 867 m de longueur et 701 m de profondeur maximale arrondie.

## Interface 0.8

L’ouverture affiche le détroit orienté vers le nord. Le volet Cartes propose quatre fonds, un interrupteur pour les courants de surface et huit couches complémentaires désactivées au départ. Les vignettes sont des aperçus au démarrage. Sur petit écran, déplier Cartes pour les consulter. Le menu en haut à droite donne accès aux cinq vues dont le port en 3D. La recherche fonctionne localement sur les vues, les villes et les lieux géographiques référencés. Le bouton d’inclinaison sous la boussole permet de tourner et incliner la scène en glissant, y compris sans clavier. La boussole rétablit le nord. Les fiches s’ouvrent par sélection sur la carte.

## Version 0.9 · Globe et 3D Tiles

- [Port de Gibraltar](https://oceanscope-gibraltar.ovalcockatoo8.chatgpt.site/#port) ouvre les bâtiments. Dans Cartes, cliquer sur Bâtiments 3D lance un vol vers le port. La case voisine masque ou affiche les volumes. Cliquer sur un bâtiment pour vérifier sa provenance. Les ombres sont intégrées à la texture et restent visibles lorsque le bâti est masqué.
- [Globe](https://oceanscope-gibraltar.ovalcockatoo8.chatgpt.site/#globe) utilise Cesium.Globe et les tuiles Natural Earth II livrées avec CesiumJS. Glisser pour se déplacer et zoomer pour rejoindre le détroit. Le globe prend le relais au-delà de 126 km de distance caméra-cible ou hors zone régionale. La vue satellite régionale utilise la mosaïque EOX citée plus haut. La molette suit le pointeur sur le maillage régional. Près de Gibraltar, une distance inférieure à 8,2 km active la grille locale et la couche de bâtiments. Les changements de source peuvent être visibles. La plongée reste limitée au chenal.
- [Jeu de tuiles](https://oceanscope-gibraltar.ovalcockatoo8.chatgpt.site/tiles/tileset.json) autonome, dérivé des emprises © OpenStreetMap contributors sous ODbL 1.0, créditées ci-dessus. Il reprend la géométrie de la v0.6 et les mêmes limites sur les hauteurs estimées. Les coordonnées verticales sont adaptées au terrain local amplifié. Éviter la superposition avec un autre modèle de terrain sans recalage.

Après npm ci, exécuter npm run tiles pour régénérer public/tiles. Le script scripts/tiles.mjs regroupe les emprises par cellule, transforme les positions WGS84 dans un repère local est-nord-haut, encode des GLB glTF 2.0 avec Y vertical et écrit une racine 3D Tiles 1.1 avec 19 enfants de même niveau et volumes englobants. Les noms et les méthodes d'estimation restent accessibles dans harbour.json. Les identifiants de extras.ids sont des indices dans ce fichier. Le chargement WebGL passe par Cesium3DTileset.fromUrl. En cas d'échec initial, le maillage précédent reste disponible.

Sans WebGL 2, le mode logiciel dessine une sphère en vue verticale avec Natural Earth II et charge en bloc les 19 GLB locaux au premier accès au port. Le décodeur de src/atlas.js est spécifique à ce jeu. Les tests Node chargent le manifeste CesiumJS en simulant la limite de taille de texture absente sans contexte graphique. Ils vérifient les indices, les emprises et le géoréférencement. Ils ne mesurent pas la performance GPU.

### Services facultatifs

Sur un navigateur WebGL 2, ouvrir Cartes puis Cesium ion. Saisir uniquement un jeton public de lecture limité aux ressources nécessaires et au domaine autorisé. Le jeton est transmis au service par CesiumJS et conservé en mémoire jusqu’au rechargement. Aucune clé n’est incluse dans le projet. Les trois commandes pilotent Cesium World Terrain, Cesium OSM Buildings et l'imagerie aérienne de Cesium ion selon les droits disponibles. La résolution et la couverture dépendent du fournisseur. Le mode mondial ion reste actif au zoom pour éviter la superposition avec le relief local. Utiliser Détroit ou Bâtiments 3D pour revenir aux données régionales. Pour revenir aux services connectés, rouvrir Cesium ion puis Voir les couches sur le globe. Les couches ion n’ont pas été testées avec un compte actif.

## Visite guidée

[Dans quel sens coule la mer ?](https://oceanscope-gibraltar.ovalcockatoo8.chatgpt.site/#recit)

Depuis le port, suivre les particules de surface à plusieurs heures, retirer la surface, plonger puis comparer les deux sens de circulation. Les flèches du clavier changent de chapitre et Échap quitte la visite. La coupe reste disponible pour prolonger l’exploration.

La vitesse correspond au point de modèle disponible le plus proche de 35,95° N, 5,60° O. Les particules accélèrent le mouvement pour le rendre lisible. La profondeur est extraite de la grille ETOPO. Le schéma final illustre les échanges moyens décrits par [NASA MODIS](https://modis.gsfc.nasa.gov/gallery/individual.php?db_date=2026-01-11). Le courant profond ne fait pas partie des prévisions de surface.
