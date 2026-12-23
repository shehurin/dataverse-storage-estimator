import { COLUMN_TYPES, presetRates } from '../config';
import type { ColumnType } from '../config';
import { en } from '../i18n/en';

/** One row of the grid. Numbers stay as typed text so a field can be empty while editing. */
export interface ColumnRow {
    id: number;
    name: string;
    type: ColumnType;
    maxLength: string;
    lengthPct: string;
    fillPct: string;
}

interface ColumnGridProps {
    rows: ColumnRow[];
    /** Hides the fill and length inputs. */
    assumeMaximum: boolean;
    onChange: (rows: ColumnRow[]) => void;
    /** Creates a row with a fresh id. */
    createRow: (template?: ColumnRow) => ColumnRow;
    /** Text columns the table has besides the rows of this grid. The primary name by default. */
    otherTextColumns?: number;
    /** Show the Fill % column. Off where the share of filled records is set elsewhere. */
    showFill?: boolean;
}

const TYPE_OPTIONS = Object.entries(COLUMN_TYPES) as [ColumnType, (typeof COLUMN_TYPES)[ColumnType]][];
const t = en.columns;

export function ColumnGrid({ rows, assumeMaximum, onChange, createRow, otherTextColumns = 1, showFill = true }: ColumnGridProps) {
    const fillVisible = showFill && !assumeMaximum;
    const textColumnCount = otherTextColumns + rows.filter((row) => COLUMN_TYPES[row.type].storage === 'variable').length;
    const update = (id: number, patch: Partial<ColumnRow>) =>
        onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

    const changeType = (row: ColumnRow, type: ColumnType) => {
        const spec = COLUMN_TYPES[type];
        update(row.id, { type, maxLength: spec.defaultMaxLength === undefined ? '' : String(spec.defaultMaxLength) });
    };

    const duplicate = (row: ColumnRow) => {
        const index = rows.indexOf(row);
        const copy = createRow(row);
        onChange([...rows.slice(0, index + 1), copy, ...rows.slice(index + 1)]);
    };

    return (
        <div className="column-grid">
            <div className="section-title">
                {t.title}
                {rows.length > 0 && <span className="count"> · {rows.length}</span>}
            </div>
            {rows.length === 0 ? (
                <p className="muted">{t.empty}</p>
            ) : (
                <div className="column-grid-scroll">
                <table>
                    <thead>
                        <tr>
                            <th className="row-number" aria-label={t.number} />
                            <th>{t.name}</th>
                            <th>{t.type}</th>
                            <th className="num">{t.maxLength}</th>
                            {!assumeMaximum && <th className="num">{t.lengthRate}</th>}
                            {fillVisible && <th className="num">{t.fillRate}</th>}
                            <th />
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((row, index) => {
                            const isText = COLUMN_TYPES[row.type].storage === 'variable';
                            // What the estimate assumes when the user leaves the field empty.
                            const preset = presetRates('expected', Number(row.maxLength) || 0, textColumnCount);
                            const percent = (rate: number) => String(Math.round(rate * 100));
                            const label = row.name || t.defaultName(index + 1);
                            return (
                                <tr key={row.id}>
                                    <td className="row-number">{index + 1}</td>
                                    <td className="col-name">
                                        <input
                                            type="text"
                                            value={row.name}
                                            placeholder={t.defaultName(index + 1)}
                                            aria-label={`${t.name}: ${label}`}
                                            onChange={(e) => update(row.id, { name: e.target.value })}
                                        />
                                    </td>
                                    <td className="col-type">
                                        <select
                                            value={row.type}
                                            aria-label={`${t.type}: ${label}`}
                                            onChange={(e) => changeType(row, e.target.value as ColumnType)}
                                        >
                                            {TYPE_OPTIONS.map(([type, spec]) => (
                                                <option key={type} value={type}>
                                                    {spec.label}
                                                </option>
                                            ))}
                                        </select>
                                    </td>
                                    <td className="num">
                                        {isText ? (
                                            <input
                                                type="number"
                                                min={1}
                                                value={row.maxLength}
                                                aria-label={`${t.maxLength}: ${label}`}
                                                onChange={(e) => update(row.id, { maxLength: e.target.value })}
                                            />
                                        ) : (
                                            <span className="muted" title={t.notApplicable}>
                                                —
                                            </span>
                                        )}
                                    </td>
                                    {!assumeMaximum && (
                                        <td className="num">
                                            {isText ? (
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={100}
                                                    value={row.lengthPct}
                                                    placeholder={percent(preset.lengthRate)}
                                                    aria-label={`${t.lengthRate}: ${label}`}
                                                    onChange={(e) => update(row.id, { lengthPct: e.target.value })}
                                                />
                                            ) : (
                                                <span className="muted" title={t.notApplicable}>
                                                    —
                                                </span>
                                            )}
                                        </td>
                                    )}
                                    {fillVisible && (
                                        <td className="num">
                                            {isText ? (
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={100}
                                                    value={row.fillPct}
                                                    placeholder={percent(preset.fillRate)}
                                                    aria-label={`${t.fillRate}: ${label}`}
                                                    onChange={(e) => update(row.id, { fillPct: e.target.value })}
                                                />
                                            ) : (
                                                <span className="muted" title={t.notApplicable}>
                                                    —
                                                </span>
                                            )}
                                        </td>
                                    )}
                                    <td className="row-actions">
                                        <button
                                            type="button"
                                            className="icon-button"
                                            title={t.duplicate}
                                            aria-label={`${t.duplicate}: ${label}`}
                                            onClick={() => duplicate(row)}
                                        >
                                            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                                                <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
                                                <path d="M10.5 3.5v-.5a1 1 0 0 0-1-1H3.5a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h.5" />
                                            </svg>
                                        </button>
                                        <button
                                            type="button"
                                            className="icon-button"
                                            title={t.remove}
                                            aria-label={`${t.remove}: ${label}`}
                                            onClick={() => onChange(rows.filter((r) => r.id !== row.id))}
                                        >
                                            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                                                <path d="M4 4l8 8M12 4l-8 8" />
                                            </svg>
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                </div>
            )}
            <button type="button" className="btn" onClick={() => onChange([...rows, createRow()])}>
                + {t.add}
            </button>
        </div>
    );
}
