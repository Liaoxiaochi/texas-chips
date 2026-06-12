import { useState } from 'react';
import Home from './screens/Home';
import LocalSetup from './screens/LocalSetup';
import OnlineLobby from './screens/OnlineLobby';
import Table from './components/Table';
import { useLocalController } from './store/localGame';
import { useOnline, useOnlineController } from './lib/online';

type Route = 'home' | 'local-setup' | 'local-table' | 'online';

const initialRoom =
    typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('room')?.replace(/\D/g, '').slice(0, 4) || ''
        : '';

export default function App() {
    const [route, setRoute] = useState<Route>(initialRoom ? 'online' : 'home');
    const localCtrl = useLocalController();
    const onlineCtrl = useOnlineController();
    const joined = useOnline((s) => s.joined);

    return (
        <div className="mx-auto flex h-full max-w-md flex-col">
            {route === 'home' && (
                <Home
                    onLocal={() => setRoute('local-setup')}
                    onOnline={() => setRoute('online')}
                />
            )}

            {route === 'local-setup' && (
                <LocalSetup onBack={() => setRoute('home')} onStart={() => setRoute('local-table')} />
            )}

            {route === 'local-table' && <Table ctrl={localCtrl} onExit={() => setRoute('home')} />}

            {route === 'online' &&
                (joined ? (
                    <Table
                        ctrl={onlineCtrl}
                        onExit={() => {
                            onlineCtrl.leave();
                            setRoute('home');
                        }}
                    />
                ) : (
                    <OnlineLobby onBack={() => setRoute('home')} initialCode={initialRoom} />
                ))}
        </div>
    );
}
