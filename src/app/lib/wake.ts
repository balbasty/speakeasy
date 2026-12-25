/** Keeps the screen on while someone is talking: a phone that locks itself would end the recording. Returns a way to let go. */
export function stayAwake(): () => void {
  let lock: WakeLockSentinel | null = null, over = false;
  const hold = async () => {
    if (over || document.hidden || !('wakeLock' in navigator)) return;
    try { const l = await navigator.wakeLock.request('screen'); if (over) void l.release(); else lock = l; } catch { /* low battery, or not allowed: the screen may lock */ }
  };
  document.addEventListener('visibilitychange', hold);
  void hold();
  return () => { over = true; document.removeEventListener('visibilitychange', hold); void lock?.release().catch(() => {}); };
}
