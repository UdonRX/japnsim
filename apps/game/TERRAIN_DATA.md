# 実標高プリセット：京都西部・嵐山付近

- Source: NASA Shuttle Radar Topography Mission Global 1 arc-second, version 3 (NASA/NGA), distributed by OpenTopography. DOI: https://doi.org/10.5069/G9445JDF (collection); NASA product DOI: https://doi.org/10.5067/MEaSUREs/SRTM/SRTMGL1.003.
- Original OpenTopography file: https://opentopography.s3.sdsc.edu/raster/SRTM_GL1/SRTM_GL1_srtm/N35E135.tif (accessed 2027-01-03 JST).
- USGS catalog license: public domain, https://data.usgs.gov/datacatalog/data/USGS%3AEROS5e83a3ee1af480c5. NASA LP DAAC reuse guidance: https://forum.earthdata.nasa.gov/viewtopic.php?t=6107. OpenTopography dataset metadata: https://portal.opentopography.org/datasetMetadata?otCollectionID=OT.042013.4326.1.
- The original raster is not included. The game includes a 65 × 65, bilinearly resampled, integer-metre grid from 35.0098–35.0232 N / 135.6618–135.6782 E, approximately 1.5 km square. See source SHA-256 and extent in src/terrain/arashiyama-v1.json.
- Elevation is relative to the local minimum for gameplay; horizontal/vertical scaling is approximate. Streets, buildings, residents, vegetation and simulation economy are fictional. This is not a navigation or survey product. Surveyed water bodies and other real-world features are not reproduced.
- Regenerate with Python/Pillow: `python scripts/import-srtm.py path/to/N35E135.tif`. Runtime is static/offline and does not contact the distribution service.
- GSI's more detailed dataset was not bundled; potential use requires separate verification of the Survey Act procedures. See https://www.gsi.go.jp/LAW/2930-index.html.
