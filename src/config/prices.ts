/**
 * List prices and licence entitlements for Dataverse database capacity, in US dollars.
 * Source: Power Platform Licensing Guide (November 2026) and Microsoft's Power Apps Premium
 * price update effective 1 January 2027. Prices change; the user can override them.
 */
export interface Prices {
    /** Month the defaults were last checked, shown to the user. */
    asOf: string;
    /** Dataverse Database capacity add-on, per GB per month. Sold in whole gigabytes. */
    addOnPerGb: number;
    /** Pay-as-you-go meter, per GB per month. Billed for the exact amount used. */
    payAsYouGoPerGb: number;
    /** Power Apps Premium: database capacity each licence adds to the tenant, and its monthly price. */
    premium: { mbPerLicence: number; pricePerMonth: number };
    /** Power Apps per app: database capacity each licence adds. No list price: no longer sold to most new customers. */
    perApp: { mbPerLicence: number };
}

export const DEFAULT_PRICES: Prices = {
    asOf: 'December 2026',
    addOnPerGb: 40,
    payAsYouGoPerGb: 48,
    premium: { mbPerLicence: 250, pricePerMonth: 22 },
    perApp: { mbPerLicence: 50 },
};
