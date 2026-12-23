import { useMemo, useRef, useState } from 'react';
import { ColumnGrid } from '../../components/ColumnGrid';
import type { ColumnRow } from '../../components/ColumnGrid';
import { EstimateResult } from '../../components/EstimateResult';
import { TypeNotes, typeNoteLines } from '../../components/TypeNotes';
import { COLUMN_TYPES, PRIMARY_NAME_DEFAULT_MAX_LENGTH } from '../../config';
import type { Ownership } from '../../config';
import { estimateNewTable } from '../../engine';
import type { ColumnInput } from '../../engine';
import { en } from '../../i18n/en';

/** Reads a number typed by the user. Empty or invalid text gives `undefined`. */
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

const t = en.form;

export function NewTableTab() {
    const nextId = useRef(1);
    const [ownership, setOwnership] = useState<Ownership>('userOrTeam');
    const [nameLength, setNameLength] = useState(String(PRIMARY_NAME_DEFAULT_MAX_LENGTH));
    const [records, setRecords] = useState('100000');
    const [assumeMaximum, setAssumeMaximum] = useState(false);
    const [rows, setRows] = useState<ColumnRow[]>([]);

    const createRow = (template?: ColumnRow): ColumnRow => {
        const id = nextId.current++;
        if (template) return { ...template, id };
        return {
            id,
            name: '',
            type: 'text',
            maxLength: String(COLUMN_TYPES.text.defaultMaxLength ?? ''),
            lengthPct: '',
            fillPct: '',
        };
    };

    const estimate = useMemo(
        () =>
            estimateNewTable({
                ownership,
                primaryNameMaxLength: parseNumber(nameLength),
                columns: rows.map(toColumnInput),
                records: Math.floor(parseNumber(records) ?? 0),
            }),
        [ownership, nameLength, rows, records],
    );

    return (
        <div className="workspace">
            <section className="pane" aria-label={en.tabs.newTable}>
                <div className="fields">
                    <label>
                        <span>{t.ownership}</span>
                        <select value={ownership} onChange={(e) => setOwnership(e.target.value as Ownership)}>
                            <option value="userOrTeam">{t.ownershipUserOrTeam}</option>
                            <option value="organization">{t.ownershipOrganization}</option>
                        </select>
                    </label>
                    <label>
                        <span>{t.primaryNameLength}</span>
                        <input type="number" min={1} value={nameLength} onChange={(e) => setNameLength(e.target.value)} />
                    </label>
                    <label>
                        <span>{t.records}</span>
                        <input type="number" min={0} step={1} value={records} onChange={(e) => setRecords(e.target.value)} />
                    </label>
                </div>

                <label className="check">
                    <input type="checkbox" checked={assumeMaximum} onChange={(e) => setAssumeMaximum(e.target.checked)} />
                    <span>
                        {t.assumeMaximum}
                        <small>{t.assumeMaximumHint}</small>
                    </span>
                </label>

                <ColumnGrid rows={rows} assumeMaximum={assumeMaximum} onChange={setRows} createRow={createRow} />
            </section>

            <section className="pane" aria-label={en.result.howCalculated}>
                <EstimateResult
                    estimate={estimate}
                    assumeMaximum={assumeMaximum}
                    explanation={en.explanation.newTable}
                    notes={<TypeNotes types={rows.map((row) => row.type)} />}
                    noteLines={typeNoteLines(rows.map((row) => row.type)).map((note) => `- ${note}`)}
                />
            </section>
        </div>
    );
}
