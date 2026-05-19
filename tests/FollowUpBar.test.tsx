// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { FollowUpBar } from '../src/renderer/src/components/FollowUpBar';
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

interface RenderProps {
  followUpText?: string;
  isLoading?: boolean;
}

function renderFollowUpBar(props: RenderProps = {}) {
  const onSend = vi.fn();
  const onTextChange = vi.fn();
  const onNextQuestion = vi.fn();
  const onEndQuestion = vi.fn();
  const onToggleFavorite = vi.fn();
  const onReviewCurrent = vi.fn();
  const onCopyAnswer = vi.fn();
  const onExportAnswer = vi.fn();

  act(() => {
    root.render(
      <LocaleContext.Provider value="en">
        <FollowUpBar
          followUpText={props.followUpText ?? 'why?'}
          isLoading={props.isLoading ?? false}
          canExport={true}
          exportStatus=""
          isCurrentFavorite={false}
          onTextChange={onTextChange}
          onSend={onSend}
          onNextQuestion={onNextQuestion}
          onEndQuestion={onEndQuestion}
          onToggleFavorite={onToggleFavorite}
          onReviewCurrent={onReviewCurrent}
          onCopyAnswer={onCopyAnswer}
          onExportAnswer={onExportAnswer}
        />
      </LocaleContext.Provider>
    );
  });

  const textarea = container.querySelector('textarea') as HTMLTextAreaElement;
  return { textarea, onSend, onTextChange };
}

describe('FollowUpBar Ctrl+Enter', () => {
  it('Ctrl+Enter submits when text is non-empty', () => {
    const { textarea, onSend } = renderFollowUpBar({ followUpText: 'why?' });

    act(() => {
      textarea.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true })
      );
    });

    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it('Cmd+Enter (Mac) submits too', () => {
    const { textarea, onSend } = renderFollowUpBar({ followUpText: 'why?' });

    act(() => {
      textarea.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', metaKey: true, bubbles: true, cancelable: true })
      );
    });

    expect(onSend).toHaveBeenCalledTimes(1);
  });

  it('plain Enter does not submit (allows newline)', () => {
    const { textarea, onSend } = renderFollowUpBar({ followUpText: 'why?' });

    act(() => {
      textarea.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
      );
    });

    expect(onSend).not.toHaveBeenCalled();
  });

  it('Shift+Enter does not submit', () => {
    const { textarea, onSend } = renderFollowUpBar({ followUpText: 'why?' });

    act(() => {
      textarea.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true, cancelable: true })
      );
    });

    expect(onSend).not.toHaveBeenCalled();
  });

  it('Ctrl+Enter is ignored when text is empty', () => {
    const { textarea, onSend } = renderFollowUpBar({ followUpText: '   ' });

    act(() => {
      textarea.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true })
      );
    });

    expect(onSend).not.toHaveBeenCalled();
  });

  it('Ctrl+Enter is ignored while loading', () => {
    const { textarea, onSend } = renderFollowUpBar({ followUpText: 'why?', isLoading: true });

    act(() => {
      textarea.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true, bubbles: true, cancelable: true })
      );
    });

    expect(onSend).not.toHaveBeenCalled();
  });

  it('renders the localized submit hint', () => {
    renderFollowUpBar();
    const hint = container.querySelector('.follow-up-submit-hint');
    expect(hint?.textContent).toMatch(/Ctrl\+Enter/);
  });
});
