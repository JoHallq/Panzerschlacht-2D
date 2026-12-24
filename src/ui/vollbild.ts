/** Vollbild auf Touch-Geräten; iPhone-Safari kann es nicht, dann gibt es keinen Knopf. */
export function vollbildMoeglich(): boolean {
  return typeof document !== 'undefined' && !!document.fullscreenEnabled;
}

export function istVollbild(): boolean {
  return typeof document !== 'undefined' && !!document.fullscreenElement;
}

export async function vollbildUmschalten(): Promise<void> {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
      return;
    }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    // Querformat sperren geht nur auf manchen Geräten (nicht am PC, nicht auf iOS)
    const o = screen.orientation as ScreenOrientation & { lock?: (a: string) => Promise<void> };
    await o.lock?.('landscape');
  } catch {
    // ohne Vollbild oder Sperre geht es auch
  }
}
