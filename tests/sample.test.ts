import { describe, expect, it } from 'vitest';
import { summarizeSample } from '../src/dataverse/sample';
import { estimateFromSample } from '../src/engine';
import type { PhysicalColumn } from '../src/engine';

const COLUMNS: PhysicalColumn[] = [
    { name: 'new_itemid', storage: 'fixed', bytes: 16 },
    { name: 'new_name', storage: 'variable', maxLength: 100, indexed: true, alwaysFilled: true },
    { name: 'new_qty', storage: 'fixed', bytes: 4, isCustom: true },
    { name: 'new_owner', storage: 'fixed', bytes: 16, isCustom: true },
    { name: 'new_note', storage: 'variable', maxLength: 2000, multiline: true, isCustom: true },
];

const RECORDS: Record<string, unknown>[] = [
    { new_itemid: 'a', new_name: 'x'.repeat(10), new_qty: 5, _new_owner_value: 'u1', new_note: 'n'.repeat(400) },
    { new_itemid: 'b', new_name: 'x'.repeat(20), new_qty: null },
    { new_itemid: 'c', new_name: 'x'.repeat(30), new_qty: 0, new_note: '' },
    { new_itemid: 'd', new_name: 'x'.repeat(20) },
];

describe('summarizeSample', () => {
    const sample = summarizeSample(RECORDS, COLUMNS);

    it('counts how often each column has a value', () => {
        expect(sample.records).toBe(4);
        expect(sample.stats.new_itemid.fillRate).toBe(1);
        // 5 and 0 are values; null and a missing property are not
        expect(sample.stats.new_qty.fillRate).toBe(0.5);
        // an empty string is not a value
        expect(sample.stats.new_note.fillRate).toBe(0.25);
    });

    it('counts the columns that had any value', () => {
        expect(sample.columnsWithValues).toBe(5);
    });

    it('finds lookups under their Web API name', () => {
        expect(sample.stats.new_owner.fillRate).toBe(0.25);
    });

    it('averages text length over the values that are present', () => {
        expect(sample.stats.new_name.averageChars).toBe(20);
        expect(sample.stats.new_note.averageChars).toBe(400);
        expect(sample.stats.new_qty.averageChars).toBe(undefined);
    });

    it('an empty sample gives no statistics', () => {
        expect(summarizeSample([], COLUMNS)).toEqual({ records: 0, stats: {}, columnsWithValues: 0, columnsUnread: 0 });
    });
});

describe('estimateFromSample', () => {
    const { stats } = summarizeSample(RECORDS, COLUMNS);
    const result = estimateFromSample({ columns: COLUMNS, stats, records: 1000 });

    it('uses the measured fill and length instead of the defaults', () => {
        // fixed: 16 + 4 + 16 = 36
        // text: name 1 x 20 x 2 = 40; note 0.25 x 400 x 2 = 200 -> 240
        // overhead: 4 + 2 + ceil(5/8)=1 + (2 + 2 x 1.25) + 2 = 13.5
        // row: 13.5 + 36 + 240 = 289.5
        // indexes: name 40 + 22 = 62
        // per record: (289.5 + 62) x 1.1 = 386.65
        expect(result.full.breakdown.fixedBytes).toBe(36);
        expect(result.full.breakdown.textBytes).toBeCloseTo(240, 6);
        expect(result.full.breakdown.rowOverhead).toBeCloseTo(13.5, 6);
        expect(result.full.bytesPerRecord).toBeCloseTo(386.65, 6);
        expect(result.full.totalBytes).toBeCloseTo(386_650, 3);
    });

    it('second figure: empty fixed-size columns take no space', () => {
        // fixed: id 16 x 1 + qty 4 x 0.5 + owner 16 x 0.25 = 22
        // row: 13.5 + 22 + 240 = 275.5; per record: (275.5 + 62) x 1.1 = 371.25
        expect(result.emptyFixedFree.breakdown.fixedBytes).toBe(22);
        expect(result.emptyFixedFree.bytesPerRecord).toBeCloseTo(371.25, 6);
    });
});
