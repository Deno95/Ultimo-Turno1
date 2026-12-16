# Ultimo Turno 2.6.2 Beta · Co-op

## Installazione

La beta Android ha codice 27 e pacchetto `it.atelier.ultimoturno.online.beta262`. Si affianca alla 2.6.1. In una stanza devono essere tutti sulla 2.6.2, sia su Internet sia in Wi-Fi. Il controllo versione avviene prima del caricamento della mappa.

Per trasferire i progressi, apri **Impostazioni → Salvataggi → Trasferisci profilo** nella versione precedente e scegli **Copia profilo**. Nella nuova beta incolla il codice, seleziona **Verifica codice** e poi **Ripristina e riavvia**. Il ripristino sostituisce il profilo nella nuova app. Conserva il codice in privato.

## Pausa condivisa

- Tutti possono mettere in pausa. La prima richiesta accettata da chi ospita ferma la partita per l’intera squadra.
- Gli altri vedono **Messo in pausa dall’altro giocatore**. Nelle squadre da tre o quattro compare anche il numero di chi ha chiesto la pausa.
- Solo chi l’ha attivata può premere **Riprendi**. Il tasto Indietro non consente agli altri di far ripartire la partita. **Lascia la stanza** resta disponibile e termina la sessione per tutti.
- Durante un rientro la squadra attende la sincronizzazione. Se la partita era già in pausa, la scelta di riprendere resta al giocatore che l’aveva richiesta.

## Risposta e consumo dati

Su Internet il tasto di pausa mostra il tempo recente di andata e ritorno delle conferme in millisecondi. L’host vede il valore più alto fra i collegamenti. L’indicatore è verde fino a 100 ms, giallo fino a 200 ms e rosso oltre 200 ms. Il trattino indica che manca ancora la prima misura. Il valore può differire dal tempo fra tocco e aggiornamento della scena.

Il telefono dell’ospite anticipa visivamente parte del movimento in base ai comandi recenti e ai tempi di rete. La posizione effettiva rimane sotto il controllo di chi ospita. L’anticipo si interrompe durante i rientri, le cadute e i cambi di piano.

La codifica dei dati ripetitivi della scena riduce i byte inviati. Ogni aggiornamento di questo tipo è decodificabile senza quello precedente. Le copie complete per il rientro conservano il formato esteso.

## Compatibilità del servizio

Con il servizio precedente ogni coppia prepara due riserve. A ogni rinnovo il client apre il collegamento successivo prima di rilasciare quello vecchio. I rinnovi sono sfalsati fra i partecipanti. In pausa, **Riserva pronta** indica che è disponibile il percorso alternativo. La dicitura **Rientro via server** indica invece che il servizio ha riservato il posto con una chiave temporanea. In entrambi i casi il tempo di rientro è limitato a 30 secondi dal rilevamento del guasto.

Il rilascio del server è indipendente dall’APK. Il servizio previsto usa la cartella `relay`, una sola istanza e il controllo `/healthz`. Le stanze sono in memoria. Scegliere una finestra senza partite attive per il cambio di versione e verificare poi due ingressi, la dicitura **Rientro via server** e una disconnessione controllata durante la pausa.

## Verifiche ripetibili

Dalla radice del progetto, con le dipendenze in `relay/requirements.txt`, Python 3.12 e Node 22 o successivo.

```sh
python3 -B tools/check_project.py
python3 -B -m unittest discover -s relay -p test_relay.py
node tests/ui-beta.cjs
node tests/coop-watchdog.cjs
node relay/test_pause.cjs
node relay/test_standby.cjs
node relay/test_movement.cjs
node relay/test_traffic.cjs 7 2 15
node relay/test_online.cjs
node relay/test_online.cjs --squad
node relay/test_link.cjs --game
node relay/test_legacy.cjs --outages
node tests/coop-squad.cjs --macro
```

Per ripetere il confronto a parità di fotogrammi, passare a `UT_REFERENCE_REPLICA` il percorso del file `coop-replica.js` della 2.6.1. Per misurare la risposta dei movimenti nella versione precedente eseguire `node relay/test_movement.cjs --measure /percorso/coop-game.js`. Per il controllo visivo automatico su due client locali con WebGL, Chrome e Playwright, eseguire `python3 tests/play-beta.py --coop`.
