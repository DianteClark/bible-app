// "Need help now?": crisis lines for the person's country, always one tap away.
import { t } from '../i18n.js';
import { crisisHtml, pickerHtml, wirePicker, country } from '../crisis.js';

export function render({ el, setTitle }) {
  setTitle(t('hp.now', 'Need help now?'));
  const draw = () => {
    const cc = country();
    el.innerHTML = `
      ${crisisHtml(cc)}
      ${pickerHtml(cc)}
      <div class="card section">
        <p style="margin:0 0 6px"><b>🚨 ${t('hp.danger', 'In danger right now?')}</b></p>
        <p class="small" style="margin:0">${t('hp.dangersub', 'If you or someone else is in immediate danger, call your local emergency number now.')}</p>
      </div>
      <div class="card section">
        <p style="margin:0 0 6px"><b>🤝 ${t('hp.trust', 'Tell someone you trust')}</b></p>
        <p class="small" style="margin:0">${t('hp.trustsub', 'A friend, family member, pastor or doctor. You don’t have to carry this alone, and reaching out is a brave thing to do.')}</p>
      </div>
      <div class="section"><div class="section-head"><h2>🤲 ${t('hp.title', 'When you’re struggling')}</h2></div>
        <div class="chips">${[['hopeless', '🌧️'], ['anxiety', '😟'], ['lonely', '🫂'], ['grief', '💔'], ['worth', '💛'], ['addiction', '⛓️']].map(([id, ic]) => `<a class="chip" href="#/pray/${id}" data-topic="${id}">${ic}</a>`).join('')}</div></div>`;
    wirePicker(el, draw);
    import('../i18n.js').then(m => m.content('prayers')).then(d => {
      el.querySelectorAll('[data-topic]').forEach(a => { const tp = d.topics.find(x => x.id === a.dataset.topic); if (tp) a.textContent = `${tp.icon} ${tp.title}`; });
    }).catch(() => { });
  };
  draw();
}
