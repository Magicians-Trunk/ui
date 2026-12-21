import { useArgs } from 'storybook/preview-api';
import { h } from 'vue';
import type { Component } from 'vue';

/**
 * Draws a component that shows only the value that it gets, and keeps each choice as the story's
 * `modelValue`, as an app's `v-model` does. The Controls panel follows the choice.
 *
 * @param component - The story's component.
 * @param attributes - What the component passes on to its element, such as a `title`.
 */
export const kept =
  (component: Component, attributes: Record<string, unknown> = {}) =>
  (args: object) => {
    const [, updateArgs] = useArgs();
    const keep = (modelValue: unknown) => updateArgs({ modelValue });
    return {
      setup: () => () => h(component, { ...args, ...attributes, 'onUpdate:modelValue': keep }),
    };
  };
