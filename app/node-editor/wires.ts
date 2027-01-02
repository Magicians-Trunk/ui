/** The wires that the person draws and takes off with the keys or the pointer, and why the editor refuses one. */
import type { Connection, IsValidConnection } from '@xyflow/vue';
import type { Ref, ShallowRef } from 'vue';
import type { LaidOutNetwork } from './expand.ts';
import type { EditorWire, WireEnd } from './types.ts';

/** Wires the network with the keys, from the port in `wireFrom` once the person starts a wire. */
export function useWires(
  props: {
    readOnly?: string;
    wireRefusal: (from: WireEnd, to: WireEnd) => string | undefined;
  },
  flow: Readonly<Ref<LaidOutNetwork>>,
  apart: (one: string, other: string) => boolean,
  wireFrom: ShallowRef<WireEnd | undefined>,
  ask: { connect: (wire: Omit<EditorWire, 'id'>) => void; disconnect: (wire: string) => void },
) {
  const wiresTo = (to: WireEnd) =>
    flow.value.wires.filter(({ to: end }) => end.node === to.node && end.port === to.port);

  /** Why a wire from `from` can't end at `to`, where it can't. */
  function refused(from: WireEnd, to: WireEnd): string | undefined {
    if (from.node === to.node) {
      return 'A wire cannot end at the node it starts from.';
    }
    if (apart(from.node, to.node)) {
      return 'A wire cannot join nodes in different groups.';
    }
    if (wiresTo(to).some((wire) => wire.from.node === from.node && wire.from.port === from.port)) {
      return 'This wire is already there.';
    }
    return props.wireRefusal(from, to);
  }

  /** Ends the keyboard's wire at an input port, or takes off the wires there when none is started. */
  function wireTo(to: WireEnd) {
    const from = wireFrom.value;
    wireFrom.value = undefined;
    if (from === undefined) {
      for (const wire of wiresTo(to)) {
        ask.disconnect(wire.id);
      }
      return;
    }
    ask.connect({ from, to });
  }

  /** Wires at a port: an input port ends the wire, and an output port starts it or cancels it. */
  function wireAt(end: WireEnd, input: boolean) {
    if (input) {
      wireTo(end);
      return;
    }
    const started = wireFrom.value?.node === end.node && wireFrom.value.port === end.port;
    wireFrom.value = started ? undefined : end;
  }

  /**
   * Whether the editor takes a wire: one of the network's own, which Vue Flow checks again each time
   * the wires change, or one drawn with the pointer where the editor would take it by keys.
   */
  const takes: IsValidConnection = (made) =>
    ('id' in made && flow.value.wires.some(({ id }) => id === made.id)) ||
    (props.readOnly === undefined &&
      refused(
        { node: made.source, port: made.sourceHandle! },
        { node: made.target, port: made.targetHandle! },
      ) === undefined);
  /** Emits a wire drawn with the pointer, where the editor takes it. */
  function connected(made: Connection) {
    if (takes(made)) {
      ask.connect({
        from: { node: made.source, port: made.sourceHandle! },
        to: { node: made.target, port: made.targetHandle! },
      });
    }
  }

  return {
    /** The wires that end at an input port. */
    wiresTo,
    /** Why a wire can't end at a port, where it can't. */
    refused,
    /** Wires at a port: an input port ends the wire, and an output port starts it or cancels it. */
    wireAt,
    /** Whether the editor takes a wire that Vue Flow draws. */
    takes,
    /** Asks for a wire drawn with the pointer, where the editor takes it. */
    connected,
  };
}
