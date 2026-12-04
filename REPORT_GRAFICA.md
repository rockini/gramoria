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
| **Angoli e pilastri dei muri** | Dove due muri si incontrano disegno i due tratti incrociati. | Un pezzo d'angolo (4 orientamenti) e un pilastro isolato. |
| **Vene minerali nelle due direzioni** | Esistono una vena blu solo in direzione SO‑NE e una dorata solo in SW‑NO. Per l'altra direzione uso l'immagine specchiata. | Vena di quarzo e vena di magma in entrambe le direzioni, sia con tesoro (`*`) sia senza. |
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

### 2.4 Oggetti non identificati (importante per il gameplay)

In umoria pozioni, pergamene, anelli, amuleti, bacchette, bastoni e funghi hanno
un aspetto casuale per ogni partita ("a Blue Potion", "a Birch Staff",
"a Ruby Ring"…) finché non vengono identificati. Se mostrassi l'icona già etichettata
(es. "Strength potion") svelerei l'oggetto, quindi per gli oggetti non ancora
identificati uso l'icona generica della categoria. Per una resa fedele servono:

| Categoria | Varianti nel gioco |
|---|---|
| Pozioni per colore | 49 colori |
| Funghi | 22 tipi |
| Bacchette per metallo | 25 metalli |
| Bastoni per legno | 25 legni |
| Anelli per pietra | 32 pietre |
| Amuleti | 11 tipi |
| Pergamene | 1 icona generica (va bene così) |

L'elenco completo dei nomi è in `umoria/src/data_tables.cpp`.

## 3. Interfaccia (elementi nuovi, non presenti nell'originale)

| Elemento | Situazione attuale |
|---|---|
| **Sfondo del menu della città** | Gradiente con le carte dei 6 negozianti. Si potrebbero aggiungere l'illustrazione della città e le 6 facciate dei negozi. |
| **Schermata del titolo** | Solo testo. Manca un'illustrazione. |
| **Effetti delle magie e dei soffi** | Un bagliore arancione generico. Servono sprite per magic missile, fuoco, gelo, fulmine, acido, gas velenoso e luce, sia come proiettile sia come esplosione. |
| **Icone di stato** (affamato, cieco, confuso, avvelenato, impaurito, paralizzato, veloce/lento) | Ora sono scritte di testo sulla riga in basso, come nell'originale. |
| **Lapide e schermata di morte** | Testo ASCII dell'originale. |
| **Animazioni** | Personaggio e mostri si spostano con una traslazione rapida, come richiesto. Gli sprite hanno un solo orientamento e non hanno animazioni di attacco. |
| **Invisible Stalker** | Lo sprite originale è quasi trasparente e il ritaglio ha perso parte del corpo. Il mostro è invisibile, quindi si vede di rado. |

## 4. Formato consigliato per i nuovi elementi

- PNG con **sfondo trasparente**, un file per elemento oppure griglie regolari senza didascalie
- **Pavimenti** larghi circa 256 px, rombo 2:1 come quelli attuali
- **Muri** come i pezzi di `muri.png`
- **Icone** 128×128
- Nome del file = nome dell'oggetto in umoria (es. `Brass Lantern.png`), così l'associazione è automatica
