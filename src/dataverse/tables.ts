import { mapAttributes } from './mapMetadata';
import type { MappedTable, RawAttribute } from './mapMetadata';

export interface TableInfo {
    logicalName: string;
    displayName: string;
    /**
     * Why the model does not fit this table, if it does not:
     * `activity` - the data is split across several database tables;
     * `internal` - a system table whose indexes are not visible in metadata.
     */
    caution?: 'activity' | 'internal';
}

/** System tables known to carry heavy indexes that metadata does not describe. */
const INTERNAL_TABLES = new Set(['principalobjectaccess', 'activityparty', 'activitypointer']);

interface Label {
    UserLocalizedLabel?: { Label?: string } | null;
    LocalizedLabels?: { Label?: string }[] | null;
}

function dataverse(): DataverseAPI.API {
    const api = (window as unknown as { dataverseAPI?: DataverseAPI.API }).dataverseAPI;
    if (!api) throw new Error('Dataverse is available only inside Power Platform ToolBox.');
    return api;
}

function labelOf(label: Label | null | undefined, fallback: string): string {
    return label?.UserLocalizedLabel?.Label ?? label?.LocalizedLabels?.[0]?.Label ?? fallback;
}

let tableListRequest: Promise<TableInfo[]> | undefined;

/** The table list, read once and shared by every tab. A failed read is not kept, so the next call retries. */
export function listTablesOnce(): Promise<TableInfo[]> {
    tableListRequest ??= listTables().catch((error: unknown) => {
        tableListRequest = undefined;
        throw error;
    });
    return tableListRequest;
}

/** All tables of the connected environment, sorted by display name. */
export async function listTables(): Promise<TableInfo[]> {
    const response = await dataverse().getAllEntitiesMetadata(['LogicalName', 'DisplayName', 'IsActivity', 'IsIntersect']);
    const entities = response.value as unknown as {
        LogicalName?: string;
        DisplayName?: Label;
        IsActivity?: boolean | null;
        IsIntersect?: boolean | null;
    }[];
    return entities
        .filter((entity) => entity.LogicalName)
        .map((entity) => {
            const logicalName = entity.LogicalName as string;
            const caution: TableInfo['caution'] =
                INTERNAL_TABLES.has(logicalName) || entity.IsIntersect === true
                    ? 'internal'
                    : entity.IsActivity === true
                      ? 'activity'
                      : undefined;
            return { logicalName, displayName: labelOf(entity.DisplayName, logicalName), caution };
        })
        .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

/** Reads the columns of a table and maps them to what is physically stored. */
export async function getTableColumns(logicalName: string): Promise<MappedTable> {
    // No property list on purpose: MaxLength exists only on text attributes,
    // and asking for it by name fails for the other attribute types.
    const response = await dataverse().getEntityRelatedMetadata(logicalName, 'Attributes');
    const attributes = (response as unknown as { value?: RawAttribute[] }).value ?? [];
    return mapAttributes(attributes);
}

export interface RecordCount {
    count: number;
    /** `exact` is counted right now; `snapshot` comes from Dataverse statistics and can be up to 24 hours old. */
    source: 'exact' | 'snapshot';
}

/** Dataverse refuses to count more than this many records in one aggregate query. */
const AGGREGATE_LIMIT = 50000;

/** Count from Dataverse statistics. Fast for any table size, but can lag behind and report 0 for small tables. */
async function getSnapshotCount(logicalName: string): Promise<number | null> {
    try {
        const response = await dataverse().execute({
            operationName: 'RetrieveTotalRecordCount',
            operationType: 'function',
            parameters: { EntityNames: [logicalName] },
        });
        const collection = (response as { EntityRecordCountCollection?: { Keys?: string[]; Values?: number[] } })
            .EntityRecordCountCollection;
        const index = collection?.Keys?.indexOf(logicalName) ?? -1;
        const count = index >= 0 ? collection?.Values?.[index] : undefined;
        return typeof count === 'number' ? count : null;
    } catch (error) {
        console.error('Could not read the record count snapshot', error);
        return null;
    }
}

/** Counts records right now. Works only below the aggregate limit; `null` otherwise. */
async function getExactCount(logicalName: string, primaryIdName: string): Promise<number | null> {
    try {
        const fetchXml =
            `<fetch aggregate="true"><entity name="${logicalName}">` +
            `<attribute name="${primaryIdName}" aggregate="count" alias="total" /></entity></fetch>`;
        const response = await dataverse().fetchXmlQuery(fetchXml);
        const row = (response as unknown as { value?: Record<string, unknown>[] }).value?.[0];
        const total = Number(row?.total);
        return Number.isFinite(total) ? total : null;
    } catch {
        // Expected for tables above the aggregate limit.
        return null;
    }
}

/**
 * Number of records in a table. Small tables are counted exactly, because the snapshot
 * is unreliable for them; large tables use the snapshot.
 * `null` when no count is available; the user then types it in.
 */
export async function getRecordCount(logicalName: string, primaryIdName?: string): Promise<RecordCount | null> {
    const snapshot = await getSnapshotCount(logicalName);
    if (primaryIdName && (snapshot === null || snapshot < AGGREGATE_LIMIT)) {
        const exact = await getExactCount(logicalName, primaryIdName);
        if (exact !== null) return { count: exact, source: 'exact' };
    }
    return snapshot === null ? null : { count: snapshot, source: 'snapshot' };
}
