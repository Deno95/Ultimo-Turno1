# Ultimo Turno

Gioco Android in WebView con Three.js. Questo ramo contiene la **2.1.0 beta**, codice 19, con target Android 16 (API 36). L’APK di collaudo si installa separatamente con identificativo `it.atelier.ultimoturno.online.beta21`. Per la distribuzione il pacchetto principale resta `it.atelier.ultimoturno.online`. [Istruzioni Android](build/COMPILAZIONE.md) · [Registro delle prove](docs/PROVE.md)

## Prologhi di campagna

In Arcade singolo i prologhi aprono Villa, Nave, Compagnia e Parlamento ai livelli 1, 4, 7 e 10. **Salta** porta subito alla partita. **Riprova**, Training e co-op avviano direttamente il livello. Dopo l’uscita dal livello 13 il televisore chiude la storia. A campagna completata l’epilogo si rivede da **Scegli livello**.

Le nove battute locali in `build_apk/assets/audio-story/` seguono il volume Voci. In Impostazioni si possono attivare i sottotitoli di entrambi gli interlocutori. Se le voci sono mute o una battuta non è disponibile il gioco ne mostra il testo. L’MP3 originale resta privato, fuori dal repository. Lo script facoltativo `tools/prepare_story_audio.py` serve solo per ripetere il montaggio a partire dall’originale.

## Menu e comandi

**Inizia la campagna** apre il primo livello. **Continua** parte dall’inizio del livello più alto raggiunto in singolo. Per rigiocare un’altra tappa, apri **Scegli livello**. Ogni mondo ha un’anteprima e le sue tappe. La co-op ha un salvataggio distinto.

Spingi il joystick fino al bordo per correre. La barra sopra il joystick misura sei secondi di corsa. Quando è esaurita, rallenta o lascia il joystick e recupera almeno un quarto prima di scattare di nuovo. La capriola conserva il proprio comando. In pausa, l’uscita e **Riprendi** restano in basso mentre scorre il contenuto.

In **Personaggio** puoi vedere gli eroi prima dello sblocco. Trascina il modello per ruotarlo oppure usa le frecce e il pulsante **Schiena**, anche a qualità bassa. In armeria puoi confrontare le opzioni e leggere quanti Lek mancano. In **Impostazioni** puoi personalizzare i comandi e regolare separatamente musica, voci, effetti e ambiente. Puoi anche regolare le scosse, disattivare la Bullet Cam in singolo e usare sottotitoli e indicazioni direzionali.

In **Impostazioni** puoi trasferire un profilo dalla 2.0 alla 2.1. Conserva il codice in privato. La beta ha un archivio separato e parte con un profilo nuovo. Il formato precedente viene migrato all’aggiornamento della stessa app con firma compatibile.

In co-op copia il codice stanza o usa il pannello di condivisione Android. La schermata di caricamento mostra lo stato dei due telefoni. Se il compagno cade, segui la freccia, controlla il piano e avvicinati senza ostacoli finché la barra **offrendo RAKI** è piena.

## Novità della 2.1

- **Personaggio → Personalizzato** mostra una sagoma nera. Con 5.000.000 Lek puoi aprire l’editor, scegliere dieci caratteristiche, controllare il riepilogo e confermare la spesa. L’aspetto diventa definitivo nel profilo e resta visibile anche al compagno. L’aquila rimane sulla schiena.
- **Armeria → Potenziamenti** offre tre incrementi permanenti del 3% per danni, cadenza e velocità di ricarica. Costano rispettivamente 300.000, 600.000 e 900.000 Lek per caratteristica e per arma ammessa. In coppia si usano i valori base dell’equipaggiamento.
- Sulla **Nave** il rollio è inferiore a mezzo grado, si può disattivare nelle impostazioni e rispetta la riduzione del movimento. Cambia l’inquadratura e lascia invariata la simulazione.
- Gli estintori colpiti eliminano zombie comuni ed élite entro 2,5 m, rispettando pareti e dislivelli. I giocatori e i boss sono immuni. La nube bianca si dissolve in 5 secondi.
- I lampi illuminano brevemente la scena anche quando il telefono deve elaborare più passi di simulazione per fotogramma. Disattivando le scosse si attenua la luce locale.

