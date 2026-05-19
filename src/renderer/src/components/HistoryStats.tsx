import type { StudyLibraryStats } from '../studyLibrary';
import { useTranslation } from '../i18n';

export interface HistoryStatsProps {
  stats: StudyLibraryStats;
}

/**
 * Single-row stat badges: total / due / new / reviewing / mastered / mistakes.
 */
export function HistoryStats({ stats }: HistoryStatsProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <div className="history-stats">
      <span>{t('stats.total', { count: stats.total })}</span>
      <span>{t('stats.due', { count: stats.due })}</span>
      <span>{t('stats.new', { count: stats.newCount })}</span>
      <span>{t('stats.reviewing', { count: stats.reviewing })}</span>
      <span>{t('stats.mastered', { count: stats.mastered })}</span>
      <span>{t('stats.mistakes', { count: stats.mistakes })}</span>
    </div>
  );
}
