# Architecture

Dataverse Storage Estimator is a tool for Power Platform ToolBox (PPTB). It runs as a web app inside a sandboxed PPTB webview and estimates Dataverse **database** storage for tables, columns and records.

## Folder structure

```
.
├── docs/                 Project documentation (this file, methodology for users)
├── calibration/          Local calibration data. Never committed (see its README)
├── icons/                Tool icon (SVG). Created by the PPTB generator
├── src/
│   ├── engine/           Calculation core. Pure TypeScript, no UI, no PPTB
│   ├── config/           Defaults: type sizes, coefficients, prices
│   ├── dataverse/        The only code that talks to PPTB and Dataverse APIs
│   ├── features/         One folder per tab of the tool
│   ├── components/       UI components shared between features
│   ├── i18n/             UI strings (English; other languages later)
│   ├── App.tsx           App shell: header, tabs, footer. Created by the generator
│   └── main.tsx          Entry point. Created by the generator
├── tests/                Unit tests for engine and config
├── package.json          npm + PPTB manifest. Created by the generator
└── README.md             Public README shown in the PPTB marketplace
```

## Layers and dependency rules

```
features  ──►  components
   │
   ├──────►  dataverse  ──►  PPTB host (window.dataverseAPI, window.toolboxAPI)
   │
   └──────►  engine  ──►  config
```

1. `engine` imports only from `config`. It never imports React, PPTB types or anything from `dataverse`, `features` or `components`. Input and output are plain objects.
2. `dataverse` is the only place that touches `window.dataverseAPI` and `window.toolboxAPI`. It converts Dataverse metadata into the plain objects the engine understands.
3. `features` wire the two together: read data through `dataverse`, calculate through `engine`, render with `components`.
4. `components` know nothing about Dataverse or the engine. They receive ready values through props.
5. User-facing text lives in `i18n`, not inside components.

Why: the engine holds the methodology. Keeping it free of UI and PPTB makes it unit-testable, lets us calibrate it against real data, and makes the numbers explainable.

## Features

| Folder | Tab | Scenario |
|---|---|---|
| `features/new-table` | New table | Estimate a table that does not exist yet |
| `features/new-records` | New records | Estimate N new records in an existing table (model / sample / actual size) |
| `features/new-columns` | New columns | Estimate new columns in an existing table |
| `features/forecast` | Forecast | Growth over time, whole-environment mode, cost estimate |
| `features/settings` | Settings | Defaults, coefficients, prices, calibration |

## Data and safety

- The tool is read-only. It reads metadata and record counts, and reads sample records only after explicit consent.
- Nothing leaves the machine. No external endpoints, so no CSP exceptions.
- Settings and calibration are stored locally through the PPTB settings API, per environment.

## Build order

1. `engine` + `config` with unit tests
2. `new-table`, `new-records`, `new-columns`
3. `forecast`
4. Whole-environment mode and cost estimate
