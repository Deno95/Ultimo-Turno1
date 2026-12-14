# Ultimo Turno 2.0 · Stanze Internet

Il telefono che crea la stanza simula il livello. Il servizio inoltra i messaggi in tempo reale e riserva i due posti durante un’interruzione. Una stanza vive in memoria in un solo processo. La modalità Wi-Fi locale usa direttamente i telefoni.

## Compatibilità

| Coppia e servizio | Comportamento |
|---|---|
| Due app 2.0 con questo servizio | Stanza privata, campagna, soccorsi, scelta del finale dell’host e rientro Internet entro 30 secondi con host vivo. |
| Due app 2.0 con il servizio precedente | La partita usa il protocollo di gioco 2.0. Dopo una caduta di rete occorre ricreare la stanza. |
| Due app 1.8.0 con questo servizio | Il trasporto originario resta disponibile finché entrambi sono collegati. |
| Una app 1.8.0 e una 2.0 | Le due app chiedono di aggiornare prima di iniziare. |
| Due app 2.0 in Wi-Fi locale | Stesso protocollo di gioco. Una disconnessione richiede una nuova stanza. |

Il pacchetto contiene il servizio da installare. La funzionalità di rientro su Internet dipende dalla sua messa online. L’URL scelto dal client Android proviene dal bridge nativo e dalla configurazione di rete dell’app.

## Prove ripetibili

Dalla radice del progetto, con Python 3.11 o successivo e Node.js 22 o successivo, eseguire i comandi nell’ordine indicato. I test su WebSocket usano soltanto l’interfaccia locale e una porta temporanea. Il comando di installazione richiede la dipendenza Python indicata in requirements.txt.

```sh
python3 -m pip install -r relay/requirements.txt
python3 -B relay/test_relay.py -v
node relay/test_online.cjs
node relay/test_link.cjs
node relay/test_link.cjs --game
node relay/test_link.cjs --game --lan --from=13 --until=13 --sword
node relay/test_link.cjs --game --short-final --from=13 --until=13
```

- **test_relay.py** verifica abbinamento, scadenze, contesa del posto, ticket per ruolo, doppia connessione, limiti e chiusura.
- **test_online.cjs** apre una coppia di WebSocket veri contro un server Python locale, usando il codice JavaScript di rete dell’app. Simula lo stato di gioco. Verifica anche la perdita del risultato, il passaggio al livello successivo e la ripresa simultanea dei due client.
- **test_link.cjs** simula il trasporto, il tempo e il bridge Android. Prova interruzioni virtuali di 5, 15, 25 e 31 secondi. Con `--game` carica mappe, protagonisti e avversari in due scene Three.js e guida la partita in memoria, con posizioni e sconfitte predisposte. Salta il rendering e il caricamento delle immagini. Per isolare una tappa usare `--from=6 --until=6`.

Il collaudo su telefoni distinti resta da svolgere. Per ogni combinazione annotare modello, versione, ruolo, qualità della rete, durata d’ingresso e esito. Durante un soccorso, in ascensore e nel duello finale interrompere prima l’ospite e poi l’host per 5, 15 e 25 secondi. Confermare che entrambi vedano la stessa vita, il medesimo piano, gli stessi oggetti e lo stesso risultato. Verificare anche la scadenza oltre 30 secondi, l’uscita volontaria, la chiusura del processo host e la riconnessione con pausa manuale già attiva.

## Installazione del servizio

Per il collaudo in locale eseguire `HOST=127.0.0.1 python3 -B relay/server.py`. Per Docker usare questi comandi dalla radice.

```sh
docker build -t ultimo-turno-relay:2 relay/
docker run --rm -p 127.0.0.1:8080:8080 ultimo-turno-relay:2
```

1. Conservare il riferimento all’ultima revisione distribuita. Per un progetto ospitato che usa la cartella `relay/`, copiare in quella cartella i tre file `server.py`, `requirements.txt` e `Dockerfile` di questa directory. Mantenere la stessa configurazione dell’endpoint se il dominio è già incluso nell’app.
2. Provare la revisione in un ambiente separato. Avviare una sola istanza, con comando `python3 -B server.py` nella cartella del servizio oppure con il Dockerfile incluso. Il server rispetta `PORT` e `HOST`, con valori predefiniti 8080 e 0.0.0.0. Verificare che `GET /healthz` risponda con 200 e corpo `ok`.
3. Il proxy HTTPS deve inoltrare WebSocket su `/room` mantenendo il percorso e Origin. Mantenere privata la porta del relay. Se il proxy aggiunge correttamente l’ultimo indirizzo del client a X-Forwarded-For, impostare `TRUSTED_PROXY` alla rete del solo proxy. Senza questa configurazione il limite IP può raggruppare più telefoni.
4. Eseguire il collaudo su dispositivi reali. Dopo l’approvazione del titolare programmare l’aggiornamento del servizio prima di promuovere la 2.0. Un riavvio chiude tutte le stanze correnti. Per ripristinare il relay precedente ridistribuire la revisione conservata e avvisare che il rientro è temporaneamente indisponibile.

## Limiti tecnici e dati

- La stanza permette due partecipanti. Il codice di otto cifre resta valido per dieci minuti in attesa dell’ospite. Evitare di condividere pubblicamente il codice. Il primo messaggio deve arrivare entro otto secondi.
- Il relay negozia il rientro dopo i due saluti 2.0. Ciascun telefono riceve una chiave casuale propria, conservata solo in memoria per quella stanza. Il codice d’invito da solo non consente di riprendere il posto. La finestra di 30 secondi parte dal rilevamento della disconnessione e include le conferme dei client. Ritardi di rete e sospensioni del sistema operativo possono ridurre il tempo disponibile.
- Il relay elimina i messaggi in transito durante il rientro. L’host invia uno stato completo o il risultato già calcolato. Il gioco riprende dopo la conferma dell’ospite, rispettando una eventuale pausa manuale. Un’interruzione definitiva del processo host richiede una nuova stanza. Il server non conserva uno storico delle partite.
- Limiti per direzione di 64 messaggi e 4 MiB al secondo, con 131072 byte UTF-8 per messaggio. Il servizio limita l’accesso a 128 connessioni e 16 per IP, con 20 tentativi al minuto per IP. I contatori sono temporanei. Gli indirizzi inattivi vengono eliminati nelle pulizie successive agli accessi o al riavvio.
- Il processo stampa la porta all’avvio. Il servizio di hosting può conservare log tecnici propri. Evitare di registrare ticket, codici o contenuto dei messaggi nel proxy. Riportare nell’informativa la gestione dei dati effettiva del servizio selezionato.
