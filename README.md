# Fallen Ashes Writer

A personal, Arabic-first writing board for the novel *A Grasp of the Fallen Ashes* (بين الصَّديعِ والغَسَق).

The app builds into **one HTML file** that runs offline in Edge or Chrome.

## Build

```
npm install
npx vite build
```

The app is `dist/index.html`. Open it by double-clicking.

## Web link (password locked)

The web version is built, encrypted with a password (AES-GCM, PBKDF2), and pushed to the `gh-pages` branch:

```
SITE_PASSWORD='...' scripts/deploy.sh
```

Only the encrypted page is published. Without the password it cannot be opened.

## Phases

1. Board, cards, lines, filters, auto-save, backup ✅
2. Character page and timeline ✅
3. Map view ✅
4. Search and Word (DOCX) export

Your story is never stored in this repository. It lives in the save file you choose inside the app.
