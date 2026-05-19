// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { HistoryDashboardCards } from '../src/renderer/src/components/HistoryDashboardCards';
import { LocaleContext } from '../src/renderer/src/i18n';
import type { StudyDashboardStats } from '../src/renderer/src/studyLibrary';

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

function emptyStats(): StudyDashboardStats {
  return {
    total: 0,
    due: 0,
    mistakes: 0,
    masteredRate: 0,
    reviewedLast7Days: 0,
    subjectCounts: [],
    topKnowledgePoints: [],
    topMistakeTraps: []
  };
}

function render(stats: StudyDashboardStats): void {
  act(() => {
    root.render(
      <LocaleContext.Provider value="en">
        <HistoryDashboardCards stats={stats} />
      </LocaleContext.Provider>
    );
  });
}

describe('HistoryDashboardCards', () => {
  it('renders all five summary cards', () => {
    render(emptyStats());
    expect(container.querySelectorAll('.study-dashboard-card')).toHaveLength(5);
  });

  it('shows mastered rate with percent sign', () => {
    render({ ...emptyStats(), masteredRate: 42 });
    const cards = container.querySelectorAll('.study-dashboard-card strong');
    expect(cards[0].textContent).toContain('42');
    expect(cards[0].textContent).toContain('%');
  });

  it('shows 7-day review count', () => {
    render({ ...emptyStats(), reviewedLast7Days: 7 });
    expect(container.querySelectorAll('.study-dashboard-card strong')[1].textContent).toBe('7');
  });

  it('falls back to "no data" when subject counts is empty', () => {
    render(emptyStats());
    const subjectCard = container.querySelectorAll('.study-dashboard-card strong')[2];
    expect(subjectCard.textContent).toBeTruthy();
    // English t('dashboard.noData') text — just check that it's not blank
    expect(subjectCard.textContent?.length).toBeGreaterThan(0);
  });

  it('renders subject distribution string when present', () => {
    render({
      ...emptyStats(),
      subjectCounts: [
        { subject: 'math', count: 5 },
        { subject: 'english', count: 3 }
      ]
    });
    const subjectCard = container.querySelectorAll('.study-dashboard-card strong')[2];
    expect(subjectCard.textContent).toContain('5');
    expect(subjectCard.textContent).toContain('3');
    expect(subjectCard.textContent).toContain('/');
  });

  it('shows top knowledge points and mistake traps when present', () => {
    render({
      ...emptyStats(),
      topKnowledgePoints: [
        { label: 'chain rule', count: 4 },
        { label: 'power rule', count: 2 }
      ],
      topMistakeTraps: [{ label: 'sign error', count: 3 }]
    });
    const cards = container.querySelectorAll('.study-dashboard-card strong');
    // index 3: top knowledge points, index 4: top mistake traps
    expect(cards[3].textContent).toContain('chain rule');
    expect(cards[3].textContent).toContain('4');
    expect(cards[4].textContent).toContain('sign error');
  });

  it('falls back to "awaiting extraction" when both top lists empty', () => {
    render(emptyStats());
    const cards = container.querySelectorAll('.study-dashboard-card strong');
    expect(cards[3].textContent?.length).toBeGreaterThan(0);
    expect(cards[4].textContent?.length).toBeGreaterThan(0);
  });
});
