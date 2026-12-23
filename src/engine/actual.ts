export interface ActualSizeInput {
    /** Size of the table reported by the Power Platform admin center, in megabytes. */
    tableSizeMb: number;
    /** Number of records the table holds now. */
    currentRecords: number;
    /** Number of records to estimate. */
    newRecords: number;
}

export interface ActualSizeEstimate {
    /** Real average size of one record, indexes included. */
    bytesPerRecord: number;
    totalBytes: number;
}

const BYTES_PER_MB = 1024 * 1024;

/** Estimates new records from the measured size of the table. `null` when the input cannot give an answer. */
export function estimateFromActualSize(input: ActualSizeInput): ActualSizeEstimate | null {
    if (!(input.tableSizeMb > 0) || !(input.currentRecords > 0)) return null;
    const bytesPerRecord = (input.tableSizeMb * BYTES_PER_MB) / input.currentRecords;
    return { bytesPerRecord, totalBytes: bytesPerRecord * Math.max(0, input.newRecords) };
}

/**
 * How far the model is from the measurement: actual size divided by the model size.
 * 1 means the model matches; 0.5 means the model estimates twice the real size.
 */
export function calibrationFactor(actualBytesPerRecord: number, modelBytesPerRecord: number): number | null {
    if (!(actualBytesPerRecord > 0) || !(modelBytesPerRecord > 0)) return null;
    return actualBytesPerRecord / modelBytesPerRecord;
}
