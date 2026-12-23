import { describe, expect, it } from 'vitest';
import { mapAttributes } from '../src/dataverse/mapMetadata';
import type { RawAttribute } from '../src/dataverse/mapMetadata';
import { calibrationFactor, estimateExistingTable, estimateFromActualSize } from '../src/engine';

const ATTRIBUTES: RawAttribute[] = [
    { LogicalName: 'new_itemid', AttributeType: 'Uniqueidentifier', IsPrimaryId: true },
    { LogicalName: 'new_name', AttributeType: 'String', MaxLength: 100, IsPrimaryName: true },
    { LogicalName: 'ownerid', AttributeType: 'Owner' },
    { LogicalName: 'owneridname', AttributeType: 'String', MaxLength: 100, AttributeOf: 'ownerid' },
    { LogicalName: 'statecode', AttributeType: 'State' },
    { LogicalName: 'new_qty', AttributeType: 'Integer', IsCustomAttribute: true },
    { LogicalName: 'new_flag', AttributeType: 'Boolean', IsCustomAttribute: true },
    { LogicalName: 'new_total', AttributeType: 'Money', IsCustomAttribute: true, SourceType: 1 },
    { LogicalName: 'new_doc', AttributeType: 'Virtual', AttributeTypeName: { Value: 'FileType' }, IsCustomAttribute: true },
    {
        LogicalName: 'new_tags',
        AttributeType: 'Virtual',
        AttributeTypeName: { Value: 'MultiSelectPicklistType' },
        IsCustomAttribute: true,
    },
    { LogicalName: 'address1_city', AttributeType: 'String', MaxLength: 80, IsLogical: true },
    { LogicalName: 'new_party', AttributeType: 'PartyList' },
];

describe('mapAttributes', () => {
    const mapped = mapAttributes(ATTRIBUTES);

    it('keeps only columns stored in the table row', () => {
        expect(mapped.columns.map((c) => c.name)).toEqual([
            'new_itemid',
            'new_name',
            'ownerid',
            'statecode',
            'new_qty',
            'new_flag',
            'new_tags',
        ]);
    });

    it('says why the others are skipped', () => {
        const reasons = Object.fromEntries(mapped.skipped.map((s) => [s.name, s.reason]));
        expect(reasons).toEqual({
            owneridname: 'companion',
            new_total: 'calculated',
            new_doc: 'fileStorage',
            address1_city: 'logical',
            new_party: 'notStored',
        });
        expect(mapped.hasFileColumns).toBe(true);
    });

    it('flags stored columns that queries cannot read, so a sample leaves them out', () => {
        const table = mapAttributes([
            { LogicalName: 'new_secret', AttributeType: 'Integer', IsValidForRead: false },
            { LogicalName: 'new_open', AttributeType: 'Integer' },
        ]);
        expect(table.columns.map((c) => c.notReadable === true)).toEqual([true, false]);
    });

    it('remembers the primary key column', () => {
        expect(mapped.primaryIdName).toBe('new_itemid');
    });

    it('marks indexes: owner, state and the primary name, but not the primary key', () => {
        const indexed = mapped.columns.filter((c) => c.indexed).map((c) => c.name);
        expect(indexed).toEqual(['new_name', 'ownerid', 'statecode']);
    });
});

describe('estimateExistingTable', () => {
    const { columns } = mapAttributes(ATTRIBUTES);
    const result = estimateExistingTable({ columns, records: 1000 });

    it('maximum: sizes the row from real metadata', () => {
        // fixed: id 16 + owner 20 + state 4 + qty 4 = 44, plus 1 byte for the Yes/No column = 45
        // text: name 100 x 2 = 200, tags 100 x 2 = 200 -> 400
        // overhead: 4 + 2 + ceil(7/8)=1 + (2 + 2 x 2) + 2 = 15
        // row: 15 + 45 + 400 = 460
        // your columns: qty 4 + flag 1 + tags 200 = 205; system columns: 445 - 205 = 240
        // indexes: owner 20+22, state 4+22, name 200+22 = 290
        // per record: (460 + 290) x 1.1 = 825
        const b = result.maximum.breakdown;
        expect(b.rowOverhead).toBe(15);
        expect(b.customColumns).toBe(205);
        expect(b.systemColumns).toBe(240);
        expect(b.row).toBe(460);
        expect(b.fixedBytes).toBe(45);
        expect(b.textBytes).toBe(400);
        expect(b.indexes).toBe(290);
        expect(result.maximum.bytesPerRecord).toBeCloseTo(825, 6);
        expect(result.maximum.totalBytes).toBeCloseTo(825_000, 3);
    });

    it('expected: the primary name is always filled, other text follows the defaults', () => {
        // 2 text columns in the table, so both are expected to be filled
        // name: 100 x 0.3 x 2 = 60; tags: 60 -> 120
        // overhead: 4 + 2 + 1 + (2 + 2 x 2) + 2 = 15
        // row: 15 + 45 + 120 = 180
        // indexes: 42 + 26 + (60 + 22) = 150
        // per record: (180 + 150) x 1.1 = 363
        expect(result.expected.breakdown.row).toBeCloseTo(180, 6);
        expect(result.expected.breakdown.indexes).toBeCloseTo(150, 6);
        expect(result.expected.bytesPerRecord).toBeCloseTo(363, 6);
    });
});

describe('estimateFromActualSize', () => {
    it('derives the real record size from the measured table size', () => {
        // 512 MB over 1,000,000 records = 536.870912 bytes per record
        // 500,000 new records = 268,435,456 bytes = 256 MB
        const actual = estimateFromActualSize({ tableSizeMb: 512, currentRecords: 1_000_000, newRecords: 500_000 });
        expect(actual?.bytesPerRecord).toBeCloseTo(536.870912, 6);
        expect(actual?.totalBytes).toBeCloseTo(268_435_456, 3);
    });

    it('gives no answer without a size or a record count', () => {
        expect(estimateFromActualSize({ tableSizeMb: 0, currentRecords: 10, newRecords: 1 })).toBe(null);
        expect(estimateFromActualSize({ tableSizeMb: 5, currentRecords: 0, newRecords: 1 })).toBe(null);
    });

    it('calibration factor is actual divided by model', () => {
        expect(calibrationFactor(400, 800)).toBe(0.5);
        expect(calibrationFactor(0, 800)).toBe(null);
    });
});
