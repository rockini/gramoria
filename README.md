# Gramoria

Umoria 5.7.15 (*Dungeons of Moria*) con grafica in assonometria isometrica,
in un'unica pagina HTML stand-alone: **`gramoria.html`**. Si apre con doppio
clic, senza server e senza connessione.

## Come si gioca

1. Apri `gramoria.html` in un browser recente (Chrome, Edge, Firefox).
2. Scegli **Nuova partita** oppure **Carica partita da file…** (un file `.sav`).
3. I comandi sono quelli originali di umoria. Premi `?` in gioco per l'aiuto e
   `=` per le opzioni (puoi attivare anche i tasti "roguelike").
   - Il tastierino numerico e le frecce muovono il personaggio. **Maiusc+freccia** corre.
   - **Ctrl+X** (oppure `^` seguito da `X`) salva ed esce, come nell'originale.
     Il file della partita viene scaricato (`gramoria.sav`); per riprendere lo carichi dalla schermata iniziale.
   - La rotella del mouse cambia lo zoom.
4. **La città** non è più una mappa ma un menu:
   - `1`–`6` entrano nei negozi (Emporio, Armeria, Fabbro d'armi, Tempio, Alchimista, Negozio di magia)
   - `7` usa una pergamena di *Word of Recall* dell'inventario e porta subito al livello più profondo raggiunto
     (si compra dall'Alchimista)
   - `>` scende al livello 1
   - Tutti gli altri comandi (inventario, equipaggiamento, leggere, mangiare, studiare…) funzionano come sempre.

Nella creazione del personaggio razza, sesso e classe si scelgono dalle carte illustrate:
con la lettera indicata sulla carta (il tasto originale) oppure con un clic.

Il punteggio (hall of fame) viene conservato nel browser (localStorage).

## Come è fatto

La logica di gioco **non è stata riscritta**: è il codice C++ originale di umoria
(`umoria/src`), compilato in WebAssembly. Il comportamento di mostri, oggetti,
combattimento, magie, negozi e salvataggi è quindi identico all'originale. Anche
i file di salvataggio hanno lo stesso formato di umoria 5.7.15.

Modifiche al codice originale (cerca `GRAMORIA` nei sorgenti):

| File | Modifica |
|---|---|
| `ui_io.cpp`, `web_curses.h` | Sostituita la libreria curses con uno schermo 80×24 in memoria letto dal JavaScript. Tastiera, attese e "bell" passano al browser. |
| `web_api.cpp` | Nuovo: funzioni esportate per il renderer (mappa, stato del giocatore, negozio aperto, icone delle righe). |
| `dungeon_generate.cpp` | La città diventa una piccola area vuota con la scala in discesa sotto il giocatore. |
| `game_run.cpp` | Comandi del menu città (`1`–`6`, `7`). Niente mostri casuali in città. |
| `store.cpp`, `ui_inventory.cpp`, `ui.cpp` | Segnalano al renderer quale oggetto o magia c'è su ogni riga, per mostrare l'icona. |
| `character.cpp` | Segnala al renderer quale menu di scelta (razza, sesso, classe) è aperto e quali classi sono disponibili. |
| `spells.cpp` | Segnala al renderer tipo e direzione di proiettili, palle e soffi, per gli effetti grafici. |
| `headers.h`, `web_stubs.cpp` | Adattamenti per WASI (niente `pwd.h`, `chmod`, eccezioni). |

Il front end (`web/`) è composto da:

- `runtime.js`: file system in memoria (WASI) e motore *asyncify*, che permette al codice C di aspettare un tasto senza bloccare il browser
- `app.js`: rendering isometrico su canvas, testo sovrapposto, menu della città, ritratti dei negozianti, icone, animazioni di movimento, salvataggio e caricamento
- `assets.json`: tutti gli sprite ritagliati dai fogli grafici (WebP in base64)
- `fonts/`: il carattere Alegreya (SIL Open Font License, vedi `fonts/OFL.txt`), incluso nella pagina,
  con le cifre allineate al posto di quelle "old style" per leggere meglio i numeri

## Compilare

Requisiti (Ubuntu 24.04): `clang-18 lld-18 wasi-libc libc++-18-dev-wasm32 libc++abi-18-dev-wasm32 libclang-rt-18-dev-wasm32 binaryen python3`.

```bash
./build.sh          # compila umoria.wasm e genera gramoria.html
```

Per rigenerare gli sprite dai fogli PNG vedi `tools/README.md`.

## Grafica mancante

Vedi [`REPORT_GRAFICA.md`](REPORT_GRAFICA.md).

## Licenza

Umoria è rilasciato sotto GPL-3.0-or-later (vedi `LICENSE` e `umoria/AUTHORS`).
Anche Gramoria, come opera derivata, è sotto GPL-3.0-or-later.
