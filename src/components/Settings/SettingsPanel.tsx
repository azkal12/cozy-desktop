import { useEffect, useRef, useState, type ReactNode } from 'react';
import { buildBackup, parseBackup, summarize, type ParsedBackup, type Summary } from '../../data/backup';
import { snapshotNow } from '../../data/safety';
import { useLayout } from '../../layout/LayoutContext';
import { cx } from '../../lib/cx';
import { formatDate, formatTime } from '../../lib/format';
import { allStored, bridge, flushNow, isWallpaper, replaceAllAndReload, usePersistentState, useStorageStatus, type DesktopPrefs, type DesktopState, type SnapshotInfo, type WallpaperStatus } from '../../lib/storage';
import { useEvents } from '../../state/events';
import { useHabitLog, useHabits } from '../../state/habits';
import { useTasks } from '../../state/tasks';
import { useNotes } from '../StickyNotes/StickyNotes';
import { MONTHS, dateKey, pad } from '../../lib/time';
import { SPOTS, useCat } from '../../state/cat';
import { LIMITS, MODE_LABEL, usePomodoro, type Mode } from '../../state/pomodoro';
import { usePrefs, type DateFormat, type TimeFormat } from '../../state/prefs';
import { SCENES, useScene, type SceneKey } from '../../state/scene';
import { THEMES, useTheme } from '../../state/theme';
import { useUI } from '../../state/ui';
import { COATS, CatSprite, type Coat } from '../Cat/CatSprite';
import { Modal } from '../Modal/Modal';
import { LayoutActions } from '../Panels/Panels';
import { useUserName } from '../TopBar/TopBar';
import s from './SettingsPanel.module.css';

export type SettingsTab = 'tampilan' | 'kucing' | 'dashboard' | 'jendela' | 'wallpaper' | 'preferensi' | 'data';
const TABS: Array<{ key: SettingsTab; label: string }> = [
  { key: 'tampilan', label: 'Tampilan' },
  { key: 'kucing', label: 'Kucing' },
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'jendela', label: 'Jendela' },
  { key: 'wallpaper', label: 'Wallpaper' },
  { key: 'preferensi', label: 'Preferensi' },
  { key: 'data', label: 'Data & backup' },
];

export function SettingsPanel({ tab: initial = 'tampilan', onClose }: { tab?: SettingsTab; onClose: () => void }) {
  const [tab, setTab] = useState<SettingsTab>(initial);
  return (
    <Modal title="Settings" onClose={onClose} width={900} tape="sky" accent="var(--sky-deep)">
      <div className={s.tabs} role="tablist">
        {TABS.filter((t) => !(isWallpaper() && (t.key === 'jendela' || t.key === 'wallpaper'))).map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} className={cx(s.tab, tab === t.key && s.tabOn)} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className={s.pane}>
        {tab === 'tampilan' && <LookTab />}
        {tab === 'kucing' && <CatTab />}
        {tab === 'dashboard' && <DashboardTab />}
        {tab === 'jendela' && <WindowTab />}
        {tab === 'wallpaper' && <WallpaperTab />}
        {tab === 'preferensi' && <PrefsTab />}
        {tab === 'data' && <DataTab />}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ bits */
function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className={s.section}>
      <h3>
        {title}
        {hint && <small>{hint}</small>}
      </h3>
      {children}
    </section>
  );
}

function Toggle({ checked, onChange, children, disabled }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; disabled?: boolean }) {
  return (
    <label className={cx(s.toggle, disabled && s.disabled)}>
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className={s.switch} />
      <span>{children}</span>
    </label>
  );
}

/* ------------------------------------------------------------------ Tampilan */
const SKY: Record<SceneKey, string> = {
  pagi: 'linear-gradient(180deg, #BFE2EE, #F5F7E4 70%, #AFC4A5 70%)',
  mendung: 'linear-gradient(180deg, #B9C8D2, #E6E9E2 70%, #9FB495 70%)',
  senja: 'linear-gradient(180deg, #F5A99A, #FFE3A6 60%, #7DB9CB 60%)',
  hujan: 'linear-gradient(180deg, #93A9B4, #CBD5D2 70%, #788F7D 70%)',
  malam: 'linear-gradient(180deg, #223554, #4F628A 70%, #283C4A 70%)',
};

