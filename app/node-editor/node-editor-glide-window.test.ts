import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FRAME, editor, goalOf, lastPlace, press, pressCanvas } from '../../test/gliding-editor.ts';
import { askLessMotion } from '../../test/motion.ts';
import { moveToWindow } from '../../test/other-window.ts';
import { drawn, useStagedPages, viewport } from '../../test/staged-editor.ts';
import { GLIDE } from './glide.ts';

useStagedPages();
beforeEach(() => askLessMotion(false));

const toFourth = () => goalOf((page) => press(page, 'Label fourth'), { opensOn: 'first' });

describe('the glide of the view in a window of its own', () => {
  it('runs by the frames of that window, and not of the project window', async () => {
    const goal = await toFourth();
    const page = await editor({ opensOn: 'first' });
    const from = viewport(page);
    const other = await moveToWindow(page);
    const waiting = vi.getTimerCount();
    await press(page, 'Label fourth');
    expect(vi.getTimerCount()).toBe(waiting);
    await other.frame();
    expect(viewport(page).x).toBeLessThan(from.x);
    expect(viewport(page)).not.toEqual(goal);
    for (let ran = 0; ran < GLIDE; ran += FRAME) {
      await other.frame();
    }
    expect(viewport(page)).toEqual(goal);
    expect(other.frames.size).toBe(0);
  });

  it('takes its frame back from that window as it stops', async () => {
    const page = await editor({ opensOn: 'first' });
    const other = await moveToWindow(page);
    await press(page, 'Label fourth');
    await other.frame();
    const before = viewport(page);
    expect(other.frames.size).toBe(1);
    await pressCanvas(page);
    expect(other.frames.size).toBe(0);
    await other.isSeen(false);
    expect(viewport(page)).toEqual(before);
  });

  it('goes at once where that window asks for less motion', async () => {
    const goal = await toFourth();
    const page = await editor({ opensOn: 'first' });
    const other = await moveToWindow(page, { less: true });
    await press(page, 'Label fourth');
    await drawn();
    expect(viewport(page)).toEqual(goal);
    expect(other.frames.size).toBe(0);
  });

  it('goes at once while the window is hidden, which draws no frame', async () => {
    const goal = await toFourth();
    const page = await editor({ opensOn: 'first' });
    const other = await moveToWindow(page);
    await other.isSeen(false);
    await press(page, 'Label fourth');
    await drawn();
    expect(viewport(page)).toEqual(goal);
    expect(other.frames.size).toBe(0);
  });

  it('goes to the end at once as the window hides on the way', async () => {
    const goal = await toFourth();
    const page = await editor({ opensOn: 'first' });
    const other = await moveToWindow(page);
    await press(page, 'Label fourth');
    await other.frame();
    await other.isSeen(true);
    expect(viewport(page)).not.toEqual(goal);
    await other.isSeen(false);
    expect(viewport(page)).toEqual(goal);
    expect(lastPlace(page)).toEqual([goal]);
    expect(other.frames.size).toBe(0);
  });
});
