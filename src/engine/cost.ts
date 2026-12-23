import type { Prices } from '../config';

const BYTES_PER_MB = 1024 * 1024;
const BYTES_PER_GB = 1024 * BYTES_PER_MB;

export interface CostLine {
    /** Units to buy: gigabytes or licences. */
    quantity: number;
    perMonth: number;
    perYear: number;
}

export interface CostEstimate {
    /** The storage being priced, in gigabytes. */
    gigabytes: number;
    /** Capacity add-on: whole gigabytes, rounded up. */
    addOn: CostLine;
    /** Pay-as-you-go: the exact amount. */
    payAsYouGo: CostLine;
    /** Power Apps Premium licences whose included capacity covers the storage. */
    premium: CostLine;
    /** Power Apps per app licences that would cover the storage. Count only. */
    perAppLicences: number;
}

function line(quantity: number, perMonth: number): CostLine {
    return { quantity, perMonth, perYear: perMonth * 12 };
}

/** What it costs to cover an amount of database storage, option by option. */
export function estimateCost(bytes: number, prices: Prices): CostEstimate {
    const safe = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
    const gigabytes = safe / BYTES_PER_GB;
    const megabytes = safe / BYTES_PER_MB;

    const addOnUnits = Math.ceil(gigabytes);
    const premiumLicences = Math.ceil(megabytes / prices.premium.mbPerLicence);

    return {
        gigabytes,
        addOn: line(addOnUnits, addOnUnits * prices.addOnPerGb),
        payAsYouGo: line(gigabytes, gigabytes * prices.payAsYouGoPerGb),
        premium: line(premiumLicences, premiumLicences * prices.premium.pricePerMonth),
        perAppLicences: Math.ceil(megabytes / prices.perApp.mbPerLicence),
    };
}
