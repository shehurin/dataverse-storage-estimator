import type { ReactNode } from 'react';
import { useId } from 'react';

interface InfoTipProps {
    /** Accessible name of the button, for example "What does this mean?". */
    label: string;
    children: ReactNode;
}

/** A small "i" button that shows an explanation on hover or keyboard focus. */
export function InfoTip({ label, children }: InfoTipProps) {
    const id = useId();
    return (
        <span className="info-tip">
            <button type="button" className="info-tip-button" aria-label={label} aria-describedby={id}>
                i
            </button>
            <span role="tooltip" id={id} className="info-tip-content">
                {children}
            </span>
        </span>
    );
}
