import { useState } from 'react';
import { Tabs } from './components/Tabs';
import type { TabItem } from './components/Tabs';
import { useHost } from './dataverse/useHost';
import { NewRecordsTab } from './features/new-records/NewRecordsTab';
import { NewTableTab } from './features/new-table/NewTableTab';
import { en } from './i18n/en';

type TabId = 'newTable' | 'newRecords' | 'newColumns' | 'forecast' | 'settings';

const TABS: TabItem<TabId>[] = [
    { id: 'newTable', label: en.tabs.newTable },
    { id: 'newRecords', label: en.tabs.newRecords },
    { id: 'newColumns', label: en.tabs.newColumns },
    { id: 'forecast', label: en.tabs.forecast },
    { id: 'settings', label: en.tabs.settings },
];

function App() {
    const { connection, isLoading } = useHost();
    const [tab, setTab] = useState<TabId>('newTable');

    return (
        <div className="app">
            <header className="header">
                <h1>{en.appName}</h1>
                <span className="connection">
                    {isLoading ? en.connection.loading : (connection?.name ?? en.connection.none)}
                </span>
                <span className="badge" title={en.calibration.notCalibratedHint}>
                    {en.calibration.notCalibrated}
                </span>
            </header>

            <Tabs items={TABS} active={tab} onChange={setTab} />

            <main className="content">
                {/* Tabs stay mounted so switching between them keeps what the user typed. */}
                <div hidden={tab !== 'newTable'}>
                    <NewTableTab />
                </div>
                <div hidden={tab !== 'newRecords'}>
                    <NewRecordsTab />
                </div>
                {tab !== 'newTable' && tab !== 'newRecords' && <p className="muted">{en.comingSoon}</p>}
            </main>

            <footer className="footer">{en.footer}</footer>
        </div>
    );
}

export default App;
