import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

export type Panel =
  | { type: 'planner'; date: string }
  | { type: 'tasks'; focus?: string }
  | { type: 'notes' }
  | { type: 'habits'; tab?: 'kebiasaan' | 'kebun' }
  | { type: 'timer' }
  | { type: 'overview' }
  | { type: 'journal' }
  | { type: 'polaroid'; index: number }
  | { type: 'settings'; tab?: 'tampilan' | 'kucing' | 'dashboard' | 'jendela' | 'wallpaper' | 'preferensi' | 'data' }
  | { type: 'cat' };

type UiApi = {
  panel: Panel | null;
  open: (p: Panel) => void;
  close: () => void;
  toast: string | null;
  notify: (msg: string) => void;
};

const Ctx = createContext<UiApi | null>(null);

export function useUI() {
  const api = useContext(Ctx);
  if (!api) throw new Error('useUI outside UIProvider');
  return api;
}

export function UIProvider({ children }: { children: ReactNode }) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toastId, setToastId] = useState(0);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast, toastId]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setToastId((n) => n + 1);
  }, []);

  return (
    <Ctx.Provider value={{ panel, open: setPanel, close: () => setPanel(null), toast, notify }}>
      {children}
    </Ctx.Provider>
  );
}
