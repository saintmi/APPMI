// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent } from '@testing-library/react';
import { focusFirstElement, installFocusTrap } from '../src/ui/focus-trap.ts';

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

describe('accessible navigation drawer focus management', () => {
  function fixture() {
    document.body.innerHTML = '<aside><button id="first">First</button><a href="#next" id="last">Last</a></aside>';
    const container = document.querySelector('aside') as HTMLElement;
    return {
      container,
      first: document.querySelector('#first') as HTMLButtonElement,
      last: document.querySelector('#last') as HTMLAnchorElement,
    };
  }

  it('moves initial focus to the first available control', () => {
    const { container, first } = fixture();
    focusFirstElement(container);
    expect(document.activeElement).toBe(first);
  });

  it('wraps forward and backward at the drawer boundaries', () => {
    const { container, first, last } = fixture();
    const remove = installFocusTrap(container, vi.fn());
    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(first);
    first.focus();
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
    remove();
  });

  it('closes on Escape and removes its keyboard listener on cleanup', () => {
    const { container, first } = fixture();
    const onEscape = vi.fn();
    const remove = installFocusTrap(container, onEscape);
    fireEvent.keyDown(first, { key: 'Escape' });
    expect(onEscape).toHaveBeenCalledOnce();
    remove();
    onEscape.mockClear();
    fireEvent.keyDown(first, { key: 'Escape' });
    expect(onEscape).not.toHaveBeenCalled();
  });
});
