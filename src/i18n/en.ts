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
        indexes: 'Indexes',
        pageFill: 'Page fill factor',
        calibrationFactor: 'Calibration factor',
        total: 'Total per record',
        copy: 'Copy result',
        copied: 'Copied',
    },
    explanation: {
        newTable:
            'This is a model estimate, not a measurement. It counts row data, indexes and page overhead. ' +
            'Fixed-size columns take space even when they are empty; text takes space only for what is stored. ' +
            'Microsoft does not publish the exact formula, so treat the range as guidance.',
    },
};
