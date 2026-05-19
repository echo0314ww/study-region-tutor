import { AlertTriangle, Clipboard, Download, ScanLine, Star, ThumbsUp, X } from 'lucide-react';
import type { StudyReviewGrade } from '../uiTypes';
import { useTranslation } from '../i18n';
import { previewNextIntervalDays } from '../studyLibrary';

export interface FollowUpBarProps {
  followUpText: string;
  isLoading: boolean;
  canExport: boolean;
  exportStatus: string;
  isCurrentFavorite: boolean;
  onTextChange: (text: string) => void;
  onSend: () => void;
  onNextQuestion: () => void;
  onEndQuestion: () => void;
  onToggleFavorite: () => void;
  onReviewCurrent: (grade: StudyReviewGrade) => void;
  onCopyAnswer: () => void;
  onExportAnswer: () => void;
}

export function FollowUpBar({
  followUpText,
  isLoading,
  canExport,
  exportStatus,
  isCurrentFavorite,
  onTextChange,
  onSend,
  onNextQuestion,
  onEndQuestion,
  onToggleFavorite,
  onReviewCurrent,
  onCopyAnswer,
  onExportAnswer
}: FollowUpBarProps): JSX.Element {
  const { t } = useTranslation();
  // FollowUpBar doesn't have access to the live StudyItem, so we surface the
  // baseline first-review interval (good=7d, easy=14d, hard=3d, again=1d).
  // After repeat reviews the actual interval may grow, but the relative order
  // stays correct, which is what the hover tooltip is communicating.
  const reviewActions: Array<{ grade: StudyReviewGrade; label: string; icon?: JSX.Element }> = [
    { grade: 'again', label: t('studyItem.reviewWrong'), icon: <AlertTriangle size={14} /> },
    { grade: 'hard', label: t('studyItem.reviewHard') },
    { grade: 'good', label: t('studyItem.reviewGood'), icon: <ThumbsUp size={14} /> },
    { grade: 'easy', label: t('studyItem.reviewEasy') }
  ];

  return (
    <form
      className="follow-up-bar"
      onSubmit={(event) => {
        event.preventDefault();
        onSend();
      }}
    >
      <textarea
        value={followUpText}
        onChange={(event) => onTextChange(event.target.value)}
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            if (!isLoading && followUpText.trim()) {
              onSend();
            }
          }
        }}
        placeholder={t('followUp.placeholder')}
        aria-describedby="follow-up-submit-hint"
        disabled={isLoading}
        rows={2}
      />
      <span id="follow-up-submit-hint" className="follow-up-submit-hint" aria-live="polite">
        {t('followUp.submitHint')}
      </span>
      <div className="follow-up-actions">
        {/* Send group */}
        <div className="follow-up-group">
          <button className="primary-button" type="submit" disabled={isLoading || !followUpText.trim()}>
            {t('followUp.sendFollowUp')}
          </button>
        </div>

        {/* Session control group */}
        <div className="follow-up-group">
          <button className="secondary-button" type="button" onClick={onNextQuestion} disabled={isLoading}>
            <ScanLine size={16} />
            {t('followUp.nextCapture')}
          </button>
          <button
            className="icon-button ghost"
            type="button"
            onClick={onEndQuestion}
            disabled={isLoading}
            title={t('result.endQuestion')}
            aria-label={t('result.endQuestion')}
          >
            <X size={18} />
          </button>
        </div>

        {/* Review group — segmented control */}
        <div className="follow-up-group">
          <div className="review-segment" role="group" aria-label={t('studyItem.review')}>
            {reviewActions.map((action) => {
              const days = previewNextIntervalDays(null, action.grade);
              const intervalHint = t('studyItem.reviewIntervalDays', { days });
              const tooltip = `${action.label} · ${intervalHint}`;
              return (
                <button
                  key={action.grade}
                  type="button"
                  onClick={() => onReviewCurrent(action.grade)}
                  disabled={isLoading || !canExport}
                  title={tooltip}
                  aria-label={tooltip}
                >
                  {action.icon}
                  <span>{action.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tools group — right-aligned icon buttons */}
        <div className="follow-up-group tools-group">
          <button
            className={`icon-button${isCurrentFavorite ? ' active' : ''}`}
            type="button"
            onClick={onToggleFavorite}
            disabled={isLoading || !canExport}
            title={isCurrentFavorite ? t('studyItem.unfavorite') : t('studyItem.favorite')}
            aria-label={isCurrentFavorite ? t('studyItem.unfavorite') : t('studyItem.favorite')}
          >
            <Star size={16} />
          </button>
          <button
            className="icon-button"
            type="button"
            onClick={onCopyAnswer}
            disabled={isLoading || !canExport}
            title={t('result.copyAnswer')}
            aria-label={t('result.copyAnswer')}
          >
            <Clipboard size={16} />
          </button>
          <button
            className="icon-button"
            type="button"
            onClick={onExportAnswer}
            disabled={isLoading || !canExport}
            title={t('result.exportAnswer')}
            aria-label={t('result.exportAnswer')}
          >
            <Download size={16} />
          </button>
        </div>
        {exportStatus && <span className="follow-up-status">{exportStatus}</span>}
      </div>
    </form>
  );
}
