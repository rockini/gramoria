# Gramoria — report sugli elementi grafici

Questo report elenca cosa è stato usato dei fogli grafici forniti, dove ho dovuto
ripiegare su un'immagine sostitutiva e quali elementi mancano del tutto.
Gli elementi sono in ordine di importanza per il gioco.

## 1. Cosa è già coperto

| Foglio | Contenuto | Esito |
|---|---|---|
| `m00`–`m05` | mostri | **279 su 279** (tutti i mostri di umoria, incluso il Balrog). Sono nello stesso ordine della lista interna del gioco. |
| `eroi` | giocatore | **48 su 48** (6 classi × 8 razze) |
| `venditori` | ritratti dei negozianti | **18 su 18** (6 negozi × 3 proprietari). Compaiono nel menu della città e a destra nella schermata del negozio. |
| `magie1`, `magie2` | icone delle magie | **62 su 62** (31 magie da mago e 31 preghiere). Compaiono accanto alle righe quando sfogli o lanci da un libro. |
| `books` | libri | 8 su 8 |
| `pavimenti` | parti orizzontali | 5 pavimenti, macerie, pietra smossa, scale su/giù, trappola, fossa |
| `muri` | parti verticali | 5 muri, porta aperta/chiusa, vena minerale, nelle due direzioni |
| `oggetti_mappa` | oggetti sulla mappa | 23 categorie |
| `pozioni` | colori delle pozioni non identificate | **49 su 49** |
| `funghi` | funghi e muffe non identificati | **22 su 22** |
| `bacchette_metallo`, `Bastoni_legno` | metalli delle bacchette e legni dei bastoni | **25 + 25** |
| `anelli_amuleti_pergamena` | pietre degli anelli, amuleti, pergamena | **32 + 11 + 1** |
| `icone_caratteristiche` | caratteristiche e valori del personaggio | **13 su 13**, al posto delle scritte (STR, INT, …, LEV, EXP, MANA, MHP, CHP, AC, GOLD) nella barra laterale, nella creazione e nella scheda del personaggio |
| `stati` | stati del personaggio | **8 su 8**, al posto delle scritte nella riga in basso |
| `scelta_razza`, `scelta_sesso`, `scelta_classe` | carte della creazione del personaggio | **8 + 2 + 6**, al posto dei menu di testo. Si scelgono con il tasto originale (la lettera è sulla carta) o con un clic. |
| `magie_proiettile`, `magie_esplosione` | effetti delle magie | **7 + 7**: proiettili orientati nella direzione del tiro, esplosioni per palle e soffi |
| `sfondo_costruzione_personaggio`, `sfondo_popup`, `sfondo_stato` | sfondi | creazione del personaggio; finestre (negozi, inventario, elenchi, schede); barra laterale semitrasparente |
| fogli oggetti (`armature`, `melee1/2`, `missile`, `pozioni1/2`, `scroll`, `anelli`, `amuleti`, `wand`, `staff`, `cibo`, `gemme`, `cappelli`, `scarpe`, `scudi`, `picconi`) | icone di inventario e negozio | **327 tipi** di oggetto associati automaticamente per nome |

Ho ritagliato gli sprite dai fogli in automatico: lo sfondo è stato rimosso e le
didascalie scartate. Su qualche icona può restare un frammento di lettera o un
bordo imperfetto. Se fornite i file in PNG con sfondo trasparente, uno per sprite
(oppure in griglie regolari senza testo), la resa migliora e non serve più il
riconoscimento del testo.

## 2. Elementi mancanti (sostituiti provvisoriamente)

### 2.1 Mappa del dungeon (priorità alta)

