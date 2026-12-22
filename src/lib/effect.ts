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
