import { DEFAULT_PRICES } from '../config';
import type { Prices } from '../config';
import { estimateCost, formatBytes } from '../engine';
import { en } from '../i18n/en';

interface CostEstimateProps {
    /** Storage to price, in bytes. */
    bytes: number;
    prices?: Prices;
}

const t = en.cost;
const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });

/** Small amounts keep their cents; from $100 up they are rounded to whole dollars. */
export function money(value: number): string {
    return value >= 100 || Number.isInteger(value) ? whole.format(value) : cents.format(value);
}

/** The lines of the cost block as plain text, for "Copy result". */
export function costLines(bytes: number, prices: Prices = DEFAULT_PRICES): string[] {
    if (!(bytes > 0)) return [];
    const cost = estimateCost(bytes, prices);
    return [
        t.title(formatBytes(bytes)),
        `  ${t.addOn}: ${t.gigabytes(cost.addOn.quantity)}, ${money(cost.addOn.perMonth)} ${t.perMonth}, ${money(cost.addOn.perYear)} ${t.perYear}`,
        `  ${t.payAsYouGo}: ${money(cost.payAsYouGo.perMonth)} ${t.perMonth}, ${money(cost.payAsYouGo.perYear)} ${t.perYear}`,
        `  ${t.premium}: ${t.licences(cost.premium.quantity)}, ${money(cost.premium.perMonth)} ${t.perMonth}, ${money(cost.premium.perYear)} ${t.perYear}`,
        `  ${t.perApp(cost.perAppLicences, prices.perApp.mbPerLicence)}`,
        `  ${t.note(prices.asOf)}`,
    ];
}

/** What the storage costs: buying capacity, or covering it with the capacity that licences include. */
export function CostEstimate({ bytes, prices = DEFAULT_PRICES }: CostEstimateProps) {
    if (!(bytes > 0)) return null;
    const cost = estimateCost(bytes, prices);

    return (
        <div className="cost">
            <div className="section-title spaced">{t.title(formatBytes(bytes))}</div>
            <table className="cost-table">
                <thead>
                    <tr>
                        <th>{t.option}</th>
                        <th className="num">{t.quantity}</th>
                        <th className="num">{t.perMonthHeader}</th>
                        <th className="num">{t.perYearHeader}</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td>
                            {t.addOn}
                            <small>{t.addOnHint(money(prices.addOnPerGb))}</small>
                        </td>
                        <td className="num">{t.gigabytes(cost.addOn.quantity)}</td>
                        <td className="num">{money(cost.addOn.perMonth)}</td>
                        <td className="num">{money(cost.addOn.perYear)}</td>
                    </tr>
                    <tr>
                        <td>
                            {t.payAsYouGo}
                            <small>{t.payAsYouGoHint(money(prices.payAsYouGoPerGb))}</small>
                        </td>
                        <td className="num">{formatBytes(bytes)}</td>
                        <td className="num">{money(cost.payAsYouGo.perMonth)}</td>
                        <td className="num">{money(cost.payAsYouGo.perYear)}</td>
                    </tr>
                    <tr>
                        <td>
                            {t.premium}
                            <small>{t.premiumHint(prices.premium.mbPerLicence, money(prices.premium.pricePerMonth))}</small>
                        </td>
                        <td className="num">{t.licences(cost.premium.quantity)}</td>
                        <td className="num">{money(cost.premium.perMonth)}</td>
                        <td className="num">{money(cost.premium.perYear)}</td>
                    </tr>
                </tbody>
            </table>
            <p className="muted small">{t.perApp(cost.perAppLicences, prices.perApp.mbPerLicence)}</p>
            <p className="explanation">{t.note(prices.asOf)}</p>
        </div>
    );
}
