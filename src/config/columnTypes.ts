/**
 * Byte sizes per Dataverse column type.
 *
 * Dataverse runs on Azure SQL, so sizes follow SQL Server row storage rules.
 * Entries with `hypothesis: true` are assumptions that calibration must confirm.
 */

export type ColumnType =
    | 'text'
    | 'multilineText'
    | 'wholeNumber'
    | 'bigInt'
    | 'decimal'
    | 'float'
    | 'currency'
    | 'dateTime'
    | 'boolean'
    | 'choice'
    | 'multiChoice'
    | 'lookup'
    | 'customer'
    | 'uniqueIdentifier'
    | 'calculated'
    | 'file'
    | 'image';

/**
 * fixed    - always takes `fixedBytes`, even when the value is empty
 * variable - takes 2 bytes per stored character, nothing when empty
 * bit      - Yes/No columns share bytes: one byte per 8 columns
 * none     - not stored in the table row (or out of scope for database storage)
 */
export type StorageKind = 'fixed' | 'variable' | 'bit' | 'none';

export interface ColumnTypeSpec {
    label: string;
    storage: StorageKind;
    /** Bytes per row for `fixed` storage. */
    fixedBytes?: number;
    /** Default maximum length in characters for `variable` storage. */
    defaultMaxLength?: number;
    /** Dataverse creates an index for this column type. */
    indexed?: boolean;
    /** The size is an assumption, not a documented fact. */
    hypothesis?: boolean;
    /** Shown to the user next to the result when a column of this type is present. */
    note?: string;
}

export const COLUMN_TYPES: Record<ColumnType, ColumnTypeSpec> = {
    text: { label: 'Text', storage: 'variable', defaultMaxLength: 100 },
    multilineText: { label: 'Multiline text', storage: 'variable', defaultMaxLength: 2000 },
    wholeNumber: { label: 'Whole number', storage: 'fixed', fixedBytes: 4 },
    bigInt: { label: 'Big integer', storage: 'fixed', fixedBytes: 8 },
    decimal: { label: 'Decimal', storage: 'fixed', fixedBytes: 13, hypothesis: true },
    float: { label: 'Float', storage: 'fixed', fixedBytes: 8 },
    // The value plus its "_base" twin in the base currency.
    currency: { label: 'Currency', storage: 'fixed', fixedBytes: 16 },
    dateTime: { label: 'Date and time', storage: 'fixed', fixedBytes: 8 },
    boolean: { label: 'Yes/No', storage: 'bit' },
    choice: { label: 'Choice', storage: 'fixed', fixedBytes: 4 },
    // Stored as text: selected values separated by commas.
    multiChoice: { label: 'Choices (multi-select)', storage: 'variable', defaultMaxLength: 100, hypothesis: true },
    lookup: { label: 'Lookup', storage: 'fixed', fixedBytes: 16, indexed: true },
    // Reference (16) plus the type of the referenced table (4).
    customer: { label: 'Customer', storage: 'fixed', fixedBytes: 20, indexed: true, hypothesis: true },
    uniqueIdentifier: { label: 'Unique identifier', storage: 'fixed', fixedBytes: 16 },
    calculated: {
        label: 'Calculated / formula',
        storage: 'none',
        note: 'Calculated and formula columns are computed on read and take no database storage.',
    },
    file: {
        label: 'File',
        storage: 'none',
        note: 'File columns are stored in file capacity, which this version does not estimate.',
    },
    image: {
        label: 'Image',
        storage: 'none',
        note: 'Image columns are stored in file capacity, which this version does not estimate.',
    },
};

/** Unicode text takes 2 bytes per character. */
export const BYTES_PER_CHAR = 2;

/**
 * The first currency column adds two table-level columns:
 * the currency lookup (16, indexed) and the exchange rate (decimal, 13).
 */
export const CURRENCY_TABLE_EXTRA = {
    currencyLookupBytes: 16,
    exchangeRateBytes: 13,
} as const;
