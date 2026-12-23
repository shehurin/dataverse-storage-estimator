import { useEffect, useMemo, useRef, useState } from 'react';
import { ColumnGrid } from '../../components/ColumnGrid';
import type { ColumnRow } from '../../components/ColumnGrid';
import { Combobox } from '../../components/Combobox';
import { TypeNotes, typeNoteLines } from '../../components/TypeNotes';
import { CostEstimate, costLines } from '../../components/CostEstimate';
import { COLUMN_TYPES } from '../../config';
import { copyToClipboard } from '../../dataverse/host';
import { useTablePicker } from '../../dataverse/useTablePicker';
import { estimateNewColumns, formatBytes } from '../../engine';
import type { ColumnInput } from '../../engine';
import { en } from '../../i18n/en';

function parseNumber(text: string): number | undefined {
    if (text.trim() === '') return undefined;
    const value = Number(text);
    return Number.isFinite(value) && value >= 0 ? value : undefined;
}

function toColumnInput(row: ColumnRow, index: number): ColumnInput {
    const lengthPct = parseNumber(row.lengthPct);
    const fillPct = parseNumber(row.fillPct);
    return {
        name: row.name || en.columns.defaultName(index + 1),
        type: row.type,
        maxLength: parseNumber(row.maxLength),
        lengthRate: lengthPct === undefined ? undefined : lengthPct / 100,
        fillRate: fillPct === undefined ? undefined : fillPct / 100,
    };
}

const t = en.newColumns;
const r = en.result;