## Suono e movimento

Il menu usa un adattamento a corde pizzicate di *Arnaout, The Albanian Dance*. La musica entra con la bandiera e sfuma quando la partita inizia. Le rotture e il fuoco si sentono dalla posizione di ciascun giocatore. La [scheda audio](docs/AUDIO.md) contiene fonte, tempi e verifiche.

## Skanderbeg

I quattro fendenti collegano appoggio del piede, rotazione del bacino e delle spalle e recupero. Una scia breve segue la lama, azzurra in condizioni normali e ambrata durante il bonus. Simulazione e animazione usano lo stesso arco. La durata resta di 0,82 secondi per colpo.

In **Personaggio → Skanderbeg** puoi provarlo 45 secondi con un profilo temporaneo. Solo in questa prova, la spada si accende dopo 12 secondi per consentire di provare tutto il bonus. All’uscita ritrovi il personaggio selezionato e il saldo precedente. Apri **Personaggio → Skanderbeg** e conferma la spesa di **7.000.000 Lek**. Il gioco scala il costo una volta e conserva lo sblocco sul dispositivo. Puoi usarlo in Training, in Arcade e in co-op. Per la co-op scegli il personaggio prima di entrare nella stanza e installa la stessa versione su entrambi i telefoni. Quattro archi al mirino indicano il colpo successivo. Nelle impostazioni puoi attivare un breve impulso quando l’onda è pronta.

Tocca **Attacca** per un fendente o tieni premuto per ripetere il ciclo. Il primo colpo scende a sinistra, il secondo a destra, il terzo attraversa il centro da sinistra a destra. Quando il pulsante indica **ONDA · 15 m**, il quarto fendente scende in diagonale e lancia un’onda d’urto nella direzione dello sguardo. Poi la sequenza riparte dal primo.

L’onda attraversa più avversari e rompe vetri e arredi distruttibili. Le pareti e le porte chiuse la fermano. Zombie comuni ed Élite cadono con un solo colpo. I primi tre fendenti infliggono ai boss 122 danni ciascuno, il quarto 366 in totale anche se colpiscono sia la lama sia l’onda. Baal mantiene la transizione a metà vita.

Ogni 60 secondi la spada si infiamma per 15 secondi al posto del lanciagranate. Durante il bonus i colpi incendiano il terreno per 3 secondi in un raggio di 2 m. Gli zombie prendono fuoco. Sui boss il danno dei fendenti e dell’onda raddoppia, senza sommare di nuovo lama e onda sullo stesso bersaglio. Gli altri personaggi conservano la propria dotazione.

## Riprendere il lavoro da telefono

Apri il progetto in una sessione cloud collegata al repository. Indica il ramo e la modifica desiderata. Le [regole operative](AGENTS.md), la [mappa dei moduli](ARCHITECTURE_MAP.md) e le [specifiche recuperate](SPEC_MASTER.md) raccolgono il contesto di sviluppo.

Il workflow **Ultimo Turno 2.1 Android** esegue i test, compila un APK di prova e produce un AAB da firmare in privato. Le build in prova usano una chiave temporanea. Prima di reinstallare una beta, esporta il profilo. La variante principale usa la chiave di distribuzione gestita per l’app.

## Giocare da due reti diverse

Installa la stessa versione **2.1** sui due telefoni. Il relay è già configurato. Apri **Gioca in due → Internet**, scegli il livello e crea una stanza. L’altra persona sceglie **Entra con codice** e inserisce le otto cifre. Con **Wi-Fi locale** serve anche l’IP mostrato da chi ospita. Per configurare un altro server vedi la [guida Android](build/COOP.md).

Il **rientro entro 30 secondi** richiede il [servizio 2.0](relay/README.md) su Internet e la sessione ancora attiva sul telefono che ospita. Il servizio precedente consente di iniziare una partita tra due beta. Dopo una caduta occorre creare una nuova stanza. La rete locale usa la connessione diretta.

