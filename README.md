![Pocket Ledger: offline expenses with on-device receipt OCR](assets/cover.jpg)

# UK Pocket Ledger

A mobile-friendly GBP expense tracker with a Chinese interface, local receipt OCR, offline support, and import/export. A personal software project by Peixuan Yang, developed with AI-assisted tooling.

[中文说明](README.zh-CN.md) · [Architecture](docs/architecture.md) · [Synthetic CSV](examples/synthetic-expenses.csv)

## Features

- Expenses, refunds, categories, monthly budgets, editing and undo.
- Integer-pence arithmetic and explicit UK/US date interpretation.
- CSV preview, column mapping, validation and optional duplicate detection.
- JSON backup and restore that preserves distinct purchases with identical amounts.
- On-device English receipt recognition using Tesseract.js, followed by human confirmation.
- Service-worker caching and a web app manifest for mobile installation.

## Run locally

From this repository, with Python 3 and a modern browser:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory dist
```

Open http://127.0.0.1:4173. No build step is required. With Node.js 22 or later:

```sh
node --test tests/core.test.mjs
```

The 12 core tests cover currency parsing, dates, CSV quoting, import validation, duplicate handling, backup restore, receipt parsing and storage errors. They do not establish OCR accuracy or cross-browser compatibility. They passed during preparation of this release on 22 September 2026.

## Try the demo

Import `examples/synthetic-expenses.csv`, select positive amounts as expenses, and map columns if needed. All three rows are invented examples. No personal financial records or receipt images are included.

## Data and limitations

Records remain in this browser's local storage. Different browsers, devices and origins do not sync; export backups before clearing site data. Local storage is not encrypted storage. OCR runs on the device; the initial recognition-resource download may need a network connection. Poor images, discounts and complex receipt layouts require manual checking. Only GBP is supported; no currency conversion is performed.

## Repository structure

`dist/` contains the application source and deployable static assets (not a generated build). `tests/` contains the core tests. `examples/` contains synthetic demo data. No account registration or server-side database is needed.

Third-party components retain their license notices in [dist/THIRD-PARTY-NOTICES.txt](dist/THIRD-PARTY-NOTICES.txt) and `dist/vendor/`. No additional license grant is made for the original application code in this release.
