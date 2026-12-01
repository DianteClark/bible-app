// Crisis help that fits where the person is. The country comes from the device's
// language region (e.g. es-MX) or, failing that, its time zone. Unknown → a link to
// findahelpline.com, which covers every country.
import { esc } from './ui.js';
import { t, lang } from './i18n.js';
import { state, save } from './store.js';

// National 24/7 (or national) suicide & crisis lines. Checked Dec 2026.
const LINES = {
  US: ['988 Suicide & Crisis Lifeline', '988', 1], CA: ['9-8-8', '988', 1], MX: ['Línea de la Vida', '800 911 2000'],
  GB: ['Samaritans', '116 123'], IE: ['Samaritans', '116 123'], AU: ['Lifeline', '13 11 14'], NZ: ['Need to talk?', '1737', 1],
  ZA: ['Suicide Crisis Line', '0800 567 567'], SG: ['Samaritans of Singapore', '1767'], KE: ['Befrienders Kenya', '0722 178 177'],
  ES: ['Línea 024', '024'], AR: ['Centro de Asistencia al Suicida', '135'], CL: ['Línea *4141', '*4141'], BR: ['CVV', '188'],
  FR: ['3114', '3114'], BE: ['Zelfmoordlijn / Centre de Prévention du Suicide', '1813'], CH: ['Die Dargebotene Hand / La Main Tendue', '143'],
  DE: ['TelefonSeelsorge', '0800 111 0 111'], AT: ['TelefonSeelsorge', '142'], NL: ['113 Zelfmoordpreventie', '0800 0113'],
  SE: ['Självmordslinjen', '90101'], NO: ['Mental Helse', '116 123'], DK: ['Livslinien', '70 201 201'], FI: ['MIELI Kriisipuhelin', '09 2525 0111'],
  CZ: ['Linka první psychické pomoci', '116 123'], PL: ['Telefon zaufania', '116 123'], HU: ['Lelki Elsősegély', '116 123'],
  UA: ['Lifeline Ukraine', '7333'], GR: ['Γραμμή παρέμβασης για την αυτοκτονία', '1018'], IL: ['ער״ן', '1201'], RS: ['Centar Srce', '0800 300 303'],
  PH: ['NCMH Crisis Hotline', '1553'], CN: ['心理援助热线', '12356'], TW: ['安心專線', '1925'], KR: ['자살예방상담전화', '109'],
};
// Time zones → country, for devices whose language has no region.
const TZ = {
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Phoenix': 'US', 'America/Los_Angeles': 'US', 'America/Anchorage': 'US', 'Pacific/Honolulu': 'US', 'America/Detroit': 'US', 'America/Indiana/Indianapolis': 'US', 'America/Boise': 'US', 'America/Puerto_Rico': 'US',
  'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA', 'America/Winnipeg': 'CA', 'America/Halifax': 'CA', 'America/St_Johns': 'CA', 'America/Regina': 'CA',
  'America/Mexico_City': 'MX', 'America/Monterrey': 'MX', 'America/Tijuana': 'MX', 'America/Cancun': 'MX', 'America/Argentina/Buenos_Aires': 'AR', 'America/Santiago': 'CL', 'America/Sao_Paulo': 'BR',
  'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Madrid': 'ES', 'Atlantic/Canary': 'ES', 'Europe/Paris': 'FR', 'Europe/Brussels': 'BE', 'Europe/Zurich': 'CH', 'Europe/Berlin': 'DE', 'Europe/Vienna': 'AT',
  'Europe/Amsterdam': 'NL', 'Europe/Stockholm': 'SE', 'Europe/Oslo': 'NO', 'Europe/Copenhagen': 'DK', 'Europe/Helsinki': 'FI', 'Europe/Prague': 'CZ', 'Europe/Warsaw': 'PL', 'Europe/Budapest': 'HU',
  'Europe/Kyiv': 'UA', 'Europe/Kiev': 'UA', 'Europe/Athens': 'GR', 'Asia/Jerusalem': 'IL', 'Europe/Belgrade': 'RS', 'Asia/Manila': 'PH', 'Asia/Shanghai': 'CN', 'Asia/Taipei': 'TW', 'Asia/Seoul': 'KR',
  'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Australia/Brisbane': 'AU', 'Australia/Perth': 'AU', 'Australia/Adelaide': 'AU', 'Pacific/Auckland': 'NZ', 'Africa/Johannesburg': 'ZA', 'Asia/Singapore': 'SG', 'Africa/Nairobi': 'KE',
};
export function country() {
  const pick = state.settings?.crisisCC; if (pick === 'XX') return ''; if (pick && LINES[pick]) return pick;
  for (const l of navigator.languages || [navigator.language]) { const m = /-([A-Z]{2})\b/i.exec(l || ''); if (m) return m[1].toUpperCase(); }
  try { return TZ[Intl.DateTimeFormat().resolvedOptions().timeZone] || ''; } catch { return ''; }
}
const tel = n => n.replace(/[^\d*+]/g, '');

const ccName = cc => { try { return new Intl.DisplayNames([lang(), 'en'], { type: 'region' }).of(cc); } catch { return cc; } };

/** A small link to the full help page, for topics that don't show the whole box. */
export const crisisLink = () => `<a class="card list-item section crisis-link" href="#/help"><span style="font-size:24px">📞</span><div class="li-main"><div class="li-title">${t('hp.now', 'Need help now?')}</div><div class="li-sub">${t('hp.nowsub', 'Free, confidential crisis lines you can reach any time.')}</div></div><span class="chev">›</span></a>`;

/** Country picker for the help page, in case the device guessed wrong. */
export function pickerHtml(cc = country()) {
  const opts = Object.keys(LINES).map(k => [k, ccName(k)]).sort((a, b) => a[1].localeCompare(b[1]));
  return `<label class="small muted crisis-pick">${t('hp.country', 'Not your country?')}
    <select class="input" id="crisisCC"><option value="">${t('hp.other', 'Another country')}</option>${opts.map(([k, n]) => `<option value="${k}" ${k === cc ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
}
export function wirePicker(root, rerender) {
  const sel = root.querySelector('#crisisCC'); if (!sel) return;
  sel.onchange = () => { state.settings.crisisCC = sel.value || 'XX'; save(); rerender(); };
}

/** The crisis box shown on the hardest topics. */
export function crisisHtml(cc = country()) {
  const line = LINES[cc];
  const fah = `https://findahelpline.com${cc ? '/countries/' + cc.toLowerCase() : ''}`;
  const call = line ? `<a class="btn primary crisis-call" href="tel:${tel(line[1])}">📞 ${esc(line[1])}</a>
    ${line[2] ? `<a class="btn crisis-call" href="sms:${tel(line[1])}">💬 ${t('hp.text', 'Text')}</a>` : ''}
    <div class="small" style="margin-top:6px"><b>${esc(line[0])}</b> · ${t('hp.free', 'free and confidential')}</div>` : '';
  return `<div class="card crisis section" role="note">
    <p style="margin:0 0 8px">💛 ${t('hp.crisisA', 'If you might hurt yourself or are thinking about ending your life, please reach out right now. You are not alone.')}</p>
    ${call}
    <p class="small" style="margin:8px 0 0">${t('hp.crisisB', 'Or find a free helpline for your country at {site}, or call your local emergency number.').replace('{site}', `<a href="${fah}" target="_blank" rel="noopener"><b>findahelpline.com</b></a>`)}</p></div>`;
}