## Come orientarsi

| Percorso | Contenuto |
| --- | --- |
| [build_apk/assets](build_apk/assets) | Gioco completo, modelli, texture, voci, musica, licenze e crediti |
| [native](native) | Manifest Android, Activity, origine locale della WebView e risorse XML |
| [tools](tools) | Generazione, inventario e controlli offline |
| [politician_roster.json](politician_roster.json) | Dati originali di protagonisti, nemici e boss |
| [ASSET_MANIFEST.json](ASSET_MANIFEST.json) | Dimensioni e impronte delle 151 risorse incluse nel controllo |
| [tests](tests) | Controlli di gioco e test storici della 1.3.0 |
| [SPEC_COOP.md](SPEC_COOP.md) | Campagna a due, progressione, bilanciamento e protocollo |
| [relay](relay/README.md) | Servizio per le stanze Internet e test di connessione |
| [docs](docs) | Mappa storica, provenienza e controlli della migrazione |

## Controlli rapidi

Servono Python 3.11 o successivo, Node.js 20 o successivo e JDK 17 o 21. Esegui i comandi dalla radice.

```sh
python3 tools/check_project.py
node tests/worlds.cjs
node tests/enemy_voices.cjs
node tests/ambushes.cjs
node tests/body_impacts.cjs
node tests/impact_mist.cjs
node tests/interlude_settings.cjs
node tests/game_presets.cjs
node tests/quality_worlds.cjs
node tests/graphics.cjs
node tests/camera_near_wall.cjs
node tests/camera_stairs.cjs
node tests/garden.cjs
node tests/parliament_street.cjs
node tests/hero_bonuses.cjs
node tests/hero_detail.cjs
node tests/skanderbeg_actor.cjs
node tests/sword_combat.cjs --baal
node tests/sword_fx.cjs
node tests/sword_gravity.cjs
node tests/sword_wave_fx.cjs
node tests/coop_sword.cjs
node tests/splatter.cjs
node tests/destruction.cjs
node tests/fragments.cjs
node tests/parliament.cjs
node tests/parliament_flag.cjs
node tests/parliament_bosses.cjs --maps
node tests/coop_ui.cjs
node tests/coop_voice_cleanup.cjs
node tests/coop_wakeup.cjs
node tests/coop_combat.cjs
node tests/coop_levels.cjs --solo
node tests/coop_replica.cjs
node tests/coop_link.cjs --game
node tests/coop_link.cjs --game --lan
python3 tests/java/check_coop.py
```

Per aggiornare la mappa o verificare texture e audio nel dettaglio, usa un ambiente Python con le dipendenze aggiuntive.

```sh
python3 -m pip install -r requirements-assets.txt
python3 tools/generate_missing_assets.py --check-only
python3 tools/inventory_assets.py
```

Per una prova web su una macchina di sviluppo, esegui `python3 -m http.server 8000 --bind 127.0.0.1 --directory build_apk/assets` e apri il server sulla porta 8000. L'integrazione con Android richiede una prova nell'app.

Le otto registrazioni del protagonista sono in `build_apk/assets/audio-player/`. Il gioco le riproduce in ordine ogni tre eliminazioni e mantiene il turno tra i livelli. Dopo l’ottava torna alla prima. Il pacchetto di test Python per browser richiede Playwright e Chromium.

## Voci dei nemici

I cinque file `audio-zombie/zombie_1.wav` … `zombie_5.wav` corrispondono in ordine a z1–z5. Z6, z7 e z8 comuni restano muti. I richiami ambientali sono indipendenti. Al massimo due zombie parlano insieme. Un nemico entro 5 m può prendere il posto di uno oltre i 12 m con una breve dissolvenza.

I boss dei livelli 3, 6 e 9 usano rispettivamente `audio-boss/world_1.wav`, `world_2.wav` e `world_3.wav` all’atterraggio. Baal mantiene la voce del livello 6. Gli altri sei boss conservano i dialoghi precedenti.

