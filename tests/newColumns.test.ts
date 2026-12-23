import { describe, expect, it } from 'vitest';
import { estimateExistingTable, estimateNewColumns } from '../src/engine';
import type { ColumnInput, PhysicalColumn } from '../src/engine';

// A table with 10 stored columns: 8 fixed-size, 1 Yes/No, 1 text (the primary name).
const EXISTING: PhysicalColumn[] = [
    { name: 'new_itemid', storage: 'fixed', bytes: 16 },
    { name: 'new_name', storage: 'variable', maxLength: 100, indexed: true, alwaysFilled: true },
    { name: 'ownerid', storage: 'fixed', bytes: 20, indexed: true },
    { name: 'statecode', storage: 'fixed', bytes: 4, indexed: true },
    { name: 'statuscode', storage: 'fixed', bytes: 4 },
    { name: 'createdon', storage: 'fixed', bytes: 8 },
    { name: 'modifiedon', storage: 'fixed', bytes: 8 },
    { name: 'createdby', storage: 'fixed', bytes: 16 },
    { name: 'modifiedby', storage: 'fixed', bytes: 16 },
    { name: 'new_flag', storage: 'bit', isCustom: true },
];

const NEW_COLUMNS: ColumnInput[] = [
    { name: 'Qty 1', type: 'wholeNumber' },
    { name: 'Qty 2', type: 'wholeNumber' },
    { name: 'Qty 3', type: 'wholeNumber' },
    { name: 'Qty 4', type: 'wholeNumber' },
    { name: 'Qty 5', type: 'wholeNumber' },
    { name: 'Warehouse', type: 'lookup' },
    { name: 'Comment', type: 'text', maxLength: 200 },
    { name: 'Checked', type: 'boolean' },
];

describe('estimateNewColumns: impact on existing records', () => {
    const result = estimateNewColumns({
        existingColumns: EXISTING,
        newColumns: NEW_COLUMNS,
        existingRecords: 10_000_000,
        backfillRate: 0.4,
        additionalRecords: 0,
        level: 'expected',
    });

    it('breaks the growth of one record into its parts', () => {
        // fixed: 5 x 4 + 16 = 36; the new Yes/No column fits the byte the table already has -> +0
        // empty-column bitmap: ceil(18/8)=3 - ceil(10/8)=2 -> 1
        // index: lookup 16 + 22 = 38
        // text: the table will have 2 text columns; 200 chars -> capped at 50 chars = 100 bytes,
        //       plus 2 bytes of offset, in 40 % of records -> 0.4 x 102 = 40.8
        expect(result.breakdown.fixedBytes).toBe(36);
        expect(result.breakdown.nullBitmapBytes).toBe(1);
        expect(result.breakdown.indexBytes).toBe(38);
        expect(result.breakdown.textBytes).toBeCloseTo(40.8, 6);
    });

    it('immediately: only the index of the new lookup', () => {
        // 38 x 1.1 = 41.8 bytes per record
        expect(result.immediately.bytesPerRecord).toBeCloseTo(41.8, 6);
        expect(result.immediately.totalBytes).toBeCloseTo(418_000_000, 0);
    });

    it('ceiling: every record rewritten, columns still empty', () => {
        // (36 + 1 + 38) x 1.1 = 82.5 bytes per record
        expect(result.ceiling.bytesPerRecord).toBeCloseTo(82.5, 6);
        expect(result.ceiling.totalBytes).toBeCloseTo(825_000_000, 0);
    });

    it('with backfill: the ceiling plus the text written into 40 % of records', () => {
        // (75 + 40.8) x 1.1 = 127.38 bytes per record
        expect(result.withBackfill.bytesPerRecord).toBeCloseTo(127.38, 6);
        expect(result.withBackfill.totalBytes).toBeCloseTo(1_273_800_000, 0);
    });

    it('fixed-size columns cost the same whatever the backfill', () => {
        const none = estimateNewColumns({
            existingColumns: EXISTING,
            newColumns: NEW_COLUMNS,
            existingRecords: 10_000_000,
            backfillRate: 0,
            additionalRecords: 0,
            level: 'expected',
        });
        expect(none.ceiling.bytesPerRecord).toBeCloseTo(82.5, 6);
        expect(none.withBackfill.bytesPerRecord).toBeCloseTo(82.5, 6);
    });

    it('maximum: text at full length', () => {
        const max = estimateNewColumns({
            existingColumns: EXISTING,
            newColumns: NEW_COLUMNS,
            existingRecords: 1,
            backfillRate: 0.4,
            additionalRecords: 0,
            level: 'maximum',
        });
        // text: 0.4 x (200 x 2 + 2) = 160.8; (75 + 160.8) x 1.1 = 259.38
        expect(max.withBackfill.bytesPerRecord).toBeCloseTo(259.38, 6);
    });
});

