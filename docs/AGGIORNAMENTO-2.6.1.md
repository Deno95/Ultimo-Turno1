# Ultimo Turno 2.6.1 Beta · Co-op Internet

## Prova sui telefoni

Installa la beta 2.6.1 su tutta la squadra. Si affianca alla 2.6.0 e mantiene separato il profilo. Nella versione precedente usa **Impostazioni → Salvataggi · Trasferisci profilo → Copia profilo**. In quella nuova incolla il codice nello stesso pannello, seleziona **Verifica codice** e poi **Ripristina e riavvia**. Il ripristino sostituisce il profilo nella nuova app.

Crea una partita Internet e inserisci i codici sui dispositivi invitati. Per una verifica sul campo, gioca per almeno dieci minuti con due telefoni su reti diverse, proseguendo oltre il primo checkpoint. Ripeti scambiando chi crea la stanza. Se compare il conto alla rovescia di riconnessione, lascia il gioco aperto su tutti i telefoni.

### Come leggere la pausa condivisa

| Voce | Significato |
| --- | --- |
| Risposta | Tempo medio recente di andata e ritorno delle conferme di gioco, in millisecondi. Per chi ospita viene mostrato il valore più alto tra i collegamenti. |
| Rientro via server | Il server ha riservato il posto con un identificativo temporaneo. |
| Riserva pronta | I due dispositivi hanno preparato un canale alternativo sul servizio precedente. |
| Riserva 1/3 | Uno dei tre collegamenti ha già una riserva pronta. Le altre sono in preparazione o non disponibili. |
| Riconnessioni | Collegamenti ripristinati dall’inizio della sessione. Un’interruzione dell’host può riguardare più collegamenti. |

Se una stanza si chiude, annota il testo esatto sui due dispositivi, il tempo trascorso, la schermata in cui è successo e il tipo di rete. Una foto della pausa può distinguere i due metodi di recupero. Tieni privati il codice d’invito e quello del profilo.

## Cosa cambia nel gioco

La 2.6.0 poteva chiudere la stanza dopo due secondi di coda in uscita o dopo venti secondi senza dati di gioco, anche con messaggi di presenza regolari. Questi casi sono stati riprodotti in laboratorio. Non esiste un limite generale di uno o due minuti alla durata di una partita.

- Se gli aggiornamenti recenti smettono di arrivare, il gioco scarta i campioni superati e limita quelli in transito. Le conferme cumulative coprono gruppi di quattro aggiornamenti, con un massimo di sedici in attesa per collegamento.
- Dopo tre secondi di invio bloccato o alla scadenza del controllo di attività, la modalità Internet tenta il rientro. Il tempo disponibile è di 30 secondi dall’avvio del recupero. La squadra attende e l’host reinvia lo stato completo prima di riprendere.
- Se il servizio supporta il rientro, il gioco usa il posto riservato dal server. Con il servizio precedente ogni coppia prepara due collegamenti in attesa. Il vecchio servizio richiede che almeno una riserva della coppia sopravviva. La creazione delle nuove riserve nelle squadre da tre e quattro viene ritardata per dare precedenza ai rientri.
- L’uscita volontaria continua a chiudere la partita. Una chiusura del processo sul telefono, un riavvio del server o un’interruzione prolungata possono richiedere una nuova stanza. Il protocollo Wi-Fi locale è invariato.

## Verifiche ripetibili

Eseguire dalla radice con Node 22 o successivo e Python 3.12 con le dipendenze di relay/requirements.txt. I test usano dati simulati e connessioni WebSocket locali.

```sh
python3 -B -m unittest discover -s relay -p test_relay.py
node tests/coop-watchdog.cjs
node tests/coop-soak.cjs 1 2 180
node tests/coop-soak.cjs 5 3 180
node tests/coop-soak.cjs 13 4 200
node relay/test_online.cjs
node relay/test_online.cjs --squad
node relay/test_link.cjs --game
node relay/test_legacy.cjs
node relay/test_legacy.cjs --outages
node relay/test_legacy.cjs --soak
```

Per ripetere la verifica contro il sorgente storico del server, imposta UT_LEGACY_SERVER sul percorso della copia locale di quel server. Il test avvia il processo su loopback. La prova lunga interrompe le connessioni di un ospite al secondo 65 e quelle dell’host al secondo 123, con quattro partecipanti. Queste prove misurano il recupero dei collegamenti e non predicono la latenza su una rete cellulare.

## Parte server

Il sorgente del ramo di prova contiene anche la versione aggiornata del server. I collegamenti hanno un limite medio di 64 messaggi e 4 MiB al secondo e possono assorbire picchi fino a 128 messaggi e 6 MiB. Le verifiche WebSocket avvengono ogni 8 secondi con una tolleranza di 18 secondi per la risposta. Il limite di un singolo messaggio resta di 128 KiB.

L’APK funziona con entrambe le versioni del servizio. Per attivare i miglioramenti specifici del server serve un rilascio separato della cartella relay. Prima del rilascio verificare il ramo effettivamente collegato e pianificare una finestra senza partite attive. Le stanze risiedono nella memoria di un singolo processo. Dopo il rilascio controllare la disponibilità di /healthz, avviare una partita di prova da due reti diverse e verificare la dicitura **Rientro via server** in pausa.
