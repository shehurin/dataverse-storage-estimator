import { describe, expect, it } from 'vitest';
import { DEFAULT_PRICES } from '../src/config';
import { estimateCost } from '../src/engine';

const GB = 1024 ** 3;
const MB = 1024 ** 2;

describe('estimateCost', () => {
    it('prices 2.39 GB', () => {
        const cost = estimateCost(2.39 * GB, DEFAULT_PRICES);
        // add-on: sold in whole gigabytes -> 3 x $40 = $120 a month, $1,440 a year
        expect(cost.addOn).toEqual({ quantity: 3, perMonth: 120, perYear: 1440 });
        // pay-as-you-go: exact amount -> 2.39 x $48 = $114.72 a month
        expect(cost.payAsYouGo.perMonth).toBeCloseTo(114.72, 6);
        expect(cost.payAsYouGo.perYear).toBeCloseTo(1376.64, 6);
        // Premium: 2.39 GB = 2,447.36 MB; at 250 MB a licence -> 10 licences x $22 = $220 a month
        expect(cost.premium).toEqual({ quantity: 10, perMonth: 220, perYear: 2640 });
        // per app: 2,447.36 MB at 50 MB a licence -> 49 licences
        expect(cost.perAppLicences).toBe(49);
    });

    it('a few megabytes still need one unit of the add-on and one licence', () => {
        const cost = estimateCost(3.93 * MB, DEFAULT_PRICES);
        expect(cost.addOn.quantity).toBe(1);
        expect(cost.addOn.perMonth).toBe(40);
        expect(cost.premium.quantity).toBe(1);
        expect(cost.premium.perMonth).toBe(22);
        expect(cost.perAppLicences).toBe(1);
    });

    it('an exact number of gigabytes is not rounded up', () => {
        expect(estimateCost(2 * GB, DEFAULT_PRICES).addOn.quantity).toBe(2);
        // 250 MB is exactly one Premium licence
        expect(estimateCost(250 * MB, DEFAULT_PRICES).premium.quantity).toBe(1);
    });

    it('nothing to store costs nothing', () => {
        const cost = estimateCost(0, DEFAULT_PRICES);
        expect(cost.addOn.perMonth).toBe(0);
        expect(cost.payAsYouGo.perMonth).toBe(0);
        expect(cost.premium.quantity).toBe(0);
        expect(estimateCost(Number.NaN, DEFAULT_PRICES).addOn.quantity).toBe(0);
    });

    it('uses the prices it is given', () => {
        const cost = estimateCost(1 * GB, { ...DEFAULT_PRICES, addOnPerGb: 30, premium: { mbPerLicence: 250, pricePerMonth: 20 } });
        expect(cost.addOn.perMonth).toBe(30);
        // 1,024 MB -> 5 licences x $20
        expect(cost.premium).toEqual({ quantity: 5, perMonth: 100, perYear: 1200 });
    });
});
