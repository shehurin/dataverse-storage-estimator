/** All user-facing text. English only in version 1. */
export const en = {
    appName: 'Dataverse Storage Estimator',
    connection: {
        loading: 'Checking connection...',
        none: 'No connection',
    },
    tabs: {
        newTable: 'New table',
        newRecords: 'New records',
        newColumns: 'New columns',
    },
    footer: 'Database storage only. Audit (log) storage, file storage and the Dataverse Search index are not included.',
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
        number: 'Number',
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
    newColumns: {
        recordsNow: 'Records now',
        backfill: 'Backfill, %',
        backfillHint: 'Share of existing records you will fill in the new columns. 0 means the columns stay empty.',
        additional: 'Additional records',
        additionalHint: 'Also estimate records created after the columns are added.',
        fillNote: 'Fill % applies to the additional records. For existing records the backfill share above is used.',
        textNeedsBackfill:
            'Text columns add nothing to existing records until values are written into them. Set Backfill, % to the share of existing records you will populate.',
        addColumns: 'Add at least one column to see the estimate.',
        existingHeading: (records: string) => `Growth of ${records} existing records`,
        immediately: 'Immediately',
        almostNothing: '≈ 0',
        almostNothingHint: 'existing records are not rewritten yet',
        ceiling: 'Ceiling',
        withBackfill: (percent: string) => `With ${percent}% backfill`,
        addedPerRecord: (size: string) => `+${size} per record`,
        additionalHeading: (records: string) => `${records} additional records, with old and new columns`,
        total: 'Total',
        totalHint: 'Existing records with backfill, plus the additional records.',
        breakdownTitle: 'One existing record',
        fixedColumns: 'Fixed-size columns',
        nullBitmap: 'Empty-column bitmap',
        textValues: 'Text values, backfilled share',
        yesNoFits: (existing: number, added: number) =>
            `Yes/No. One bit each, packed eight to a byte. The table has ${existing} of them, which leaves spare bits in a byte it already uses, so ${added === 1 ? 'the new column fits' : `the ${added} new columns fit`} without growing the record.`,
        yesNoGrows: (existing: number, added: number, bytes: number) =>
            `Yes/No. One bit each, packed eight to a byte: ${existing} existing plus ${added} new need ${bytes} more ${bytes === 1 ? 'byte' : 'bytes'} per record.`,
        lookupNote:
            'Immediately is not zero because lookup columns get an index, and Dataverse builds it for every record as soon as the column exists.',
    },
    typeNotes: {
        title: 'How these column types are stored',
        assumption: 'This size is an assumption that calibration has not confirmed.',
        text: 'Text. 2 bytes for every character actually written, plus 2 bytes when a value is present. An empty value takes nothing.',
        multilineText:
            'Multiline text. 2 bytes for every character actually written. Very long values are kept outside the record, with a 24-byte pointer left in it. An empty value takes nothing.',
        wholeNumber: 'Whole number. 4 bytes in every record, with or without a value.',
        bigInt: 'Big integer. 8 bytes in every record, with or without a value.',
        decimal: 'Decimal. 13 bytes in every record, with or without a value.',
        float: 'Float. 8 bytes in every record, with or without a value.',
        currency:
            'Currency. 16 bytes in every record: the amount and its copy in the base currency, 8 bytes each. The first currency column of a table also brings a currency lookup (16 bytes, indexed) and an exchange rate (13 bytes).',
        dateTime: 'Date and time. 8 bytes in every record, with or without a value.',
        boolean:
            'Yes/No. One bit. These columns are packed eight to a byte, so a new one often fits into a byte the table already uses and adds nothing.',
        choice:
            'Choice. 4 bytes in every record: the number of the selected option. The option labels are stored once for the column, not in each record.',
        multiChoice:
            'Choices. Stored as text: the numbers of the selected options separated by commas, 2 bytes per character. An empty value takes nothing.',
        lookup:
            'Lookup. 16 bytes in every record for the reference, plus an index row of about 38 bytes per record. The index is built for all records as soon as the column exists. The name of the related record is not stored here.',
        customer:
            'Customer. 20 bytes in every record: the reference (16) and the type of the related table (4), plus an index row of about 42 bytes per record, built as soon as the column exists.',
        uniqueIdentifier: 'Unique identifier. 16 bytes in every record, with or without a value.',
        calculated: 'Calculated or formula column. The value is computed when it is read and takes no database storage.',
        file: 'File. The content goes to file capacity, which this version does not estimate.',
        image: 'Image. The content goes to file capacity, which this version does not estimate.',
    },
    cost: {
        title: (size: string) => `What ${size} of database storage costs`,
        option: 'Option',
        quantity: 'To buy',
        perMonthHeader: 'Per month',
        perYearHeader: 'Per year',
        perMonth: 'a month',
        perYear: 'a year',
        addOn: 'Capacity add-on',
        addOnHint: (price: string) => `${price} per GB a month, sold in whole gigabytes`,
        payAsYouGo: 'Pay-as-you-go',
        payAsYouGoHint: (price: string) => `${price} per GB a month, billed for the exact amount`,
        premium: 'Power Apps Premium licences',
        premiumHint: (mb: number, price: string) => `each adds ${mb} MB to the tenant, ${price} a month`,
        gigabytes: (count: number) => `${count.toLocaleString('en-US')} GB`,
        licences: (count: number) => `${count.toLocaleString('en-US')} ${count === 1 ? 'licence' : 'licences'}`,
        perApp: (count: number, mb: number) =>
            `Power Apps per app subscription licences add ${mb} MB each: ${count.toLocaleString('en-US')} would cover this. Whether you can still buy them depends on your agreement type. Pay-as-you-go use of an app adds no capacity.`,
        note: (asOf: string) =>
            `You pay this only if the tenant has no spare database capacity: capacity is pooled across all environments, so check what is free in the admin center first. ` +
            `List prices in US dollars as of ${asOf}; your agreement and region may differ. Licences make sense as a way to cover storage only if people need them anyway. This is not licensing advice.`,
    },
    explanation: {
        newColumns:
            'Adding columns does not grow the table at once. Existing records take the extra space as they are updated or as the database reorganises its pages. ' +
            'Fixed-size columns (numbers, dates, choices, lookups) use their full size in every record, even when empty. Text columns use space only where a value is stored. ' +
            'How quickly Dataverse reaches the ceiling is not documented. Plan capacity for the ceiling, or for the backfill figure if you will populate the columns.',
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