export function NewColumnsTab() {
    const { tables, options, text, setText, selected, table } = useTablePicker();
    const nextId = useRef(1);
    const [rows, setRows] = useState<ColumnRow[]>([]);
    const [assumeMaximum, setAssumeMaximum] = useState(false);
    const [recordsNow, setRecordsNow] = useState('');
    const [backfill, setBackfill] = useState('0');
    const [withAdditional, setWithAdditional] = useState(false);
    const [additional, setAdditional] = useState('100000');
    const [copied, setCopied] = useState(false);

    // A newly selected table brings its own record count.
    useEffect(() => {
        setRecordsNow(table.status === 'ready' && table.data.recordCount ? String(table.data.recordCount.count) : '');
    }, [table]);

    const createRow = (template?: ColumnRow): ColumnRow => {
        const id = nextId.current++;
        if (template) return { ...template, id };
        return { id, name: '', type: 'wholeNumber', maxLength: '', lengthPct: '', fillPct: '' };
    };

    const existingColumns = table.status === 'ready' ? table.data.mapped.columns : null;
    const existingTextColumns = existingColumns?.filter((column) => column.storage === 'variable').length ?? 1;
    const backfillRate = Math.min(100, parseNumber(backfill) ?? 0) / 100;
    const additionalRecords = withAdditional ? Math.floor(parseNumber(additional) ?? 0) : 0;

    const estimate = useMemo(() => {
        if (!existingColumns || rows.length === 0) return null;
        return estimateNewColumns({
            existingColumns,
            newColumns: rows.map(toColumnInput),
            existingRecords: Math.floor(parseNumber(recordsNow) ?? 0),
            backfillRate,
            additionalRecords,
            level: assumeMaximum ? 'maximum' : 'expected',
        });
    }, [existingColumns, rows, recordsNow, backfillRate, additionalRecords, assumeMaximum]);

    const additionalEstimate = estimate?.additional ? (assumeMaximum ? estimate.additional.maximum : estimate.additional.expected) : null;
    const hasLookup = rows.some((row) => COLUMN_TYPES[row.type].indexed);
    const hasText = rows.some((row) => COLUMN_TYPES[row.type].storage === 'variable');
    // Yes/No columns share bytes, so adding one often costs nothing. Say so, or a zero looks like a mistake.
    const existingYesNo = existingColumns?.filter((column) => column.storage === 'bit').length ?? 0;
    const addedYesNo = rows.filter((row) => COLUMN_TYPES[row.type].storage === 'bit').length;
    const yesNoBytes = Math.ceil((existingYesNo + addedYesNo) / 8) - Math.ceil(existingYesNo / 8);
    const types = rows.map((row) => row.type);
    // Where the table is known, the general explanation is replaced by one with its own numbers.
    const typeOverrides = {
        boolean:
            yesNoBytes === 0 ? t.yesNoFits(existingYesNo, addedYesNo) : t.yesNoGrows(existingYesNo, addedYesNo, yesNoBytes),
    };
    const backfillLabel = t.withBackfill(String(Math.round(backfillRate * 100)));
    const total = estimate ? estimate.withBackfill.totalBytes + (additionalEstimate?.totalBytes ?? 0) : 0;
    const showTotal = additionalEstimate !== null;

    const copy = async () => {
        if (!estimate || !selected) return;
        const records = estimate.existingRecords.toLocaleString('en-US');
        const line = (label: string, growth: { totalBytes: number; bytesPerRecord: number }) =>
            `  ${label}: ${formatBytes(growth.totalBytes)} (${t.addedPerRecord(formatBytes(growth.bytesPerRecord))})`;
        const b = estimate.breakdown;
        const lines = [
            `${selected.displayName} (${selected.logicalName})`,
            ...rows.map((row, index) => `  + ${row.name || en.columns.defaultName(index + 1)}: ${COLUMN_TYPES[row.type].label}`),
            '',
            ...(estimate
                ? [
                      t.existingHeading(records),
                      line(t.immediately, estimate.immediately),
                      line(t.ceiling, estimate.ceiling),
                      line(backfillLabel, estimate.withBackfill),
                      `  ${t.breakdownTitle}: ${t.fixedColumns} ${b.fixedBytes.toFixed(1)} B, ${t.nullBitmap} ${b.nullBitmapBytes.toFixed(1)} B, ${r.indexes} ${b.indexBytes.toFixed(1)} B, ${t.textValues} ${b.textBytes.toFixed(1)} B, ${r.pageFill} x ${b.pageFillFactor}`,
                      '',
                  ]
                : []),
            ...(additionalEstimate
                ? [
                      t.additionalHeading(additionalRecords.toLocaleString('en-US')),
                      `  ${formatBytes(additionalEstimate.totalBytes)} (${r.perRecord(formatBytes(additionalEstimate.bytesPerRecord))})`,
                      '',
                  ]
                : []),
            ...(showTotal ? [`${t.total}: ${formatBytes(total)}`, ''] : []),
            ...costLines(total),
            '',
            en.explanation.newColumns,
            ...(hasLookup ? [t.lookupNote] : []),
            '',
            `${en.typeNotes.title}:`,
            ...typeNoteLines(types, typeOverrides).map((note) => `  - ${note}`),
            '',
            en.footer,
        ];
        if (await copyToClipboard(lines.join('\n'))) {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        }
    };

    return (
        <div className="workspace">
            <section className="pane" aria-label={en.tabs.newColumns}>
                <div className="fields">
                    <label>
                        <span>{en.records.table}</span>
                        <Combobox
                            options={options}
                            text={text}
                            onTextChange={setText}
                            placeholder={tables.status === 'loading' ? en.records.loadingTables : en.records.tablePlaceholder}
                            disabled={tables.status !== 'ready'}
                            moreHint={en.records.moreTables}
                            emptyHint={en.records.noTables}
                        />
                    </label>
                    <label>
                        <span>{t.recordsNow}</span>
                        <input type="number" min={0} step={1} value={recordsNow} onChange={(e) => setRecordsNow(e.target.value)} />
                    </label>
                </div>

                {tables.status === 'error' && <p className="warning">{en.records.tablesError}</p>}
                {table.status === 'loading' && <p className="muted">{en.records.loadingTable}</p>}
                {table.status === 'error' && <p className="warning">{en.records.tableError}</p>}
                {table.status === 'ready' && selected?.caution === 'activity' && <p className="warning">{en.records.cautionActivity}</p>}
                {table.status === 'ready' && selected?.caution === 'internal' && <p className="warning">{en.records.cautionInternal}</p>}

                <label className="check">
                    <input type="checkbox" checked={assumeMaximum} onChange={(e) => setAssumeMaximum(e.target.checked)} />
                    <span>
                        {en.form.assumeMaximum}
                        <small>{en.form.assumeMaximumHint}</small>
                    </span>
                </label>

                <ColumnGrid
                    rows={rows}
                    assumeMaximum={assumeMaximum}
                    onChange={setRows}
                    createRow={createRow}
                    otherTextColumns={existingTextColumns}
                    showFill={withAdditional}
                />
                {withAdditional && !assumeMaximum && hasText && <p className="muted small">{t.fillNote}</p>}

                <div className="options">
                    <label className="option-field option-field-top">
                        <span>{t.backfill}</span>
                        <input type="number" min={0} max={100} step={1} value={backfill} onChange={(e) => setBackfill(e.target.value)} />
                        <small>{t.backfillHint}</small>
                    </label>

                    <label className="check">
                        <input type="checkbox" checked={withAdditional} onChange={(e) => setWithAdditional(e.target.checked)} />
                        <span>
                            {t.additional}
                            <small>{t.additionalHint}</small>
                        </span>
                    </label>
                    {withAdditional && (
                        <label className="option-field">
                            <span>{t.additional}</span>
                            <input type="number" min={0} step={1} value={additional} onChange={(e) => setAdditional(e.target.value)} />
                        </label>
                    )}
                </div>
            </section>

            <section className="pane" aria-label={r.howCalculated}>
                {!existingColumns ? (
                    <p className="muted">{en.records.selectTable}</p>
                ) : !estimate ? (
                    <p className="muted">{t.addColumns}</p>
                ) : (
                    <div className="result" aria-live="polite" aria-atomic="true">
                        {
                            <>
                                <div className="section-title">{t.existingHeading(estimate.existingRecords.toLocaleString('en-US'))}</div>
                                <div className="cards">
                                    {(
                                        [
                                            [t.immediately, estimate.immediately, false],
                                            [t.ceiling, estimate.ceiling, true],
                                            [backfillLabel, estimate.withBackfill, false],
                                        ] as const
                                    ).map(([label, growth, main]) => (
                                        <div key={label} className={main ? 'card card-main' : 'card'}>
                                            <div className="card-label">{label}</div>
                                            {/* Zero is an approximation: a little metadata is written, but no record changes. */}
                                            <div className="card-value">
                                                {label === t.immediately && growth.totalBytes === 0
                                                    ? t.almostNothing
                                                    : formatBytes(growth.totalBytes)}
                                            </div>
                                            <div className="card-sub">
                                                {label === t.immediately && growth.totalBytes === 0
                                                    ? t.almostNothingHint
                                                    : t.addedPerRecord(formatBytes(growth.bytesPerRecord))}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <p className="explanation">{en.explanation.newColumns}</p>
                                {hasLookup && <p className="explanation">{t.lookupNote}</p>}
                                <TypeNotes types={types} overrides={typeOverrides} />
                                {hasText && backfillRate === 0 && <p className="warning">{t.textNeedsBackfill}</p>}
                            </>
                        }

                        {additionalEstimate && (
                            <>
                                <div className="section-title spaced">
                                    {t.additionalHeading(additionalRecords.toLocaleString('en-US'))}
                                </div>
                                <div className="cards">
                                    <div className="card">
                                        <div className="card-label">{assumeMaximum ? r.maximum : r.expected}</div>
                                        <div className="card-value">{formatBytes(additionalEstimate.totalBytes)}</div>
                                        <div className="card-sub">{r.perRecord(formatBytes(additionalEstimate.bytesPerRecord))}</div>
                                    </div>
                                    {showTotal && (
                                        <div className="card card-main">
                                            <div className="card-label">{t.total}</div>
                                            <div className="card-value">{formatBytes(total)}</div>
                                            <div className="card-sub">{t.totalHint}</div>
                                        </div>
                                    )}
                                </div>
                            </>
                        )}

                        <CostEstimate bytes={total} />

                        {
                            <details>
                                <summary>{r.howCalculated}</summary>
                                <table className="breakdown">
                                    <caption>{t.breakdownTitle}</caption>
                                    <tbody>
                                        <tr>
                                            <td>{t.fixedColumns}</td>
                                            <td className="num">{estimate.breakdown.fixedBytes.toFixed(1)} B</td>
                                        </tr>
                                        <tr>
                                            <td>{t.nullBitmap}</td>
                                            <td className="num">{estimate.breakdown.nullBitmapBytes.toFixed(1)} B</td>
                                        </tr>
                                        <tr>
                                            <td>{r.indexes}</td>
                                            <td className="num">{estimate.breakdown.indexBytes.toFixed(1)} B</td>
                                        </tr>
                                        <tr>
                                            <td>{t.textValues}</td>
                                            <td className="num">{estimate.breakdown.textBytes.toFixed(1)} B</td>
                                        </tr>
                                        <tr>
                                            <td>{r.pageFill}</td>
                                            <td className="num">× {estimate.breakdown.pageFillFactor}</td>
                                        </tr>
                                        <tr className="subtotal">
                                            <td>{backfillLabel}</td>
                                            <td className="num">{estimate.withBackfill.bytesPerRecord.toFixed(1)} B</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </details>
                        }

                        <button type="button" className="btn" onClick={() => void copy()}>
                            {copied ? r.copied : r.copy}
                        </button>
                    </div>
                )}
            </section>
        </div>
    );
}
