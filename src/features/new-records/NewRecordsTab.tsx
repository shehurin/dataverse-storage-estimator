import { useEffect, useMemo, useRef, useState } from 'react';
import { Combobox } from '../../components/Combobox';
import { Breakdown } from '../../components/EstimateResult';
import { InfoTip } from '../../components/InfoTip';
import { copyToClipboard } from '../../dataverse/host';
import type { MappedTable, SkipReason } from '../../dataverse/mapMetadata';
import { readSample } from '../../dataverse/sample';
import type { SampleStop, TableSample } from '../../dataverse/sample';
import { getRecordCount, getTableColumns, listTablesOnce } from '../../dataverse/tables';
import type { RecordCount, TableInfo } from '../../dataverse/tables';
import {
    calibrationFactor,
    estimateExistingTable,
    estimateFromActualSize,
    estimateFromSample,
    formatBytes,
} from '../../engine';
import { en } from '../../i18n/en';

type Load<T> = { status: 'idle' } | { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };

interface LoadedTable {
    mapped: MappedTable;
    recordCount: RecordCount | null;
}

function parseNumber(text: string): number | undefined {
    if (text.trim() === '') return undefined;
    const value = Number(text);
    return Number.isFinite(value) && value >= 0 ? value : undefined;
}

type SampleState =
    | { status: 'idle' }
    | { status: 'confirm' }
    | { status: 'loading' }
    | { status: 'error'; message: string }
    | { status: 'ready'; data: TableSample };

/** How many records a sample reads at most. */
const SAMPLE_SIZE = 1000;
/** A sample that has not finished by then is given up. */
const SAMPLE_TIMEOUT_SECONDS = 120;

const t = en.records;
const r = en.result;