| Elemento | Situazione attuale | Cosa servirebbe |
|---|---|---|
| **Angoli e pilastri dei muri** | Ogni casella di muro ha un solo tratto, nella direzione della parete. Negli angoli uso il tratto SW‑NO, quindi lo spigolo resta leggermente aperto. | Facoltativo: un pezzo d'angolo (4 orientamenti) e un pilastro isolato. |
| **Vene minerali** | Come indicato, ogni vena ha sempre lo stesso colore nelle due direzioni: quarzo blu, magma dorato (per la direzione mancante uso l'immagine specchiata). | Niente. |
| **Pavimenti aggiuntivi** | `pavimenti.png` e `muri.png` nella cartella sono ancora quelli del 3 dicembre: non ho trovato le tile di pavimento aggiuntive. | Ricaricare il file, se le tile nuove sono in un foglio diverso. |
| **Tipi di trappola** | Per freccia, dardi (4 tipi), gas (5 tipi), "blackened spot" (fuoco) e "corroded rock" (acido) uso l'unico tile "Trap". La botola usa "Pit". | Un tile per ciascuna famiglia: freccia, dardo, gas, fuoco, acido, botola, runa di teletrasporto e runa di evocazione. |
| **Glifo di protezione** (Glyph of Warding / Rune of Protection) | Uso "Dungeon Floor E" (la rosa dei venti). | Un pavimento con runa luminosa. |
| **Muro di confine permanente** | Uguale al muro normale. | Facoltativo: una variante più scura o con rinforzi. |

### 2.2 Oggetti sulla mappa (`oggetti_mappa`)

| Oggetto | Sostituto usato |
|---|---|
| Torcia di legno | lanterna |
| Chiodi di ferro (Iron Spike) | dardo |
| Fiasca d'olio (Flask of Oil) | pozione |
| Mantello (Cloak) | armatura morbida |
| Attrezzi da scavo (pala, piccone) | arma contundente |
| Libri sulla mappa | icona del libro dall'inventario (va bene così) |
| Oggetti vari: bottiglia vuota, cocci, denti, osso, bastone rotto, stracci | scheletro |

### 2.3 Icone di inventario e negozio

Non hanno un'icona dedicata (uso l'icona della mappa):

- **Brass Lantern** e **Wooden Torch**: le fonti di luce, che il giocatore ha sempre in inventario
- **Iron Spike**, **Flask of Oil**, **Cloak**, **Filthy Rags**
- **Forzieri**: Small/Large Wooden, Iron, Steel Chest e "ruined chest" (7 icone)
- **Oggetti vari**: Rat, Giant Centipede, Human, Dwarf, Elf e Gnome Skeleton; empty bottle, shards of pottery, broken set of teeth, large broken bone, broken stick

Non servono: "Hands" (`melee1`) e "Hard Leather Shoes" (`scarpe`), che in umoria
non esistono.

### 2.4 Oggetti non identificati

Risolto con i nuovi fogli. Il gioco esporta per ogni oggetto il suo aspetto casuale della
partita, e l'icona mostra quell'aspetto (colore della pozione, metallo della bacchetta, …)
finché l'oggetto non è identificato; dopo, mostra l'icona con il nome. Le pergamene
non identificate usano la pergamena di `anelli_amuleti_pergamena`.

## 3. Interfaccia (elementi nuovi, non presenti nell'originale)

| Elemento | Situazione attuale |
|---|---|
| **Sfondo del menu della città** | Cornice di `sfondo_popup` con le carte dei 6 negozianti. Si potrebbero aggiungere l'illustrazione della città e le 6 facciate dei negozi. |
| **Schermata del titolo** | Solo testo. Manca un'illustrazione. |
| **Altri stati** | "Searching", "Resting", "Study" e i contatori di riposo restano scritti: non hanno un'icona. |
| **Bordo delle finestre sopra la mappa** | Per le finestre piccole (inventario, elenchi) uso la cornice senza lo stemma, che altrimenti coprirebbe la prima riga. |
| **Lapide e schermata di morte** | Testo ASCII dell'originale. |
| **Animazioni** | Personaggio e mostri si spostano con una traslazione rapida, come richiesto. Gli sprite hanno un solo orientamento e non hanno animazioni di attacco. |
| **Invisible Stalker** | Non viene disegnato, come indicato. |

## 4. Formato consigliato per i nuovi elementi

- PNG con **sfondo trasparente**, un file per elemento oppure griglie regolari senza didascalie
- **Pavimenti** larghi circa 256 px, rombo 2:1 come quelli attuali
- **Muri** come i pezzi di `muri.png`
- **Icone** 128×128
- Nome del file = nome dell'oggetto in umoria (es. `Brass Lantern.png`), così l'associazione è automatica
