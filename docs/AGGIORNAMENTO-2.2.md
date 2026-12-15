# Ultimo Turno Online 2.2.0 · codice 20

La beta Android usa il pacchetto separato it.atelier.ultimoturno.online.beta22. I nomi degli artefatti del workflow ereditato includono ancora 2.1.0. Verificare sempre il manifest. Per portare la partita nella beta esportare il profilo nel menu Impostazioni della versione precedente e importarlo in quella nuova. Conservare il codice in privato. Non importare i nuovi profili in una versione meno recente.

## Personaggi

In Personaggio seleziona un eroe sbloccato e tocca Potenzia. Edo, Salo, Aaron e il personaggio creato hanno tre serie indipendenti di quattro tacche ciascuna. Ogni tacca costa 1.500.000 Lek e vale il 10% del valore base dell'eroe. Al massimo la velocità di ricarica è 1,4 volte quella iniziale, quindi il tempo viene diviso per 1,4. I bonus personali valgono anche in co-op. I potenziamenti permanenti delle armi restano quelli del singolo.

Skanderbeg ha 250 HP. Le tre tecniche da 3.000.000 Lek si acquistano in sequenza. La seconda spada raddoppia i fendenti e il quarto attacco della combo invia due onde. La seconda tecnica rende più ampi e veloci i movimenti e aumenta del 50% il danno per lama sui boss. La terza estende le onde a ogni attacco. Durante il fuoco le onde lasciano fiamme sulle superfici raggiunte. Ogni decima eliminazione valida con la spada in Arcade singolo può avviare l'inquadratura ravvicinata se la Bullet Cam è attiva.

In Armeria → Potenziamenti seleziona M249 SAW. No ricarica costa 50.000.000 Lek. Attivala prima di iniziare. Il primo colpo SAW fuori allenamento consuma la carica. Cambiare arma durante il livello non la annulla. Vale fino a fine livello, sconfitta o uscita. In co-op la SAW è disponibile nei livelli 12 e 13.

## Parlamento

| Livello | Singolo | In due | In tre | In quattro |
|---|---:|---:|---:|---:|
|10|60|72|82|92|
|11|64|77|87|97|
|12|68|82|92|102|
|13 A|72|86|96|106|
|13 B|48|58|68|78|

In singolo il limite è sei avversari ordinari simultanei al Parlamento. In squadra resta sette. Ridotte velocità e forza dei colpi e allungati gli intervalli fra le entrate in singolo. Restano i due boss finali.

## Squadra

Tutti devono usare la 2.2. Scegli la dimensione prima di creare la stanza. In Wi-Fi locale condividi lo stesso IP e codice. Su Internet manda un codice distinto a ogni ospite. La partita parte al completo. Occorre la conferma di tutti per proseguire. Il telefono che ospita simula tutti i combattenti. Usa preferibilmente il dispositivo più veloce con l'upload più stabile.

La connessione Internet riusa il relay con un canale per ospite. Una stanza completa richiede sei connessioni WebSocket sul servizio. La ripresa dipende dal supporto dei ticket sul server. In LAN una disconnessione chiude la stanza. Si riducono le riflessioni in squadre grandi e la frequenza degli aggiornamenti in caso di congestione, mantenendo gli effetti degli impatti.

## Riproduzione delle prove

- node --test tests/*.test.cjs
- node tests/ui-beta.cjs
- node tests/dual-pose.cjs
- node tests/sword-22.cjs
- node tests/squad-lift.cjs
- node tests/coop-squad.cjs 13 4 4000
- node relay/test_link.cjs --game --sword --sword-host
- node relay/test_online.cjs --squad
- python tests/play-beta.py --coop

La campagna automatica usa spostamenti e uccisioni programmati. Il test di rete in memoria misura i dati della simulazione e scarta un aggiornamento su cinque sul quarto client. Sul livello 13 A, 2.000 aggiornamenti in 100 secondi simulati hanno prodotto in media circa 2,2 kB per ospite a ogni invio. L'host invia circa 1,06 Mbit/s complessivi, esclusi protocolli e comandi di ritorno. Il valore non è un limite massimo. Nessuna di queste prove misura gli fps o la latenza su quattro telefoni fisici.

Prima della distribuzione provare con quattro telefoni in Wi-Fi e su reti distinte. Controllare scatti, riscaldamento, ascensore ai piani 2 e 3, due rianimazioni contemporanee, ritorno dalla pausa, riavvio dopo sconfitta e furia con quattro Skanderbeg. Conservare un profilo di prova prima di spendere la carica SAW.
