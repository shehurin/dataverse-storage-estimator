import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';

export interface ComboboxOption {
    /** What ends up in the text box when the option is chosen. */
    value: string;
    /** Shown next to the value, and searched as well. */
    label: string;
}

interface ComboboxProps {
    options: ComboboxOption[];
    text: string;
    onTextChange: (text: string) => void;
    placeholder?: string;
    disabled?: boolean;
    /** Shown under the list when more options match than are displayed. */
    moreHint: (shown: number, total: number) => string;
    emptyHint: string;
}

/** How many matches are rendered. The rest is reached by typing more. */
const MAX_VISIBLE = 100;

/** A text box with a filtered, scrollable list of options. */
export function Combobox({ options, text, onTextChange, placeholder, disabled, moreHint, emptyHint }: ComboboxProps) {
    const listId = useId();
    const listRef = useRef<HTMLUListElement>(null);
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);

    const matches = useMemo(() => {
        const query = text.trim().toLowerCase();
        if (query === '') return options;
        const starts: ComboboxOption[] = [];
        const contains: ComboboxOption[] = [];
        for (const option of options) {
            const value = option.value.toLowerCase();
            const label = option.label.toLowerCase();
            if (value.startsWith(query) || label.startsWith(query)) starts.push(option);
            else if (value.includes(query) || label.includes(query)) contains.push(option);
        }
        return [...starts, ...contains];
    }, [options, text]);

    const visible = matches.slice(0, MAX_VISIBLE);

    useEffect(() => {
        setActive(0);
    }, [text]);

    useEffect(() => {
        if (!open) return;
        listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    }, [active, open]);

    const choose = (option: ComboboxOption) => {
        onTextChange(option.value);
        setOpen(false);
    };

    const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setOpen(true);
            setActive((index) => Math.min(index + 1, visible.length - 1));
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setActive((index) => Math.max(index - 1, 0));
        } else if (event.key === 'Enter') {
            const option = visible[active];
            if (open && option) {
                event.preventDefault();
                choose(option);
            }
        } else if (event.key === 'Escape') {
            setOpen(false);
        }
    };

    return (
        <div className="combobox">
            <input
                type="text"
                role="combobox"
                aria-expanded={open}
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={open && visible[active] ? `${listId}-${active}` : undefined}
                autoComplete="off"
                spellCheck={false}
                value={text}
                placeholder={placeholder}
                disabled={disabled}
                onChange={(event) => {
                    onTextChange(event.target.value);
                    setOpen(true);
                }}
                onFocus={() => setOpen(true)}
                onBlur={() => setOpen(false)}
                onKeyDown={onKeyDown}
            />
            {open && !disabled && (
                <div className="combobox-popup">
                    <ul ref={listRef} id={listId} role="listbox" className="combobox-list">
                        {visible.map((option, index) => (
                            <li
                                key={option.value}
                                id={`${listId}-${index}`}
                                role="option"
                                aria-selected={index === active}
                                className={index === active ? 'combobox-option combobox-option-active' : 'combobox-option'}
                                // Keep the focus in the text box so the list does not close before the click lands.
                                onMouseDown={(event) => event.preventDefault()}
                                onMouseEnter={() => setActive(index)}
                                onClick={() => choose(option)}
                            >
                                <span className="combobox-value">{option.value}</span>
                                <span className="combobox-label">{option.label}</span>
                            </li>
                        ))}
                    </ul>
                    {visible.length === 0 && <div className="combobox-hint">{emptyHint}</div>}
                    {matches.length > visible.length && (
                        <div className="combobox-hint">{moreHint(visible.length, matches.length)}</div>
                    )}
                </div>
            )}
        </div>
    );
}
