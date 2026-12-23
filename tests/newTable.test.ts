import { describe, expect, it } from 'vitest';
import { estimateNewTable, formatBytes, sizeColumns } from '../src/engine';

/*
 * Numbers below are worked out by hand from the methodology.
 *
 * User-or-team table, system columns:
 *   fixed bytes: 132 (common) + 36 (owner block) = 168, in 17 columns
 *   system index rows: statecode 4+22, ownerid 16+22, owningbusinessunit 16+22 = 102
 *   (22 = 16 bytes of primary key + 6 bytes of index row overhead)
 */

describe('estimateNewTable: table with no custom columns', () => {
    const result = estimateNewTable({ ownership: 'userOrTeam', columns: [], records: 1 });

    it('maximum: primary name filled to 100 characters', () => {
        // name: 100 chars x 2 = 200 bytes
        // overhead: 4 + 2 + ceil(18/8)=3 + (2 + 2x1) + 2 = 15
        // row: 15 + 168 + 200 = 383
        // indexes: 102 + (200 + 22) = 324
        // per record: (383 + 324) x 1.1 = 777.7
        const b = result.maximum.breakdown;
        expect(b.rowOverhead).toBe(15);
        expect(b.systemColumns).toBe(368);
        expect(b.customColumns).toBe(0);
        expect(b.row).toBe(383);
        expect(b.indexes).toBe(324);
        expect(result.maximum.bytesPerRecord).toBeCloseTo(777.7, 6);
    });

    it('orders the three levels', () => {
        expect(result.minimum.bytesPerRecord).toBeLessThan(result.expected.bytesPerRecord);
        expect(result.expected.bytesPerRecord).toBeLessThan(result.maximum.bytesPerRecord);
    });
});

describe('estimateNewTable: fixed-size columns', () => {
    const input = {
        ownership: 'userOrTeam' as const,
        columns: [
            { name: 'Qty 1', type: 'wholeNumber' as const },
            { name: 'Qty 2', type: 'wholeNumber' as const },
            { name: 'Qty 3', type: 'wholeNumber' as const },
            { name: 'Qty 4', type: 'wholeNumber' as const },
            { name: 'Qty 5', type: 'wholeNumber' as const },
            { name: 'Warehouse', type: 'lookup' as const },
        ],
        records: 1_000_000,
    };
    const result = estimateNewTable(input);

    it('maximum: 5 whole numbers and 1 lookup, 1,000,000 records', () => {
        // custom: 5 x 4 + 16 = 36
        // overhead: 4 + 2 + ceil(24/8)=3 + (2 + 2) + 2 = 15
        // row: 15 + 368 + 36 = 419
        // indexes: 324 + lookup (16 + 22) = 362
        // per record: (419 + 362) x 1.1 = 859.1
        expect(result.maximum.breakdown.customColumns).toBe(36);
        expect(result.maximum.breakdown.row).toBe(419);
        expect(result.maximum.breakdown.indexes).toBe(362);
        expect(result.maximum.bytesPerRecord).toBeCloseTo(859.1, 6);
        expect(result.maximum.totalBytes).toBeCloseTo(859_100_000, 0);
    });

    it('fixed-size columns cost the same at every level', () => {
        expect(result.minimum.breakdown.customColumns).toBe(36);
        expect(result.expected.breakdown.customColumns).toBe(36);
    });
});

describe('estimateNewTable: text columns', () => {
    it('expected: one text column of 200 characters with default rates', () => {
        const result = estimateNewTable({
            ownership: 'userOrTeam',
            columns: [{ name: 'Comment', type: 'text', maxLength: 200 }],
            records: 1,
        });
        // name: 100 x 0.3 x 2 = 60 bytes, always filled
        // the table has 2 text columns, so both are expected to be filled (5 + 0.2 x 2 > 2)
        // text: 30 % of 200 would be 60 chars, capped at 50 chars for single-line text -> 50 x 2 = 100 bytes
        // overhead: 4 + 2 + ceil(19/8)=3 + (2 + 2 x 2) + 2 = 17
        // row: 17 + (168 + 60) + 100 = 345
        // indexes: 102 + (60 + 22) = 184
        // per record: (345 + 184) x 1.1 = 581.9
        const b = result.expected.breakdown;
        expect(b.rowOverhead).toBeCloseTo(17, 6);
        expect(b.systemColumns).toBeCloseTo(228, 6);
        expect(b.customColumns).toBeCloseTo(100, 6);
        expect(result.expected.bytesPerRecord).toBeCloseTo(581.9, 6);
    });

    it('user overrides replace the expected defaults', () => {
        const result = estimateNewTable({
            ownership: 'userOrTeam',
            columns: [{ name: 'Comment', type: 'text', maxLength: 200, fillRate: 1, lengthRate: 0.5 }],
            records: 1,
        });
        // text: 1 x (200 x 0.5 x 2) = 200 bytes
        expect(result.expected.breakdown.customColumns).toBeCloseTo(200, 6);
        // minimum never goes above its own preset: length 10 % -> 200 x 0.1 x 2 = 40 bytes;
        // with 2 text columns the minimum fill rate is also 100 % (2 + 0.1 x 2 > 2)
        expect(result.minimum.breakdown.customColumns).toBeCloseTo(40, 6);
    });
});

