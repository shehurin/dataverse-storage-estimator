import {
    BYTES_PER_CHAR,
    COLUMN_TYPES,
    CURRENCY_TABLE_EXTRA,
    INDEX_ROW,
    LOB,
    ROW_OVERHEAD,
    presetRates,
} from '../config';
import type { EstimateLevel } from '../config';
import type { ColumnInput, PhysicalColumn } from './types';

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
export function ratesFor(
    column: Pick<PhysicalColumn, 'fillRate' | 'lengthRate' | 'alwaysFilled' | 'maxLength' | 'multiline'>,
    level: EstimateLevel,
    textColumnCount = 1,
): { fillRate: number; lengthRate: number } {
    if (level === 'maximum') return { fillRate: 1, lengthRate: 1 };
    const preset = presetRates(level, column.maxLength ?? 0, textColumnCount, column.multiline);

    const fill = column.fillRate === undefined ? undefined : clampRate(column.fillRate);
    const length = column.lengthRate === undefined ? undefined : clampRate(column.lengthRate);

    const rates =
        level === 'expected'
            ? { fillRate: fill ?? preset.fillRate, lengthRate: length ?? preset.lengthRate }
            : {
                  // minimum: never above what the user expects
                  fillRate: Math.min(preset.fillRate, fill ?? preset.fillRate),
                  lengthRate: Math.min(preset.lengthRate, length ?? preset.lengthRate),
              };
    return column.alwaysFilled ? { ...rates, fillRate: 1 } : rates;
}

/** Average bytes of one stored text value, including the pointer for values that leave the row. */
export function textValueBytes(maxLength: number, lengthRate: number): number {
    const bytes = Math.max(0, maxLength) * clampRate(lengthRate) * BYTES_PER_CHAR;
    return bytes > LOB.inRowLimitBytes ? bytes + LOB.pointerBytes : bytes;
}

export function indexRowBytes(keyBytes: number): number {
    return keyBytes + INDEX_ROW.primaryKeyBytes + INDEX_ROW.overheadBytes;
}

/** Turns planned columns into the physical columns Dataverse would create for them. */
export function expandColumns(columns: ColumnInput[]): PhysicalColumn[] {
    const physical: PhysicalColumn[] = [];
    let hasCurrency = false;

    for (const column of columns) {
        const spec = COLUMN_TYPES[column.type];
        switch (spec.storage) {
            case 'fixed':
                if (column.type === 'currency') {
                    // The value and its twin in the base currency.
                    hasCurrency = true;
                    const half = (spec.fixedBytes ?? 0) / 2;
                    physical.push({ name: column.name, storage: 'fixed', bytes: half, isCustom: true });
                    physical.push({ name: `${column.name} (base)`, storage: 'fixed', bytes: half, isCustom: true });
                } else {
                    physical.push({
                        name: column.name,
                        storage: 'fixed',
                        bytes: spec.fixedBytes ?? 0,
                        indexed: spec.indexed,
                        isCustom: true,
                    });
                }
                break;
            case 'variable':
                physical.push({
                    name: column.name,
                    storage: 'variable',
                    maxLength: column.maxLength ?? spec.defaultMaxLength ?? 0,
                    multiline: column.type === 'multilineText',
                    fillRate: column.fillRate,
                    lengthRate: column.lengthRate,
                    isCustom: true,
                });
                break;
            case 'bit':
                physical.push({ name: column.name, storage: 'bit', isCustom: true });
                break;
            case 'none':
                break;
        }
    }

    if (hasCurrency) {
        physical.push({
            name: 'Currency',
            storage: 'fixed',
            bytes: CURRENCY_TABLE_EXTRA.currencyLookupBytes,
            indexed: true,
            isCustom: true,
        });
        physical.push({
            name: 'Exchange rate',
            storage: 'fixed',
            bytes: CURRENCY_TABLE_EXTRA.exchangeRateBytes,
            isCustom: true,
        });
    }

    return physical;
}

/**
 * Size of physical columns in one record at a given level.
 * @param textColumnCount number of text columns in the whole table. Pass it when `columns`
 * is only a part of the table; by default the text columns of `columns` are counted.
 * @param emptyFixedTakesNoSpace count a fixed-size column only for the share of records where it has a value
 */
export function sizePhysicalColumns(
    columns: PhysicalColumn[],
    level: EstimateLevel,
    textColumnCount?: number,
    emptyFixedTakesNoSpace = false,
): ColumnsSize {
    const textCount = textColumnCount ?? columns.filter((column) => column.storage === 'variable').length;
    const size: ColumnsSize = {
        fixed: 0,
        variable: 0,
        storedVariableValues: 0,
        variableColumns: 0,
        physicalColumns: columns.length,
        indexes: 0,
    };
    let bitColumns = 0;

    for (const column of columns) {
        switch (column.storage) {
            case 'fixed': {
                const bytes = column.bytes ?? 0;
                const share = emptyFixedTakesNoSpace && column.fillRate !== undefined ? clampRate(column.fillRate) : 1;
                size.fixed += bytes * share;
                // An index keeps a row for every record, empty or not.
                if (column.indexed) size.indexes += indexRowBytes(bytes);
                break;
            }
            case 'variable': {
                const { fillRate, lengthRate } = ratesFor(column, level, textCount);
                const valueBytes = textValueBytes(column.maxLength ?? 0, lengthRate);
                size.variable += fillRate * valueBytes;
                size.storedVariableValues += fillRate;
                size.variableColumns += 1;
                if (column.indexed) size.indexes += indexRowBytes(fillRate * valueBytes);
                break;
            }
            case 'bit':
                bitColumns += 1;
                break;
        }
    }

    size.fixed += Math.ceil(bitColumns / 8);
    return size;
}

/** Size of planned columns in one record at a given level. */
export function sizeColumns(columns: ColumnInput[], level: EstimateLevel, textColumnCount?: number): ColumnsSize {
    return sizePhysicalColumns(expandColumns(columns), level, textColumnCount);
}

/** SQL Server overhead of one data row. */
export function rowOverheadBytes(physicalColumns: number, variableColumns: number, storedVariableValues: number): number {
    const nullBitmap = Math.ceil(physicalColumns / 8);
    const variablePart =
        variableColumns > 0 ? ROW_OVERHEAD.variableCount + ROW_OVERHEAD.variableOffset * storedVariableValues : 0;
    return ROW_OVERHEAD.header + ROW_OVERHEAD.columnCount + nullBitmap + variablePart + ROW_OVERHEAD.slot;
}
