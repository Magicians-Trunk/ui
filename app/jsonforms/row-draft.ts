/**
 * What a person types in a row and has not entered yet. The row tells of it once they press Enter
 * or leave the field, and Escape takes it back. Another draw of the row keeps it. As the row goes
 * away, such as when its heading folds, it tells of what they typed.
 */
import { computed, inject, onBeforeUnmount, shallowRef } from 'vue';
import { isElement } from '../windowing/follow-press.ts';
import { isSame, rowTellKey } from './row.ts';

/** Whether what an event went through is an input, in whichever window of the app's it is. */
const isInput = (each: EventTarget): each is HTMLInputElement =>
  isElement(each) && each.matches('input');

/**
 * The draft of one field, which `name` names. The form around the row hears of it at once, and not by
 * way of JSON Forms, whose report comes later: the app's own new settings could take its place first.
 */
export function useRowDraft<Value>(field: {
  name: () => string;
  value: () => Value;
  enabled: () => boolean;
}) {
  const tell = inject(rowTellKey, undefined);
  const draft = shallowRef<{ value: Value }>();
  /** Whether the field takes all that it holds. A number past its limit is no draft. */
  let valid = true;

  /** Ends the draft, and tells of what there is to tell of it. */
  function end() {
    const typed = draft.value;
    draft.value = undefined;
    if (typed !== undefined && valid && field.enabled() && !isSame(typed.value, field.value())) {
      tell!(field.name(), typed.value);
    }
  }
  onBeforeUnmount(end);

  return {
    /** What the field shows: the draft, or else its value. */
    shown: computed(() => (draft.value === undefined ? field.value() : draft.value.value)),
    /** Takes what the person typed as the draft. */
    typed: (value: Value) => {
      draft.value = { value };
    },
    /** The listeners of the field in a row. */
    listeners: {
      /** Notes whether the field takes all that it holds. */
      onInput(event: Event) {
        valid = event.composedPath().every((each) => !isInput(each) || each.validity.valid);
      },
      /** Tells of the draft, once the person enters it or leaves the field. */
      onChange: end,
      /** Takes the draft back at Escape. */
      onKeydown(event: KeyboardEvent) {
        if (event.key === 'Escape') {
          draft.value = undefined;
          Object.assign(event.target!, { value: field.value() ?? '' });
          event.stopPropagation();
        }
      },
    },
  };
}
