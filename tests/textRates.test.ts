import { describe, expect, it } from 'vitest';
import { presetRates } from '../src/config';
import { estimateNewTable } from '../src/engine';

describe('presetRates: fill rate depends on how many text columns the table has', () => {
    it('narrow table: every text column is expected to be filled', () => {
        // 5 text columns: 5 + 0.2 x 5 = 6 filled, capped at 5 -> 100 %
        expect(presetRates('expected', 100, 5).fillRate).toBe(1);
        // minimum: 2 + 0.1 x 5 = 2.5 filled of 5 -> 50 %
        expect(presetRates('minimum', 100, 5).fillRate).toBe(0.5);
    });

    it('wide table: most text columns are expected to be empty', () => {
        // 70 text columns: 5 + 0.2 x 70 = 19 filled -> 19/70
        expect(presetRates('expected', 100, 70).fillRate).toBeCloseTo(19 / 70, 10);
        // minimum: 2 + 0.1 x 70 = 9 filled -> 9/70
        expect(presetRates('minimum', 100, 70).fillRate).toBeCloseTo(9 / 70, 10);
    });

    it('a single column is the whole table, so it counts as filled', () => {
        expect(presetRates('expected', 100)).toEqual({ fillRate: 1, lengthRate: 0.3 });
    });
});

describe('presetRates: average length', () => {
    it('short text: 30 % of the maximum, 10 % at the minimum level', () => {
        expect(presetRates('expected', 100, 10).lengthRate).toBe(0.3);
        expect(presetRates('minimum', 100, 10).lengthRate).toBe(0.1);
    });

    it('single-line text is capped at 50 characters (20 at the minimum level)', () => {
        // a primary name of 850 chars: 30 % would be 255 chars, capped at 50 chars
        expect(presetRates('expected', 850, 10).lengthRate).toBeCloseTo(50 / 850, 10);
        expect(presetRates('minimum', 850, 10).lengthRate).toBeCloseTo(20 / 850, 10);
        // 100 chars: 30 chars is under the cap
        expect(presetRates('expected', 100, 10).lengthRate).toBe(0.3);
    });

    it('multiline text is capped at 200 characters (50 at the minimum level)', () => {
        // 800 chars: 30 % would be 240 chars, capped at 200 chars = 25 %
        expect(presetRates('expected', 800, 10, true).lengthRate).toBe(0.25);
        // 2,000 chars: 200 chars = 10 %; 50 chars = 2.5 %
        expect(presetRates('expected', 2000, 10, true).lengthRate).toBe(0.1);
        expect(presetRates('minimum', 2000, 10, true).lengthRate).toBe(0.025);
    });
});

describe('presetRates: long text is filled less often', () => {
    it('columns above 1,000 characters are filled in at most 30 % of records (10 % at the minimum level)', () => {
        // narrow table: the width rule alone would say 100 %
        expect(presetRates('expected', 2000, 3).fillRate).toBe(0.3);
        expect(presetRates('minimum', 2000, 3).fillRate).toBe(0.1);
    });

    it('in a very wide table the width rule can be even lower than the long-text limit', () => {
        // 200 text columns: (5 + 40) / 200 = 22.5 %, below 30 %
        expect(presetRates('expected', 2000, 200).fillRate).toBeCloseTo(0.225, 10);
    });

    it('maximum is always full', () => {
        expect(presetRates('maximum', 1_048_576, 200)).toEqual({ fillRate: 1, lengthRate: 1 });
    });
});

describe('estimateNewTable with the text defaults', () => {
    it('expected: a 100,000-character column adds 120 bytes, not 42,000', () => {
        const result = estimateNewTable({
            ownership: 'userOrTeam',
            columns: [{ name: 'Notes', type: 'multilineText', maxLength: 100_000 }],
            records: 1,
        });
        // average value: 200 chars x 2 = 400 bytes; long text is filled in 30 % of records -> 120 bytes
        expect(result.expected.breakdown.customColumns).toBeCloseTo(120, 6);
        // minimum: 50 chars x 2 = 100 bytes; filled in 10 % -> 10 bytes
        expect(result.minimum.breakdown.customColumns).toBeCloseTo(10, 6);
    });

    it('a value typed by the user is used as is, without the cap', () => {
        const result = estimateNewTable({
            ownership: 'userOrTeam',
            columns: [{ name: 'Notes', type: 'multilineText', maxLength: 10_000, fillRate: 1, lengthRate: 0.5 }],
            records: 1,
        });
        // 10,000 x 0.5 x 2 = 10,000 bytes; above the 8,000-byte in-row limit, so + 24 bytes of pointer
        expect(result.expected.breakdown.customColumns).toBeCloseTo(10_024, 6);
    });

    it('wide table: 39 short text columns plus the primary name', () => {
        const columns = Array.from({ length: 39 }, (_, i) => ({ name: `Text ${i + 1}`, type: 'text' as const, maxLength: 100 }));
        const result = estimateNewTable({ ownership: 'userOrTeam', columns, records: 1 });
        // 40 text columns in the table: 5 + 0.2 x 40 = 13 filled -> fill rate 13/40 = 0.325
        // each value: 100 x 0.3 x 2 = 60 bytes -> 39 x 0.325 x 60 = 760.5 bytes
        expect(result.expected.breakdown.customColumns).toBeCloseTo(760.5, 6);
    });
});
