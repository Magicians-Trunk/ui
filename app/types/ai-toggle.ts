/**
 * Where The Trunk's AI is: on, off, on its way to either, installed but broken, or not known yet
 * (`loading`).
 */
export type AiToggleState = 'loading' | 'on' | 'off' | 'turning-off' | 'turning-on' | 'broken';
