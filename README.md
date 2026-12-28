# clockjs
Progressive Web App in stile Material 3, senza dipendenze né build.

## Funzioni

- **Orologio** digitale o analogico, formato 12/24 ore, secondi e data opzionali
- **Ora nel mondo** con capitali e principali città (ricerca per nome o fuso orario), ordinate per differenza di orario; un orologio con freccia in avanti accanto all'offset indica l'ora legale
- **Cronometro** con giri (migliore e peggiore evidenziati)
- **Timer** con durate rapide, avviso sonoro e notifiche
- Cronometro e timer in uso sempre in vista: icona evidenziata e tempo nella barra di navigazione, tempo nel titolo della finestra, badge sull'icona dell'app installata (dove supportato) e, su Android con le notifiche attive, notifica silenziosa quando l'app è in secondo piano
- **Countdown** a date specifiche (giorni rimanenti o passati, oppure alla prossima ricorrenza annuale, con i giorni passati dall'anniversario), con descrizione e una data in evidenza; le voci si possono modificare e, quelle non in evidenza, riordinare
- Tema chiaro, scuro o di sistema, sei colori, schermo intero, schermo sempre acceso (anche dall'icona a lampadina in alto a destra)
- Installabile e utilizzabile offline

Sugli schermi touch uno swipe verso sinistra o destra passa alla sezione successiva o precedente.

Il tasto indietro (di sistema o del browser) riporta all'orologio e, da lì, esce dall'applicazione.

Scorciatoie: `1`–`6` sezioni, `F` schermo intero, `Spazio` avvia/pausa, `L` giro, `R` azzera.

## Uso

I moduli ES e il service worker richiedono HTTP (`localhost`) o HTTPS: l'apertura diretta del file non è supportata.

```sh
npm start   # http://localhost:8080 (richiede Python 3)
npm test    # test della logica (richiede Node.js 20+)
```

Per la pubblicazione basta un qualsiasi hosting statico HTTPS, ad esempio GitHub Pages.

A ogni modifica dei file pubblicati, incrementare `VERSION` in `sw.js`; i nuovi file vanno aggiunti ad `ASSETS`.
Il pannello Informazioni nelle Opzioni legge `js/core/appInfo.js`: aggiornare `build` (uguale al numero di `VERSION`) e, se cambia, `version` (uguale a `package.json`).

## Struttura

```
index.html, manifest.webmanifest, sw.js   shell e PWA
css/            token di design e componenti
fonts/          font del display a segmenti
js/core/        logica pura (testata) e persistenza
js/services/    cronometro, timer, audio, notifiche, stato di sistema, wake lock, installazione
js/views/       una vista per sezione
js/ui/          helper DOM, icone, snackbar
tests/          test con node:test
```

## Crediti

Le cifre dei tempi (orologio digitale, ora nel mondo, cronometro, timer, countdown) usano il font a 7 segmenti [DSEG](https://github.com/keshikan/DSEG) di keshikan, licenza SIL OFL 1.1 (`fonts/DSEG-LICENSE.txt`).

## Limiti

Il timer avvisa solo finché l'app è aperta (anche in secondo piano); il sistema operativo può sospenderla.
