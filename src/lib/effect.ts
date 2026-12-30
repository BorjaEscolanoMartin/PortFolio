export interface EffectInstance {
  destroy(): void;
}

export type Effect<O = object> = (el: HTMLElement, options?: O) => EffectInstance;

/** An effect instance that an outside control can also pause and resume. */
export interface PausableEffectInstance extends EffectInstance {
  pause(): void;
  resume(): void;
}

/** A `PausableEffect` is also an `Effect`: its instance is a wider `EffectInstance`. */
export type PausableEffect<O = object> = (el: HTMLElement, options?: O) => PausableEffectInstance;

/** An effect instance whose start an outside control can also trigger. */
export interface PlayableEffectInstance extends EffectInstance {
  play(): void;
}

/** A `PlayableEffect` is also an `Effect`: its instance is a wider `EffectInstance`. */
export type PlayableEffect<O = object> = (el: HTMLElement, options?: O) => PlayableEffectInstance;

/** A pausable effect instance whose selection an outside control can also set and clear. */
export interface SelectableEffectInstance extends PausableEffectInstance {
  select(id: string): void;
  clear(): void;
}

/** A `SelectableEffect` is also a `PausableEffect`: its instance is a wider `PausableEffectInstance`. */
export type SelectableEffect<O = object> = (el: HTMLElement, options?: O) => SelectableEffectInstance;

/** A pausable effect instance whose progress and cover, both from 0 to 1, an outside control sets. */
export interface CompileEffectInstance extends PausableEffectInstance {
  setProgress(value: number): void;
  setCover(value: number): void;
}

/** A `CompileEffect` is also a `PausableEffect`: its instance is a wider `PausableEffectInstance`. */
export type CompileEffect<O = object> = (el: HTMLElement, options?: O) => CompileEffectInstance;

/** An effect instance that an outside control moves: to any progress from 0 to 1, or to either end. */
export interface FlipEffectInstance extends EffectInstance {
  setProgress(value: number): void;
  open(): void;
  close(): void;
}

/** A `FlipEffect` is also an `Effect`: its instance is a wider `EffectInstance`. */
export type FlipEffect<O = object> = (el: HTMLElement, options?: O) => FlipEffectInstance;

/** An effect instance that an outside control takes to a stop of its journey, or to the end of it. */
export interface TourEffectInstance extends EffectInstance {
  goTo(stop: number): void;
  goToEnd(): void;
}

/** A `TourEffect` is also an `Effect`: its instance is a wider `EffectInstance`. */
export type TourEffect<O = object> = (el: HTMLElement, options?: O) => TourEffectInstance;
