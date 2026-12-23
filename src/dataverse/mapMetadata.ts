import type { PhysicalColumn } from '../engine';

/** The attribute metadata properties the mapping reads. Everything is optional: the payload is not under our control. */
export interface RawAttribute {
    LogicalName?: string;
    AttributeType?: string;
    AttributeTypeName?: { Value?: string } | null;
    AttributeOf?: string | null;
    IsLogical?: boolean | null;
    IsCustomAttribute?: boolean | null;
    IsPrimaryId?: boolean | null;
    IsPrimaryName?: boolean | null;
    /** 0 simple, 1 calculated, 2 rollup, 3 formula. */
    SourceType?: number | null;
    MaxLength?: number | null;
    IsValidForRead?: boolean | null;
}

export type SkipReason = 'companion' | 'logical' | 'calculated' | 'fileStorage' | 'notStored';

export interface MappedTable {
    /** Columns stored in the table row. */
    columns: PhysicalColumn[];
    /** Attributes that take no space in the table row, and why. */
    skipped: { name: string; reason: SkipReason }[];
    /** The table has file or image columns, which use file capacity. */
    hasFileColumns: boolean;
    /** Logical name of the primary key column, when the metadata has one. */
    primaryIdName?: string;
}

/** Default maximum length for multi-select choices, stored as text. Hypothesis. */
const MULTI_SELECT_MAX_LENGTH = 100;

const FIXED_BYTES: Record<string, number> = {
    Uniqueidentifier: 16,
    Integer: 4,
    BigInt: 8,
    Decimal: 13,
    Double: 8,
    Money: 8,
    DateTime: 8,
    Picklist: 4,
    State: 4,
    Status: 4,
    Lookup: 16,
    // Reference (16) plus the type of the referenced table (4).
    Customer: 20,
    Owner: 20,
    EntityName: 4,
};

/** Column types Dataverse indexes. Hypothesis, to be confirmed by calibration. */
const INDEXED_TYPES = new Set(['Lookup', 'Customer', 'Owner', 'State']);

/**
 * Maps Dataverse attribute metadata to the columns physically stored in the table row.
 * Pure function: no PPTB or network access.
 */
export function mapAttributes(attributes: RawAttribute[]): MappedTable {
    const result: MappedTable = { columns: [], skipped: [], hasFileColumns: false };

    for (const attribute of attributes) {
        const name = attribute.LogicalName ?? '';
        const type = attribute.AttributeType ?? '';
        const typeName = attribute.AttributeTypeName?.Value ?? '';
        const isCustom = attribute.IsCustomAttribute === true;
        const notReadable = attribute.IsValidForRead === false ? true : undefined;
        const skip = (reason: SkipReason) => result.skipped.push({ name, reason });
        if (attribute.IsPrimaryId === true && !attribute.AttributeOf) result.primaryIdName = name;

        // "xxxname", "xxxyominame" and similar: shown next to another attribute, not stored.
        if (attribute.AttributeOf) {
            skip('companion');
            continue;
        }
        // Stored in another table (for example the address columns of account).
        if (attribute.IsLogical === true) {
            skip('logical');
            continue;
        }
        // Calculated and formula columns are computed on read.
        if (attribute.SourceType === 1 || attribute.SourceType === 3) {
            skip('calculated');
            continue;
        }

        if (type === 'Virtual') {
            if (typeName === 'MultiSelectPicklistType') {
                result.columns.push({ name, storage: 'variable', maxLength: MULTI_SELECT_MAX_LENGTH, isCustom, notReadable });
            } else if (typeName === 'FileType' || typeName === 'ImageType') {
                result.hasFileColumns = true;
                skip('fileStorage');
            } else {
                skip('notStored');
            }
            continue;
        }

        if (type === 'String' || type === 'Memo') {
            const isPrimaryName = attribute.IsPrimaryName === true;
            result.columns.push({
                name,
                storage: 'variable',
                maxLength: attribute.MaxLength ?? 0,
                multiline: type === 'Memo',
                indexed: isPrimaryName,
                alwaysFilled: isPrimaryName,
                isCustom,
                notReadable,
            });
            continue;
        }

        if (type === 'Boolean') {
            result.columns.push({ name, storage: 'bit', isCustom, notReadable });
            continue;
        }

        const bytes = FIXED_BYTES[type];
        if (bytes === undefined) {
            // ManagedProperty, PartyList, CalendarRules and anything unknown.
            skip('notStored');
            continue;
        }
        result.columns.push({
            name,
            storage: 'fixed',
            bytes,
            indexed: INDEXED_TYPES.has(type) && attribute.IsPrimaryId !== true,
            isCustom,
            notReadable,
        });
    }

    return result;
}
