import { AnimatePresence } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { LayoutProvider, useLayout } from './layout/LayoutContext';
import { CatProvider } from './state/cat';
import { RewardsProvider } from './state/rewards';
import { HabitCard } from './components/Habits/HabitCard';
import { HabitsPanel } from './components/Habits/HabitsPanel';
import { PomodoroProvider } from './state/pomodoro';
import { CatBed } from './components/Cat/CatBed';
import { CatPanel } from './components/Cat/CatPanel';
import { Companion } from './components/Cat/Companion';
import { UIProvider, useUI } from './state/ui';
import { Board } from './components/Board/Board';
import { PlannerPanel } from './components/Planner/PlannerPanel';
import { NotesPanel } from './components/StickyNotes/NotesPanel';
import { TasksPanel } from './components/Tasks/TasksPanel';
import { dateKey } from './lib/time';
import { CalendarCard } from './components/CalendarCard/CalendarCard';
import { Decor } from './components/Decor/Decor';
import { Journal, NotePad, Polaroids } from './components/Objects/Objects';
import { JournalPanel, OverviewPanel, PolaroidPanel } from './components/Panels/Panels';
import { Pomodoro } from './components/Pomodoro/Pomodoro';
import { TimerPanel } from './components/Pomodoro/TimerPanel';
import { QuoteCard } from './components/QuoteCard/QuoteCard';
import { Sidebar, type NavKey } from './components/Sidebar/Sidebar';
import { StickyNotes } from './components/StickyNotes/StickyNotes';
import { Toast } from './components/Toast/Toast';
import { TodoCard } from './components/TodoCard/TodoCard';
import { ClockPill, DatePill, Greeting } from './components/TopBar/TopBar';
import { WindowScene } from './components/WindowScene/WindowScene';
import { SettingsPanel } from './components/Settings/SettingsPanel';
import { useAmbienceAudio } from './lib/ambienceAudio';
import { bridge, isWallpaper, useStorageStatus } from './lib/storage';
import { useWallpaperOptions } from './wallpaper/options';
import { usePrefs } from './state/prefs';
import { useScene } from './state/scene';
import { ThemeSync } from './state/theme';

export default function App() {
  return (
    <UIProvider>
      <LayoutProvider>
        <PomodoroProvider>
          <RewardsProvider>
            <CatProvider>
              <Desk />
            </CatProvider>
          </RewardsProvider>
        </PomodoroProvider>
      </LayoutProvider>
    </UIProvider>
  );
}