function LookTab() {
  const [name, setName] = useUserName();
  const [theme, setTheme] = useTheme();
  const [scene, setScene] = useScene();
  const [prefs, setPrefs] = usePrefs();

  return (
    <>
      <Section title="nama">
        <input className={s.input} value={name} maxLength={18} onChange={(e) => setName(e.target.value)} onBlur={(e) => !e.target.value.trim() && setName('teman')} />
      </Section>

      <Section title="tema papan" hint="hanya warna papan yang berubah — kertas & widget tetap sama">
        <div className={s.themes}>
          {THEMES.map((t) => (
            <button
              key={t.key}
              type="button"
              className={cx(s.theme, theme === t.key && s.on)}
              onClick={() => setTheme(t.key)}
              aria-pressed={theme === t.key}
              style={{ ['--b' as string]: t.board, ['--g' as string]: t.glow }}
            >
              <span className={s.themeBoard}>
                <i className={s.paperA} />
                <i className={s.paperB} />
              </span>
              <b>{t.label}</b>
              <small>{t.en}</small>
            </button>
          ))}
        </div>
      </Section>

      <Section title="suasana" hint="mengubah pemandangan jendela & pencahayaan papan">
        <div className={s.scenes}>
          {SCENES.map((sc) => (
            <button key={sc.key} type="button" className={cx(s.scene, scene === sc.key && s.on)} onClick={() => setScene(sc.key)} aria-pressed={scene === sc.key}>
              <span className={s.sky} style={{ background: SKY[sc.key] }} />
              <b>{sc.label}</b>
              <small>{sc.en}</small>
            </button>
          ))}
        </div>
        <p className={s.hint}>{SCENES.find((x) => x.key === scene)?.hint}</p>
        <div className={s.row}>
          <Toggle checked={prefs.ambienceSound} onChange={(v) => setPrefs({ ambienceSound: v })}>
            suara suasana <span className={s.muted}>(mati secara default)</span>
          </Toggle>
          <label className={cx(s.volume, !prefs.ambienceSound && s.disabled)}>
            volume
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={prefs.ambienceVolume}
              disabled={!prefs.ambienceSound}
              onChange={(e) => setPrefs({ ambienceVolume: Number(e.target.value) })}
            />
          </label>
        </div>
      </Section>
    </>
  );
}

/* ------------------------------------------------------------------ Kucing */
const MAIN_COATS: Coat[] = ['oranye', 'krem', 'abu', 'hitam'];
const COAT_EN: Partial<Record<Coat, string>> = { oranye: 'Orange Cat', krem: 'Cream Cat', abu: 'Grey Cat', hitam: 'Black Cat' };

function CatTab() {
  const { profile, setProfile } = useCat();
  const { open } = useUI();
  return (
    <>
      <Section title="nama kucing">
        <input
          className={s.input}
          value={profile.name}
          maxLength={12}
          onChange={(e) => setProfile({ name: e.target.value })}
          onBlur={(e) => !e.target.value.trim() && setProfile({ name: 'Mochi' })}
        />
      </Section>
      <Section title="karakter">
        <div className={s.coats}>
          {MAIN_COATS.map((k) => (
            <button key={k} type="button" className={cx(s.coat, profile.coat === k && s.on)} onClick={() => setProfile({ coat: k })} aria-pressed={profile.coat === k}>
              <CatSprite pose="sit" coat={k} className={s.coatSprite} />
              <b>{COATS[k].label}</b>
              <small>{COAT_EN[k]}</small>
            </button>
          ))}
        </div>
      </Section>
      <Section title="tempat istirahat">
        <div className={s.chips}>
          {SPOTS.map((sp) => (
            <button key={sp.key} type="button" className={cx(s.chip, profile.spot === sp.key && s.chipOn)} onClick={() => setProfile({ spot: sp.key })}>
              {sp.label}
            </button>
          ))}
        </div>
      </Section>
      <Section title="kebiasaan">
        <Toggle checked={profile.wander} onChange={(v) => setProfile({ wander: v })}>
          biarkan {profile.name} jalan-jalan sendiri di papan
        </Toggle>
        <button type="button" className={s.link} onClick={() => open({ type: 'cat' })}>
          lihat status & ajak main {profile.name} ›
        </button>
      </Section>
    </>
  );
}

/* ------------------------------------------------------------------ Dashboard */
const WIDGETS: Array<{ id: string; label: string }> = [
  { id: 'greeting', label: 'Sapaan' },
  { id: 'date', label: 'Tanggal' },
  { id: 'clock', label: 'Jam' },
  { id: 'todo', label: 'To-do' },
  { id: 'habits', label: 'Kebiasaan hari ini' },
  { id: 'calendar', label: 'Kalender' },
  { id: 'pomodoro', label: 'Timer fokus' },
  { id: 'notes', label: 'Sticky notes' },
  { id: 'window', label: 'Jendela & tanaman' },
  { id: 'quote', label: 'Kutipan' },
  { id: 'polaroids', label: 'Polaroid' },
  { id: 'journal', label: 'Jurnal' },
  { id: 'notepad', label: 'Notepad' },
];
const TODO_SIZES = [
  { key: 'kecil', label: 'kecil', w: 380, h: 410 },
  { key: 'sedang', label: 'sedang', w: 404, h: 472 },
  { key: 'besar', label: 'besar', w: 460, h: 620 },
];

