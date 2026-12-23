import { useEffect, useMemo, useState } from 'react';
import { Combobox } from '../../components/Combobox';
import { InfoTip } from '../../components/InfoTip';
import { copyToClipboard } from '../../dataverse/host';
import type { MappedTable, SkipReason } from '../../dataverse/mapMetadata';
import { getRecordCount, getTableColumns, listTables } from '../../dataverse/tables';
import type { RecordCount, TableInfo } from '../../dataverse/tables';
import { calibrationFactor, estimateExistingTable, estimateFromActualSize, formatBytes } from '../../engine';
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

    useEffect(() => {
        let cancelled = false;
        listTables()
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

    const factor = actual && model ? calibrationFactor(actual.bytesPerRecord, model.expected.bytesPerRecord) : null;
    const modelLevels = model ? (assumeMaximum ? [model.maximum] : [model.minimum, model.expected, model.maximum]) : [];
    const levelLabel = { minimum: r.minimum, expected: r.expected, maximum: r.maximum } as const;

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
            `${t.byActual}: ${actual ? `${formatBytes(actual.totalBytes)} (${r.perRecord(formatBytes(actual.bytesPerRecord))})` : '-'}`,
            ...(factor === null ? [] : [t.comparison(factor.toFixed(2))]),
            '',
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

                            <div className="card">
                                <div className="card-title">{t.bySample}</div>
                                <div className="card-sub">{t.bySampleHint}</div>
                                <p className="muted">{t.bySampleUnavailable}</p>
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

                        {factor !== null && <p className="explanation">{t.comparison(factor.toFixed(2))}</p>}
                        <p className="explanation">{en.explanation.newRecords}</p>
                        {model.warnings.map((warning) => (
                            <p key={warning.message} className="warning">
                                {warning.message}
                            </p>
                        ))}

                        <button type="button" className="btn" onClick={() => void copy()}>
                            {copied ? r.copied : r.copy}
                        </button>
                    </>
                )}
            </section>
        </div>
    );
}
