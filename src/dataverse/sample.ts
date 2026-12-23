import type { ColumnStat, PhysicalColumn } from '../engine';

export interface TableSample {
    /** Number of records that were read. */
    records: number;
    stats: Record<string, ColumnStat>;
    /** How many columns had a value in at least one sampled record. */
    columnsWithValues: number;
    /** Columns the sample could not read; the estimate keeps the default assumptions for them. */
    columnsUnread: number;
}

function dataverse(): DataverseAPI.API {
    const api = (window as unknown as { dataverseAPI?: DataverseAPI.API }).dataverseAPI;
    if (!api) throw new Error('Dataverse is available only inside Power Platform ToolBox.');
    return api;
}

/** The Web API returns a lookup named "x" as "_x_value". */
function valueOf(record: Record<string, unknown>, name: string): unknown {
    return record[name] ?? record[`_${name}_value`];
}

/**
 * Measures how full each column is. Pure function: it only counts, and keeps no values.
 */
export function summarizeSample(records: Record<string, unknown>[], columns: PhysicalColumn[]): TableSample {
    const stats: Record<string, ColumnStat> = {};
    if (records.length === 0) return { records: 0, stats, columnsWithValues: 0, columnsUnread: 0 };
    let columnsWithValues = 0;

    for (const column of columns) {
        let filled = 0;
        let chars = 0;
        for (const record of records) {
            const value = valueOf(record, column.name);
            if (value === null || value === undefined || value === '') continue;
            filled += 1;
            if (column.storage === 'variable') chars += String(value).length;
        }
        if (filled > 0) columnsWithValues += 1;
        stats[column.name] = {
            fillRate: filled / records.length,
            ...(column.storage === 'variable' ? { averageChars: filled > 0 ? chars / filled : 0 } : {}),
        };
    }
    return { records: records.length, stats, columnsWithValues, columnsUnread: 0 };
}

/** Set `requested` to make a running sample send no further requests. */
export interface SampleStop {
    requested: boolean;
}

export interface SampleOptions {
    stop?: SampleStop;
    /** Called after each group of columns with everything measured so far. */
    onProgress?: (partial: TableSample) => void;
}

/** Records per request. */
const PAGE_SIZE = 250;
/**
 * Columns per request. Dataverse times out on queries that ask for very many columns at once
 * ("LargeAmountOfAttributes"), so wide tables are read as several narrow queries.
 */
const COLUMNS_PER_REQUEST = 40;
/** Tables read in several column groups take fewer records, to keep the number of requests down. */
const MAX_RECORDS_WHEN_GROUPED = 500;

async function readPages(
    logicalName: string,
    attributes: string,
    order: string,
    pages: number,
    into: Map<string, Record<string, unknown>>,
    primaryIdName: string | undefined,
    stop: SampleStop | undefined,
): Promise<void> {
    for (let page = 1; page <= pages; page += 1) {
        if (stop?.requested) return;
        const fetchXml =
            `<fetch count="${PAGE_SIZE}" page="${page}"><entity name="${logicalName}">` +
            `${attributes}${order}</entity></fetch>`;
        const response = await dataverse().fetchXmlQuery(fetchXml);
        const rows = (response as unknown as { value?: Record<string, unknown>[] }).value ?? [];
        if (rows.length === 0) return;
        for (const row of rows) {
            // Small tables are reached from both ends; the id keeps a record from being counted twice.
            const id = primaryIdName ? String(row[primaryIdName] ?? '') : '';
            into.set(id !== '' ? id : `row-${into.size}`, row);
        }
    }
}

/**
 * Reads records from both ends of the table and measures how full its columns are.
 *
 * The records are taken in primary key order, half from the start and half from the end.
 * That mixes older and newer records, and it reads straight from the table's main index,
 * so it stays cheap even on tables with millions of records. Sorting by creation date
 * would not be: on a large table it can force the database to scan everything.
 *
 * Wide tables are read as several queries of a few dozen columns each. Fill rates are counted
 * per column, so the groups do not have to be matched up record by record. A group that fails
 * is skipped: its columns keep the default assumptions.
 *
 * Read-only. The values are counted and then dropped; nothing is stored or sent anywhere.
 */
export async function readSample(
    logicalName: string,
    columns: PhysicalColumn[],
    size: number,
    primaryIdName?: string,
    options: SampleOptions = {},
): Promise<TableSample> {
    // Columns that Dataverse does not return in queries would make the whole request fail.
    const readable = columns.filter((column) => !column.notReadable);
    const groups: PhysicalColumn[][] = [];
    for (let start = 0; start < readable.length; start += COLUMNS_PER_REQUEST) {
        groups.push(readable.slice(start, start + COLUMNS_PER_REQUEST));
    }

    const target = groups.length > 1 ? Math.min(size, MAX_RECORDS_WHEN_GROUPED) : size;
    const pages = Math.ceil(target / PAGE_SIZE);
    const half = Math.ceil(pages / 2);

    const result: TableSample = { records: 0, stats: {}, columnsWithValues: 0, columnsUnread: 0 };
    let lastError: unknown;

    for (const group of groups) {
        if (options.stop?.requested) break;
        // Ask only for stored columns. "All attributes" would also compute calculated and rollup
        // columns and join in columns kept in other tables.
        const names = new Set(group.map((column) => column.name));
        if (primaryIdName) names.add(primaryIdName);
        const attributes = [...names].map((name) => `<attribute name="${name}" />`).join('');
        const rows = new Map<string, Record<string, unknown>>();

        try {
            if (primaryIdName) {
                const ascending = `<order attribute="${primaryIdName}" />`;
                const descending = `<order attribute="${primaryIdName}" descending="true" />`;
                await readPages(logicalName, attributes, ascending, half, rows, primaryIdName, options.stop);
                await readPages(logicalName, attributes, descending, pages - half, rows, primaryIdName, options.stop);
            } else {
                await readPages(logicalName, attributes, '', pages, rows, undefined, options.stop);
            }
        } catch (error) {
            console.error(`Could not read columns ${group[0]?.name} ... of ${logicalName}`, error);
            lastError = error;
            result.columnsUnread += group.length;
            continue;
        }
        if (options.stop?.requested) break;

        const part = summarizeSample([...rows.values()].slice(0, target), group);
        Object.assign(result.stats, part.stats);
        result.records = Math.max(result.records, part.records);
        result.columnsWithValues += part.columnsWithValues;
        options.onProgress?.({ ...result, stats: { ...result.stats } });
    }

    // Nothing could be read at all: report why.
    if (Object.keys(result.stats).length === 0 && lastError !== undefined) throw lastError;
    result.columnsUnread = readable.length - Object.keys(result.stats).length;
    return result;
}