`voice-space.js` aggiorna volume, direzione stereo e filtro in base alla posizione della testa rispetto al giocatore. I WAV contengono già l’equalizzazione e la distorsione. Il gioco aggiunge il riverbero stereo dei boss in funzione della distanza. Il manifesto protegge 39 WAV di dialoghi, incluse le vecchie battute. La sintesi lascia inalterate le registrazioni anche con `--force`.

## Mutazioni e agguati

Solo nei livelli 2 e 3 di ciascun mondo, ogni decimo zombie programmato entra con il suo aspetto normale. Il gioco cerca un punto visibile e raggiungibile, poi usa un ingresso ordinario se manca lo spazio. Lo zombie si contrae, il braccio destro si gonfia, spuntano spine e artigli. Durante la trasformazione di 1,35 s resta fermo e può morire. Se sopravvive, conserva i danni subiti, raggiunge 2,8 volte la salute massima e infligge il 30% di danni in più.

All’avvio il gioco distribuisce otto corpi fra i settori. Possono essere a terra o appesi alle pareti. A ogni partita estrae a sorte metà dei corpi di ciascun settore. Entro 3,4 m sullo stesso piano, senza muri in mezzo, questi nemici si rialzano in 0,45 s da terra o si staccano in 0,36 s dalla parete. Un colpo diretto può anticipare il risveglio. Uno stridio metallico e un colpo sordo accompagnano il balzo. Il crepitio della mutazione segue la crescita del braccio. Entrambi gli effetti usano la posizione stereo e la distanza.

In singolo gli agguati assegnano punti e bottino. Restano esclusi dal conteggio delle eliminazioni, dalle soglie delle ondate, dagli sblocchi, dalle battute del protagonista e dalla Bullet Cam. Un nemico risvegliato ancora vivo lascia proseguire il livello. Per ripetere una disposizione nei test, passare un intero come `ambushSeed` ad `ArcCombat.create`.

## Grafica e passaggio di livello

In **Impostazioni → Qualità grafica**, dal menu o dalla pausa, **Automatica** indica il profilo scelto all’avvio. Il gioco valuta le capacità WebGL e, se disponibili, il numero di core e la memoria. Durante l’introduzione misura fino a dieci fotogrammi della scena già caricata, senza iniziare la partita. Se le risorse sono molto limitate parte subito in Bassa. La prova resta sul dispositivo.

| Profilo | Scena 3D |
| --- | --- |
| Bassa | Materiali semplificati, texture a colori, torcia, due luci vicine e fino a 850 mila pixel |
| Media | Materiali dettagliati, tre luci vicine, più vegetazione ed effetti, fino a 1,35 milioni di pixel |
| Alta | Dettaglio completo, ombre dinamiche dove previste, riflessi sul pavimento e bagliore |

Tutti i profili adattano la risoluzione della scena ai tempi dei fotogrammi. Testi e controlli mantengono la risoluzione dello schermo. Una scelta manuale resta in `turno.settings` finché si seleziona di nuovo Automatica. Aggiornando dalla versione precedente, Bassa resta attiva. La vecchia impostazione Alta era anche il valore predefinito e passa ad Automatica.

Per confrontare i profili sullo stesso telefono ripetere lo stesso tratto della Villa, poi una scena affollata sulla Nave. Registrare fotogrammi e tempi per almeno un minuto per profilo dopo il caricamento. `ArcGame.getSnapshot()` espone `qualityMode`, `autoQuality`, `quality`, `renderPixels`, `frames` e `scale`. Il conteggio delle chiamate di rendering nel test Node non misura gli FPS del dispositivo.

Vicino a pareti e pilastri la telecamera si avvicina al personaggio e sale per mantenere la visuale. Il controllo dello spazio tiene conto delle proporzioni dello schermo. Appena torna spazio, l’inquadratura si allarga gradualmente.