describe('sizeColumns: special types', () => {
    it('Yes/No columns share bytes, one byte per 8 columns', () => {
        const nine = Array.from({ length: 9 }, (_, i) => ({ name: `Flag ${i + 1}`, type: 'boolean' as const }));
        expect(sizeColumns(nine, 'maximum').fixed).toBe(2);
        expect(sizeColumns(nine.slice(0, 8), 'maximum').fixed).toBe(1);
    });

    it('the first currency column adds the currency lookup and exchange rate', () => {
        // value + base: 16; currency lookup: 16; exchange rate: 13
        const one = sizeColumns([{ name: 'Amount', type: 'currency' }], 'maximum');
        expect(one.fixed).toBe(45);
        expect(one.physicalColumns).toBe(4);
        expect(one.indexes).toBe(38);
        // a second currency column adds only its own 16 bytes
        const two = sizeColumns(
            [
                { name: 'Amount', type: 'currency' },
                { name: 'Tax', type: 'currency' },
            ],
            'maximum',
        );
        expect(two.fixed).toBe(61);
    });

    it('calculated, file and image columns take no database bytes', () => {
        const size = sizeColumns(
            [
                { name: 'Total', type: 'calculated' },
                { name: 'Scan', type: 'file' },
                { name: 'Photo', type: 'image' },
            ],
            'maximum',
        );
        expect(size.fixed + size.variable).toBe(0);
        expect(size.physicalColumns).toBe(0);
    });
});

describe('estimateNewTable: ownership, calibration, warnings', () => {
    it('organization-owned tables have a smaller system block', () => {
        // 132 (common) + 16 (organizationid) = 148, plus the 200-byte name
        const result = estimateNewTable({ ownership: 'organization', columns: [], records: 1 });
        expect(result.maximum.breakdown.systemColumns).toBe(348);
    });

    it('the calibration factor scales the result', () => {
        const base = estimateNewTable({ ownership: 'userOrTeam', columns: [], records: 10 });
        const calibrated = estimateNewTable({ ownership: 'userOrTeam', columns: [], records: 10, calibrationFactor: 1.5 });
        expect(calibrated.maximum.totalBytes).toBeCloseTo(base.maximum.totalBytes * 1.5, 6);
    });

    it('warns when a full record does not fit one page', () => {
        const result = estimateNewTable({
            ownership: 'userOrTeam',
            columns: [{ name: 'Notes', type: 'multilineText', maxLength: 10000 }],
            records: 1,
        });
        expect(result.warnings.map((w) => w.code)).toContain('rowExceedsPage');
    });

    it('warns about file columns and unconfirmed sizes', () => {
        const result = estimateNewTable({
            ownership: 'userOrTeam',
            columns: [
                { name: 'Scan', type: 'file' },
                { name: 'Rate', type: 'decimal' },
            ],
            records: 1,
        });
        const codes = result.warnings.map((w) => w.code);
        expect(codes).toContain('notStoredInDatabase');
        expect(codes).toContain('hypothesisSize');
    });
});

describe('formatBytes', () => {
    it('uses binary units', () => {
        expect(formatBytes(0)).toBe('0 B');
        expect(formatBytes(512)).toBe('512 B');
        expect(formatBytes(1024)).toBe('1.00 KB');
        expect(formatBytes(859_100_000)).toBe('819 MB');
        expect(formatBytes(5 * 1024 ** 3)).toBe('5.00 GB');
    });
});
