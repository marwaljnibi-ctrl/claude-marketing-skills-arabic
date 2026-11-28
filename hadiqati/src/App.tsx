import { lazy, Suspense, useEffect, useState } from 'react';
import { BookOpen, CalendarDays, Flower2, Sun } from 'lucide-react';
import { navigate, restoreScroll, saveScroll, useRoute, type Route } from './lib/router';
import { ToastHost } from './components/ui';
import { ActionsHost } from './components/actions';
import { TodayPage } from './pages/Today';
import { FlowersPage } from './pages/Flowers';
import { GardenProvider, useGarden } from './lib/hooks';
import { Celebration } from './components/Celebration';
import { UpdatePrompt } from './components/UpdatePrompt';

const FlowerPage = lazy(() => import('./pages/Flower'));
const CalendarPage = lazy(() => import('./pages/Calendar'));
const JournalPage = lazy(() => import('./pages/Journal'));
const SettingsPage = lazy(() => import('./pages/Settings'));
const ExperimentsPage = lazy(() => import('./pages/Experiments'));

const TABS = [
  { name: 'today', label: 'اليوم', Icon: Sun },
  { name: 'flowers', label: 'زهوراتي', Icon: Flower2 },
  { name: 'calendar', label: 'التقويم', Icon: CalendarDays },
  { name: 'journal', label: 'اليوميات', Icon: BookOpen },
] as const;

function TabBar({ route }: { route: Route }) {
  const active = route.name === 'flower' || route.name === 'experiments' ? 'flowers' : route.name;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-black/[0.06] bg-white/85 backdrop-blur-2xl backdrop-saturate-150" style={{ paddingBottom: 'var(--safe-bottom)' }} aria-label="التنقل الرئيسي">
      <div className="mx-auto flex h-[var(--tabbar-h)] max-w-lg items-stretch">
        {TABS.map(({ name, label, Icon }) => {
          const on = active === name;
          return (
            <button key={name} onClick={() => (on ? window.scrollTo({ top: 0, behavior: 'smooth' }) : navigate({ name } as Route))}
              aria-current={on ? 'page' : undefined}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 transition-colors ${on ? 'text-ink' : 'text-[#A3A3A0]'}`}>
              <Icon size={24} strokeWidth={on ? 1.9 : 1.5} />
              <span className={`text-[10.5px] ${on ? 'font-semibold' : ''}`}>{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function Splash() {
  return <div className="grid min-h-dvh place-items-center"><div className="h-6 w-6 animate-pulse rounded-full bg-sage" /></div>;
}

export default function App() {
  return (
    <GardenProvider>
      <Shell />
    </GardenProvider>
  );
}

function Shell() {
  const route = useRoute();
  const g = useGarden();
  const key = route.name === 'flower' ? `flower:${route.id}` : route.name;
  const [prevKey, setPrevKey] = useState(key);

  useEffect(() => {
    if (prevKey !== key) {
      saveScroll(prevKey);
      setPrevKey(key);
      restoreScroll(key);
    }
  }, [key, prevKey]);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', !!g.settings.reduceMotion);
  }, [g.settings.reduceMotion]);

  if (!g.ready) return <Splash />;

  let page: React.ReactNode;
  switch (route.name) {
    case 'today': page = <TodayPage />; break;
    case 'flowers': page = <FlowersPage />; break;
    case 'flower': page = <FlowerPage id={route.id} />; break;
    case 'calendar': page = <CalendarPage />; break;
    case 'journal': page = <JournalPage />; break;
    case 'settings': page = <SettingsPage section={route.section} />; break;
    case 'experiments': page = <ExperimentsPage id={route.id} />; break;
  }

  return (
    <ToastHost>
      <ActionsHost>
        <main key={key} className="anim-fade mx-auto max-w-lg">
          <Suspense fallback={<Splash />}>{page}</Suspense>
        </main>
        <TabBar route={route} />
        <Celebration />
        <UpdatePrompt />
      </ActionsHost>
    </ToastHost>
  );
}
