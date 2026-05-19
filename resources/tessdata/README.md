# Tesseract Language Data

Put optional offline OCR language files here before packaging:

- `chi_sim.traineddata`
- `eng.traineddata`

Files in this directory are copied into the packaged app as `resources/tessdata/`. The files are intentionally not committed by default because they are binary artifacts; use trusted Tesseract language-data sources and verify licenses before distributing them.
