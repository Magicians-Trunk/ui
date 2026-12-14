import { inject, ref } from 'vue';
import type { InjectionKey, Ref } from 'vue';

/** Whether a form draws the system's own controls, as a desktop app's forms do. */
export const nativeControlsKey: InjectionKey<Readonly<Ref<boolean>>> = Symbol('native controls');

/** Whether the form around a control draws the system's own: off, outside a form that says so. */
export const useNativeControls = () => inject(nativeControlsKey, ref(false));

/** What describes a native control: its field's description and its error, when it shows. */
export const describedBy = (id: string) => `${id}-description ${id}-error`;
