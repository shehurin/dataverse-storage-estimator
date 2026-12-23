import { useEffect, useState } from 'react';
import { getActiveConnection, getTheme, onHostEvent } from './host';
import type { Theme } from './host';

export interface HostState {
    connection: ToolBoxAPI.Connection | null;
    isLoading: boolean;
    theme: Theme;
}

/** Active connection and theme, refreshed whenever the host reports a change. */
export function useHost(): HostState {
    const [state, setState] = useState<HostState>({ connection: null, isLoading: true, theme: 'light' });

    useEffect(() => {
        let cancelled = false;
        const refresh = async () => {
            const [connection, theme] = await Promise.all([getActiveConnection(), getTheme()]);
            if (!cancelled) setState({ connection, isLoading: false, theme });
        };
        void refresh();
        const unsubscribe = onHostEvent(() => void refresh());
        return () => {
            cancelled = true;
            unsubscribe();
        };
    }, []);

    useEffect(() => {
        document.documentElement.dataset.theme = state.theme;
    }, [state.theme]);

    return state;
}
