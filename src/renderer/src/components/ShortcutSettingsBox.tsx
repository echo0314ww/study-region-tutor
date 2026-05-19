import { Keyboard, RotateCcw } from 'lucide-react';
import type { ShortcutBinding, TutorSettings } from '../../../shared/types';
import { DEFAULT_SHORTCUTS } from '../constants';
import { shortcutActionLabel, shortcutFromKeyboardEvent } from '../uiUtils';
import { useTranslation } from '../i18n';

export interface ShortcutSettingsBoxProps {
  activeShortcuts: ShortcutBinding[];
  shortcutConflictKeys: Set<string>;
  onSettingsChange: (updater: (current: TutorSettings) => TutorSettings) => void;
}

/**
 * Keyboard shortcut customisation card. Each row has an enable toggle and a
 * key-capture input; conflicting bindings are highlighted with a warning.
 */
export function ShortcutSettingsBox({
  activeShortcuts,
  shortcutConflictKeys,
  onSettingsChange
}: ShortcutSettingsBoxProps): JSX.Element {
  const { t } = useTranslation();

  return (
    <div className="shortcut-settings-box">
      <div className="shortcut-settings-header">
        <div>
          <strong>{t('shortcuts.title')}</strong>
          <span>{t('shortcuts.desc')}</span>
        </div>
        <button
          className="secondary-button"
          type="button"
          onClick={() =>
            onSettingsChange((current) => ({
              ...current,
              shortcuts: DEFAULT_SHORTCUTS.map((shortcut) => ({ ...shortcut }))
            }))
          }
        >
          <RotateCcw size={16} />
          {t('shortcuts.restore')}
        </button>
      </div>
      <div className="shortcut-list">
        {activeShortcuts.map((shortcut) => {
          const hasConflict = shortcut.enabled && shortcutConflictKeys.has(shortcut.key.trim());

          return (
            <div className={`shortcut-row${hasConflict ? ' conflict' : ''}`} key={shortcut.action}>
              <label className="toggle-row shortcut-toggle">
                <input
                  type="checkbox"
                  checked={shortcut.enabled}
                  onChange={(event) =>
                    onSettingsChange((current) => ({
                      ...current,
                      shortcuts: activeShortcuts.map((item) =>
                        item.action === shortcut.action ? { ...item, enabled: event.target.checked } : item
                      )
                    }))
                  }
                />
                {shortcutActionLabel(shortcut.action, t)}
              </label>
              <label className="shortcut-input-label">
                <Keyboard size={14} />
                <input
                  value={shortcut.key}
                  aria-invalid={hasConflict || undefined}
                  onKeyDown={(event) => {
                    const nextKey = shortcutFromKeyboardEvent(event);

                    if (!nextKey) {
                      return;
                    }

                    event.preventDefault();
                    onSettingsChange((current) => ({
                      ...current,
                      shortcuts: activeShortcuts.map((item) =>
                        item.action === shortcut.action ? { ...item, key: nextKey, enabled: true } : item
                      )
                    }));
                  }}
                  onChange={(event) =>
                    onSettingsChange((current) => ({
                      ...current,
                      shortcuts: activeShortcuts.map((item) =>
                        item.action === shortcut.action ? { ...item, key: event.target.value } : item
                      )
                    }))
                  }
                  placeholder={t('shortcuts.placeholder')}
                  spellCheck={false}
                />
              </label>
              {hasConflict && <span className="shortcut-conflict">{t('shortcuts.conflict')}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
