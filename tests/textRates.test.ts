import { describe, expect, it } from 'vitest';
import { presetRates } from '../src/config';
import { estimateNewTable } from '../src/engine';

describe('presetRates: default fill and length of text columns', () => {
    it('short text keeps the plain defaults', () => {
        // 100 chars: 30 % is 30 chars, under the 200-char cap
        expect(presetRates('expected', 100)).toEqual({ fillRate: 0.7, lengthRate: 0.3 });
        expect(presetRates('minimum', 100)).toEqual({ fillRate: 0.3, lengthRate: 0.1 });
    });

    it('long text: average length is capped in characters and the column is filled less often', () => {
        // 2,000 chars: capped at 200 chars = 10 % of the maximum; long text is filled in 30 % of records
        expect(presetRates('expected', 2000)).toEqual({ fillRate: 0.3, lengthRate: 0.1 });
        // minimum: 50 chars = 2.5 %, filled in 10 % of records
        expect(presetRates('minimum', 2000)).toEqual({ fillRate: 0.1, lengthRate: 0.025 });
    });

    it('the cap also applies to medium text that is not "long"', () => {
        // 800 chars: 30 % would be 240 chars, capped at 200 chars = 25 %; fill rate stays at 70 %
        expect(presetRates('expected', 800)).toEqual({ fillRate: 0.7, lengthRate: 0.25 });
    });

    it('maximum is always full', () => {
        expect(presetRates('maximum', 1_048_576)).toEqual({ fillRate: 1, lengthRate: 1 });
    });
});

describe('estimateNewTable: long text no longer dominates the expected estimate', () => {
    it('expected: a 100,000-character column adds 120 bytes, not 42,000', () => {
        const result = estimateNewTable({
            ownership: 'userOrTeam',
            columns: [{ name: 'Notes', type: 'multilineText', maxLength: 100_000 }],
            records: 1,
        });
        // average value: 200 chars x 2 = 400 bytes; filled in 30 % of records -> 120 bytes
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
});
