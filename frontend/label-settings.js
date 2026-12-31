import { escapeHTML as esc } from './inventory-discovery.js';
import { MAX_LABELS, pickFields, toggleLabel, moveLabel } from './labels.js';

// The draft is only a preview in this browser until it is saved for the whole NetBox.
export function createLabelSettings(root, api, { changed, notice, isBusy, setBusy }) {
  let config = { fields: [], selected: [], can_edit: false }, draft = [], saving = false;
  const launcher = document.createElement('button');
  launcher.type = 'button'; launcher.id = 'r3-label-settings-open'; launcher.className = 'r3-btn small';
  launcher.textContent = '장비 라벨 설정'; launcher.setAttribute('aria-expanded', 'false'); launcher.setAttribute('aria-controls', 'r3-label-settings');
  root.querySelector('.r3-tools').append(launcher);
  const panel = document.createElement('section');
  panel.id = 'r3-label-settings'; panel.hidden = true; panel.setAttribute('aria-labelledby', 'r3-label-settings-title');
  panel.innerHTML = `<div class="r3-section-title"><h2 id="r3-label-settings-title">장비 라벨 설정</h2><button type="button" class="r3-icon-button" data-label-action="close" aria-label="장비 라벨 설정 닫기">×</button></div>
    <p class="r3-help" id="r3-label-settings-help"></p><div class="r3-label-fields"></div>
    <div class="r3-label-status" role="status" aria-live="polite"></div>
    <div class="r3-dialog-actions"><button type="button" class="r3-btn small" data-label-action="cancel">취소</button><button type="button" class="r3-btn small primary" data-label-action="save">저장</button></div>`;
  root.querySelector('.r3-workspace').append(panel);
  const status = panel.querySelector('[role=status]');
  const dirty = () => JSON.stringify(draft) !== JSON.stringify(config.selected);
  function message(text = '', error = false) { status.textContent = text; status.classList.toggle('error', error); }
  function row(field, index) {
    const on = index >= 0, locked = !config.can_edit || saving ? 'disabled' : '';
    const move = (offset, text, blocked) => `<button type="button" class="r3-btn small" data-label-move="${offset}" data-key="${esc(field.key)}" aria-label="${esc(field.label)} ${text}" ${blocked ? 'disabled' : locked}>${offset < 0 ? '↑' : '↓'}</button>`;
    return `<div class="r3-label-field"><label class="r3-check"><input type="checkbox" data-label-key="${esc(field.key)}" ${on ? 'checked' : ''} ${locked}><span>${on ? `${index + 1}. ` : ''}${esc(field.label)}${field.kind === 'custom' ? ' <small>커스텀 필드</small>' : ''}</span></label>${on ? move(-1, '위로', index === 0) + move(1, '아래로', index === draft.length - 1) : ''}</div>`;
  }
  function render() {
    const editable = config.can_edit && !saving;
    panel.querySelector('#r3-label-settings-help').textContent = config.can_edit
      ? `최대 ${MAX_LABELS}개를 고르면 3D 화면에 바로 미리 보입니다. 저장하면 모든 사용자와 Location에 적용됩니다.`
      : '읽기 전용입니다. 라벨 설정을 변경할 권한이 없습니다.';
    panel.querySelector('.r3-label-fields').innerHTML = `<div class="r3-subtitle">표시할 항목 <span>${draft.length} / ${MAX_LABELS}</span></div>${pickFields(config.fields, draft).map((field, index) => row(field, index)).join('')}<div class="r3-subtitle">선택하지 않은 항목</div>${config.fields.filter(field => !draft.includes(field.key)).map(field => row(field, -1)).join('')}`;
    panel.querySelector('[data-label-action=cancel]').disabled = saving || !dirty();
    panel.querySelector('[data-label-action=save]').disabled = !editable || !dirty();
  }
  function preview(next) { draft = next; render(); changed(); }
  function close() {
    panel.hidden = true; launcher.setAttribute('aria-expanded', 'false'); message();
    if (dirty()) preview([...config.selected]);
    launcher.focus();
  }
  async function save() {
    if (isBusy()) { message('현재 요청이 끝난 뒤 저장하세요.', true); return; }
    saving = true; render(); message('저장하고 있습니다.'); setBusy(true);
    try {
      config = await api.saveLabelSettings(draft); draft = [...config.selected];
      message('저장했습니다. 모든 사용자와 Location에 적용됩니다.');
    } catch (error) {
      const text = `라벨 설정을 저장하지 못했습니다. ${error.message}`;
      message(text, true); if (panel.hidden) notice(text, true);
    } finally { saving = false; render(); setBusy(false); }
  }
  launcher.addEventListener('click', () => {
    if (!panel.hidden) { close(); return; }
    panel.hidden = false; launcher.setAttribute('aria-expanded', 'true'); message(); render();
    panel.querySelector('[data-label-action=close]').focus();
  });
  panel.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
  panel.addEventListener('change', event => {
    const key = event.target.dataset.labelKey; if (!key) return;
    event.stopPropagation();
    try { const next = toggleLabel(draft, key); message(); preview(next); }
    catch (error) { message(error.message, true); render(); }
    panel.querySelector(`[data-label-key="${CSS.escape(key)}"]`).focus();
  });
  panel.addEventListener('click', event => {
    const button = event.target.closest('button'); if (!button) return;
    const { labelAction: action, labelMove: offset, key } = button.dataset;
    if (action === 'close') close();
    else if (action === 'cancel') { message('저장된 설정으로 되돌렸습니다.'); preview([...config.selected]); }
    else if (action === 'save') void save();
    else if (offset) {
      message(); preview(moveLabel(draft, key, Number(offset)));
      const buttons = [...panel.querySelectorAll('[data-label-move]')].filter(b => b.dataset.key === key && !b.disabled);
      (buttons.find(b => b.dataset.labelMove === offset) || buttons[0])?.focus();
    }
  });
  return {
    get keys() { return draft; },
    get fields() { return pickFields(config.fields, draft); },
    // A newly loaded Location always starts from the saved settings.
    reset(next) { config = next; draft = [...next.selected]; message(); render(); },
    failed(error) { const text = `라벨 값을 불러오지 못했습니다. ${error.message}`; if (panel.hidden) notice(text, true); else message(text, true); },
  };
}
