# engine

Calculation core: row size, table size, impact of new columns, forecast, cost.

Rules:
- Pure TypeScript. No React, no PPTB, no network, no storage.
- Imports only from `../config`.
- Every public function takes and returns plain objects and is covered by tests in `/tests`.
- Every result carries its breakdown (what the number is made of), so the UI can explain it.
