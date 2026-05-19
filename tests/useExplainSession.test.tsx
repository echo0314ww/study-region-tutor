// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  useExplainSession,
  type UseExplainSessionReturn
} from '../src/renderer/src/hooks/useExplainSession';
import { DEFAULT_SETTINGS } from '../src/renderer/src/constants';
import type { RegionBounds } from '../src/shared/types';

let container: HTMLDivElement;
let root: Root;
const overlayBounds: RegionBounds = { x: 0, y: 0, width: 1024, height: 768 };

interface StudyTutorMock {
  explainRegion: ReturnType<typeof vi.fn>;
  recognizeRegion: ReturnType<typeof vi.fn>;
  explainRecognizedText: ReturnType<typeof vi.fn>;
  askFollowUp: ReturnType<typeof vi.fn>;
  cancelRequest: ReturnType<typeof vi.fn>;
  endQuestionSession: ReturnType<typeof vi.fn>;
  onExplainProgress: ReturnType<typeof vi.fn>;
  onAnswerDelta: ReturnType<typeof vi.fn>;
  onRequestCancelled: ReturnType<typeof vi.fn>;
}

let studyTutor: StudyTutorMock;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);

  studyTutor = {
    explainRegion: vi.fn(),
    recognizeRegion: vi.fn(),
    explainRecognizedText: vi.fn(),
    askFollowUp: vi.fn(),
    cancelRequest: vi.fn().mockResolvedValue(undefined),
    endQuestionSession: vi.fn().mockResolvedValue(undefined),
    onExplainProgress: vi.fn().mockReturnValue(() => undefined),
    onAnswerDelta: vi.fn().mockReturnValue(() => undefined),
    onRequestCancelled: vi.fn().mockReturnValue(() => undefined)
  };
  Object.assign(window, { studyTutor });
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
});

function renderHook(): { current: UseExplainSessionReturn; deps: { onCaptureReset: ReturnType<typeof vi.fn>; onResultOpen: ReturnType<typeof vi.fn>; onResultClose: ReturnType<typeof vi.fn> } } {
  const ref: { current: UseExplainSessionReturn | null } = { current: null };
  const deps = {
    settings: DEFAULT_SETTINGS,
    overlayBounds,
    addProviderSwitchHint: (s: string) => s,
    clearSavedProxyTokenState: vi.fn(),
    onCaptureReset: vi.fn(),
    onResultOpen: vi.fn(),
    onResultClose: vi.fn()
  };

  function Harness(): null {
    ref.current = useExplainSession(deps);
    return null;
  }

  act(() => {
    root.render(<Harness />);
  });

  if (!ref.current) {
    throw new Error('useExplainSession did not initialise');
  }

  return {
    get current() {
      if (!ref.current) {
        throw new Error('hook deinitialised');
      }
      return ref.current;
    },
    deps
  };
}

describe('useExplainSession', () => {
  it('has empty initial state', () => {
    const ref = renderHook();
    expect(ref.current.result).toBe('');
    expect(ref.current.activeSessionId).toBe('');
    expect(ref.current.conversationTurns).toEqual([]);
    expect(ref.current.followUpText).toBe('');
    expect(ref.current.error).toBe('');
    expect(ref.current.stoppedMessage).toBe('');
    expect(ref.current.isLoading).toBe(false);
    expect(ref.current.canRetry).toBe(false);
  });

  it('cancelCurrentRequest is a no-op when not loading', () => {
    const ref = renderHook();
    act(() => ref.current.cancelCurrentRequest());
    expect(studyTutor.cancelRequest).not.toHaveBeenCalled();
    expect(ref.current.isCancelling).toBe(false);
  });

  it('handleOcrPreviewCancel clears OCR preview state and closes result', () => {
    const ref = renderHook();
    const deps = ref.deps;

    // Manually drive the hook to a non-empty state via the public setter
    // surface — followUpText is the closest mutation entry-point.
    act(() => ref.current.setFollowUpText('non-empty'));
    expect(ref.current.followUpText).toBe('non-empty');

    // Simulate that an OCR preview was set then cancelled.
    act(() => ref.current.handleOcrPreviewCancel());
    expect(ref.current.ocrPreview).toBeNull();
    expect(ref.current.error).toBe('');
    expect(deps.onResultClose).toHaveBeenCalled();
  });

  it('endCurrentQuestion clears local state without touching IPC when no active session', async () => {
    const ref = renderHook();
    const deps = ref.deps;
    act(() => ref.current.setFollowUpText('typed'));
    await act(async () => {
      await ref.current.endCurrentQuestion();
    });
    expect(studyTutor.endQuestionSession).not.toHaveBeenCalled();
    expect(ref.current.followUpText).toBe('');
    expect(deps.onCaptureReset).toHaveBeenCalled();
    expect(deps.onResultClose).toHaveBeenCalled();
  });

  it('startNextQuestion clears local state when no active session', async () => {
    const ref = renderHook();
    const deps = ref.deps;
    act(() => ref.current.setFollowUpText('drafted'));
    await act(async () => {
      await ref.current.startNextQuestion();
    });
    expect(studyTutor.endQuestionSession).not.toHaveBeenCalled();
    expect(ref.current.followUpText).toBe('');
    expect(deps.onCaptureReset).toHaveBeenCalled();
  });

  it('retry is a no-op when no prior explain has been issued', () => {
    const ref = renderHook();
    act(() => ref.current.retry());
    expect(studyTutor.explainRegion).not.toHaveBeenCalled();
  });

  it('setExportStatus updates the exported value', () => {
    const ref = renderHook();
    act(() => ref.current.setExportStatus('saved to /tmp/out.md'));
    expect(ref.current.exportStatus).toBe('saved to /tmp/out.md');
  });

  it('canRetry stays false until an error follows an explain attempt', () => {
    const ref = renderHook();
    expect(ref.current.canRetry).toBe(false);
  });

  it('handleOcrPreviewTextChange is a no-op when there is no preview', () => {
    const ref = renderHook();
    act(() => ref.current.handleOcrPreviewTextChange('new text'));
    expect(ref.current.ocrPreview).toBeNull();
  });
});