function Desk() {
  const [active, setActive] = useState<NavKey>('home');
  const { panel, open, close, toast, notify } = useUI();
  const layout = useLayout();

  const select = (key: NavKey) => {
    setActive(key);
    if (key === 'home') close();
    if (key === 'tasks') open({ type: 'tasks' });
    if (key === 'calendar') open({ type: 'planner', date: dateKey(new Date()) });
    if (key === 'notes') open({ type: 'notes' });
    if (key === 'settings') open({ type: 'settings' });
    if (key === 'habits') open({ type: 'habits' });
  };

  // deep link: #open=tasks|notes|timer|overview|planner|settings|cat
  useEffect(() => {
    const m = window.location.hash.match(/open=([\w-]+)/);
    if (!m) return;
    const t = m[1];
    const sm = t.match(/^settings-(tampilan|kucing|dashboard|jendela|wallpaper|preferensi|data)$/);
    if (sm) open({ type: 'settings', tab: sm[1] as 'data' });
    else if (t === 'planner') open({ type: 'planner', date: dateKey(new Date()) });
    else if (t === 'kebun') open({ type: 'habits', tab: 'kebun' });
    else if (['tasks', 'notes', 'timer', 'overview', 'settings', 'cat', 'journal', 'habits'].includes(t)) open({ type: t } as Parameters<typeof open>[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // a Lively wallpaper asks for access to the data → the user decides in Settings → Wallpaper
  useEffect(
    () =>
      bridge?.wallpaper?.onPairRequest(() => {
        open({ type: 'settings', tab: 'wallpaper' });
        notify('Wallpaper Lively meminta akses ke datamu — izinkan atau tolak di sini.');
      }),
    [open, notify],
  );

  // Ctrl+Z undoes the last layout change (but never steals undo from text fields)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
      if ((e.target as HTMLElement).closest('input, textarea, [contenteditable="true"]')) return;
      if (!layout.canUndo) return;
      e.preventDefault();
      layout.undo();
      notify('Perubahan terakhir dibatalkan.');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [layout, notify]);

  // closing a section's panel puts the sidebar back on Home
  const closePanel = () => {
    setActive('home');
    close();
  };

  return (
    <Board>
      <ThemeSync />
      <AmbienceSound />
      <StorageWatch />
      <Decor />
      <Sidebar active={active} onSelect={select} />
      <Greeting />
      <DatePill />
      <ClockPill />
      <TodoCard />
      <HabitCard />
      <Polaroids />
      <CalendarCard />
      <Pomodoro />
      <QuoteCard />
      <WindowScene />
      <CatBed />
      <Journal />
      <NotePad />
      <StickyNotes />
      <Companion />

      <AnimatePresence>
        {panel?.type === 'planner' && <PlannerPanel key="planner" date={panel.date} onClose={closePanel} />}
        {panel?.type === 'tasks' && <TasksPanel key="tasks" focus={panel.focus} onClose={closePanel} />}
        {panel?.type === 'notes' && <NotesPanel key="notes" onClose={closePanel} />}
        {panel?.type === 'habits' && <HabitsPanel key="habits" tab={panel.tab} onClose={closePanel} />}
        {panel?.type === 'timer' && <TimerPanel key="timer" onClose={closePanel} />}
        {panel?.type === 'overview' && <OverviewPanel key="overview" onClose={closePanel} />}
        {panel?.type === 'journal' && <JournalPanel key="journal" onClose={closePanel} />}
        {panel?.type === 'polaroid' && <PolaroidPanel key="polaroid" index={panel.index} onClose={closePanel} />}
        {panel?.type === 'settings' && <SettingsPanel key="settings" tab={panel.tab} onClose={closePanel} />}
        {panel?.type === 'cat' && <CatPanel key="cat" onClose={closePanel} />}
      </AnimatePresence>
      <Toast message={toast} />
    </Board>
  );
}

/** Ambient sound for the current ambience mode (off unless turned on in Settings). */
function AmbienceSound() {
  const [prefs] = usePrefs();
  const [scene] = useScene();
  const wp = useWallpaperOptions();
  // the wallpaper's sound is switched in Lively (off by default), independent of the window
  useAmbienceAudio(isWallpaper() ? wp.sound : prefs.ambienceSound, scene, prefs.ambienceVolume);
  return null;
}

/** Tells the user when saving fails (and when it works again), or when data was recovered. */
function StorageWatch() {
  const st = useStorageStatus();
  const { notify } = useUI();
  const prev = useRef(st.state);
  const told = useRef(false);
  useEffect(() => {
    if (st.state === 'error' && prev.current !== 'error') notify('Gagal menyimpan — mencoba lagi otomatis. Datamu masih aman di memori.');
    if (st.state === 'saved' && prev.current === 'error') notify('Penyimpanan pulih, semua perubahan tersimpan.');
    prev.current = st.state;
  }, [st.state, notify]);
  useEffect(() => {
    if (told.current) return;
    told.current = true;
    let after: string | null = null;
    try {
      after = sessionStorage.getItem('cozy-after-restore');
      sessionStorage.removeItem('cozy-after-restore');
    } catch {
      /* ignore */
    }
    if (after) notify(after);
    else if (st.recovered) notify('File data rusak dipindahkan ke samping; pulihkan dari backup di Settings → Data.');
    else if (st.importedLegacy) notify('Datamu dipindahkan ke penyimpanan baru yang lebih aman.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
