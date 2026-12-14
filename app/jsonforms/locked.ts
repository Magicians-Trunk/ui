import { computed, inject } from 'vue';
import type { InjectionKey, Ref } from 'vue';

/** Why a field's control is disabled, when the field around it gives no reason of its own. */
export const LOCKED = "You can't change this field now";

/**
 * Why the field around a control disables it, such as a nullable field while its None is on. It
 * is undefined while that field gives no reason of its own.
 */
export const lockedReasonKey: InjectionKey<Readonly<Ref<string | undefined>>> =
  Symbol('magicians-locked-reason');

/**
 * Why a control is disabled, as its tooltip: the reason that the field around it gives, else
 * `LOCKED`. It is undefined while the control is enabled.
 */
export function useLockedReason(enabled: () => boolean) {
  const around = inject(lockedReasonKey, undefined);
  return computed(() => (enabled() ? undefined : (around?.value ?? LOCKED)));
}
