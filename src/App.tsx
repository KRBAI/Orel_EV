import React, { useEffect, useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { AppPage } from './types/orel';
import { DataProvider, useOrelData } from './context/DataProvider';
import { Navbar } from './components/Navbar';
import { ChargingCompletedModal } from './components/ChargingCompletedModal';
import { AuthModal } from './components/AuthModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { ChargePage } from './pages/ChargePage';
import { TripPlannerPage } from './pages/TripPlannerPage';
import { ConnectOcppPage } from './pages/ConnectOcppPage';
import { AccountPage } from './pages/AccountPage';

const VALID_PAGES: AppPage[] = [
  'home',
  'explore',
  'charge',
  'trip-planner',
  'connect-ocpp',
  'account',
];

function getInitialPage(): AppPage {
  const hash = window.location.hash.replace(/^#\/?/, '') as AppPage;
  return VALID_PAGES.includes(hash) ? hash : 'home';
}

const PortalShell: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<AppPage>(getInitialPage);

  const {
    firebaseError,
    dismissFirebaseError,
    setSelectedChargerId,
    completedModal,
    dismissCompletedModal,
  } = useOrelData();

  const navigate = (page: AppPage) => {
    setCurrentPage(page);
    window.location.hash = page === 'home' ? '' : `#/${page}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onHashChange = () => {
      setCurrentPage(getInitialPage());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-[#111827]">
      <Navbar currentPage={currentPage} onNavigate={navigate} />

      {firebaseError && (
        <div className="bg-[#FFFBEB] border-b border-amber-200 px-4 py-2.5">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 text-xs text-amber-900">
            <div className="flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 text-[#D97706] shrink-0" />
              <span>{firebaseError}</span>
            </div>
            <button
              type="button"
              onClick={dismissFirebaseError}
              className="p-1 rounded-lg hover:bg-amber-200/50 cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {currentPage === 'home' && (
          <HomePage
            onNavigate={navigate}
            onSelectChargerForCharge={(id) => setSelectedChargerId(id)}
          />
        )}
        {currentPage === 'explore' && (
          <ExplorePage
            onNavigate={navigate}
            onSelectChargerForCharge={(id) => setSelectedChargerId(id)}
          />
        )}
        {currentPage === 'charge' && <ChargePage />}
        {currentPage === 'trip-planner' && (
          <TripPlannerPage
            onNavigate={navigate}
            onSelectChargerForCharge={(id) => setSelectedChargerId(id)}
          />
        )}
        {currentPage === 'connect-ocpp' && <ConnectOcppPage onNavigate={navigate} />}
        {currentPage === 'account' && <AccountPage />}
      </main>

      <footer className="hidden lg:block bg-[#0A0F1C] border-t border-white/10 py-8 text-slate-300">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between text-xs">
          <div className="flex items-center gap-3">
            <img
              src="/pwa-192x192.png"
              alt="OREL EV"
              className="w-7 h-7 rounded-lg bg-white p-0.5 object-contain"
            />
            <div>
              <span className="font-semibold text-white">OREL EV</span>
              <span className="mx-2 text-slate-600">·</span>
              <span className="text-[#E4002B] font-semibold">OREL Group</span>
              <span className="mx-2 text-slate-600">·</span>
              <span className="text-slate-400">Empowering Humanity — Power, Data & E-Mobility</span>
            </div>
          </div>
          <div className="flex items-center gap-6 font-medium text-slate-300">
            <button type="button" onClick={() => navigate('explore')} className="hover:text-[#E4002B] transition-colors cursor-pointer whitespace-nowrap">
              Live Stations
            </button>
            <button type="button" onClick={() => navigate('charge')} className="hover:text-[#E4002B] transition-colors cursor-pointer whitespace-nowrap">
              Scan & Charge
            </button>
            <button type="button" onClick={() => navigate('trip-planner')} className="hover:text-[#E4002B] transition-colors cursor-pointer whitespace-nowrap">
              Trip Planner
            </button>
            <button type="button" onClick={() => navigate('connect-ocpp')} className="hover:text-[#E4002B] transition-colors cursor-pointer whitespace-nowrap">
              Host Onboarding (OCPP 1.6-J)
            </button>
          </div>
        </div>
      </footer>

      <ChargingCompletedModal summary={completedModal} onClose={dismissCompletedModal} />
      <AuthModal />
      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <DataProvider>
      <PortalShell />
    </DataProvider>
  );
}