/** nearest preset by area (manual corner resizing gives in-between sizes) */
const sizeOf = (r: { w: number; h: number }) => {
  const area = r.w * r.h;
  return TODO_SIZES.reduce((best, z) => (Math.abs(z.w * z.h - area) < Math.abs(best.w * best.h - area) ? z : best)).key;
};

function DashboardTab() {
  const layout = useLayout();
  const { notify } = useUI();
  const todo = layout.rectOf('todo');
  const visibleCount = WIDGETS.filter((w) => !layout.isHidden(w.id)).length;

  return (
    <>
      <Section title="widget di papan" hint={`${visibleCount} dari ${WIDGETS.length} tampil`}>
        <ul className={s.widgets}>
          {WIDGETS.map((w) => {
            const shown = !layout.isHidden(w.id);
            return (
              <li key={w.id} className={cx(!shown && s.off)}>
                <Toggle checked={shown} onChange={(v) => layout.setHidden(w.id, !v)}>
                  {w.label}
                </Toggle>
                {w.id !== 'notes' && (
                  <button
                    type="button"
                    className={s.mini}
                    disabled={!shown}
                    title="Kembalikan posisi & ukuran awal widget ini"
                    onClick={() => {
                      layout.resetWidget(w.id);
                      notify(`${w.label} kembali ke tempat awal.`);
                    }}
                  >
                    ↺ posisi awal
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </Section>
      <Section title="ukuran to-do" hint="bisa juga ditarik dari pojok kanan bawah kartunya">
        <div className={s.chips}>
          {TODO_SIZES.map((z) => (
            <button
              key={z.key}
              type="button"
              className={cx(s.chip, sizeOf(todo) === z.key && s.chipOn)}
              disabled={layout.isHidden('todo')}
              onClick={() => {
                const res = layout.resizeTo('todo', z.w, z.h);
                notify(
                  res === 'ok'
                    ? `To-do sekarang berukuran ${z.label}.`
                    : res === 'partial'
                      ? 'To-do dibesarkan sejauh ruang kosong di sekitarnya. Geser widget di dekatnya untuk memberi ruang.'
                      : 'Tidak ada ruang kosong di sekitar to-do.',
                );
              }}
            >
              {z.label}
            </button>
          ))}
        </div>
      </Section>
      <Section title="susunan">
        <LayoutActions />
        <p className={s.hint}>Geser widget dari bagian kertasnya untuk memindahkan. Posisi, ukuran, dan widget yang disembunyikan tersimpan otomatis. Ctrl+Z mengurungkan.</p>
      </Section>
    </>
  );
}

/* ------------------------------------------------------------------ Preferensi */
const DATE_FORMATS: DateFormat[] = ['panjang', 'singkat', 'angka'];
const TIME_FORMATS: Array<{ key: TimeFormat; label: string }> = [
  { key: '24', label: '24 jam' },
  { key: '12', label: '12 jam' },
];
const MODES: Mode[] = ['focus', 'short', 'long'];

function PrefsTab() {
  const [prefs, setPrefs] = usePrefs();
  const pomo = usePomodoro();
  const now = new Date();

  return (
    <>
      <Section title="suara & notifikasi">
        <div className={s.stack}>
          <Toggle checked={pomo.prefs.sound} onChange={(v) => pomo.setPrefs({ sound: v })}>
            bunyi lonceng saat sesi timer selesai
          </Toggle>
          <Toggle checked={pomo.prefs.notify} onChange={(v) => pomo.setPrefs({ notify: v })}>
            notifikasi Windows saat sesi timer selesai
          </Toggle>
        </div>
      </Section>
      <Section title="format tanggal">
        <div className={s.chips}>
          {DATE_FORMATS.map((f) => (
            <button key={f} type="button" className={cx(s.chip, prefs.dateFormat === f && s.chipOn)} onClick={() => setPrefs({ dateFormat: f })}>
              {formatDate(now, f, f !== 'panjang')}
            </button>
          ))}
        </div>
      </Section>
      <Section title="format jam">
        <div className={s.chips}>
          {TIME_FORMATS.map((f) => (
            <button key={f.key} type="button" className={cx(s.chip, prefs.timeFormat === f.key && s.chipOn)} onClick={() => setPrefs({ timeFormat: f.key })}>
              {f.label} · {formatTime(now, f.key)}
            </button>
          ))}
        </div>
      </Section>
      <Section title="durasi pomodoro" hint="menit">
        <div className={s.durations}>
          {MODES.map((m) => {
            const step = m === 'short' ? 1 : 5;
            return (
              <div key={m} className={s.duration}>
                <span>{MODE_LABEL[m]}</span>
                <div className={s.stepper}>
                  <button type="button" onClick={() => pomo.setDuration(m, pomo.durations[m] - step)} disabled={pomo.durations[m] <= LIMITS[m][0]} aria-label={`Kurangi ${MODE_LABEL[m]}`}>
                    −
                  </button>
                  <b>{pomo.durations[m]}</b>
                  <button type="button" onClick={() => pomo.setDuration(m, pomo.durations[m] + step)} disabled={pomo.durations[m] >= LIMITS[m][1]} aria-label={`Tambah ${MODE_LABEL[m]}`}>
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </Section>
    </>
  );
}

/* ------------------------------------------------------------------ Jendela (desktop) */
function WindowTab() {
  const [state, setState] = useState<DesktopState | null>(null);
  const [startup, setStartup] = useState<{ supported: boolean; on: boolean } | null>(null);
  const [info, setInfo] = useState<{ version: string; userData: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const { notify } = useUI();

  useEffect(() => {
    if (!bridge?.desktop) return;
    let alive = true;
    bridge.desktop!.get().then((s0) => alive && setState(s0)).catch(() => undefined);
    bridge.getStartup().then((r) => alive && setStartup(r)).catch(() => alive && setStartup({ supported: false, on: false }));
    bridge.appInfo().then((r) => alive && setInfo(r)).catch(() => undefined);
    const off = bridge.desktop!.onChange((s0) => alive && setState(s0));
    return () => {
      alive = false;
      off();
    };
  }, []);

  if (!bridge?.desktop) return <p className={s.hint}>Pengaturan jendela hanya tersedia di aplikasi desktop.</p>;
  if (!state) return <p className={s.hint}>memuat…</p>;
  const p = state.prefs;
  const set = (patch: Partial<DesktopPrefs>) => bridge!.desktop!.set(patch).then(setState);

  return (
    <>
      <Section title="mode tampilan" hint="F11 juga beralih ke layar penuh">
        <div className={s.chips}>
          <button type="button" className={cx(s.chip, !state.fullscreen && s.chipOn)} onClick={() => bridge!.desktop!.setFullscreen(false).then(setState)}>
            jendela
          </button>
          <button type="button" className={cx(s.chip, state.fullscreen && s.chipOn)} onClick={() => bridge!.desktop!.setFullscreen(true).then(setState)}>
            layar penuh
          </button>
        </div>
        <p className={s.hint}>Ukuran & posisi jendela bisa diubah bebas (tarik tepinya) dan diingat saat aplikasi dibuka lagi.</p>
        <button
          type="button"
          className={s.mini}
          style={{ marginTop: 8 }}
          onClick={() => bridge!.desktop!.resetWindow().then((s0) => (setState(s0), notify('Ukuran jendela dikembalikan.')))}
        >
          ↺ kembalikan ukuran jendela awal
        </button>
      </Section>
      <Section title="di atas jendela lain">
        <Toggle checked={p.alwaysOnTop} onChange={(v) => set({ alwaysOnTop: v })}>
          selalu di atas jendela lain
        </Toggle>
      </Section>
      <Section title="system tray" hint="ikon kecil di pojok kanan bawah taskbar">
        <div className={s.stack}>
          <Toggle checked={p.minimizeToTray} onChange={(v) => set({ minimizeToTray: v })}>
            saat diminimize, simpan ke tray (tidak tampil di taskbar)
          </Toggle>
          <Toggle checked={p.closeToTray} onChange={(v) => set({ closeToTray: v })}>
            tombol tutup (×) menyimpan ke tray — keluar lewat menu tray
          </Toggle>
        </div>
      </Section>
      <Section title="mulai bersama Windows" hint="mati sampai kamu menyalakannya">
        {startup && !startup.supported ? (
          <p className={s.hint}>Tidak didukung di sistem ini.</p>
        ) : (
          <div className={s.stack}>
            <Toggle
              checked={!!startup?.on}
              disabled={!startup || busy}
              onChange={async (v) => {
                setBusy(true);
                try {
                  setStartup({ supported: true, ...(await bridge!.setStartup(v)) });
                } finally {
                  setBusy(false);
                }
              }}
            >
              buka Cozy Desktop otomatis saat masuk ke Windows
            </Toggle>
            <Toggle checked={p.startInTray} disabled={!startup?.on} onChange={(v) => set({ startInTray: v })}>
              saat dibuka otomatis, mulai diam-diam di tray
            </Toggle>
          </div>
        )}
      </Section>
      {info && (
        <p className={s.hint}>
          Cozy Desktop {info.version} · data: <span className={s.mono}>{info.userData}</span>
        </p>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ Wallpaper (Lively) */
function WallpaperTab() {
  const [st, setSt] = useState<WallpaperStatus | null>(null);
  const [desk, setDesk] = useState<DesktopState | null>(null);
  const [made, setMade] = useState<{ folder: string; zip: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const { notify } = useUI();
  const wp = bridge?.wallpaper;

  const refresh = () => {
    wp?.status().then(setSt).catch(() => undefined);
    bridge?.desktop?.get().then(setDesk).catch(() => undefined);
  };
  useEffect(() => {
    refresh();
    const t = window.setInterval(refresh, 2000);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!wp || !bridge?.desktop) return <p className={s.hint}>Mode wallpaper hanya tersedia di aplikasi desktop.</p>;
  if (!st || !desk) return <p className={s.hint}>memuat…</p>;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr(null);
    try {
      await fn();
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
      refresh();
    }
  };

  return (
    <>
      <p className={s.hint} style={{ marginTop: 0 }}>
        Jadikan papan ini <b>wallpaper interaktif</b> di belakang ikon desktop, memakai <b>Lively Wallpaper</b> (gratis). Wallpaper memakai data yang
        sama dengan jendela ini; perubahan di satu tempat langsung muncul di tempat lain.
      </p>

      <Section title="mode wallpaper">
        <Toggle checked={desk.prefs.wallpaperBridge} onChange={(v) => run(async () => setDesk(await bridge!.desktop!.set({ wallpaperBridge: v })))}>
          nyalakan jembatan data untuk wallpaper
        </Toggle>
        <div className={s.status} style={{ marginTop: 10 }}>
          <span className={cx(s.dot, st.error ? s.dotErr : st.running ? s.dotOk : s.dotBusy)} />
          <div>
            <b>{st.error ? st.error : st.running ? (st.clients ? `Aktif · ${st.clients} wallpaper tersambung` : 'Aktif · menunggu wallpaper') : 'Mati'}</b>
            <span>hanya bisa diakses dari komputer ini (127.0.0.1:{st.port}) dengan kunci rahasia</span>
          </div>
        </div>
        {desk.prefs.wallpaperBridge && (
          <p className={s.hint}>
            Selama mode ini menyala, menutup jendela (×) menyimpan Cozy Desktop ke tray supaya wallpaper tetap bisa menyimpan data. Keluar sepenuhnya lewat ikon
            tray → Keluar. Agar wallpaper langsung siap setelah komputer menyala, nyalakan juga <b>Settings → Jendela → mulai bersama Windows</b> dan{' '}
            <b>mulai diam-diam di tray</b>.
          </p>
        )}
      </Section>

      {st.pending.map((p) => (
        <div key={p.id} className={s.confirm} role="alertdialog" aria-label="Izin wallpaper">
          <b>Izinkan wallpaper ini memakai datamu?</b>
          {p.folder ? (
            <p>
              Wallpaper Lively di folder <span className={s.mono}>{p.folder}</span> meminta akses ke data Cozy Desktop.
            </p>
          ) : (
            <p>
              Wallpaper Cozy Desktop di Lively meminta akses ke datamu. Kunci akan disimpan di {p.livelyFolders.length || 'semua'} folder wallpaper Cozy di library
              Lively{p.livelyFolders.length ? ':' : '.'}
              {p.livelyFolders.map((f) => (
                <span key={f} className={s.mono} style={{ display: 'block' }}>
                  {f}
                </span>
              ))}
            </p>
          )}
          <div className={s.btnRow}>
            <button type="button" className={cx(s.btn, s.danger)} onClick={() => run(async () => void (await wp.resolvePair(p.id, true), notify('Wallpaper diizinkan.')))}>
              <b>Izinkan</b>
            </button>
            <button type="button" className={s.btn} onClick={() => run(async () => void (await wp.resolvePair(p.id, false)))}>
              <b>Tolak</b>
            </button>
          </div>
        </div>
      ))}

      <Section title="pasang di Lively">
        <ol className={s.steps}>
          <li>
            Pasang <b>Lively Wallpaper</b> (gratis, Microsoft Store){' '}
            {st.lively ? <span className={s.ok}>✓ terdeteksi</span> : <span className={s.muted}>— belum terdeteksi</span>}
          </li>
          <li>Nyalakan mode wallpaper di atas.</li>
          <li>
            <button type="button" className={s.mini} disabled={busy || !desk.prefs.wallpaperBridge} onClick={() => run(async () => setMade(await wp.prepare()))}>
              Siapkan folder wallpaper
            </button>{' '}
            — membuat folder + file .zip berisi wallpaper yang sudah tersambung ke datamu.
          </li>
          <li>
            {st.lively ? (
              <>
                <button
                  type="button"
                  className={s.mini}
                  disabled={busy || !made}
                  onClick={() =>
                    run(async () => {
                      const r = await wp.applyLively(made?.folder);
                      if (!r.ok) throw new Error(r.error || 'Lively tidak bisa diatur.');
                      notify('Lively dimulai ulang dengan wallpaper Cozy Desktop.');
                    })
                  }
                >
                  Pasang & jadikan wallpaper
                </button>{' '}
                — Lively ditutup sebentar lalu dibuka lagi dengan wallpaper ini (layar utama). Atau seret file .zip ke jendela Lively.
              </>
            ) : (
              <>Seret file .zip ke jendela Lively.</>
            )}
          </li>
          <li>
            Di Lively → Settings → Wallpaper → <b>Input</b>: pilih <b>Mouse</b> dan nyalakan <b>Keyboard</b> supaya bisa mengetik tugas & catatan di wallpaper.
          </li>
        </ol>
        {made && (
          <p className={s.hint}>
            Folder: <span className={s.mono}>{made.folder}</span>
            <br />
            Zip: <span className={s.mono}>{made.zip}</span>{' '}
            <button type="button" className={s.link} onClick={() => void wp.openFolder(made.folder)}>
              buka folder ›
            </button>
          </p>
        )}
        {err && <p className={s.err}>{err}</p>}
      </Section>
    </>
  );
}

/* ------------------------------------------------------------------ Data & backup */
type Pending = { source: string; kind: 'impor' | 'pulih'; parsed: Extract<ParsedBackup, { ok: true }> };

const SNAP_KIND: Record<string, string> = { harian: 'otomatis harian', 'sebelum-impor': 'sebelum impor', 'sebelum-pulih': 'sebelum pemulihan', manual: 'manual' };

const stamp = (ms: number | null) => {
  if (!ms) return '—';
  const d = new Date(ms);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
const isoStamp = (iso: string | null) => (iso ? stamp(Date.parse(iso)) : 'tanggal tidak diketahui');

function SummaryLine({ sum }: { sum: Summary | Record<string, number | string> | null }) {
  if (!sum) return <span className={s.muted}>ringkasan tidak tersedia</span>;
  const n = (k: string) => Number(sum[k as keyof typeof sum] ?? 0);
  return (
    <span>
      {n('tasks')} tugas · {n('events')} agenda · {n('notes')} catatan · {n('habits')} kebiasaan ({n('checkins')} check-in) · {n('focus')} sesi fokus · {n('journal')} jurnal
    </span>
  );
}

/** What the user sees right now (including starter items that were never edited). */
function useLiveData(): { summary: Summary; kv: Record<string, string> } {
  const [tasks] = useTasks();
  const [events] = useEvents();
  const [notes] = useNotes();
  const [habits] = useHabits();
  const [log] = useHabitLog();
  const [journal] = usePersistentState<Record<string, string>>('cozy.journal', {});
  const pomo = usePomodoro();
  const { profile } = useCat();
  const kv: Record<string, string> = {
    'cozy.tasks': JSON.stringify(tasks),
    'cozy.events': JSON.stringify(events),
    'cozy.notes': JSON.stringify(notes),
    'cozy.habits': JSON.stringify(habits),
    'cozy.habit.log': JSON.stringify(log),
    'cozy.journal': JSON.stringify(journal),
    'cozy.pomodoro.history': JSON.stringify(pomo.history),
    'cozy.cat.profile': JSON.stringify(profile),
  };
  return { summary: summarize(kv), kv };
}

function DataTab() {
  const st = useStorageStatus();
  const { notify } = useUI();
  const [snaps, setSnaps] = useState<SnapshotInfo[] | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [errors, setErrors] = useState<{ title: string; list: string[] } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const live = useLiveData();
  const current = live.summary;

  const loadSnaps = () => {
    bridge
      ?.snapshots()
      .then((r) => setSnaps(r.items))
      .catch(() => setSnaps([]));
  };
  useEffect(loadSnaps, []);

  const check = (text: string, source: string, kind: Pending['kind']) => {
    const parsed = parseBackup(text);
    if (!parsed.ok) {
      setPending(null);
      setErrors({ title: `"${source}" tidak bisa dipakai`, list: parsed.errors });
      return;
    }
    setErrors(null);
    setPending({ source, kind, parsed });
  };

  const doExport = async () => {
    setBusy('export');
    try {
      await flushNow();
      // everything saved, plus starter items still shown but never edited
      const doc = buildBackup({ ...live.kv, ...allStored() });
      const text = JSON.stringify(doc, null, 2);
      const name = `cozy-backup-${dateKey(new Date())}.json`;
      if (bridge) {
        const res = await bridge.exportBackup(text, name);
        if (res.path) notify(`Backup disimpan: ${res.path}`);
      } else {
        const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
        notify('Backup diunduh.');
      }
    } catch (err) {
      setErrors({ title: 'Ekspor gagal', list: [String((err as Error).message ?? err)] });
    } finally {
      setBusy(null);
    }
  };

  const doImport = async () => {
    if (!bridge) {
      fileInput.current?.click();
      return;
    }
    setBusy('import');
    try {
      const res = await bridge.pickBackup();
      if (res.text !== undefined) check(res.text, res.name ?? 'file', 'impor');
    } catch (err) {
      setErrors({ title: 'File tidak bisa dibaca', list: [String((err as Error).message ?? err)] });
    } finally {
      setBusy(null);
    }
  };

  const pickSnapshot = async (snap: SnapshotInfo) => {
    if (!bridge) return;
    try {
      const { text } = await bridge.readSnapshot(snap.name);
      check(text, `cadangan ${SNAP_KIND[snap.kind] ?? snap.kind} · ${isoStamp(snap.createdAt)}`, 'pulih');
    } catch (err) {
      setErrors({ title: 'Cadangan tidak bisa dibaca', list: [String((err as Error).message ?? err)] });
    }
  };

  const apply = async () => {
    if (!pending) return;
    setBusy('apply');
    try {
      await flushNow();
      // the data being replaced is kept first — if that fails, nothing is replaced
      await snapshotNow(pending.kind === 'impor' ? 'sebelum-impor' : 'sebelum-pulih');
      try {
        sessionStorage.setItem('cozy-after-restore', pending.kind === 'impor' ? 'Backup berhasil diimpor.' : 'Data berhasil dipulihkan.');
      } catch {
        /* ignore */
      }
      await replaceAllAndReload(pending.parsed.kv);
    } catch (err) {
      setBusy(null);
      setErrors({ title: 'Data tidak diganti', list: [`Gagal menyiapkan cadangan pengaman atau menulis data: ${String((err as Error).message ?? err)}`, 'Data lamamu tetap utuh.'] });
    }
  };

  if (isWallpaper()) {
    return (
      <>
        <Section title="penyimpanan">
          <div className={s.status}>
            <span className={cx(s.dot, st.state === 'error' ? s.dotErr : st.state === 'saving' ? s.dotBusy : s.dotOk)} />
            <div>
              <b>{st.state === 'error' ? 'Aplikasi Cozy Desktop tidak terjangkau — mencoba lagi' : st.state === 'saving' ? 'Menyimpan…' : 'Tersimpan di database aplikasi Cozy Desktop'}</b>
              <span>wallpaper memakai data yang sama dengan jendela aplikasi · terakhir {stamp(st.lastSaved)}</span>
              {st.file && <span className={s.path}>{st.file}</span>}
            </div>
          </div>
          <p className={s.hint}>
            Isi sekarang: <SummaryLine sum={current} />
          </p>
        </Section>
        <Section title="backup">
          <p className={s.hint}>Ekspor, impor, dan pemulihan dilakukan di aplikasi Cozy Desktop (jendela file Windows tidak bisa dibuka dari wallpaper).</p>
          <button type="button" className={s.btn} onClick={() => void bridge?.showApp?.('settings-data')}>
            <b>Buka di aplikasi</b>
            <span>Settings → Data & backup</span>
          </button>
        </Section>
      </>
    );
  }

  return (
    <>
      <Section title="penyimpanan">
        <div className={s.status}>
          <span className={cx(s.dot, st.state === 'error' ? s.dotErr : st.state === 'saving' ? s.dotBusy : s.dotOk)} />
          <div>
            <b>{st.state === 'error' ? 'Gagal menyimpan — mencoba lagi' : st.state === 'saving' ? 'Menyimpan…' : 'Semua perubahan tersimpan otomatis'}</b>
            <span>
              {st.backend === 'sqlite' ? 'database lokal SQLite di komputer ini (tanpa internet)' : 'penyimpanan browser (mode pengembangan)'} · terakhir {stamp(st.lastSaved)}
            </span>
            {st.file && <span className={s.path}>{st.file}</span>}
            {st.error && <span className={s.err}>{st.error}</span>}
          </div>
        </div>
        <p className={s.hint}>
          Isi sekarang: <SummaryLine sum={current} />
        </p>
      </Section>

      <Section title="backup">
        <div className={s.btnRow}>
          <button type="button" className={s.btn} onClick={doExport} disabled={!!busy}>
            <b>Ekspor backup</b>
            <span>simpan semua data ke file .json</span>
          </button>
          <button type="button" className={s.btn} onClick={doImport} disabled={!!busy}>
            <b>Impor backup</b>
            <span>pilih file .json — diperiksa dulu</span>
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) check(await f.text(), f.name, 'impor');
            }}
          />
        </div>
      </Section>

      {errors && (
        <div className={s.errorBox} role="alert">
          <b>{errors.title}</b>
          <ul>
            {errors.list.slice(0, 8).map((e, i) => (
              <li key={i}>{e}</li>
            ))}
            {errors.list.length > 8 && <li>…dan {errors.list.length - 8} masalah lain</li>}
          </ul>
          <span>Tidak ada data yang diubah.</span>
          <button type="button" className={s.link} onClick={() => setErrors(null)}>
            tutup
          </button>
        </div>
      )}

      {pending && (
        <div className={s.confirm} role="alertdialog" aria-label="Konfirmasi ganti data">
          <b>{pending.kind === 'impor' ? 'Ganti data dengan backup ini?' : 'Pulihkan data dari cadangan ini?'}</b>
          <dl>
            <dt>sumber</dt>
            <dd>{pending.source}</dd>
            <dt>dibuat</dt>
            <dd>
              {isoStamp(pending.parsed.createdAt)}
              {pending.parsed.appVersion && ` · versi ${pending.parsed.appVersion}`}
            </dd>
            <dt>isi backup</dt>
            <dd>
              <SummaryLine sum={pending.parsed.summary} />
            </dd>
            <dt>data sekarang</dt>
            <dd>
              <SummaryLine sum={current} />
            </dd>
          </dl>
          {pending.parsed.warnings.length > 0 && (
            <ul className={s.warn}>
              {pending.parsed.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
          <p>Semua data sekarang akan diganti. Sebelumnya, data sekarang disimpan dulu sebagai cadangan otomatis, jadi bisa dikembalikan kapan saja.</p>
          <div className={s.btnRow}>
            <button type="button" className={cx(s.btn, s.danger)} onClick={apply} disabled={!!busy}>
              <b>{busy === 'apply' ? 'Mengganti…' : pending.kind === 'impor' ? 'Ya, impor backup' : 'Ya, pulihkan'}</b>
            </button>
            <button type="button" className={s.btn} onClick={() => setPending(null)} disabled={!!busy}>
              <b>Batal</b>
            </button>
          </div>
        </div>
      )}

      {bridge && (
        <Section title="pulihkan dari cadangan otomatis" hint="dibuat sekali sehari dan sebelum data diganti">
          {snaps === null ? (
            <p className={s.hint}>memuat…</p>
          ) : snaps.length === 0 ? (
            <p className={s.hint}>Belum ada cadangan otomatis. Cadangan pertama dibuat saat aplikasi dibuka berikutnya.</p>
          ) : (
            <ul className={s.snaps}>
              {snaps.slice(0, 8).map((sn) => (
                <li key={sn.name}>
                  <div>
                    <b>{isoStamp(sn.createdAt)}</b>
                    <span className={s.kind}>{SNAP_KIND[sn.kind] ?? sn.kind}</span>
                    <small>
                      <SummaryLine sum={sn.summary} />
                    </small>
                  </div>
                  <button type="button" className={s.mini} onClick={() => pickSnapshot(sn)} disabled={!!busy}>
                    pulihkan…
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className={s.link} onClick={() => void bridge!.openBackupFolder()}>
            buka folder cadangan ›
          </button>
        </Section>
      )}
    </>
  );
}
