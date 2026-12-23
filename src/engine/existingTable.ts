import { MAX_IN_ROW_BYTES, PAGE_FILL_FACTOR } from '../config';
import type { EstimateLevel } from '../config';
import { rowOverheadBytes, sizePhysicalColumns } from './rowSize';
import type { Estimate, EstimateWarning, ExistingTableInput, TableEstimate } from './types';

/** One level of the estimate for a table described by its stored columns. */
export function estimateExistingLevel(input: ExistingTableInput, level: EstimateLevel): Estimate {
    const compress = input.emptyFixedTakesNoSpace === true;
    // Parts of the table are sized with the text column count of the whole table.
    const textColumns = input.columns.filter((column) => column.storage === 'variable').length;
    const system = sizePhysicalColumns(
        input.columns.filter((column) => !column.isCustom),
        level,
        textColumns,
        compress,
    );
    const custom = sizePhysicalColumns(
        input.columns.filter((column) => column.isCustom),
        level,
        textColumns,
        compress,
    );
    // Yes/No columns share bytes across the whole row, so size the row as one set.
    const all = sizePhysicalColumns(input.columns, level, textColumns, compress);

    const rowOverhead = rowOverheadBytes(all.physicalColumns, all.variableColumns, all.storedVariableValues);
    const customColumns = custom.fixed + custom.variable;
    const systemColumns = all.fixed + all.variable - customColumns;
    const row = rowOverhead + systemColumns + customColumns;
    const indexes = system.indexes + custom.indexes;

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
            fixedBytes: all.fixed,
            textBytes: all.variable,
            indexes,
            pageFillFactor: PAGE_FILL_FACTOR,
            calibrationFactor,
        },
    };
}

/** Estimates the database storage of records in a table described by its stored columns. */
export function estimateExistingTable(input: ExistingTableInput): TableEstimate {
    const minimum = estimateExistingLevel(input, 'minimum');
    const expected = estimateExistingLevel(input, 'expected');
    const maximum = estimateExistingLevel(input, 'maximum');

    const warnings: EstimateWarning[] = [];
    if (maximum.breakdown.row > MAX_IN_ROW_BYTES) {
        warnings.push({
            code: 'rowExceedsPage',
            message:
                'With every column filled to its maximum, a record is larger than one 8 KB database page. ' +
                'Dataverse stores the overflow separately; the estimate still counts those bytes.',
        });
    }

    return { records: Math.max(0, input.records), minimum, expected, maximum, warnings };
}
