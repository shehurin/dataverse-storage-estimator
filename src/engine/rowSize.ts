import {
    BYTES_PER_CHAR,
    COLUMN_TYPES,
    CURRENCY_TABLE_EXTRA,
    INDEX_ROW,
    LEVEL_DEFAULTS,
    LOB,
    ROW_OVERHEAD,
} from '../config';
import type { EstimateLevel } from '../config';
import type { ColumnInput } from './types';

/** Bytes a set of columns adds to one record. */
export interface ColumnsSize {
    /** Bytes of fixed-size columns. Spent whether or not the column has a value. */
    fixed: number;
    /** Expected bytes of text values. */
    variable: number;
    /** Expected number of text values stored in a row (each needs an offset entry). */
    storedVariableValues: number;
    /** Number of text columns, stored or not. */
    variableColumns: number;
    /** Number of physical columns, for the NULL bitmap. */
    physicalColumns: number;
    /** Bytes of index rows these columns cause. */
    indexes: number;
}

function clampRate(value: number): number {
    if (Number.isNaN(value)) return 0;
    return Math.min(1, Math.max(0, value));
}

/** Fill rate and length rate of a text column at a given level. */
export function ratesFor(column: ColumnInput, level: EstimateLevel): { fillRate: number; lengthRate: number } {
    const preset = LEVEL_DEFAULTS[level];
    if (level === 'maximum') return { fillRate: 1, lengthRate: 1 };

    const fill = column.fillRate === undefined ? undefined : clampRate(column.fillRate);
    const length = column.lengthRate === undefined ? undefined : clampRate(column.lengthRate);

    if (level === 'expected') {
        return { fillRate: fill ?? preset.fillRate, lengthRate: length ?? preset.lengthRate };
    }
    // minimum: never above what the user expects
    return {
        fillRate: Math.min(preset.fillRate, fill ?? preset.fillRate),
        lengthRate: Math.min(preset.lengthRate, length ?? preset.lengthRate),
    };
}

/** Average bytes of one stored text value, including the pointer for values that leave the row. */
export function textValueBytes(maxLength: number, lengthRate: number): number {
    const bytes = Math.max(0, maxLength) * clampRate(lengthRate) * BYTES_PER_CHAR;
    return bytes > LOB.inRowLimitBytes ? bytes + LOB.pointerBytes : bytes;
}

function indexRowBytes(keyBytes: number): number {
    return keyBytes + INDEX_ROW.primaryKeyBytes + INDEX_ROW.overheadBytes;
}

/** Size of user-defined columns in one record at a given level. */
export function sizeColumns(columns: ColumnInput[], level: EstimateLevel): ColumnsSize {
    const size: ColumnsSize = {
        fixed: 0,
        variable: 0,
        storedVariableValues: 0,
        variableColumns: 0,
        physicalColumns: 0,
        indexes: 0,
    };
    let bitColumns = 0;
    let hasCurrency = false;

    for (const column of columns) {
        const spec = COLUMN_TYPES[column.type];
        switch (spec.storage) {
            case 'fixed': {
                const bytes = spec.fixedBytes ?? 0;
                size.fixed += bytes;
                // A currency column is two physical columns: the value and its base twin.
                size.physicalColumns += column.type === 'currency' ? 2 : 1;
                if (spec.indexed) size.indexes += indexRowBytes(bytes);
                if (column.type === 'currency') hasCurrency = true;
                break;
            }
            case 'variable': {
                const { fillRate, lengthRate } = ratesFor(column, level);
                const maxLength = column.maxLength ?? spec.defaultMaxLength ?? 0;
                size.variable += fillRate * textValueBytes(maxLength, lengthRate);
                size.storedVariableValues += fillRate;
                size.variableColumns += 1;
                size.physicalColumns += 1;
                break;
            }
            case 'bit':
                bitColumns += 1;
                size.physicalColumns += 1;
                break;
            case 'none':
                break;
        }
    }

    size.fixed += Math.ceil(bitColumns / 8);

    if (hasCurrency) {
        size.fixed += CURRENCY_TABLE_EXTRA.currencyLookupBytes + CURRENCY_TABLE_EXTRA.exchangeRateBytes;
        size.physicalColumns += 2;
        size.indexes += indexRowBytes(CURRENCY_TABLE_EXTRA.currencyLookupBytes);
    }

    return size;
}

/** SQL Server overhead of one data row. */
export function rowOverheadBytes(physicalColumns: number, variableColumns: number, storedVariableValues: number): number {
    const nullBitmap = Math.ceil(physicalColumns / 8);
    const variablePart =
        variableColumns > 0 ? ROW_OVERHEAD.variableCount + ROW_OVERHEAD.variableOffset * storedVariableValues : 0;
    return ROW_OVERHEAD.header + ROW_OVERHEAD.columnCount + nullBitmap + variablePart + ROW_OVERHEAD.slot;
}

export { indexRowBytes };
