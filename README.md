# Dataverse Storage Estimator

A tool for [Power Platform ToolBox](https://www.powerplatformtoolbox.com) that estimates how much Dataverse **database** storage a change will take, before you make it:

- a table that does not exist yet;
- more records in a table you already have;
- new columns in a table you already have.

For new columns it also shows what the extra storage costs per month and per year.

This is version 0.1, an early release. See [Limitations](#limitations) before you rely on a figure.

## Screenshots

A planned table: columns on the left, the estimate and how each column type is stored on the right.

![New table tab: a list of planned columns and the minimum, expected and maximum estimate](https://raw.githubusercontent.com/shehurin/dataverse-storage-estimator/master/docs/screenshots/new-table.png)

More records in an existing table: the model, a sample of real records and the actual table size side by side.

![New records tab: estimates by model, by sample and by actual size for the contact table](https://raw.githubusercontent.com/shehurin/dataverse-storage-estimator/master/docs/screenshots/new-records.png)

A new column in an existing table: growth right away, at the ceiling and with backfill, followed by the cost.

![New columns tab: adding a lookup column to the contact table and the resulting growth](https://raw.githubusercontent.com/shehurin/dataverse-storage-estimator/master/docs/screenshots/new-columns.png)

## What it does

### New table

Describe the columns of a planned table (type, and for text the maximum length) and the number of records. The tool returns three figures: minimum, expected and maximum, with a breakdown of one record into row overhead, system columns, your columns and indexes.

### New records

Pick an existing table and enter how many records will be added. The tool shows up to three estimates side by side:

| Estimate | Based on | When to use it |
|---|---|---|
| By model | Column metadata and default fill rates | Always available; the roughest of the three |
| By sample | Metadata plus up to 1,000 real records, read to measure how full the columns are | When you cannot see table sizes in the admin center |
| By actual size | The table size you copy from the Power Platform admin center, divided by the record count | The most accurate; needs access to the admin center |

### New columns

Pick an existing table and list the columns you plan to add. The tool shows how much the existing records will grow:

- **Immediately** — right after the columns are created;
- **Ceiling** — once every record has been rewritten, with the new columns still empty;
- **With backfill** — the ceiling plus the values you write into a share of the existing records.

Optionally it adds the records that will be created later, and prices the total: capacity add-on, pay-as-you-go, or the number of Power Apps Premium licences whose included capacity would cover it.

Every result comes with a plain-language explanation of where the bytes come from, for example why an empty lookup column costs as much as a filled one, or why a new Yes/No column can cost nothing.

## How the estimate works

Microsoft does not publish the formula behind the table sizes shown in the admin center. Dataverse runs on Azure SQL, so the tool models a record the way SQL Server stores a row:

- fixed-size columns (numbers, dates, choices, lookups) take their full size in every record, with or without a value;
- text takes 2 bytes per character actually stored, and nothing when empty;
- lookup, customer, owner and status columns, and the primary name, are counted as indexed;
- a page fill factor of 1.1 is applied on top.

For text, the model has to assume how many columns are filled and how long the values are. Those assumptions are the main source of error, which is why the sample and actual-size estimates exist.

## Accuracy

The model was checked against the table sizes reported by the admin center for ten tables of one production environment, the largest with 24 million records.

- **By model**: in the last check, on six tables, the actual size was between 0.5 and 1.2 times the expected estimate. Treat a model estimate as correct to within a factor of two.
- **By sample**: for three custom tables the estimate was within 4 % of the actual size. For one wide custom table the actual size was 17 % higher, and for the `contact` and `account` tables about 40 % higher.
- **By actual size** is a measurement, not a model.

One environment is a small basis. Results in yours may differ.

## Limitations

- Database storage only. Audit (log) storage, file storage (file and image columns, attachments) and the Dataverse Search index are not estimated.
- Activity tables (`email`, `task`, `phonecall`, `appointment` and others) keep their data in several database tables, and the admin center reports each separately. The tool warns when you pick one.
- Some system tables, such as `principalobjectaccess`, carry indexes that metadata does not describe. For that table the model was about eight times too low. The tool warns when you pick one.
- Large, heavily used tables can have more indexes than the model counts, so their real size can be noticeably higher than the model or sample estimate.
- "Immediately" in the New columns tab follows from how SQL Server adds a column and builds an index. It has not been measured on Dataverse.
- Prices are US list prices as of December 2026 and cannot be changed in the tool yet. Your agreement and region may differ. The cost block is not licensing advice.
- The record count of tables with more than 50,000 records comes from Dataverse statistics, which can be up to 24 hours old. You can correct the number by hand.

## What the tool reads, and what it does not do

The tool is read-only. It never creates, changes or deletes anything in your environment.

It reads:

- the list of tables and the column metadata of the table you pick;
- the record count of that table;
- only when you press **Analyze sample** and confirm: up to 1,000 records of that table, to count how often each column has a value and how long the text is. The values are counted and dropped; they are not stored, shown or sent anywhere.

Nothing leaves your machine. The tool makes no requests other than to your Dataverse environment through Power Platform ToolBox, and it collects no telemetry.

## Requirements

- Power Platform ToolBox. Developed and tested with version 1.2.9.
- A connection to a Dataverse environment.
- Read access to the tables you want to estimate.

## Feedback

Report problems and ideas in [GitHub issues](https://github.com/shehurin/dataverse-storage-estimator/issues). A comparison of the tool's estimate with the size your admin center reports is especially useful.

## AI Assistance

The tests and documentation were written with an AI coding assistant (Anthropic Claude), working to the author's requirements and under the author's review.

## License

[MIT](https://github.com/shehurin/dataverse-storage-estimator/blob/master/LICENSE)
