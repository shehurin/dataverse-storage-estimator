import { estimateExistingLevel } from './existingTable';
import type { Estimate, PhysicalColumn } from './types';

/** What a sample of records says about one column. */
export interface ColumnStat {
    /** Share of sampled records where the column has a value, 0..1. */
    fillRate: number;
    /** Average length of the values that are present, in characters. Text columns only. */
    averageChars?: number;
}

export interface SampleInput {
    columns: PhysicalColumn[];
    /** Measured statistics by column name. Columns without statistics keep the model defaults. */
    stats: Record<string, ColumnStat>;
    /** Number of records to estimate. */
    records: number;
    calibrationFactor?: number;
}

export interface SampleEstimate {
    /** Fixed-size columns take their full size in every record. */
    full: Estimate;
    /** Fixed-size columns take space only where they have a value, as in a database that compresses empty values. */
    emptyFixedFree: Estimate;
}

/** Replaces the default fill and length rates of the columns with the measured ones. */
export function applySample(columns: PhysicalColumn[], stats: Record<string, ColumnStat>): PhysicalColumn[] {
    return columns.map((column) => {
        const stat = stats[column.name];
        if (!stat) return column;
        if (column.storage !== 'variable') return { ...column, fillRate: stat.fillRate };
        const maxLength = column.maxLength ?? 0;
        const lengthRate = maxLength > 0 ? Math.min(1, (stat.averageChars ?? 0) / maxLength) : 0;
        return { ...column, fillRate: stat.fillRate, lengthRate, alwaysFilled: false };
    });
}

/** Estimates records from the measured fill of every column. */
export function estimateFromSample(input: SampleInput): SampleEstimate {
    const columns = applySample(input.columns, input.stats);
    const base = { columns, records: input.records, calibrationFactor: input.calibrationFactor };
    return {
        full: estimateExistingLevel(base, 'expected'),
        emptyFixedFree: estimateExistingLevel({ ...base, emptyFixedTakesNoSpace: true }, 'expected'),
    };
}
