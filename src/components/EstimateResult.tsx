import { useState } from 'react';
import type { ReactNode } from 'react';
import { copyToClipboard } from '../dataverse/host';
import { formatBytes } from '../engine';
import type { Estimate, TableEstimate } from '../engine';
import { en } from '../i18n/en';

interface EstimateResultProps {
    estimate: TableEstimate;
    /** Show only the maximum. */
    assumeMaximum: boolean;
    explanation: string;
    /** Further explanations shown under the main one. */
    notes?: ReactNode;
    /** The same explanations as plain text, for "Copy result". */
    noteLines?: string[];
}

const t = en.result;
const LEVEL_LABEL = { minimum: t.minimum, expected: t.expected, maximum: t.maximum } as const;

function bytes(value: number): string {
    return `${value.toFixed(1)} B`;
}

export function Breakdown({ estimate }: { estimate: Estimate }) {
    const b = estimate.breakdown;
    return (
        <table className="breakdown">
            <caption>{t.breakdownFor(LEVEL_LABEL[estimate.level])}</caption>
            <tbody>
                <tr>
                    <td>{t.rowOverhead}</td>
                    <td className="num">{bytes(b.rowOverhead)}</td>
                </tr>
                <tr>
                    <td>{t.systemColumns}</td>
                    <td className="num">{bytes(b.systemColumns)}</td>
                </tr>
                <tr>
                    <td>{t.customColumns}</td>
                    <td className="num">{bytes(b.customColumns)}</td>
                </tr>
                <tr className="subtotal">
                    <td>{t.row}</td>
                    <td className="num">{bytes(b.row)}</td>
                </tr>
                <tr className="detail">
                    <td>{t.fixedBytes}</td>
                    <td className="num">{bytes(b.fixedBytes)}</td>
                </tr>
                <tr className="detail">
                    <td>{t.textBytes}</td>
                    <td className="num">{bytes(b.textBytes)}</td>
                </tr>
                <tr>
                    <td>{t.indexes}</td>
                    <td className="num">{bytes(b.indexes)}</td>
                </tr>
                <tr>
                    <td>{t.pageFill}</td>
                    <td className="num">× {b.pageFillFactor}</td>
                </tr>
                <tr>
                    <td>{t.calibrationFactor}</td>
                    <td className="num">× {b.calibrationFactor}</td>
                </tr>
                <tr className="subtotal">
                    <td>{t.total}</td>
                    <td className="num">{bytes(estimate.bytesPerRecord)}</td>
                </tr>
            </tbody>
        </table>
    );
}

export function EstimateResult({ estimate, assumeMaximum, explanation, notes, noteLines = [] }: EstimateResultProps) {
    const [copied, setCopied] = useState(false);
    const levels: Estimate[] = assumeMaximum
        ? [estimate.maximum]
        : [estimate.minimum, estimate.expected, estimate.maximum];
    const detailed = assumeMaximum ? estimate.maximum : estimate.expected;
    const records = estimate.records.toLocaleString('en-US');

    const copy = async () => {
        const lines = [
            t.forRecords(records),
            ...levels.map(
                (e) => `${LEVEL_LABEL[e.level]}: ${formatBytes(e.totalBytes)} (${t.perRecord(formatBytes(e.bytesPerRecord))})`,
            ),
            '',
            explanation,
            ...noteLines,
            ...estimate.warnings.map((w) => w.message),
            en.footer,
        ];
        if (await copyToClipboard(lines.join('\n'))) {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        }
    };

    return (
        <div className="result">
            <div className="section-title">{t.forRecords(records)}</div>
            <div className="cards" aria-live="polite" aria-atomic="true">
                {levels.map((e) => (
                    <div key={e.level} className={e.level === detailed.level ? 'card card-main' : 'card'}>
                        <div className="card-label">{LEVEL_LABEL[e.level]}</div>
                        <div className="card-value">{formatBytes(e.totalBytes)}</div>
                        <div className="card-sub">{t.perRecord(formatBytes(e.bytesPerRecord))}</div>
                    </div>
                ))}
            </div>

            <p className="explanation">{explanation}</p>
            {notes}

            {estimate.warnings.map((warning) => (
                <p key={warning.message} className="warning">
                    {warning.message}
                </p>
            ))}

            <details>
                <summary>{t.howCalculated}</summary>
                <Breakdown estimate={detailed} />
            </details>

            <button type="button" className="btn" onClick={() => void copy()}>
                {copied ? t.copied : t.copy}
            </button>
        </div>
    );
}
