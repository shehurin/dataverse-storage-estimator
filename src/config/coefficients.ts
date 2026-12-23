/**
 * Coefficients of the storage model. All of them are starting values
 * that calibration against real tables is expected to adjust.
 */

/** SQL Server row overhead, in bytes. */
export const ROW_OVERHEAD = {
    /** Row header. */
    header: 4,
    /** Column count. */
    columnCount: 2,
    /** Count of variable-length columns; present when the row has any. */
    variableCount: 2,
    /** Offset entry per stored variable-length value. */
    variableOffset: 2,
    /** Entry in the page slot array. */
    slot: 2,
} as const;

/** Values above this size leave the row; a pointer stays behind. */
export const LOB = {
    inRowLimitBytes: 8000,
    pointerBytes: 24,
} as const;

/** SQL Server cannot keep more than this many bytes of a row on one page. */
export const MAX_IN_ROW_BYTES = 8060;

/** Each index row repeats the primary key (16) and has its own overhead. Hypothesis. */
export const INDEX_ROW = {
    primaryKeyBytes: 16,
    overheadBytes: 6,
} as const;

/** Pages are not filled completely. Hypothesis. */
export const PAGE_FILL_FACTOR = 1.1;

/** Fill rate and average text length per estimate level, as fractions. Hypotheses. */
export const LEVEL_DEFAULTS = {
    minimum: { fillRate: 0.3, lengthRate: 0.1 },
    expected: { fillRate: 0.7, lengthRate: 0.3 },
    maximum: { fillRate: 1, lengthRate: 1 },
} as const;

export type EstimateLevel = keyof typeof LEVEL_DEFAULTS;

/**
 * Long text needs its own defaults: nobody fills a 100,000-character column to 30 %.
 * The average length is capped in characters, and long columns are filled less often. Hypotheses.
 */
export const TEXT_DEFAULTS = {
    /** A column longer than this many characters counts as long text. */
    longTextThreshold: 1000,
    minimum: { maxAverageChars: 50, longTextFillRate: 0.1 },
    expected: { maxAverageChars: 200, longTextFillRate: 0.3 },
} as const;

/** Default fill rate and length rate of a text column with the given maximum length. */
export function presetRates(level: EstimateLevel, maxLength: number): { fillRate: number; lengthRate: number } {
    if (level === 'maximum') return { fillRate: 1, lengthRate: 1 };
    const base = LEVEL_DEFAULTS[level];
    const text = TEXT_DEFAULTS[level];
    const lengthRate = maxLength > 0 ? Math.min(base.lengthRate, text.maxAverageChars / maxLength) : base.lengthRate;
    const fillRate = maxLength > TEXT_DEFAULTS.longTextThreshold ? text.longTextFillRate : base.fillRate;
    return { fillRate, lengthRate };
}
