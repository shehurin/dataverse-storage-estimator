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

/** Average text length per estimate level, as a share of the maximum length. Hypotheses. */
export const LEVEL_DEFAULTS = {
    minimum: { lengthRate: 0.1 },
    expected: { lengthRate: 0.3 },
    maximum: { lengthRate: 1 },
} as const;

export type EstimateLevel = keyof typeof LEVEL_DEFAULTS;

/**
 * Defaults for text columns. Hypotheses, fitted on three real tables (contact, account, activityparty)
 * and still to be confirmed on tables that were not part of the fit.
 *
 * Fill rate depends on how wide the table is: a narrow table has nearly all of its text columns filled,
 * a wide one leaves most of them empty. The expected number of filled text columns is
 * `filledBase + filledShare x n`, never more than `n`.
 *
 * The average length is capped in characters: real names and codes are short whatever the maximum is,
 * and nobody fills a 100,000-character column to 30 %. Long columns are also filled less often.
 */
export const TEXT_DEFAULTS = {
    /** A column longer than this many characters counts as long text. */
    longTextThreshold: 1000,
    /** `maxAverageChars`: cap for single-line text; `maxAverageCharsMultiline`: cap for multiline text. */
    minimum: { maxAverageChars: 20, maxAverageCharsMultiline: 50, longTextFillRate: 0.1, filledBase: 2, filledShare: 0.1 },
    expected: { maxAverageChars: 50, maxAverageCharsMultiline: 200, longTextFillRate: 0.3, filledBase: 5, filledShare: 0.2 },
} as const;

/**
 * Default fill rate and length rate of a text column.
 * @param maxLength maximum length of the column, in characters
 * @param textColumnCount number of text columns in the whole table, this one included
 * @param multiline multiline text holds longer values than a single-line column of the same maximum length
 */
export function presetRates(
    level: EstimateLevel,
    maxLength: number,
    textColumnCount = 1,
    multiline = false,
): { fillRate: number; lengthRate: number } {
    if (level === 'maximum') return { fillRate: 1, lengthRate: 1 };
    const text = TEXT_DEFAULTS[level];
    const baseLength = LEVEL_DEFAULTS[level].lengthRate;
    const cap = multiline ? text.maxAverageCharsMultiline : text.maxAverageChars;
    const lengthRate = maxLength > 0 ? Math.min(baseLength, cap / maxLength) : baseLength;

    const count = Math.max(1, textColumnCount);
    const widthFillRate = Math.min(count, text.filledBase + text.filledShare * count) / count;
    const fillRate =
        maxLength > TEXT_DEFAULTS.longTextThreshold ? Math.min(widthFillRate, text.longTextFillRate) : widthFillRate;
    return { fillRate, lengthRate };
}
