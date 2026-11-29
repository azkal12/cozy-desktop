/** Soft two-note chime, synthesised (no audio files). */
export function chime() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const play = (freq: number, at: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, ctx.currentTime + at);
      gain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.9);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + 1);
    };
    play(784, 0); // G5
    play(1047, 0.18); // C6
    window.setTimeout(() => ctx.close(), 1600);
  } catch {
    /* audio unavailable */
  }
}

/** System notification (Windows toast in Electron). Silently does nothing if not allowed. */
export async function desktopNotify(title: string, body: string) {
  try {
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') await Notification.requestPermission();
    if (Notification.permission !== 'granted') return;
    new Notification(title, { body, silent: true });
  } catch {
    /* ignore */
  }
}
