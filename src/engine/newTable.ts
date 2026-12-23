import {
    COLUMN_TYPES,
    MAX_IN_ROW_BYTES,
    PAGE_FILL_FACTOR,
    PRIMARY_NAME_DEFAULT_MAX_LENGTH,
    SYSTEM_COLUMNS,
    presetRates,
} from '../config';
import type { EstimateLevel } from '../config';
import { expandColumns, indexRowBytes, rowOverheadBytes, sizeColumns, textValueBytes } from './rowSize';
import type { Estimate, EstimateWarning, NewTableInput, TableEstimate } from './types';

function estimateLevel(input: NewTableInput, level: EstimateLevel): Estimate {
    const system = SYSTEM_COLUMNS[input.ownership];
    const systemFixed = system.reduce((sum, column) => sum + column.bytes, 0);
    const systemIndexes = system
        .filter((column) => column.indexed)
        .reduce((sum, column) => sum + indexRowBytes(column.bytes), 0);

    // The primary name is required, so it is always filled; only its length varies.
    const nameMaxLength = input.primaryNameMaxLength ?? PRIMARY_NAME_DEFAULT_MAX_LENGTH;
    const nameLengthRate = presetRates(level, nameMaxLength).lengthRate;
    const nameBytes = textValueBytes(nameMaxLength, nameLengthRate);

    // The fill rate of text depends on how many text columns the table has; the primary name is one of them.
    const customTextColumns = expandColumns(input.columns).filter((column) => column.storage === 'variable').length;
    const custom = sizeColumns(input.columns, level, customTextColumns + 1);

    const physicalColumns = system.length + 1 + custom.physicalColumns;
    const variableColumns = 1 + custom.variableColumns;
    const storedVariableValues = 1 + custom.storedVariableValues;

    const rowOverhead = rowOverheadBytes(physicalColumns, variableColumns, storedVariableValues);
    const systemColumns = systemFixed + nameBytes;
    const customColumns = custom.fixed + custom.variable;
    const row = rowOverhead + systemColumns + customColumns;

    // The primary name is indexed for Quick Find. Hypothesis.
    const indexes = systemIndexes + indexRowBytes(nameBytes) + custom.indexes;

    const calibrationFactor = input.calibrationFactor ?? 1;
    const bytesPerRecord = (row + indexes) * PAGE_FILL_FACTOR * calibrationFactor;
    const records = Math.max(0, input.records);

    return {
        level,
        bytesPerRecord,
        totalBytes: bytesPerRecord * records,
        breakdown: {
            rowOverhead,
            systemColumns,
            customColumns,
            row,
            fixedBytes: systemFixed + custom.fixed,
            textBytes: nameBytes + custom.variable,
            indexes,
            pageFillFactor: PAGE_FILL_FACTOR,
            calibrationFactor,
        },
    };
}

function collectWarnings(input: NewTableInput, maximum: Estimate): EstimateWarning[] {
    const warnings: EstimateWarning[] = [];

    if (maximum.breakdown.row > MAX_IN_ROW_BYTES) {
        warnings.push({
            code: 'rowExceedsPage',
            message:
                'With every column filled to its maximum, a record is larger than one 8 KB database page. ' +
                'Dataverse stores the overflow separately; the estimate still counts those bytes.',
        });
    }

    const notes = new Set<string>();
    let hasHypothesis = false;
    for (const column of input.columns) {
        const spec = COLUMN_TYPES[column.type];
        if (spec.note) notes.add(spec.note);
        if (spec.hypothesis) hasHypothesis = true;
    }
    for (const note of notes) warnings.push({ code: 'notStoredInDatabase', message: note });

    if (hasHypothesis) {
        warnings.push({
            code: 'hypothesisSize',
            message: 'Some column sizes are assumptions that have not been confirmed by calibration yet.',
        });
    }

    return warnings;
}

/** Estimates the database storage of a table that does not exist yet. */
export function estimateNewTable(input: NewTableInput): TableEstimate {
    const minimum = estimateLevel(input, 'minimum');
    const expected = estimateLevel(input, 'expected');
    const maximum = estimateLevel(input, 'maximum');

    return {
        records: Math.max(0, input.records),
        minimum,
        expected,
        maximum,
        warnings: collectWarnings(input, maximum),
    };
}
