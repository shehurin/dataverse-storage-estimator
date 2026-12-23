/** All user-facing text. English only in version 1. */
export const en = {
    appName: 'Dataverse Storage Estimator',
    connection: {
        loading: 'Checking connection...',
        none: 'No connection',
    },
    calibration: {
        notCalibrated: 'Not calibrated',
        notCalibratedHint: 'Estimates use default coefficients that have not been checked against this environment.',
    },
    tabs: {
        newTable: 'New table',
        newRecords: 'New records',
        newColumns: 'New columns',
        forecast: 'Forecast',
        settings: 'Settings',
    },
    comingSoon: 'This tab is not available yet.',
    footer: 'Database storage only. Audit (log), files and the Dataverse Search index are not included — planned.',
    form: {
        ownership: 'Ownership',
        ownershipUserOrTeam: 'User or team',
        ownershipOrganization: 'Organization',
        primaryNameLength: 'Primary name max length',
        records: 'Records',
        assumeMaximum: 'Assume maximum',
        assumeMaximumHint: 'Every column filled, text at full length. A quick upper bound.',
    },
    columns: {
        title: 'Columns',
        name: 'Name',
        type: 'Type',
        maxLength: 'Max length',
        lengthRate: 'Avg length %',
        fillRate: 'Fill %',
        add: 'Add column',
        duplicate: 'Duplicate',
        remove: 'Remove',
        defaultName: (n: number) => `Column ${n}`,
        empty: 'No custom columns yet. The estimate covers system columns only.',
        notApplicable: 'Not applicable to this column type',
    },
    result: {
        minimum: 'Minimum',
        expected: 'Expected',
        maximum: 'Maximum',
        perRecord: (size: string) => `${size} per record`,
        forRecords: (records: string) => `Estimated database storage for ${records} records`,
        howCalculated: 'How was this calculated?',
        breakdownFor: (level: string) => `One record, ${level.toLowerCase()} estimate`,
        rowOverhead: 'Row overhead',
        systemColumns: 'System columns',
        customColumns: 'Your columns',
        row: 'Data row',
        fixedBytes: 'of which fixed-size columns',
        textBytes: 'of which text',
        indexes: 'Indexes',
        pageFill: 'Page fill factor',
        calibrationFactor: 'Calibration factor',
        total: 'Total per record',
        copy: 'Copy result',
        copied: 'Copied',
    },
    records: {
        table: 'Table',
        tablePlaceholder: 'Type a table name',
        moreTables: (shown: number, total: number) => `Showing ${shown} of ${total}. Type to narrow the list.`,
        noTables: 'No table matches.',
        loadingTables: 'Loading tables...',
        loadingTable: 'Reading table metadata...',
        tablesError: 'Could not load the list of tables.',
        tableError: 'Could not read the metadata of this table.',
        selectTable: 'Select a table to see the estimate.',
        summary: (columns: number, skipped: number) => `${columns} stored columns, ${skipped} not stored`,
        infoLabel: 'What does this mean?',
        storedInfo:
            'A table has more attributes in its metadata than columns in the database. ' +
            'Only stored columns take space, so only they are counted.',
        skippedInfo: 'Not stored in this table:',
        skippedReasons: {
            companion: 'display names of lookups and choices',
            logical: 'columns kept in another table, such as addresses',
            calculated: 'calculated and formula columns',
            fileStorage: 'file and image columns (file capacity)',
            notStored: 'other attributes without a stored value',
        },
        currentRecordsExact: (records: string) => `${records} records now (counted just now)`,
        currentRecordsSnapshot: (records: string) => `${records} records now (Dataverse statistics, up to 24 hours old)`,
        currentRecordsUnknown: 'The current record count is not available for this table.',
        newRecords: 'New records',
        hasFiles: 'This table has file or image columns. Their content uses file capacity, which this version does not estimate.',
        composition: (fixed: number, text: number, yesNo: number, indexed: number) =>
            `${fixed} fixed-size columns, ${text} text columns, ${yesNo} Yes/No columns. ${indexed} columns are counted as indexed.`,
        byModel: 'By model',
        byModelHint: 'From column metadata and default fill rates.',
        bySample: 'By sample',
        bySampleHint: 'Measures how full the columns really are by reading a sample of records. More accurate than the model.',
        sampleStart: 'Analyze sample',
        sampleConsent: (size: string, table: string) =>
            `The tool will read up to ${size} records of ${table}, half from each end of the table, to measure how full its columns are. ` +
            'It only counts values. Nothing is stored, changed or sent anywhere.',
        sampleConfirm: 'Read records',
        sampleCancel: 'Cancel',
        sampleLoading: 'Reading records...',
        sampleError: 'Could not read the sample.',
        sampleTimeout: (seconds: number) =>
            `No answer in ${seconds} seconds. This table responds slowly to queries, for example because of plug-ins that run on data retrieval or complex security rules. Use the actual size for it.`,
        sampleStop: 'Stop',
        sampleEmpty: 'The table has no records to sample.',
        sampleBasis: (records: string, withValues: number, columns: number) =>
            `Measured on ${records} records. ${withValues} of ${columns} columns had a value in at least one of them.`,
        sampleUnread: (columns: number) =>
            `${columns} columns could not be read in time; the estimate keeps the default assumptions for them.`,
        sampleNote:
            'Text is measured; indexes are still estimated. Large, heavily used tables often carry more indexes than the estimate counts, so their real size can be higher.',
        sampleAgain: 'Read again',
        actualVsSample: (factor: string) => `Actual size is ${factor} times the sample estimate.`,
        cautionActivity:
            'This is an activity table. Its data is split across several database tables, and the admin center reports each of them separately, so the model estimate and the reported size describe different things.',
        cautionInternal:
            'This is a system table with indexes that metadata does not describe. The model estimate is likely far too low; rely on the actual size.',
        byActual: 'By actual size',
        byActualHint: 'From the real size of the table, indexes included. The most accurate of the three.',
        tableSize: 'Table size, MB',
        tableSizeHelp: 'Power Platform admin center: Licensing, Dataverse, your environment, Database.',
        recordsNow: 'Records now',
        actualMissing: 'Enter the table size and the current record count.',
        comparison: (factor: string) =>
            `Actual size is ${factor} times the expected model estimate. A factor far from 1 means the model needs calibration for this table.`,
    },
    explanation: {
        newRecords:
            'The model estimate counts row data, indexes and page overhead from the table metadata. ' +
            'The actual-size estimate divides the measured table size by its record count, so it already reflects how this table is really filled. ' +
            'Prefer it when the table has enough records to be representative.',
        newTable:
            'This is a model estimate, not a measurement. It counts row data, indexes and page overhead. ' +
            'Fixed-size columns take space even when they are empty; text takes space only for what is stored. ' +
            'Microsoft does not publish the exact formula, so treat the range as guidance.',
    },
};
