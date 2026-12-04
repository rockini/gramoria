# Strumenti per gli sprite

Questi script ritagliano gli sprite dai fogli PNG (sfondo uniforme e didascalie)
e producono `web/assets.json`.

Requisiti: `python3`, `numpy`, `scipy`, `opencv-python-headless`, `Pillow`,
`pytesseract` e `tesseract-ocr`.

Esegui dalla radice del repository:

```bash
export SHEETS=/percorso/dei/fogli/png     # m00.png ... wand.png
export SPRITES=build/sprites
python3 tools/runall.py                   # ritaglia tutti i fogli (crea build/sprites/<foglio>/)
python3 tools/newsheets.py                # fogli del 4 dicembre: aspetti casuali, icone, carte, effetti, sfondi
python3 tools/mapitems.py                 # associa le icone agli oggetti di umoria (build/sprites/itemmap.json)
python3 tools/atlas.py                    # crea web/assets.json
python3 web/build_html.py                 # rigenera gramoria.html
```

- `runall.py` contiene la configurazione di ogni foglio: segmentazione automatica,
  oppure a griglia per i fogli in cui sprite e testo si toccano.
- `mapitems.py` associa per nome le icone agli oggetti. Le didascalie si leggono
  con l'OCR; per i fogli dove l'OCR sbaglia i nomi sono scritti a mano.
- L'ordine dei mostri segue l'ordine di `data_creatures.cpp`
  (`m01`, `m00`, `m02`, `m03`, `m04`, `m05`).
