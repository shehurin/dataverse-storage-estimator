import { useEffect, useMemo, useState } from 'react';
import type { MappedTable } from './mapMetadata';
import { getRecordCount, getTableColumns, listTablesOnce } from './tables';
import type { RecordCount, TableInfo } from './tables';

export type Load<T> = { status: 'idle' } | { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: T };

export interface LoadedTable {
    mapped: MappedTable;
    recordCount: RecordCount | null;
}

export interface TablePicker {
    /** All tables of the environment. */
    tables: Load<TableInfo[]>;
    /** The same list, shaped for the combobox. */
    options: { value: string; label: string }[];
    /** What the user typed or picked. */
    text: string;
    setText: (text: string) => void;
    /** The table whose logical name is in the text box, if any. */
    selected: TableInfo | undefined;
    /** Columns and record count of the selected table. */
    table: Load<LoadedTable>;
}

/** Table list, selection and metadata loading shared by the tabs that work on an existing table. */
export function useTablePicker(): TablePicker {
    const [tables, setTables] = useState<Load<TableInfo[]>>({ status: 'loading' });
    const [text, setText] = useState('');
    const [table, setTable] = useState<Load<LoadedTable>>({ status: 'idle' });

    useEffect(() => {
        let cancelled = false;
        listTablesOnce()
            .then((data) => {
                if (!cancelled) setTables({ status: 'ready', data });
            })
            .catch((error) => {
                console.error(error);
                if (!cancelled) setTables({ status: 'error' });
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const selected = useMemo(() => {
        if (tables.status !== 'ready') return undefined;
        const name = text.trim().toLowerCase();
        return tables.data.find((item) => item.logicalName === name);
    }, [tables, text]);
    const logicalName = selected?.logicalName;

    useEffect(() => {
        if (!logicalName) {
            setTable({ status: 'idle' });
            return;
        }
        let cancelled = false;
        setTable({ status: 'loading' });
        getTableColumns(logicalName)
            .then(async (mapped) => {
                const recordCount = await getRecordCount(logicalName, mapped.primaryIdName);
                if (!cancelled) setTable({ status: 'ready', data: { mapped, recordCount } });
            })
            .catch((error) => {
                console.error(error);
                if (!cancelled) setTable({ status: 'error' });
            });
        return () => {
            cancelled = true;
        };
    }, [logicalName]);

    const options = useMemo(
        () => (tables.status === 'ready' ? tables.data.map((item) => ({ value: item.logicalName, label: item.displayName })) : []),
        [tables],
    );

    return { tables, options, text, setText, selected, table };
}
