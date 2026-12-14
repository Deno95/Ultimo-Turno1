# Ultimo Turno 2.1.0 per Android

Questa è una versione di collaudo. Prima di pubblicare su Google Play, inserire nell’informativa il titolare e il recapito per la privacy autorizzati alla diffusione. Verificare anche la pagina pubblica e le dichiarazioni sui dati.

Codice proposto 18, Android minimo 10 (API 29), compilazione e target Android 16 (API 36). Prima di caricare una versione su Play Console controllare il codice massimo già usato e l’identità della chiave di caricamento.

| Variante | Pacchetto | Impiego |
|---|---|---|
| `beta` | `it.atelier.ultimoturno.online.beta21` | Test con co-op Internet e Wi-Fi locale, accanto all’app principale |
| `online` | `it.atelier.ultimoturno.online` | Bundle destinato a Play Console |
| `coop` | `it.atelier.ultimoturno.coop` | Wi-Fi locale, Internet se configurato |
| `standard` | `it.atelier.ultimoturno` | Gioco offline |
| `test` | `it.atelier.ultimoturno.assettest` | Test offline |
| `cloud` | `it.atelier.ultimoturno.cloud` | Edizione Cloud offline |

Il sorgente comune è in `native/`. Il gioco WebView si trova in `build_apk/assets/`. L’opzione `--assets` permette di indicare una cartella diversa. Tutti i percorsi dei comandi seguenti partono dalla radice del progetto.

## Compilazione automatica

Il workflow di prova è disponibile in `.github/workflows/android-beta.yml`. I trigger sono un push su un ramo `pro-2.1-*` o un avvio manuale dalla scheda Actions, se disponibile. Il workflow esegue il controllo del progetto, usa JDK 17 e gli strumenti Android 36 e genera due artefatti distinti.

- `Ultimo-Turno-2.1.0-beta` contiene un APK con firma di prova temporanea. Ogni esecuzione crea una chiave diversa. Prima di rimuovere una beta precedente, conservare i progressi mediante la funzione di trasferimento del profilo.
- `Ultimo-Turno-2.1.0-online-unsigned` contiene il bundle da firmare in privato con la chiave di caricamento. La validazione automatica verifica il contenuto del bundle prima della firma.

Entrambe le varianti includono il relay predefinito. In avvio manuale `relay_url` seleziona un servizio alternativo per la sola beta. Per provare il rientro dopo un’interruzione del collegamento, puntare entrambe le beta allo stesso servizio con supporto alla ripresa delle sessioni.

## Compilazione locale

Usare Python 3.11 o successivo, Node.js, JDK 17, Android SDK Platform 36 e Build Tools 36.0.0. Impostare `ANDROID_HOME` sulla radice dell’SDK. Il file `bundletool-all-1.18.3.jar` e la relativa impronta di verifica sono indicati nel workflow. Impostare `BUNDLETOOL_JAR` sul percorso locale del file verificato.

```bash
python3 -B tools/check_project.py
sdk="$ANDROID_HOME/build-tools/36.0.0"
python3 -B build/android.py --variant online \
  --android-jar "$ANDROID_HOME/platforms/android-36/android.jar" \
  --aapt2 "$sdk/aapt2" --d8 "$sdk/d8" --bundletool "$BUNDLETOOL_JAR" \
  --output dist/Ultimo-Turno-2.1.0-online-unsigned.aab
```

Per una beta aggiornabile localmente, conservare la stessa chiave di test. Impostare `BETA_KEYSTORE` e `BETA_PASSWORD_FILE` sui percorsi privati del keystore e del file della password, esterni al progetto.

```bash
sdk="$ANDROID_HOME/build-tools/36.0.0"
python3 -B build/android.py --variant beta \
  --android-jar "$ANDROID_HOME/platforms/android-36/android.jar" \
  --aapt2 "$sdk/aapt2" --d8 "$sdk/d8" --apksigner "$sdk/apksigner" \
  --keystore "$BETA_KEYSTORE" --password-file "$BETA_PASSWORD_FILE" \
  --output dist/Ultimo-Turno-2.1.0-beta.apk
```

## Controlli finali

Prima dell’invio, firmare una copia dell’AAB con la chiave di caricamento associata all’app, mediante `jarsigner` o Android Studio. Verificare la firma e ripetere `bundletool validate` sulla copia firmata. Provare sul canale interno il vero aggiornamento tra installazioni con firma compatibile.

Sul dispositivo verificare il gesto Indietro, il ritorno dal background, i margini con ritaglio dello schermo, la rotazione su tablet e il passaggio a un’altra rete. Annotare modello, Android, WebView e versione dell’app.

[Preparare un App Bundle con bundletool](https://developer.android.com/build/building-cmdline) · [Firma Android](https://developer.android.com/studio/publish/app-signing) · [Gesto Indietro](https://developer.android.com/guide/navigation/custom-back/predictive-back-gesture)
