import type { StudyDashboardStats } from '../studyLibrary';
import { useTranslation } from '../i18n';

export interface HistoryDashboardCardsProps {
  stats: StudyDashboardStats;
}

/**
 * Inline dashboard summary cards rendered above the History toolbar — meant
 * as a compact recap on the History tab. The full dashboard (with radar +
 * bar charts) lives in `DashboardPanel.tsx`.
 */
export function HistoryDashboardCards({ stats }: HistoryDashboardCardsProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <div className="study-dashboard">
      <div className="study-dashboard-card">
        <span>{t('dashboard.masteredRate')}</span>
        <strong>{stats.masteredRate}%</strong>
      </div>
      <div className="study-dashboard-card">
        <span>{t('dashboard.reviewedLast7Days')}</span>
        <strong>{stats.reviewedLast7Days}</strong>
      </div>
      <div className="study-dashboard-card">
        <span>{t('dashboard.subjectDistribution')}</span>
        <strong>
          {stats.subjectCounts.length
            ? stats.subjectCounts
                .map((item) => `${t(`subject.${item.subject}` as const)} ${item.count}`)
                .join(' / ')
            : t('dashboard.noData')}
        </strong>
      </div>
      <div className="study-dashboard-card wide">
        <span>{t('dashboard.topKnowledgePoints')}</span>
        <strong>
          {stats.topKnowledgePoints.length
            ? stats.topKnowledgePoints.map((item) => `${item.label} ${item.count}`).join(' / ')
            : t('dashboard.awaitingExtraction')}
        </strong>
      </div>
      <div className="study-dashboard-card wide">
        <span>{t('dashboard.topMistakeTraps')}</span>
        <strong>
          {stats.topMistakeTraps.length
            ? stats.topMistakeTraps.map((item) => `${item.label} ${item.count}`).join(' / ')
            : t('dashboard.awaitingExtraction')}
        </strong>
      </div>
    </div>
  );
}
