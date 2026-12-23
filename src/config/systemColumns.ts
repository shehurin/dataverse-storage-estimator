/**
 * System columns that Dataverse adds to every custom table.
 *
 * This list is a hypothesis used for tables that do not exist yet.
 * For existing tables the columns are read from metadata instead.
 */

export type Ownership = 'userOrTeam' | 'organization';

export interface SystemColumn {
    name: string;
    bytes: number;
    /** Dataverse keeps an index on this column. Hypothesis. */
    indexed?: boolean;
}

const COMMON: SystemColumn[] = [
    { name: 'primary key', bytes: 16 },
    { name: 'createdon', bytes: 8 },
    { name: 'modifiedon', bytes: 8 },
    { name: 'overriddencreatedon', bytes: 8 },
    { name: 'createdby', bytes: 16 },
    { name: 'modifiedby', bytes: 16 },
    { name: 'createdonbehalfby', bytes: 16 },
    { name: 'modifiedonbehalfby', bytes: 16 },
    { name: 'statecode', bytes: 4, indexed: true },
    { name: 'statuscode', bytes: 4 },
    { name: 'versionnumber', bytes: 8 },
    { name: 'importsequencenumber', bytes: 4 },
    { name: 'timezoneruleversionnumber', bytes: 4 },
    { name: 'utcconversiontimezonecode', bytes: 4 },
];

export const SYSTEM_COLUMNS: Record<Ownership, SystemColumn[]> = {
    userOrTeam: [
        ...COMMON,
        { name: 'ownerid', bytes: 16, indexed: true },
        { name: 'owneridtype', bytes: 4 },
        { name: 'owningbusinessunit', bytes: 16, indexed: true },
    ],
    organization: [...COMMON, { name: 'organizationid', bytes: 16 }],
};

/** Default maximum length of the primary name column, in characters. Hypothesis. */
export const PRIMARY_NAME_DEFAULT_MAX_LENGTH = 100;