export function NewRecordsTab() {
    const [tables, setTables] = useState<Load<TableInfo[]>>({ status: 'loading' });
    const [tableText, setTableText] = useState('');
    const [table, setTable] = useState<Load<LoadedTable>>({ status: 'idle' });
    const [newRecords, setNewRecords] = useState('100000');
    const [assumeMaximum, setAssumeMaximum] = useState(false);
    const [tableSize, setTableSize] = useState('');
    const [recordsNow, setRecordsNow] = useState('');
    const [copied, setCopied] = useState(false);
    const [sample, setSample] = useState<SampleState>({ status: 'idle' });

    useEffect(() => {
        let cancelled = false;
        listTablesOnce()
            .then((data) => {
                if (!cancelled) setTables({ status: 'ready', data });
            })
            .catch((error) => {
                console.error(error);
                if (!cancelled) setTables({ status: 'error' });
            });
        return () => {
            cancelled = true;
        };
    }, []);

    // The text box holds a logical name once the user picks or types an existing table.
    const selected = useMemo(() => {
        if (tables.status !== 'ready') return undefined;
        const text = tableText.trim().toLowerCase();
        return tables.data.find((item) => item.logicalName === text);
    }, [tables, tableText]);
    const logicalName = selected?.logicalName;

    const tableOptions = useMemo(
        () => (tables.status === 'ready' ? tables.data.map((item) => ({ value: item.logicalName, label: item.displayName })) : []),
        [tables],
    );

    useEffect(() => {
        if (!logicalName) {
            setTable({ status: 'idle' });
            return;
        }
        let cancelled = false;
        setTable({ status: 'loading' });
        setTableSize('');
        setRecordsNow('');
        stopSample();
        setSample({ status: 'idle' });
        getTableColumns(logicalName)
            .then(async (mapped) => {
                const recordCount = await getRecordCount(logicalName, mapped.primaryIdName);
                if (cancelled) return;
                setTable({ status: 'ready', data: { mapped, recordCount } });
                if (recordCount !== null) setRecordsNow(String(recordCount.count));
            })
            .catch((error) => {
                console.error(error);
                if (!cancelled) setTable({ status: 'error' });
            });
        return () => {
            cancelled = true;
        };
    }, [logicalName]);

    const records = Math.floor(parseNumber(newRecords) ?? 0);

    const model = useMemo(
        () => (table.status === 'ready' ? estimateExistingTable({ columns: table.data.mapped.columns, records }) : null),
        [table, records],
    );

    const actual = useMemo(
        () =>
            estimateFromActualSize({
                tableSizeMb: parseNumber(tableSize) ?? 0,
                currentRecords: parseNumber(recordsNow) ?? 0,
                newRecords: records,
            }),
        [tableSize, recordsNow, records],
    );

    const sampled = useMemo(
        () =>
            table.status === 'ready' && sample.status === 'ready' && sample.data.records > 0
                ? estimateFromSample({ columns: table.data.mapped.columns, stats: sample.data.stats, records })
                : null,
        [table, sample, records],
    );

    // The sample in flight. A request already sent cannot be withdrawn, but its answer can be ignored.
    const sampleRun = useRef<SampleStop | null>(null);
    // What a running sample has measured so far; used if it runs out of time.
    const samplePartial = useRef<TableSample | null>(null);

    const stopSample = () => {
        if (sampleRun.current) sampleRun.current.requested = true;
        sampleRun.current = null;
    };

    const runSample = async () => {
        if (table.status !== 'ready' || !logicalName) return;
        stopSample();
        const run: SampleStop = { requested: false };
        sampleRun.current = run;
        setSample({ status: 'loading' });

        samplePartial.current = null;

        const timer = window.setTimeout(() => {
            if (sampleRun.current !== run) return;
            stopSample();
            const partial = samplePartial.current;
            if (partial && partial.records > 0) {
                // Keep what was measured; the columns not reached stay on default assumptions.
                const unread = table.data.mapped.columns.filter((c) => !c.notReadable).length - Object.keys(partial.stats).length;
                setSample({ status: 'ready', data: { ...partial, columnsUnread: unread } });
            } else {
                setSample({ status: 'error', message: t.sampleTimeout(SAMPLE_TIMEOUT_SECONDS) });
            }
        }, SAMPLE_TIMEOUT_SECONDS * 1000);

        try {
            const data = await readSample(
                logicalName,
                table.data.mapped.columns,
                SAMPLE_SIZE,
                table.data.mapped.primaryIdName,
                {
                    stop: run,
                    onProgress: (partial) => {
                        if (sampleRun.current === run) samplePartial.current = partial;
                    },
                },
            );
            if (sampleRun.current === run) setSample({ status: 'ready', data });
        } catch (error) {
            console.error(error);
            if (sampleRun.current === run) {
                setSample({ status: 'error', message: error instanceof Error ? error.message : String(error) });
            }
        } finally {
            window.clearTimeout(timer);
            if (sampleRun.current === run) sampleRun.current = null;
        }
    };

    const factor = actual && model ? calibrationFactor(actual.bytesPerRecord, model.expected.bytesPerRecord) : null;
    const sampleFactor = actual && sampled ? calibrationFactor(actual.bytesPerRecord, sampled.full.bytesPerRecord) : null;
    const modelLevels = model ? (assumeMaximum ? [model.maximum] : [model.minimum, model.expected, model.maximum]) : [];
    const levelLabel = { minimum: r.minimum, expected: r.expected, maximum: r.maximum } as const;

    const composition = useMemo(() => {
        if (table.status !== 'ready') return '';
        const columns = table.data.mapped.columns;
        const count = (storage: string) => columns.filter((column) => column.storage === storage).length;
        return t.composition(count('fixed'), count('variable'), count('bit'), columns.filter((column) => column.indexed).length);
    }, [table]);
    const detailed = model ? (assumeMaximum ? model.maximum : model.expected) : null;

    const skippedByReason = useMemo(() => {
        const counts = new Map<SkipReason, number>();
        if (table.status === 'ready') {
            for (const item of table.data.mapped.skipped) counts.set(item.reason, (counts.get(item.reason) ?? 0) + 1);
        }
        return [...counts.entries()];
    }, [table]);

    const copy = async () => {
        if (!model || !selected) return;
        const lines = [
            `${selected.displayName} (${selected.logicalName})`,
            r.forRecords(records.toLocaleString('en-US')),
            '',
            `${t.byModel}:`,
            ...modelLevels.map(
                (e) => `  ${levelLabel[e.level]}: ${formatBytes(e.totalBytes)} (${r.perRecord(formatBytes(e.bytesPerRecord))})`,
            ),
            ...(sampled && sample.status === 'ready'
                ? [
                      `${t.bySample}: ${formatBytes(sampled.full.totalBytes)} (${r.perRecord(formatBytes(sampled.full.bytesPerRecord))})`,
                      `  ${t.sampleBasis(sample.data.records.toLocaleString('en-US'), sample.data.columnsWithValues, Object.keys(sample.data.stats).length)}`,
                      ...(sample.data.columnsUnread > 0 ? [`  ${t.sampleUnread(sample.data.columnsUnread)}`] : []),
                      `  ${r.fixedBytes}: ${sampled.full.breakdown.fixedBytes.toFixed(1)} B, ${r.textBytes}: ${sampled.full.breakdown.textBytes.toFixed(1)} B, ${r.indexes}: ${sampled.full.breakdown.indexes.toFixed(1)} B`,
                  ]
                : []),
            `${t.byActual}: ${actual ? `${formatBytes(actual.totalBytes)} (${r.perRecord(formatBytes(actual.bytesPerRecord))})` : '-'}`,
            ...(factor === null ? [] : [t.comparison(factor.toFixed(2))]),
            ...(sampleFactor === null ? [] : [t.actualVsSample(sampleFactor.toFixed(2))]),
            '',
            ...(detailed
                ? [
                      r.breakdownFor(levelLabel[detailed.level]),
                      `  ${r.rowOverhead}: ${detailed.breakdown.rowOverhead.toFixed(1)} B`,
                      `  ${r.systemColumns}: ${detailed.breakdown.systemColumns.toFixed(1)} B`,
                      `  ${r.customColumns}: ${detailed.breakdown.customColumns.toFixed(1)} B`,
                      `  ${r.row}: ${detailed.breakdown.row.toFixed(1)} B`,
                      `    ${r.fixedBytes}: ${detailed.breakdown.fixedBytes.toFixed(1)} B`,
                      `    ${r.textBytes}: ${detailed.breakdown.textBytes.toFixed(1)} B`,
                      `  ${r.indexes}: ${detailed.breakdown.indexes.toFixed(1)} B`,
                      `  ${r.pageFill}: x ${detailed.breakdown.pageFillFactor}`,
                      `  ${composition}`,
                      '',
                  ]
                : []),
            en.explanation.newRecords,
            en.footer,
        ];
        if (await copyToClipboard(lines.join('\n'))) {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        }
    };

    return (
        <div className="workspace">
            <section className="pane" aria-label={en.tabs.newRecords}>
                <div className="fields">
                    <label>
                        <span>{t.table}</span>
                        <Combobox
                            options={tableOptions}
                            text={tableText}
                            onTextChange={setTableText}
                            placeholder={tables.status === 'loading' ? t.loadingTables : t.tablePlaceholder}
                            disabled={tables.status !== 'ready'}
                            moreHint={t.moreTables}
                            emptyHint={t.noTables}
                        />
                    </label>
                    <label>
                        <span>{t.newRecords}</span>
                        <input type="number" min={0} step={1} value={newRecords} onChange={(e) => setNewRecords(e.target.value)} />
                    </label>
                </div>

                {tables.status === 'error' && <p className="warning">{t.tablesError}</p>}
                {table.status === 'loading' && <p className="muted">{t.loadingTable}</p>}
                {table.status === 'error' && <p className="warning">{t.tableError}</p>}
                {table.status === 'ready' && (
                    <div className="table-summary">
                        <p className="muted">
                            {table.data.recordCount === null
                                ? t.currentRecordsUnknown
                                : (table.data.recordCount.source === 'exact' ? t.currentRecordsExact : t.currentRecordsSnapshot)(
                                      table.data.recordCount.count.toLocaleString('en-US'),
                                  )}
                        </p>
                        <p className="muted">
                            {t.summary(table.data.mapped.columns.length, table.data.mapped.skipped.length)}
                            <InfoTip label={t.infoLabel}>
                                {t.storedInfo}
                                {skippedByReason.length > 0 && (
                                    <>
                                        <br />
                                        <br />
                                        {t.skippedInfo}
                                        {skippedByReason.map(([reason, count]) => (
                                            <span key={reason} className="info-tip-line">
                                                {count} — {t.skippedReasons[reason]}
                                            </span>
                                        ))}
                                    </>
                                )}
                            </InfoTip>
                        </p>
                    </div>
                )}
                {table.status === 'ready' && table.data.mapped.hasFileColumns && <p className="warning">{t.hasFiles}</p>}
                {table.status === 'ready' && selected?.caution === 'activity' && <p className="warning">{t.cautionActivity}</p>}
                {table.status === 'ready' && selected?.caution === 'internal' && <p className="warning">{t.cautionInternal}</p>}

                <label className="check">
                    <input type="checkbox" checked={assumeMaximum} onChange={(e) => setAssumeMaximum(e.target.checked)} />
                    <span>
                        {en.form.assumeMaximum}
                        <small>{en.form.assumeMaximumHint}</small>
                    </span>
                </label>
            </section>

            <section className="pane" aria-label={r.howCalculated}>
                {!model ? (
                    <p className="muted">{t.selectTable}</p>
                ) : (
                    <>
                        <div className="section-title">{r.forRecords(records.toLocaleString('en-US'))}</div>
                        <div className="approaches">
                            {/* Two independent columns, so a tall card in one does not push the other apart. */}
                            <div className="approach-column">
                                <div className="card">
                                    <div className="card-title">{t.byModel}</div>
                                    <div className="card-sub">{t.byModelHint}</div>
                                    <div aria-live="polite" aria-atomic="true">
                                        {modelLevels.map((e) => (
                                            <div key={e.level} className="level-block">
                                                <div className="level">
                                                    <span className="card-label">{levelLabel[e.level]}</span>
                                                    <span
                                                        className={
                                                            e.level === 'expected' || assumeMaximum ? 'level-value strong' : 'level-value'
                                                        }
                                                    >
                                                        {formatBytes(e.totalBytes)}
                                                    </span>
                                                </div>
                                                <div className="card-sub level-sub">{r.perRecord(formatBytes(e.bytesPerRecord))}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <div className="card card-main">
                                    <div className="card-title">{t.byActual}</div>
                                    <div className="card-sub">{t.byActualHint}</div>
                                    <label className="inline-field">
                                        <span>{t.tableSize}</span>
                                        <input
                                            type="number"
                                            min={0}
                                            value={tableSize}
                                            title={t.tableSizeHelp}
                                            onChange={(e) => setTableSize(e.target.value)}
                                        />
                                    </label>
                                    <label className="inline-field">
                                        <span>{t.recordsNow}</span>
                                        <input
                                            type="number"
                                            min={0}
                                            step={1}
                                            value={recordsNow}
                                            onChange={(e) => setRecordsNow(e.target.value)}
                                        />
                                    </label>
                                    <div aria-live="polite" aria-atomic="true">
                                        {actual ? (
                                            <>
                                                <div className="card-value">{formatBytes(actual.totalBytes)}</div>
                                                <div className="card-sub">{r.perRecord(formatBytes(actual.bytesPerRecord))}</div>
                                            </>
                                        ) : (
                                            <p className="muted">
                                                {t.actualMissing} {t.tableSizeHelp}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <div className="approach-column">
                                <div className="card">
                                    <div className="card-title">{t.bySample}</div>
                                    <div className="card-sub">{t.bySampleHint}</div>
                                    {sample.status === 'idle' && (
                                        <button type="button" className="btn" onClick={() => setSample({ status: 'confirm' })}>
                                            {t.sampleStart}
                                        </button>
                                    )}
                                    {sample.status === 'confirm' && (
                                        <>
                                            <p>{t.sampleConsent(SAMPLE_SIZE.toLocaleString('en-US'), selected?.displayName ?? '')}</p>
                                            <div className="button-row">
                                                <button type="button" className="btn" onClick={() => void runSample()}>
                                                    {t.sampleConfirm}
                                                </button>
                                                <button type="button" className="link" onClick={() => setSample({ status: 'idle' })}>
                                                    {t.sampleCancel}
                                                </button>
                                            </div>
                                        </>
                                    )}
                                    <div aria-live="polite" aria-atomic="true">
                                        {sample.status === 'loading' && (
                                            <p className="muted">
                                                {t.sampleLoading}{' '}
                                                <button
                                                    type="button"
                                                    className="link"
                                                    onClick={() => {
                                                        stopSample();
                                                        setSample({ status: 'idle' });
                                                    }}
                                                >
                                                    {t.sampleStop}
                                                </button>
                                            </p>
                                        )}
                                        {sample.status === 'error' && (
                                            <p className="warning">
                                                {t.sampleError}
                                                <span className="error-detail">{sample.message}</span>
                                            </p>
                                        )}
                                        {sample.status === 'ready' && !sampled && <p className="muted">{t.sampleEmpty}</p>}
                                        {sample.status === 'ready' && sampled && (
                                            <>
                                                <div className="card-value">{formatBytes(sampled.full.totalBytes)}</div>
                                                <div className="card-sub">{r.perRecord(formatBytes(sampled.full.bytesPerRecord))}</div>
                                                <p className="muted">{t.sampleNote}</p>
                                                <p className="muted">
                                                    {t.sampleBasis(
                                                        sample.data.records.toLocaleString('en-US'),
                                                        sample.data.columnsWithValues,
                                                        Object.keys(sample.data.stats).length,
                                                    )}
                                                </p>
                                                {sample.data.columnsUnread > 0 && (
                                                    <p className="warning">{t.sampleUnread(sample.data.columnsUnread)}</p>
                                                )}
                                            </>
                                        )}
                                    </div>
                                    {(sample.status === 'ready' || sample.status === 'error') && (
                                        <button type="button" className="link" onClick={() => setSample({ status: 'confirm' })}>
                                            {t.sampleAgain}
                                        </button>
                                    )}
                                </div>

                            </div>
                        </div>

                        {factor !== null && <p className="explanation">{t.comparison(factor.toFixed(2))}</p>}
                        {sampleFactor !== null && <p className="explanation">{t.actualVsSample(sampleFactor.toFixed(2))}</p>}
                        <p className="explanation">{en.explanation.newRecords}</p>
                        {model.warnings.map((warning) => (
                            <p key={warning.message} className="warning">
                                {warning.message}
                            </p>
                        ))}

                        {detailed && (
                            <details>
                                <summary>{r.howCalculated}</summary>
                                <Breakdown estimate={detailed} />
                                <p className="muted">{composition}</p>
                            </details>
                        )}

                        <button type="button" className="btn" onClick={() => void copy()}>
                            {copied ? r.copied : r.copy}
                        </button>
                    </>
                )}
            </section>
        </div>
    );
}
