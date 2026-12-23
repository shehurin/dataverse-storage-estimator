import type { ColumnType, EstimateLevel, Ownership } from '../config';

/** A column the user plans to create. */
export interface ColumnInput {
    name: string;
    type: ColumnType;
    /** Maximum length in characters. Text types only; falls back to the type default. */
    maxLength?: number;
    /** Share of records where the column has a value, 0..1. Overrides the "expected" default. */
    fillRate?: number;
    /** Average length as a share of the maximum, 0..1. Overrides the "expected" default. */
    lengthRate?: number;
}

export interface NewTableInput {
    ownership: Ownership;
    /** Maximum length of the primary name column, in characters. */
    primaryNameMaxLength?: number;
    columns: ColumnInput[];
    records: number;
    /** Correction factor from calibration. 1 when the environment is not calibrated. */
    calibrationFactor?: number;
}

/**
 * A column as it is physically stored. Planned columns are expanded into these;
 * columns of an existing table are mapped to these from metadata.
 */
export interface PhysicalColumn {
    name: string;
    storage: 'fixed' | 'variable' | 'bit';
    /** Bytes per row. `fixed` storage only. */
    bytes?: number;
    /** Maximum length in characters. `variable` storage only. */
    maxLength?: number;
    /** Multiline text. `variable` storage only. */
    multiline?: boolean;
    /** Dataverse keeps an index on this column. */
    indexed?: boolean;
    /** Counted under "your columns" in the breakdown; otherwise under "system columns". */
    isCustom?: boolean;
    /** Stored, but Dataverse does not return it in queries, so a sample cannot measure it. */
    notReadable?: boolean;
    /** The value is always present (primary name), so only its length varies. */
    alwaysFilled?: boolean;
    fillRate?: number;
    lengthRate?: number;
}

export interface ExistingTableInput {
    /** Every stored column of the table, system columns included. */
    columns: PhysicalColumn[];
    /** Number of records to estimate. */
    records: number;
    calibrationFactor?: number;
    /**
     * Count a fixed-size column only for the share of records where it has a value.
     * Models a database that compresses empty values. Needs `fillRate` on fixed-size columns.
     */
    emptyFixedTakesNoSpace?: boolean;
}

/** What one record is made of, in bytes. */
export interface RecordBreakdown {
    rowOverhead: number;
    systemColumns: number;
    customColumns: number;
    /** Sum of the three above: the data row. */
    row: number;
    /** The same columns split another way: bytes of fixed-size columns, system and custom together. */
    fixedBytes: number;
    /** Bytes of text values, system and custom together. */
    textBytes: number;
    indexes: number;
    pageFillFactor: number;
    calibrationFactor: number;
}

export interface Estimate {
    level: EstimateLevel;
    bytesPerRecord: number;
    totalBytes: number;
    breakdown: RecordBreakdown;
}

export type WarningCode = 'rowExceedsPage' | 'notStoredInDatabase' | 'hypothesisSize';

export interface EstimateWarning {
    code: WarningCode;
    message: string;
}

export interface TableEstimate {
    records: number;
    minimum: Estimate;
    expected: Estimate;
    maximum: Estimate;
    warnings: EstimateWarning[];
}