La Villa ha alberi ramificati, siepi irregolari e ciuffi d’erba sui prati. Al Parlamento la strada mostra asfalto usurato, macchie e segnaletica consumata. La foschia attenua i palazzi lontani senza coprire la zona di gioco.

Ogni impatto su uno zombie solleva una nube e proietta gocce che seguono la gravità. L’angolo d’urto modifica la forma delle macchie su pareti, vetri, pavimenti e arredi. Le gocce possono rimbalzare o lasciare colature. Il nome e la barra della vita seguono la testa del boss. Se manca spazio o un muro lo nasconde, il cartello torna in alto. Dopo una vittoria nei livelli 1–12, **Livello successivo** mostra una sola scritta rossa su nero, **BRAVO SHQIPE**. La cornice rossa e le bande della Bullet Cam occupano lo schermo fino ai bordi. I margini di sicurezza valgono per pulsanti e indicatori.

## Campagna e Parlamento

Edo Ramo e il personaggio personalizzato hanno 100 HP. Salo Beriso ha 110 HP e il 10% in più di danni e velocità. Aron Velaj ha 115 HP e il 15% in più di danni e velocità. Skanderbeg ha 200 HP. Cambiando eroe si conserva la percentuale di vita. I bonus di movimento valgono per camminata e corsa. La capriola ha la stessa durata e distanza per tutti.

I tre modelli hanno spalle e braccia più definite, pieghe sul denim e scarpe con suola e lacci. Edo porta un taglio corto sfumato, Salo ha capelli brizzolati e Aron ha un codino con inerzia. L’apertura e la forma della bocca seguono le otto voci registrate. In co-op ogni giocatore parla dopo tre eliminazioni personali valide.

I vasi si rompono in frammenti curvi, i tavoli in sezioni del piano, gambe e schegge. I vetri reagiscono agli impatti e alle esplosioni. I pezzi rimbalzano e restano a terra finché il gioco riutilizza i posti più vecchi per mantenere un limite di memoria. Il profilo Bassa riduce i frammenti.

Il quarto mondo estende la campagna a 13 livelli. Una partita salvata con il nono livello già completato accede direttamente al decimo nella stessa installazione.

| Livello | Aree aperte | Quota in singolo prima dello scontro |
| --- | --- | --- |
| 10 | Emiciclo con tribuna, 70 seggi e sei gradoni | 65 |
| 11 | Anche corridoi e sei sale laterali | 70 |
| 12 | Anche strada esterna e ingressi a quote diverse | 75 |
| 13 | Tutto il Parlamento e la strada | 80 |

Nell’Emiciclo, anche in Training, la bandiera sopra KUVENDI si fora nei punti colpiti. Sul bordo bruciato di ogni foro si alza una fiamma. Al 25% di danno il fuoco si estende a tutta la stoffa e dura fino al cambio della scena. Le esplosioni tengono conto di distanza e ostacoli. Il menu e le bandiere sulla facciata restano invariati.

Nella finale compaiono insieme Idramo e Saliveriscia. Ognuno ha una barra vita. Per completare la campagna bisogna sconfiggerli entrambi e raggiungere l’uscita.

La [campagna co-op](SPEC_COOP.md) attraversa tutti e quattro i mondi con il 20% di zombie regolari in più e il 20% di salute in più per ogni boss. I progressi si salvano su entrambi i telefoni. Il livello 13 richiede 96 eliminazioni nella variante A o 58 nella variante B, la sconfitta di entrambi i boss e l’arrivo di entrambi i giocatori all’uscita.

In co-op, chi soccorre il compagno vede la barra verde **offrendo RAKI**. Restare entro due metri sullo stesso piano, senza ostacoli, per due secondi. Se il soccorso si interrompe la barra scompare e riparte da zero al prossimo avvicinamento.

Il partecipante può premere **Pausa → Lascia la stanza** anche se l’altro telefono non risponde. **Riprendi** si attiva quando il telefono che ospita conferma la pausa. Dopo una sconfitta entrambi possono selezionare **Riprova**. Se il compagno esce, il risultato ricevuto resta visibile e si può tornare alla co-op o al menu principale.
