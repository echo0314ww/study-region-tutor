import { CalendarClock, Clock, Star, Trash2 } from 'lucide-react';
import { memo, type CSSProperties } from 'react';
import type {
  StudyItem,
  StudyItemPatch,
  StudyItemStatus,
  StudyReviewGrade,
  StudySubject
} from '../uiTypes';
import { isStudyItemDue, STUDY_STATUSES, STUDY_SUBJECTS } from '../studyLibrary';
import { useTranslation } from '../i18n';

export interface HistoryItemDraft {
  title?: string;
  tagsText?: string;
  mistakeReason?: string;
}

export interface HistoryItemCardProps {
  item: StudyItem;
  index: number;
  draft: HistoryItemDraft | undefined;
  formatTime: (value: string) => string;
  formatDate: (value: string) => string;
  onRestore: (item: StudyItem) => void;
  onUpdate: (id: string, patch: StudyItemPatch) => void;
  onDelete: (id: string) => void;
  onReview: (id: string, grade: StudyReviewGrade) => void;
  onUpdateDraft: (id: string, patch: HistoryItemDraft) => void;
  onCommitDraft: (id: string) => void;
}

const REVIEW_GRADES = ['again', 'hard', 'good', 'easy'] as const satisfies readonly StudyReviewGrade[];

type ReviewKey = 'studyItem.reviewWrong' | 'studyItem.reviewHard' | 'studyItem.reviewGood' | 'studyItem.reviewEasy';
const REVIEW_KEYS: Record<StudyReviewGrade, ReviewKey> = {
  again: 'studyItem.reviewWrong',
  hard: 'studyItem.reviewHard',
  good: 'studyItem.reviewGood',
  easy: 'studyItem.reviewEasy'
};

/**
 * One study record in the history list: header (open + meta), favorite/delete
 * controls, four review-grade buttons, editable fields (title / subject /
 * status / tags / mistake reason), and the metadata strip when present.
 */
function HistoryItemCardImpl({
  item,
  index,
  draft,
  formatTime,
  formatDate,
  onRestore,
  onUpdate,
  onDelete,
  onReview,
  onUpdateDraft,
  onCommitDraft
}: HistoryItemCardProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <article
      className={`history-item ${item.favorite ? 'favorite' : ''}`}
      style={{ '--item-index': index } as CSSProperties}
    >
      <button className="history-item-open" type="button" onClick={() => onRestore(item)}>
        <strong>{item.title}</strong>
        <span>
          <Clock size={13} />
          {formatTime(item.updatedAt)} · {item.model || t('studyLibrary.modelUnknown')}
        </span>
        <span>
          <CalendarClock size={13} />
          {t('studyLibrary.nextReview', { date: formatDate(item.nextReviewAt) })}
          {isStudyItemDue(item) ? ` · ${t('studyLibrary.due')}` : ''}
        </span>
      </button>
      <div className="history-item-controls">
        <button
          className={`icon-button ghost ${item.favorite ? 'active' : ''}`}
          type="button"
          onClick={() => onUpdate(item.id, { favorite: !item.favorite })}
          title={item.favorite ? t('studyItem.unfavorite') : t('studyItem.favorite')}
          aria-label={item.favorite ? t('studyItem.unfavorite') : t('studyItem.favorite')}
        >
          <Star size={16} />
        </button>
        <button
          className="icon-button ghost"
          type="button"
          onClick={() => onDelete(item.id)}
          title={t('app.delete')}
          aria-label={t('app.delete')}
        >
          <Trash2 size={16} />
        </button>
      </div>
      <div className="history-review-row">
        {REVIEW_GRADES.map((grade) => (
          <button className="secondary-button" type="button" key={grade} onClick={() => onReview(item.id, grade)}>
            {t(REVIEW_KEYS[grade])}
          </button>
        ))}
        <span>
          {t('studyItem.reviewCount', {
            difficulty: t(`difficulty.${item.difficulty}` as const),
            reviewCount: item.reviewCount,
            correctCount: item.correctCount,
            wrongCount: item.wrongCount
          })}
        </span>
      </div>
      <div className="history-item-fields">
        <label>
          {t('studyItem.title')}
          <input
            value={draft?.title ?? item.title}
            onBlur={() => onCommitDraft(item.id)}
            onChange={(event) => onUpdateDraft(item.id, { title: event.target.value })}
            spellCheck={false}
          />
        </label>
        <label>
          {t('studyItem.subject')}
          <select
            value={item.subject}
            onChange={(event) => onUpdate(item.id, { subject: event.target.value as StudySubject })}
          >
            {STUDY_SUBJECTS.map((subjectItem) => (
              <option key={subjectItem} value={subjectItem}>
                {t(`subject.${subjectItem}` as const)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('studyItem.status')}
          <select
            value={item.status}
            onChange={(event) => onUpdate(item.id, { status: event.target.value as StudyItemStatus })}
          >
            {STUDY_STATUSES.map((statusItem) => (
              <option key={statusItem} value={statusItem}>
                {t(`status.${statusItem}` as const)}
              </option>
            ))}
          </select>
        </label>
        <label className="history-tags-field">
          {t('studyItem.tags')}
          <input
            value={draft?.tagsText ?? item.tags.join(', ')}
            onBlur={() => onCommitDraft(item.id)}
            onChange={(event) => onUpdateDraft(item.id, { tagsText: event.target.value })}
            placeholder={t('studyItem.tagsPlaceholder')}
            spellCheck={false}
          />
        </label>
        <label className="history-tags-field">
          {t('studyItem.mistakeReason')}
          <input
            value={draft?.mistakeReason ?? item.mistakeReason}
            onBlur={() => onCommitDraft(item.id)}
            onChange={(event) => onUpdateDraft(item.id, { mistakeReason: event.target.value })}
            placeholder={t('studyItem.mistakeReasonPlaceholder')}
            spellCheck={false}
          />
        </label>
      </div>
      {item.metadata && (
        <div className="history-metadata">
          <span>{item.metadata.topic || t('studyLibrary.topicUnknown')}</span>
          <span>{item.metadata.questionType || t('studyLibrary.questionTypeUnknown')}</span>
          {item.metadata.keyPoints.map((point, idx) => (
            <span key={`${point}-${idx}`}>{point}</span>
          ))}
        </div>
      )}
    </article>
  );
}

/**
 * Memoized export. The history list renders up to ~80 cards, and most updates
 * (filter changes, draft typing on a single card, review state on another card)
 * leave most card props untouched. React.memo with default shallow comparison
 * lets the unchanged cards skip reconciliation.
 */
export const HistoryItemCard = memo(HistoryItemCardImpl);
