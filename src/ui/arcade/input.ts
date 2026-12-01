// Pointer + keyboard → InputFrame. Primary pointer only (one thumb). Taps are judged on press, not release, so
// timing games feel immediate. Keyboard for desktop: Space = press (left), Enter = press (right), Shift = boost.
import type { InputFrame } from '../../core/arcade/types';

export class ArcadeInput {
  private down = false; private justDown = false; private justUp = false; private tap = false; private boost = false;
  private x = 0.5; private y = 0.5; private side: 'left' | 'right' | null = null;
  private downAt = 0; private dx = 0; private dy = 0; private keyDown = new Set<string>();
  private el: HTMLElement | null = null;
  onPress: (() => void) | null = null;

  attach(el: HTMLElement) {
    this.el = el;
    el.addEventListener('pointerdown', this.pd); el.addEventListener('pointermove', this.pm);
    el.addEventListener('pointerup', this.pu); el.addEventListener('pointercancel', this.pu);
    window.addEventListener('keydown', this.kd); window.addEventListener('keyup', this.ku);
  }
  detach() {
    const el = this.el; if (!el) return;
    el.removeEventListener('pointerdown', this.pd); el.removeEventListener('pointermove', this.pm);
    el.removeEventListener('pointerup', this.pu); el.removeEventListener('pointercancel', this.pu);
    window.removeEventListener('keydown', this.kd); window.removeEventListener('keyup', this.ku);
    this.el = null;
  }
  private pos(e: PointerEvent) {
    const r = this.el!.getBoundingClientRect();
    this.x = (e.clientX - r.left) / Math.max(1, r.width); this.y = (e.clientY - r.top) / Math.max(1, r.height);
  }
  private pd = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    // buttons and menus over the play area (Try it, pause menu, BOOST) are not flight input
    if ((e.target as Element | null)?.closest?.('button, [role="dialog"], .arc-tut')) return;
    e.preventDefault();
    try { this.el?.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    this.pos(e); this.down = true; this.justDown = true; this.downAt = performance.now(); this.dx = this.dy = 0;
    this.side = this.x < 0.5 ? 'left' : 'right';
    this.onPress?.();
  };
  private pm = (e: PointerEvent) => { if (!e.isPrimary || !this.down) return; const ox = this.x, oy = this.y; this.pos(e); this.dx += Math.abs(this.x - ox); this.dy += Math.abs(this.y - oy); };
  private pu = (e: PointerEvent) => {
    if (!e.isPrimary || !this.down) return;
    this.down = false; this.justUp = true;
    const w = this.el?.clientWidth ?? 360;
    if (performance.now() - this.downAt < 200 && (this.dx + this.dy) * w < 12) this.tap = true;
  };
  private kd = (e: KeyboardEvent) => {
    if (e.repeat) return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp' || e.key === 'w') {
      e.preventDefault(); this.keyDown.add(e.key);
      this.down = true; this.justDown = true; this.side = e.key === 'Enter' ? 'right' : 'left'; this.downAt = performance.now(); this.onPress?.();
    } else if (e.key === 'Shift') { this.boost = true; }
  };
  private ku = (e: KeyboardEvent) => {
    if (!this.keyDown.delete(e.key)) return;
    if (this.keyDown.size === 0) { this.down = false; this.justUp = true; if (performance.now() - this.downAt < 200) this.tap = true; }
  };
  pressBoost() { this.boost = true; }
  release() { this.down = false; this.keyDown.clear(); }

  snapshot(): InputFrame {
    return { down: this.down, justDown: this.justDown, justUp: this.justUp, x: this.x, y: this.y, tap: this.tap, side: this.side, boost: this.boost };
  }
  endFrame() { this.justDown = false; this.justUp = false; this.tap = false; this.boost = false; }
}
