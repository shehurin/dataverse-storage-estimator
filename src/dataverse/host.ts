/**
 * Access to the PPTB host. Every call is guarded so the tool also runs
 * outside PPTB (`npm run dev`), where `window.toolboxAPI` does not exist.
 */

export type Theme = 'light' | 'dark';

function api(): ToolBoxAPI.API | undefined {
    return (window as unknown as { toolboxAPI?: ToolBoxAPI.API }).toolboxAPI;
}

export function isHosted(): boolean {
    return api() !== undefined;
}

export async function getActiveConnection(): Promise<ToolBoxAPI.Connection | null> {
    try {
        return (await api()?.connections.getActiveConnection()) ?? null;
    } catch (error) {
        console.error('Could not read the active connection', error);
        return null;
    }
}

export async function getTheme(): Promise<Theme> {
    try {
        return (await api()?.utils.getCurrentTheme()) ?? 'light';
    } catch {
        return 'light';
    }
}

export async function copyToClipboard(text: string): Promise<boolean> {
    try {
        const host = api();
        if (host) {
            await host.utils.copyToClipboard(text);
        } else {
            await navigator.clipboard.writeText(text);
        }
        return true;
    } catch (error) {
        console.error('Could not copy to the clipboard', error);
        return false;
    }
}

/** Subscribes to host events. Returns a function that removes the subscription. */
export function onHostEvent(callback: (event: string) => void): () => void {
    const host = api();
    if (!host) return () => undefined;
    const handler = (_event: unknown, payload: ToolBoxAPI.ToolBoxEventPayload) => callback(String(payload.event));
    host.events.on(handler);
    return () => host.events.off(handler);
}
