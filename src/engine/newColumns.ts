import { PAGE_FILL_FACTOR } from '../config';
import type { EstimateLevel } from '../config';
import { estimateExistingTable } from './existingTable';
import { expandColumns, indexRowBytes, ratesFor, textValueBytes } from './rowSize';
import type { ColumnInput, PhysicalColumn, TableEstimate } from './types';

export interface NewColumnsInput {
    /** Every stored column the table has now. */
    existingColumns: PhysicalColumn[];
    /** Columns to be added. */
    newColumns: ColumnInput[];
    /** Records the table holds now. */
    existingRecords: number;
    /** Share of existing records that will get values in the new columns, 0..1. */
    backfillRate: number;
    /** Records to be created after the columns are added. 0 when not asked. */
    additionalRecords: number;
    /** Length of text values: expected, or maximum for a quick upper bound. */
    level: Extract<EstimateLevel, 'expected' | 'maximum'>;
    calibrationFactor?: number;
}

/** Bytes the new columns add to one existing record, before the page fill factor. */
export interface NewColumnsBreakdown {
    /** Fixed-size columns: spent in every record, with or without a value. */
    fixedBytes: number;
    /** Growth of the bitmap that marks empty columns. */
    nullBitmapBytes: number;
    /** Index rows of the new indexed columns. Built for every record as soon as the column exists. */
    indexBytes: number;
    /** Text values in the backfilled share of records. */
    textBytes: number;
    pageFillFactor: number;
    calibrationFactor: number;
}

export interface Growth {
    bytesPerRecord: number;
    totalBytes: number;
}

export interface NewColumnsEstimate {
    existingRecords: number;
    /** Right after the columns are created: only the new indexes exist. */
    immediately: Growth;
    /** Every record rewritten, the new columns still empty. */
    ceiling: Growth;
    /** The ceiling plus the values written into the backfilled records. */
    withBackfill: Growth;
    breakdown: NewColumnsBreakdown;
    /** Size of the records created later, with all columns, old and new. `null` when not asked. */
    additional: TableEstimate | null;
}

/** The currency lookup and exchange rate exist once per table. */
const CURRENCY_LOOKUP = 'transactioncurrencyid';

/** Physical columns the planned columns add to this particular table. */
export function expandForExistingTable(existing: PhysicalColumn[], added: ColumnInput[]): PhysicalColumn[] {
    const physical = expandColumns(added);
    const hasCurrency = existing.some((column) => column.name === CURRENCY_LOOKUP);
    // `expandColumns` appends the two table-level currency columns last; drop them when the table has them.
    return hasCurrency && added.some((column) => column.type === 'currency') ? physical.slice(0, -2) : physical;
}

function bitBytes(columns: number): number {
    return Math.ceil(columns / 8);
}

/** Estimates what adding columns to an existing table costs. */
export function estimateNewColumns(input: NewColumnsInput): NewColumnsEstimate {
    const added = expandForExistingTable(input.existingColumns, input.newColumns);
    const existing = input.existingColumns;
    const count = (columns: PhysicalColumn[], storage: PhysicalColumn['storage']) =>
        columns.filter((column) => column.storage === storage).length;

    const backfill = Math.min(1, Math.max(0, input.backfillRate));
    const records = Math.max(0, input.existingRecords);

    // Yes/No columns share bytes with the ones the table already has.
    const yesNoBytes = bitBytes(count(existing, 'bit') + count(added, 'bit')) - bitBytes(count(existing, 'bit'));
    const fixedColumns = added.filter((column) => column.storage === 'fixed');
    const fixedBytes = fixedColumns.reduce((sum, column) => sum + (column.bytes ?? 0), 0) + yesNoBytes;
    const nullBitmapBytes = bitBytes(existing.length + added.length) - bitBytes(existing.length);
    const indexBytes = fixedColumns
        .filter((column) => column.indexed)
        .reduce((sum, column) => sum + indexRowBytes(column.bytes ?? 0), 0);

    // Text: only the backfilled records store a value, plus 2 bytes of offset for each stored value.
    const textColumnCount = count(existing, 'variable') + count(added, 'variable');
    const textBytes = added
        .filter((column) => column.storage === 'variable')
        .reduce((sum, column) => {
            const { lengthRate } = ratesFor(column, input.level, textColumnCount);
            return sum + backfill * (textValueBytes(column.maxLength ?? 0, lengthRate) + 2);
        }, 0);

    const calibrationFactor = input.calibrationFactor ?? 1;
    const factor = PAGE_FILL_FACTOR * calibrationFactor;
    const growth = (bytes: number): Growth => ({ bytesPerRecord: bytes * factor, totalBytes: bytes * factor * records });

    const ceilingBytes = fixedBytes + nullBitmapBytes + indexBytes;
    const additionalRecords = Math.max(0, input.additionalRecords);

    return {
        existingRecords: records,
        immediately: growth(indexBytes),
        ceiling: growth(ceilingBytes),
        withBackfill: growth(ceilingBytes + textBytes),
        breakdown: { fixedBytes, nullBitmapBytes, indexBytes, textBytes, pageFillFactor: PAGE_FILL_FACTOR, calibrationFactor },
        additional:
            additionalRecords > 0
                ? estimateExistingTable({ columns: [...existing, ...added], records: additionalRecords, calibrationFactor })
                : null,
    };
}
