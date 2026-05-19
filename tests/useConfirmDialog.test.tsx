// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useConfirmDialog, type UseConfirmDialogReturn } from '../src/renderer/src/hooks/useConfirmDialog';
import { LocaleContext } from '../src/renderer/src/i18n';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

function renderHook(
  actions = {
    onQuitConfirmed: vi.fn(),
    onDeleteStudyItemConfirmed: vi.fn(),
    onClearStudyItemsConfirmed: vi.fn()
  }
): { current: UseConfirmDialogReturn; actions: typeof actions } {
  const ref: { current: UseConfirmDialogReturn | null } = { current: null };

  function Harness(): null {
    const value = useConfirmDialog(actions);
    useEffect(() => {
      ref.current = value;
    });
    ref.current = value;
    return null;
  }

  act(() => {
    root.render(
      <LocaleContext.Provider value="en">
        <Harness />
      </LocaleContext.Provider>
    );
  });

  if (!ref.current) {
    throw new Error('useConfirmDialog did not initialise');
  }

  return { current: ref.current, actions };
}

describe('useConfirmDialog', () => {
  it('starts with no dialog open', () => {
    const { current } = renderHook();
    expect(current.confirmDialog).toBeNull();
  });

  it('openQuitConfirm sets a danger quit dialog', () => {
    const ref: { current: UseConfirmDialogReturn | null } = { current: null };
    function Harness(): null {
      const value = useConfirmDialog({
        onQuitConfirmed: vi.fn(),
        onDeleteStudyItemConfirmed: vi.fn(),
        onClearStudyItemsConfirmed: vi.fn()
      });
      ref.current = value;
      return null;
    }
    act(() => {
      root.render(
        <LocaleContext.Provider value="en">
          <Harness />
        </LocaleContext.Provider>
      );
    });
    act(() => ref.current?.openQuitConfirm());
    expect(ref.current?.confirmDialog?.action).toBe('quit');
    expect(ref.current?.confirmDialog?.danger).toBe(true);
  });

  it('openDeleteStudyItemConfirm carries the id through', () => {
    const ref: { current: UseConfirmDialogReturn | null } = { current: null };
    function Harness(): null {
      ref.current = useConfirmDialog({
        onQuitConfirmed: vi.fn(),
        onDeleteStudyItemConfirmed: vi.fn(),
        onClearStudyItemsConfirmed: vi.fn()
      });
      return null;
    }
    act(() => {
      root.render(
        <LocaleContext.Provider value="en">
          <Harness />
        </LocaleContext.Provider>
      );
    });
    act(() => ref.current?.openDeleteStudyItemConfirm('study-42'));
    expect(ref.current?.confirmDialog?.action).toBe('delete-study-item');
    expect((ref.current?.confirmDialog as { id: string }).id).toBe('study-42');
  });

  it('confirmPendingAction routes to the right callback for each action', () => {
    const onQuitConfirmed = vi.fn();
    const onDeleteStudyItemConfirmed = vi.fn();
    const onClearStudyItemsConfirmed = vi.fn();
    const ref: { current: UseConfirmDialogReturn | null } = { current: null };

    function Harness(): null {
      ref.current = useConfirmDialog({
        onQuitConfirmed,
        onDeleteStudyItemConfirmed,
        onClearStudyItemsConfirmed
      });
      return null;
    }
    act(() => {
      root.render(
        <LocaleContext.Provider value="en">
          <Harness />
        </LocaleContext.Provider>
      );
    });

    act(() => ref.current?.openDeleteStudyItemConfirm('study-9'));
    act(() => ref.current?.confirmPendingAction());
    expect(onDeleteStudyItemConfirmed).toHaveBeenCalledWith('study-9');
    expect(ref.current?.confirmDialog).toBeNull();

    act(() => ref.current?.openClearStudyItemsConfirm());
    act(() => ref.current?.confirmPendingAction());
    expect(onClearStudyItemsConfirmed).toHaveBeenCalledTimes(1);

    act(() => ref.current?.openQuitConfirm());
    act(() => ref.current?.confirmPendingAction());
    expect(onQuitConfirmed).toHaveBeenCalledTimes(1);
  });

  it('Escape key closes the dialog', () => {
    const ref: { current: UseConfirmDialogReturn | null } = { current: null };
    function Harness(): null {
      ref.current = useConfirmDialog({
        onQuitConfirmed: vi.fn(),
        onDeleteStudyItemConfirmed: vi.fn(),
        onClearStudyItemsConfirmed: vi.fn()
      });
      return null;
    }
    act(() => {
      root.render(
        <LocaleContext.Provider value="en">
          <Harness />
        </LocaleContext.Provider>
      );
    });

    act(() => ref.current?.openQuitConfirm());
    expect(ref.current?.confirmDialog).not.toBeNull();

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });

    expect(ref.current?.confirmDialog).toBeNull();
  });

  it('closeConfirmDialog clears state', () => {
    const ref: { current: UseConfirmDialogReturn | null } = { current: null };
    function Harness(): null {
      ref.current = useConfirmDialog({
        onQuitConfirmed: vi.fn(),
        onDeleteStudyItemConfirmed: vi.fn(),
        onClearStudyItemsConfirmed: vi.fn()
      });
      return null;
    }
    act(() => {
      root.render(
        <LocaleContext.Provider value="en">
          <Harness />
        </LocaleContext.Provider>
      );
    });

    act(() => ref.current?.openClearStudyItemsConfirm());
    expect(ref.current?.confirmDialog).not.toBeNull();
    act(() => ref.current?.closeConfirmDialog());
    expect(ref.current?.confirmDialog).toBeNull();
  });

  it('confirmPendingAction is a no-op when nothing is pending', () => {
    const onQuitConfirmed = vi.fn();
    const { current } = renderHook({
      onQuitConfirmed,
      onDeleteStudyItemConfirmed: vi.fn(),
      onClearStudyItemsConfirmed: vi.fn()
    });
    act(() => current.confirmPendingAction());
    expect(onQuitConfirmed).not.toHaveBeenCalled();
  });
});
