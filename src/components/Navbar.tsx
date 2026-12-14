import React from 'react';
import { Home, Compass, Zap, Route, User, Server, LogIn } from 'lucide-react';
import { AppPage } from '../types/orel';
import { useOrelData } from '../context/DataProvider';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentPage, onNavigate }) => {
  const { isAuthenticated, user, openAuthModal } = useOrelData();

  const desktopLinks: { id: AppPage; label: string }[] = [
    { id: 'home', label: 'Home' },
    { id: 'explore', label: 'Explore' },
    { id: 'charge', label: 'Charge' },
    { id: 'trip-planner', label: 'Trip Planner' },
    { id: 'connect-ocpp', label: 'Connect OCPP' },
    { id: 'account', label: 'Driver Hub' },
  ];

  const mobileTabs: { id: AppPage; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: 'Home', icon: <Home className="w-5 h-5" /> },
    { id: 'explore', label: 'Explore', icon: <Compass className="w-5 h-5" /> },
    { id: 'charge', label: 'Charge', icon: <Zap className="w-5 h-5" /> },
    { id: 'trip-planner', label: 'Trips', icon: <Route className="w-5 h-5" /> },
    { id: 'account', label: 'Profile', icon: <User className="w-5 h-5" /> },
  ];

  return (
    <>
      {/* Crisp White Corporate Header matching orel.com */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 text-[#111827]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E4002B] rounded-lg pr-1"
          >
            <img
              src="/pwa-192x192.png"
              alt="OREL EV"
              className="w-8 h-8 rounded-lg object-contain"
            />
            <div className="flex flex-col items-start leading-none">
              <span className="text-[22px] font-bold tracking-tight text-[#E4002B] whitespace-nowrap">
                OREL<span className="font-semibold text-[#111827] ml-1">EV</span>
              </span>
              <span className="text-[9px] font-semibold tracking-[0.22em] text-[#E4002B] uppercase mt-0.5 whitespace-nowrap">
                GROUP
              </span>
            </div>
          </button>

          <nav className="hidden lg:flex items-center gap-7">
            {desktopLinks.map((item) => {
              const active = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`relative py-2 text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-[#E4002B] font-semibold' : 'text-[#1F2937] hover:text-[#E4002B]'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[17px] h-[2.5px] bg-[#E4002B] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="navbar" />

            <button
              type="button"
              onClick={() => onNavigate('connect-ocpp')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#1F2937] text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Server className="w-3.5 h-3.5 text-[#E4002B]" />
              <span className="hidden xl:inline">Host Charger</span>
              <span className="xl:hidden">OCPP</span>
            </button>

            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => onNavigate('account')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors cursor-pointer shadow-xs"
              >
                <span className="w-5 h-5 rounded-full bg-white text-[#E4002B] flex items-center justify-center text-[10px] font-bold">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate">{user.name.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('signin')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#E4002B] hover:bg-[#C20024] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer shadow-xs"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-1.5 flex items-center justify-around shadow-[0_-4px_16px_rgba(15,23,42,0.08)]"
      >
        {mobileTabs.map((tab) => {
          const active = currentPage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-3 rounded-xl min-w-[56px] transition-colors cursor-pointer ${
                active ? 'text-[#E4002B]' : 'text-slate-500'
              }`}
            >
              <div
                className={`px-3 py-1 rounded-full transition-colors ${
                  active ? 'bg-[#E4002B]/10 text-[#E4002B]' : ''
                }`}
              >
                {tab.icon}
              </div>
              <span className="text-[11px] font-semibold whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
