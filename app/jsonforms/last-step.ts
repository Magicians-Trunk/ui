import { inject } from 'vue';
import type { InjectionKey } from 'vue';

/** Whether a wizard opens on its last step, as one already set up does. */
export const lastStepKey: InjectionKey<boolean> = Symbol('last step');

/** Whether the wizard around a Categorization opens on its last step: off, unless its form says so. */
export const useOpensOnLastStep = () => inject(lastStepKey, false);
