/**
 * Safe tactile haptic vibration helper for Android devices & mobile browsers.
 * Silently no-ops on desktop / unsupported browsers.
 */
class Haptics {
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  private buzz(pattern: number | number[]): void {
    if (!this.enabled) return;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore blocked vibration errors
    }
  }

  public select(): void {
    this.buzz(8);
  }

  public place(): void {
    this.buzz(14);
  }

  public slide(): void {
    this.buzz(12);
  }

  public mill(): void {
    this.buzz([18, 45, 28]);
  }

  public capture(): void {
    this.buzz([26, 28, 16]);
  }

  public tick(): void {
    this.buzz(6);
  }

  public hint(): void {
    this.buzz([10, 30, 10]);
  }

  public win(): void {
    this.buzz([24, 50, 24, 50, 48]);
  }

  public defeat(): void {
    this.buzz([40, 60, 40]);
  }

  public draw(): void {
    this.buzz([18, 40, 18]);
  }
}

export const haptics = new Haptics();
