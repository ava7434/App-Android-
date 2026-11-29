# Carte di Famiglia

App per avere **tutte le carte fedeltà della famiglia sul telefono**, su Android e iPhone.

- **Veloce**: si apre subito e funziona anche senza internet (in negozio, in cantina, in garage…).
- **Niente cloud, niente account**: le carte restano sul telefono.
- **Condivisione in famiglia**: con un link (WhatsApp, Messaggi), con un QR da inquadrare o con un file di backup.
- **Scansione**: aggiungi una carta inquadrando il codice a barre o da una foto.
- **Loghi automatici**: il logo del negozio si cerca da solo dal nome (es. Esselunga → esselunga.it). I loghi arrivano da logo.dev (e, se manca, dalle icone di Google): viene inviato solo il nome del sito, mai il numero della carta. In alternativa puoi scegliere un'immagine o la foto della carta.
- Filtro per persona (Mamma, Papà, …), ricerca e carte più usate in cima.
- Lo schermo resta acceso mentre mostri la carta alla cassa.

È una *web app installabile* (PWA): un solo codice per Android e iPhone, senza passare dagli store.

## Installazione sul telefono

Una volta pubblicata (vedi sotto), apri l'indirizzo dell'app:

- **Android (Chrome)**: menu ⋮ → *Installa app* (oppure *Aggiungi a schermata Home*).
- **iPhone (Safari)**: tasto Condividi → *Aggiungi alla schermata Home*.

Da quel momento l'icona **Carte** si apre come un'app normale, anche offline.

## Avere le stesse carte su tutti i telefoni

Pulsante **Famiglia** (icona in alto a destra):

| Come | Quando |
|---|---|
| **Invia tutte le carte** | Manda un link via WhatsApp/Messaggi. Chi lo apre vede l'elenco e tocca *Aggiungi*. |
| **Invia con i loghi (file)** | Come il link, ma include i loghi. Chi lo riceve lo apre da *Famiglia → Apri file ricevuto*. |
| **Mostra QR / Inquadra QR** | Siete vicini: un telefono mostra il QR, l'altro lo inquadra dall'app. Il modo più rapido. |
| **Incolla il link ricevuto** | Su iPhone, per mettere le carte nell'app installata (vedi nota). |
| **Salva / Apri file di backup** | Copia di sicurezza o cambio telefono. |

Le carte ricevute si **uniscono** alle tue: le nuove vengono aggiunte, quelle modificate si aggiornano (vince la versione più recente), quelle eliminate da un familiare vengono eliminate anche da te, e le carte con lo stesso numero non vengono duplicate.

Le carte viaggiano tutte dentro il link (dopo il simbolo `#`), che non viene mai inviato al server: nessuno vede i vostri dati.

> **Nota iPhone**: le app installate dalla schermata Home hanno un archivio separato da Safari. Se apri un link di carte da WhatsApp si apre Safari: tocca *Copia il link*, poi nell'app scegli *Famiglia → Incolla il link ricevuto*. In alternativa usa *Inquadra QR* direttamente dall'app.

## Pubblicazione (gratis con GitHub Pages)

L'app è fatta solo di file statici (HTML, CSS, JS): non serve nessun server.

1. Unisci questo branch in `main`.
2. Su GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Ad ogni push su `main` il workflow `.github/workflows/pages.yml` pubblica l'app su
   `https://<utente>.github.io/<nome-repo>/`.

Serve HTTPS (GitHub Pages lo dà già) per fotocamera, installazione e funzionamento offline.

### Provarla sul computer

```bash
python3 -m http.server 8000
# apri http://localhost:8000
```

## Struttura

```
index.html            interfaccia
styles.css            stile (chiaro/scuro automatico)
app.js                logica: archivio, codici, scanner, condivisione
sw.js                 service worker per l'uso offline
manifest.webmanifest  dati per l'installazione
vendor/               librerie incluse (nessun CDN, funziona offline)
  JsBarcode           disegno codici a barre (MIT)
  qrcode-generator    disegno codici QR (MIT)
  @zxing/library      lettura codici su iPhone (Apache-2.0)
icons/                icone dell'app
```

Su Android la lettura usa il lettore di codici integrato nel telefono (più veloce); su iPhone usa ZXing, caricato solo quando serve.

### Formati supportati

EAN-13, EAN-8, UPC-A, Code 128, Code 39, ITF, Codabar, QR, oppure solo numero.
Codici più rari (PDF417, Aztec, DataMatrix) vengono letti ma mostrati come Code 128: se alla cassa non funzionano, si può dettare il numero.

### Aggiornare l'app

Dopo una modifica, cambia `CACHE` in `sw.js` (es. `carte-v2`): i telefoni scaricano la nuova versione alla successiva apertura.
