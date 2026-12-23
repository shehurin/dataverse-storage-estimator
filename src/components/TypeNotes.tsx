import { COLUMN_TYPES } from '../config';
import type { ColumnType } from '../config';
import { en } from '../i18n/en';

const t = en.typeNotes;

/**
 * One explanation per column type in use, in the order the types first appear.
 * @param overrides a more specific text for a type, for example with numbers of the selected table
 */
export function typeNoteLines(types: ColumnType[], overrides: Partial<Record<ColumnType, string>> = {}): string[] {
    const seen = new Set<ColumnType>();
    const lines: string[] = [];
    for (const type of types) {
        if (seen.has(type)) continue;
        seen.add(type);
        const text = overrides[type] ?? t[type];
        lines.push(COLUMN_TYPES[type].hypothesis ? `${text} ${t.assumption}` : text);
    }
    return lines;
}

interface TypeNotesProps {
    types: ColumnType[];
    overrides?: Partial<Record<ColumnType, string>>;
}

/** Says in words where the bytes of each column type come from, so no figure has to be taken on trust. */
export function TypeNotes({ types, overrides }: TypeNotesProps) {
    const lines = typeNoteLines(types, overrides);
    if (lines.length === 0) return null;
    return (
        <div className="explanation type-notes">
            <div className="type-notes-title">{t.title}</div>
            <ul>
                {lines.map((line) => (
                    <li key={line}>{line}</li>
                ))}
            </ul>
        </div>
    );
}
