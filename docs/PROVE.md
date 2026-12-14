# Ultimo Turno 2.0.0 · Stato della beta

La build Android con codice 18 proviene dalla revisione [df170ed8](https://github.com/Deno95/Ultimo-Turno1/commit/df170ed8437d6cdf82f2643c515225a060115609). I pacchetti di collaudo denotati da questo codice usano i medesimi file di gioco. Il client si basa sulla versione [1.8.0, codice 17](https://github.com/Deno95/Ultimo-Turno1/commit/de3a47ee21c618d00338ae7810ac1854ef5ec52c). Il [secondo ciclo](https://github.com/Deno95/Ultimo-Turno1/actions/runs/49397708499) cambia solo le prove e la guida di compilazione.

## Prove ripetibili

Dalla radice del progetto con Python 3.12, Java 17 o superiore e Node 22 o superiore. Per il server usare la dipendenza Python indicata in relay/requirements.txt. La guida Android spiega l’ambiente di compilazione.

```bash
python3 -B tools/check_project.py
node tests/worlds.cjs --all-pairs
node tests/characters.cjs
node tests/direction.cjs
node tests/graphics.cjs
node tests/ui-beta.cjs
node --test tests/profile.test.cjs tests/profile-campaign.test.cjs
python3 -B -m unittest discover -s relay -p test_relay.py
node relay/test_online.cjs
node relay/test_link.cjs --game
node relay/test_link.cjs --game --short-final --from=13 --until=13
```

Per le catture usare Python con Playwright e Chrome. Il comando `python3 tests/play-beta.py` serve il client in locale e produce immagini in `dist/screens`. L’opzione `--coop` aggiunge una simulazione di due telefoni su due schede. Eventuali profili preparati sono limitati al browser di prova.

## Risultati della prima compilazione

- [Compilazione, controlli automatici e anteprime](https://github.com/Deno95/Ultimo-Turno1/actions/runs/49397194950) superati. L’APK di collaudo ha il proprio certificato temporaneo. Il processo di compilazione verifica il pacchetto Android, le risorse e l’allineamento. Bundletool valida il bundle prima della firma privata.
- 358 file di gioco verificati, 141 impronte dell’inventario, 40 moduli applicativi controllati con Node. Test delle origini e dei tipi MIME superati.
- 36 prove di profilo e campagna. Le 13 tappe in singolo e le 13 in coppia usano il motore e le mappe del gioco con azioni programmate e modelli semplificati. Le prove del finale breve verificano gli stati e i conteggi.
- 2.324 percorsi controllati nelle mappe principali. Gli altri test coprono 14 modelli di boss, ambienti, entrata in soggiorno, interazione con la TV, pausa ed epilogo.
- Dieci test Python del servizio stanze e scambi WebSocket reali su rete locale di prova. Disconnessioni e recupero nei due ruoli, compreso l’esito interrotto. Una simulazione con due scene Three.js completa le 13 tappe.
- 150 pressioni simulate nella prova dell’interfaccia. Le frequenze di campionamento hardware vanno verificate con i dispositivi.
- Catture in Chrome con WebGL, profilo basso e viewport logica 960 × 540. I tempi registrati dal renderer software sono inadatti a stimare la fluidità su Android.

## Stato per attività del piano

| Attività | Risultato e controlli aperti |
|---|---|
| A01-A03 | Recuperati client Android e server, compilati con API 36. Verificare in Console il codice più alto caricato e l’associazione con la chiave di caricamento. La prova tramite canale interno richiede accesso del titolare. |
| A04 | Contatori locali in Impostazioni dopo una partita. Richieste sessioni comparative su due o più dispositivi con le vecchie e le nuove build. |
| A05-A06 | Migrazione, profilo recuperabile, registro degli acquisti e trasferimento. Resta la prova reale dell’aggiornamento fra installazioni con firma compatibile. Le due app affiancate hanno archivi separati. |
| A07-A08 | Disponibili inventario, licenze nel progetto e servizio di prova. Controllare account, autorizzazioni per i materiali e disponibilità del server prima del rilascio. |
| B01-B04 | Salotto giocabile, guida facoltativa, nuovo menu e caricamento legato alla scena pronta. Verificare leggibilità, salti di scena e tempi con giocatori nuovi. |
| B05-B07 | Tocchi brevi, comandi configurabili, testi, direzione delle voci e feedback visivo implementati. Restano le prove con pollici, display e utenti reali. |
| B08 | Osservare 10 adulti alla prima partita. Obiettivo di 8 arrivi in giardino senza aiuto e 6 avvii spontanei del livello 2. |
| C01-C06 | Protocollo aggiornato, pausa condivisa, soccorso, riepilogo, progressione e rientro. Il rientro Internet richiede il servizio 2.0. La connessione Wi-Fi locale è separata. |
| C07-C08 | Prove di simulazione e rete locale superate. Richiesti 10 ingressi tra reti esterne, test di chiamata e cambio rete, due coppie per tre livelli consecutivi. |
| D01-D02 | Boss fittizi ai livelli 3, 6 e 9. Scelta A o B nelle impostazioni. A è attiva inizialmente. |
| D03 | Esperimento con 8 singoli e 4 coppie da svolgere. Registrare durata, esito e preferenza prima di fissare la quota definitiva. |
| D04-D08 | Segnaletica, luci, vento, TV, ascensore, tabelloni, segnali di fase e finale. Completamento simulato, percorso umano da osservare. |
| E01-E04 | Eroi distinguibili, prova gratuita di 45 s, conto economico, sottotitoli e priorità al parlato. Misurare tempi di accumulo dei Lek e comprensione con e senza audio. |
| E05-E06 | Bandiera del menu a 30 fps, riduzione dinamica di riflessi e bagliore, misure locali. Richiesta prova di durata di 20 minuti su telefono medio per singolo, ospitante e ospite. |
| E07-E08 | Informativa aggiornata in app e materiali di lavoro per la scheda. Verificare pagina pubblica definitiva, moduli e immagini della candidata sul dispositivo. |
| F01-F02 | Candidata tecnica compilata. Prove ripetibili completate sul codice. Restano l’installazione dal canale interno e le prove fisiche su dispositivi rappresentativi. |
| F03-F05 | Test chiuso secondo requisiti del proprio account, raccolta riscontri, correzioni, nuova verifica e decisione di uscita del titolare. |
| F06-F08 | Pubblicazione, monitoraggio nelle prime 72 ore, interventi correttivi e verifiche a 7 e 30 giorni sono successivi all’approvazione. |

## Rientro online

Il codice server è in [relay](../relay/README.md). Collaudare prima in un ambiente separato. Per la sostituzione del servizio concordare una finestra di manutenzione poiché il riavvio chiude le stanze esistenti. Il client può continuare a giocare con il vecchio servizio creando una nuova stanza dopo una disconnessione. Due telefoni che giocano insieme devono eseguire versioni compatibili.
