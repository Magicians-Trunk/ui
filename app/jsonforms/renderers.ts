import {
  isBooleanControl,
  isCategorization,
  isEnumControl,
  isIntegerControl,
  isMultiLineControl,
  isNumberControl,
  isObjectControl,
  isOneOfEnumControl,
  isStringControl,
  optionIs,
  or,
  and,
  rankWith,
  schemaMatches,
  uiTypeIs,
} from '@jsonforms/core';
import type { JsonFormsRendererRegistryEntry } from '@jsonforms/core';
import { markRaw } from 'vue';
import AskWhenControl from './AskWhenControl.vue';
import BooleanControl from './BooleanControl.vue';
import CategorizationStepper from './CategorizationStepper.vue';
import ChoicesFromControl from './ChoicesFromControl.vue';
import EnumControl from './EnumControl.vue';
import FactFromLabel from './FactFromLabel.vue';
import FolderControl from './FolderControl.vue';
import { choicesFromOf, factFromOf } from './from-query.ts';
import KeyValueControl from './KeyValueControl.vue';
import LabelRenderer from './LabelRenderer.vue';
import { labelFromOf } from './label-from.ts';
import { withoutNull } from './nullable.ts';
import NullableControl from './NullableControl.vue';
import NumberControl from './NumberControl.vue';
import OneOfEnumControl from './OneOfEnumControl.vue';
import ReferenceControl from './ReferenceControl.vue';
import RowControl from './RowControl.vue';
import StackLayout from './StackLayout.vue';
import TextControl from './TextControl.vue';
import UnsupportedRenderer from './UnsupportedRenderer.vue';

/**
 * JSON Forms renderers on Nuxt UI. The highest-ranked tester that matches wins. Raw, so JSON
 * Forms' reactive state does not wrap the components.
 */
export const magiciansRenderers: JsonFormsRendererRegistryEntry[] = markRaw([
  { tester: rankWith(0, () => true), renderer: UnsupportedRenderer },
  { tester: rankWith(1, isStringControl), renderer: TextControl },
  { tester: rankWith(2, isMultiLineControl), renderer: TextControl },
  {
    tester: rankWith(3, and(isStringControl, optionIs('format', 'folder'))),
    renderer: FolderControl,
  },
  {
    tester: rankWith(
      3,
      and(
        isObjectControl,
        schemaMatches((schema) => typeof schema.additionalProperties === 'object'),
      ),
    ),
    renderer: KeyValueControl,
  },
  { tester: rankWith(1, or(isNumberControl, isIntegerControl)), renderer: NumberControl },
  { tester: rankWith(1, isBooleanControl), renderer: BooleanControl },
  {
    tester: rankWith(
      4,
      and(
        uiTypeIs('Control'),
        schemaMatches((schema) => withoutNull(schema) !== schema),
      ),
    ),
    renderer: NullableControl,
  },
  { tester: rankWith(2, isEnumControl), renderer: EnumControl },
  // A labelled `oneOf` outranks a plain `enum` beside it, so the select shows its words.
  { tester: rankWith(3, isOneOfEnumControl), renderer: OneOfEnumControl },
  {
    tester: rankWith(1, or(uiTypeIs('VerticalLayout'), uiTypeIs('HorizontalLayout'))),
    renderer: StackLayout,
  },
  { tester: rankWith(1, or(uiTypeIs('Group'), uiTypeIs('Category'))), renderer: StackLayout },
  { tester: rankWith(1, uiTypeIs('Label')), renderer: LabelRenderer },
  { tester: rankWith(1, isCategorization), renderer: CategorizationStepper },
  { tester: rankWith(20, and(uiTypeIs('Control'), optionIs('row', true))), renderer: RowControl },
  {
    tester: rankWith(
      10,
      and(uiTypeIs('Control'), (uischema) => uischema.options?.askWhen !== undefined),
    ),
    renderer: AskWhenControl,
  },
  {
    tester: rankWith(
      9,
      and(
        uiTypeIs('Control'),
        (uischema) => labelFromOf(uischema.options?.labelFrom) !== undefined,
      ),
    ),
    renderer: ReferenceControl,
  },
  {
    tester: rankWith(
      8,
      and(
        uiTypeIs('Control'),
        (uischema) => choicesFromOf(uischema.options?.choicesFrom) !== undefined,
      ),
    ),
    renderer: ChoicesFromControl,
  },
  {
    tester: rankWith(
      2,
      and(uiTypeIs('Label'), (uischema) => factFromOf(uischema.options?.factFrom) !== undefined),
    ),
    renderer: FactFromLabel,
  },
]);
