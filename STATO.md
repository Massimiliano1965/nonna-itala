# Nonna Itala Acchiappaladri

- Il gioco si modifica in **nonna-itala** (versione web) e si copia in bonusfamiglia/nonna/www (con `<script src="cordova.js">` dopo `<body>`), da cui si costruisce l'APK.
- Gioco: `index.html` + `img/`, `audio/`, `fonts/` nella radice. La stessa cartella è la versione web (GitHub Pages) e il contenuto dell'APK.
- 20 livelli in 4 capitoli da 5 (Il Quartiere, La Salita e la Corsa, La Notte e la Città, Trasferta in Giappone), finale all'aeroporto.
- Regole fisse: la nonna corre sempre di spalle a figura intera; nessun minigioco; tutto offline in localStorage (l'unico accesso alla rete è il controllo di `version.json` per l'avviso di aggiornamento).

## APK
- Workflow `.github/workflows/apk.yml`: a ogni push su `main` che tocca il gioco o `app/` costruisce l'APK firmato e lo mette nella Release `apk-nonna`:
  https://github.com/Massimiliano1965/nonna-itala/releases/download/apk-nonna/nonna.apk
- `app/` = progetto Cordova (config.xml, package.json, icone in `res/`). Il workflow copia il gioco in `www/` e aggiunge `cordova.js`.
- versionCode = `VER` in index.html (es. 2026120101): **alzare VER a ogni versione** e scrivere lo stesso numero in `version.json`.
- Firma: la chiave NON sta nella repo (è pubblica). Va nei secret di GitHub Actions: `NONNA_KEYSTORE_B64` (il file nonna.keystore in base64), `NONNA_STORE_PASS`, `NONNA_KEY_PASS` (alias `nonna`). Deve essere sempre la stessa chiave, altrimenti l'app installata non si aggiorna.

## Strumenti (`tools/`, non entrano nell'APK)
- `node tools/balance.js --runs 12` simula i livelli col codice vero (giocatore automatico novice/normal/expert): durata, cuori persi, scippi. `--set 10.goal=48` prova modifiche senza toccare il gioco. Serve `npm i playwright` fuori dal progetto.
- `node tools/assets.js` misura quali immagini usa ogni capitolo (per gli elenchi `ASSETS` in index.html).
- `tools/prepara_voci.py` prepara le registrazioni delle voci dei dialetti (`DIAL` in index.html, cartelle `audio/<sigla>/`). Voci di persone vere solo con consenso scritto.