describe('estimateNewColumns: special cases', () => {
    const base = { existingRecords: 1, backfillRate: 0, additionalRecords: 0, level: 'expected' as const };

    it('text-only columns cost nothing until they are filled', () => {
        const result = estimateNewColumns({
            ...base,
            existingColumns: EXISTING.slice(0, 8),
            newColumns: [{ name: 'Comment', type: 'text', maxLength: 200 }],
        });
        // 8 -> 9 columns: the bitmap grows from 1 to 2 bytes; nothing else
        expect(result.immediately.bytesPerRecord).toBe(0);
        expect(result.ceiling.bytesPerRecord).toBeCloseTo(1.1, 6);
    });

    it('the first currency column brings the currency lookup and exchange rate', () => {
        const result = estimateNewColumns({ ...base, existingColumns: EXISTING, newColumns: [{ name: 'Amount', type: 'currency' }] });
        // value 8 + base 8 + currency lookup 16 + exchange rate 13 = 45; index of the lookup 38
        expect(result.breakdown.fixedBytes).toBe(45);
        expect(result.breakdown.indexBytes).toBe(38);
    });

    it('a table that already has currency columns gets only the new value and its base twin', () => {
        const withCurrency: PhysicalColumn[] = [...EXISTING, { name: 'transactioncurrencyid', storage: 'fixed', bytes: 16, indexed: true }];
        const result = estimateNewColumns({ ...base, existingColumns: withCurrency, newColumns: [{ name: 'Amount', type: 'currency' }] });
        expect(result.breakdown.fixedBytes).toBe(16);
        expect(result.breakdown.indexBytes).toBe(0);
    });

    it('nine Yes/No columns need a second byte', () => {
        const flags = Array.from({ length: 8 }, (_, i) => ({ name: `Flag ${i}`, type: 'boolean' as const }));
        // the table has 1 Yes/No column; 1 + 8 = 9 -> 2 bytes instead of 1
        const result = estimateNewColumns({ ...base, existingColumns: EXISTING, newColumns: flags });
        expect(result.breakdown.fixedBytes).toBe(1);
    });
});

describe('estimateNewColumns: additional records', () => {
    it('are sized as records of the table with old and new columns together', () => {
        const result = estimateNewColumns({
            existingColumns: EXISTING,
            newColumns: [{ name: 'Qty', type: 'wholeNumber' }],
            existingRecords: 100,
            backfillRate: 0,
            additionalRecords: 5000,
            level: 'expected',
        });
        const whole = estimateExistingTable({
            columns: [...EXISTING, { name: 'Qty', storage: 'fixed', bytes: 4, indexed: undefined, isCustom: true }],
            records: 5000,
        });
        expect(result.additional?.expected.totalBytes).toBeCloseTo(whole.expected.totalBytes, 6);
        // one more whole number: 4 bytes x 1.1 on top of the record without it
        const before = estimateExistingTable({ columns: EXISTING, records: 5000 });
        expect(whole.expected.bytesPerRecord - before.expected.bytesPerRecord).toBeCloseTo(4.4, 6);
    });

    it('are not estimated when none are asked for', () => {
        const result = estimateNewColumns({
            existingColumns: EXISTING,
            newColumns: [{ name: 'Qty', type: 'wholeNumber' }],
            existingRecords: 100,
            backfillRate: 0,
            additionalRecords: 0,
            level: 'expected',
        });
        expect(result.additional).toBe(null);
    });
});
