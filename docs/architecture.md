# Architecture

```mermaid
flowchart LR
  Input[Manual entry / CSV / JSON] --> Validate[core.mjs validation]
  Receipt[Receipt image] --> OCR[ocr.mjs / Tesseract.js]
  OCR --> Review[User reviews proposed entries]
  Review --> Validate
  Validate --> UI[app.mjs]
  UI --> Storage[Browser local storage]
  Storage --> Export[CSV / JSON export]
```

`core.mjs` handles parsing, integer-pence amounts, dates, duplicate detection, backup validation and storage helpers. `app.mjs` connects the UI to these operations. `ocr.mjs` handles recognition. `sw.js` caches the static application shell; it is not a synchronization service.

Useful engineering trade-offs include avoiding floating-point money, explicitly distinguishing refunds from expenses, rejecting invalid dates rather than rolling them over, and keeping OCR results provisional until the user confirms them. Backup identity preserves separate same-day purchases instead of collapsing all identical rows.
