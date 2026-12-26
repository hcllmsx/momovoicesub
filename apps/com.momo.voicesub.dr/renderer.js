'use strict';

// 模态弹窗防文本拖选误关：全局捕获阶段记录 mousedown 起点
let _backdropMouseDownTarget = null;
document.addEventListener('mousedown', (e) => {
  _backdropMouseDownTarget = e.target;
}, true);

// 密码 / 密钥输入框明文切换
function togglePw(id) {
  const input = document.getElementById(id);
  if (!input) return;
  input.type = input.type === 'password' ? 'text' : 'password';
  input.focus();
}

const AVATAR_CONFIG = {
  woman: { value: 'woman', label: '青年女声', gender: 'Female', img: 'img/woman-default.jpg' },
  man: { value: 'man', label: '青年男声', gender: 'Male', img: 'img/man-default.jpg' },
  littleGirl: { value: 'littleGirl', label: '小女孩', gender: 'Female', img: 'img/littleGirl-default.jpg' },
  littleBoy: { value: 'littleBoy', label: '小男孩', gender: 'Male', img: 'img/littleBoy-default.jpg' },
  grandma: { value: 'grandma', label: '老奶奶', gender: 'Female', img: 'img/grandma-default.jpg' },
  grandpa: { value: 'grandpa', label: '老爷爷', gender: 'Male', img: 'img/grandpa-default.jpg' }
};

const PROMPT_LANG_MAP = {
  zh: '中文',
  en: '英文',
  ja: '日文',
  ko: '韩文',
  yue: '粤语'
};

const AVATAR_MAP = {
  Female: 'img/woman-default.jpg',
  Male: 'img/man-default.jpg',
  woman: 'img/woman-default.jpg',
  man: 'img/man-default.jpg',
  littleGirl: 'img/littleGirl-default.jpg',
  littleBoy: 'img/littleBoy-default.jpg',
  grandma: 'img/grandma-default.jpg',
  grandpa: 'img/grandpa-default.jpg'
};

function getVoiceAvatar(voice) {
  if (!voice) return 'img/woman-default.jpg';
  if (voice.avatar) return voice.avatar;
  if (voice.avatarType && AVATAR_CONFIG[voice.avatarType]) {
    return AVATAR_CONFIG[voice.avatarType].img;
  }
  if (voice.gender && AVATAR_MAP[voice.gender]) {
    return AVATAR_MAP[voice.gender];
  }
  return 'img/woman-default.jpg';
}

const OVERWRITE_OPTIONS = [
  { value: 'skip', label: '跳过已存在' },
  { value: 'replace', label: '重新生成并替换' },
  { value: 'allowDuplicate', label: '允许重复插入' }
];

const PAUSE_MS_OPTIONS = [
  { value: 'none', label: '强制不停顿' },
  { value: '50ms', label: '50ms' },
  { value: '100ms', label: '100ms' },
  { value: '250ms', label: '250ms' },
  { value: '500ms', label: '500ms' },
  { value: '1s', label: '1秒' },
  { value: '2s', label: '2秒' }
];

// 选项 value 原样写入 [pause:value] 标签（与 PR 版 [break:value] 语义一致），
// 由 azure-tts 的 applyManualAnnotations 统一转换：
// 'none' → <break strength="none"/>，'50ms'/'1s' 等 → <break time="..."/>；
// 纯数字标签（旧数据，如 [pause:500]）解析时仍按毫秒转 Number
const PAUSE_LABELS = Object.fromEntries(PAUSE_MS_OPTIONS.map(o => [o.value, o.label]));

const STYLE_CN = {
  'general': '通用', 'chat': '聊天', 'cheerful': '愉快', 'sad': '悲伤',
  'angry': '愤怒', 'fearful': '恐惧', 'excited': '激动', 'friendly': '友好',
  'gentle': '温柔', 'lyrical': '抒情', 'serious': '严肃', 'poetry-reading': '诗歌朗读',
  'customercare': '客服', 'newscast': '新闻', 'assistant': '助手',
  'embarrassed': '尴尬', 'calm': '平静', 'hopeful': '希望', 'disgruntled': '不满',
  'whispering': '低语', 'shouting': '喊叫', 'unfriendly': '不友好',
  'terrified': '惊恐', 'sorrowful': '悲伤', 'narration-professional': '专业叙述',
  'narration-relaxed': '轻松叙述', 'documentary-narration': '纪录片旁白',
  'live-commercial': '直播带货', 'affectionate': '亲切', 'envy': '嫉妒',
  'depressed': '沮丧', 'advertisement_upbeat': '广告愉快',
  'sports_commentary': '体育评论', 'sports_commentary_excited': '激动评论'
};

const VOICE_TYPE_CATS = {
  'hd': '高清 HD',
  'expressive': '多情感',
  'multilingual': '多语言',
  'standard': '标准'
};

function escHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

// subs 结构：{ [subKey]: { label: string, locales: string[] | null } }
// locales 为 null 表示匹配组内全部 locale
const LOCALE_GROUPS = [
  {
    id: 'zh', label: '中文', match: (l) => l && (l.startsWith('zh-') || l.startsWith('yue-') || l.startsWith('wuu-')),
    subs: {
      'zh-CN': { label: '普通话', locales: ['zh-CN'] },
      'yue': { label: '粤语', locales: ['zh-HK', 'yue-CN'] },
      'zh-TW': { label: '国语(台湾)', locales: ['zh-TW'] },
    }
  },
  {
    id: 'en', label: 'English', match: (l) => l && l.startsWith('en-'),
    subs: {
      'en-US': { label: '美国', locales: ['en-US'] },
      'en-GB': { label: '英国', locales: ['en-GB'] },
      'en-AU': { label: '澳洲', locales: ['en-AU'] },
      'en-CA': { label: '加拿大', locales: ['en-CA'] },
      'en-IN': { label: '印度', locales: ['en-IN'] },
    }
  },
  { id: 'ja', label: '日本語', match: (l) => l === 'ja-JP', subs: {} },
  { id: 'ko', label: '한국어', match: (l) => l === 'ko-KR', subs: {} },
  {
    id: 'fr', label: 'Français', match: (l) => l && l.startsWith('fr-'),
    subs: {
      'fr-FR': { label: '法国', locales: ['fr-FR'] },
      'fr-CA': { label: '加拿大', locales: ['fr-CA'] },
      'fr-CH': { label: '瑞士', locales: ['fr-CH'] },
    }
  },
  {
    id: 'de', label: 'Deutsch', match: (l) => l && l.startsWith('de-'),
    subs: {
      'de-DE': { label: '德国', locales: ['de-DE'] },
      'de-AT': { label: '奥地利', locales: ['de-AT'] },
      'de-CH': { label: '瑞士', locales: ['de-CH'] },
    }
  },
  {
    id: 'es', label: 'Español', match: (l) => l && l.startsWith('es-'),
    subs: {
      'es-ES': { label: '西班牙', locales: ['es-ES'] },
      'es-MX': { label: '墨西哥', locales: ['es-MX'] },
    }
  },
  {
    id: 'pt', label: 'Português', match: (l) => l && l.startsWith('pt-'),
    subs: {
      'pt-BR': { label: '巴西', locales: ['pt-BR'] },
      'pt-PT': { label: '葡萄牙', locales: ['pt-PT'] },
    }
  },
  { id: 'it', label: 'Italiano', match: (l) => l === 'it-IT', subs: {} },
  { id: 'ru', label: 'Русский', match: (l) => l === 'ru-RU', subs: {} },
  {
    id: 'ar', label: 'العربية', match: (l) => l && l.startsWith('ar-'),
    subs: {
      'ar-SA': { label: '沙特', locales: ['ar-SA'] },
      'ar-EG': { label: '埃及', locales: ['ar-EG'] },
      'ar-AE': { label: '阿联酋', locales: ['ar-AE'] },
      'ar-DZ': { label: '阿尔及利亚', locales: ['ar-DZ'] },
      'ar-IQ': { label: '伊拉克', locales: ['ar-IQ'] },
      'ar-KW': { label: '科威特', locales: ['ar-KW'] },
      'ar-MA': { label: '摩洛哥', locales: ['ar-MA'] },
      'ar-QA': { label: '卡塔尔', locales: ['ar-QA'] },
      'ar-SY': { label: '叙利亚', locales: ['ar-SY'] },
    }
  },
  {
    id: 'other', label: '其他', match: (l) => {
      if (!l) return true;
      const known = ['zh-', 'yue-', 'wuu-', 'en-', 'ja-JP', 'ko-KR', 'fr-', 'de-', 'es-', 'pt-', 'it-IT', 'ru-RU', 'ar-'];
      return !known.some(p => l.startsWith(p) || l === p);
    }, subs: {}
  }
];

/** 判断 locale 是否被某个 sub 匹配 */
function subMatchesLocale(subDef, locale) {
  return subDef.locales ? subDef.locales.includes(locale) : false;
}

const state = {
  settings: null,
  voices: [],
  subtitleTracks: [],
  audioTracks: [],
  settingsBaseline: null,
  busy: false,
  refreshHintTimer: null,
  subtitleItems: [],
  subtitleAnnotations: new Map(),
  manualAnnotations: [],
  polyphonicDict: [],
  builtinPolyDict: [],
  builtinPolyExpanded: false,
  presets: [],
  defaultPresetId: '',
  selectedSubtitleTrack: null,
  selectedAudioTrack: 'auto',
  selectedOverwrite: 'skip',
  selectedManualAudioTrack: 'auto',
  selectedManualOverwrite: 'skip',
  loadedSubtitleTrack: null,
  srtItems: [],
  srtFileName: '',
  appVersion: '',
  updateStatus: 'idle', // idle | checking | latest | available | error
  updateLatestVersion: '', // 远程最新版本号
  initialized: false,
  disabledFrames: new Set(),
  // 「连读」分组：集合内存放「与上一行合并为同一句话」的字幕 startFrame。
  // 配音时同一连读组会拼成一段完整文本一次性送 TTS，从而得到连贯的语气。
  linkedFrames: new Set(),
  // 当前激活的标签页 ID（subtitles / manual / settings），供 setBusy 定位触发按钮
  currentTab: 'subtitles',
  // 当前 Resolve 时间线名，用于检测时间线切换并联动字幕列表
  currentTimelineName: ''
};

const voicePickers = {};
let polyPopupCallback = null;
let activeSubtitleFrame = null;
// 渲染期间抑制 focus 事件触发的行激活，避免右键禁用等操作误触发"第x行"提示
let suppressActivation = false;

function $(id) { return document.getElementById(id); }

function tag(text, value, active = false, cls = '') {
  const el = document.createElement('span');
  el.className = `tag${active ? ' active' : ''}${cls ? ' ' + cls : ''}`;
  el.textContent = text;
  el.dataset.value = value;
  return el;
}

function friendlyErrorMessage(error) {
  let message = typeof error === 'string' ? error : (error && error.message) || '操作失败。';
  message = message.replace(/^Error invoking remote method '[^']+': Error:\s*/i, '');
  if (/No current timeline/i.test(message)) return '当前项目没有选中的时间线。请先创建并打开一条时间线。';
  if (/No current Resolve project/i.test(message)) return '当前没有打开项目。请先打开或创建一个项目。';
  if (/GetCurrentTimecode|Not supported on current page/i.test(message)) return '当前页面不能读取播放头位置。请切换到"快编"或"剪辑"页面后再插入配音。';
  if (/Failed to import audio/i.test(message)) return message.replace(/Failed to import audio:/i, '导入音频失败：');
  if (/Failed to append audio to timeline/i.test(message)) return '音频已生成，但插入时间线失败。请检查目标音频轨是否锁定或不可用。';
  if (/Azure Speech key is required/i.test(message)) return '请先在设置中填写 密钥。';
  if (/Azure region or endpoint is required/i.test(message)) return '请先在设置中填写 位置/区域。';
  // 云端鉴权相关错误
  if (/TOKEN_EXPIRED/.test(message)) return '云端登录已过期，请重新登录。';
  if (/NOT_LOGGED_IN|未登录云端账号/.test(message)) return '请先登录云端账号。';
  if (/BANNED|账号已被封禁/.test(message)) return '账号已被封禁，请联系管理员。';
  if (/GPT-SoVITS|本地服务|127\.0\.0\.1|localhost/i.test(message)) {
    return message;
  }
  // 瞬态网络错误（连接池复用、流损坏、超时等），重试通常即可解决
  if (/Body is unusable|Body has already been read|fetch failed|ECONNRESET|ETIMEDOUT|socket hang up|UND_ERR|network|网络/i.test(message)) {
    return message + '\n\n这可能是网络瞬时波动导致的，请尝试重新生成。';
  }
  return message;
}

/**
 * 检测是否是云端鉴权错误（token 过期 / 未登录），是则弹登录窗口
 * @returns {boolean} 是否为鉴权错误
 */
function handleCloudAuthError(error) {
  const msg = typeof error === 'string' ? error : (error?.message || '');
  if (/TOKEN_EXPIRED|NOT_LOGGED_IN|未登录云端账号/.test(msg)) {
    showToast('请先登录云端账号', 'info');
    const popup = $('loginPopup');
    if (popup) popup.classList.remove('hidden');
    return true;
  }
  return false;
}

function log(message) {
  const output = $('logOutput');
  const line = typeof message === 'object'
    ? `[${message.time || new Date().toISOString()}] [${message.level || 'info'}] ${message.message}${message.detail ? `\n${message.detail}` : ''}`
    : `[${new Date().toISOString()}] [renderer] ${message}`;
  output.textContent = output.textContent ? `${output.textContent}\n${line}` : line;
  output.scrollTop = output.scrollHeight;
}

function toggleLogPanel() {
  const logEl = document.querySelector('.log-panel');
  if (!logEl) return;
  const wasVisible = logEl.classList.contains('visible');
  logEl.classList.toggle('visible');
  // 首次显示时默认展开为大尺寸，无需用户再点"展开"按钮
  if (!wasVisible) {
    logEl.classList.add('expanded');
  }
}

function styleCn(style) { return STYLE_CN[style] || style; }

// 进入 busy 前因"状态"而被禁用的按钮（引擎运行中的启动按钮、表单未改动时的保存按钮等）。
// busy 结束时只解禁原本可用的按钮，避免 setBusy(false) 把状态性禁用一并解锁，
// 导致服务明明在跑、"启动服务"却又能点的问题。
let busyDisabledButtons = null;
let activeJobLogTargetId = null;

function setJobLiveLogTarget(btnId) {
  activeJobLogTargetId = btnId || null;
  for (const [id, logId] of [['generateSubtitles', 'subtitleLiveEngineLog'], ['insertManual', 'manualLiveEngineLog']]) {
    const line = $(logId);
    if (!line) continue;
    const active = id === activeJobLogTargetId;
    line.classList.toggle('hidden', !active);
    line.textContent = active ? '正在等待 GPT-SoVITS 输出…' : '';
  }
}

function setBusy(isBusy, btnId) {
  state.busy = isBusy;
  const buttons = Array.from(document.querySelectorAll('button'));
  // 不再使用全屏 cursor:wait（体验差），改为在触发按钮上显示旋转加载动画
  // 保留所有按钮 disabled，防止并发操作
  if (isBusy) {
    if (busyDisabledButtons === null) {
      busyDisabledButtons = buttons.filter((b) => b.disabled);
    }
    buttons.forEach((b) => { b.disabled = true; });
  } else {
    const keepDisabled = busyDisabledButtons || [];
    buttons.forEach((b) => { b.disabled = keepDisabled.includes(b); });
    busyDisabledButtons = null;
  }

  // 给触发按钮加 loading 状态（旋转动画 + 文字保留）
  // 优先用传入的 btnId，否则找当前 active tab 的主操作按钮
  const targetBtnId = btnId
    || (state.currentTab === 'manual' ? 'insertManual' : 'generateSubtitles');
  setJobLiveLogTarget(isBusy ? targetBtnId : null);
  const btn = $(targetBtnId);
  if (btn) {
    if (isBusy) {
      btn.classList.add('btn-loading');
      // 保存原始文字，加 spinner
      if (!btn.dataset.originalText) {
        btn.dataset.originalText = btn.textContent;
      }
      btn.innerHTML = '<span class="btn-spinner"></span><span class="btn-loading-text">处理中...</span>';
    } else {
      btn.classList.remove('btn-loading');
      if (btn.dataset.originalText) {
        btn.textContent = btn.dataset.originalText;
        delete btn.dataset.originalText;
      }
    }
  }
}

function setResult(id, message, kind = '', autoCloseMs = 0) {
  if (!message) return;
  showToast(message, kind);
}

/**
 * 自定义确认对话框（替代原生 dialog.showMessageBox）
 * @param {object} options
 * @param {string} options.message - 主提示文案
 * @param {string} [options.detail] - 补充说明
 * @param {string} [options.confirmText='确定'] - 确认按钮文字
 * @param {string} [options.cancelText='取消'] - 取消按钮文字
 * @param {boolean} [options.danger=false] - 是否为危险操作（确认按钮显示红色）
 * @param {boolean} [options.hideCancel=false] - 是否隐藏取消按钮
 * @param {boolean} [options.wide=false] - 是否使用宽版弹窗（文案长、含多行路径时）
 * @returns {Promise<boolean>} 用户点击确定返回 true，取消返回 false
 */
function showConfirmDialog({ message, detail, confirmText = '确定', cancelText = '取消', danger = false, hideCancel = false, wide = false } = {}) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'popup-overlay confirm-dialog-overlay';

    const panel = document.createElement('div');
    panel.className = wide ? 'popup-panel confirm-dialog-panel wide' : 'popup-panel confirm-dialog-panel';

    const iconWrap = document.createElement('div');
    iconWrap.className = danger ? 'confirm-dialog-icon danger' : 'confirm-dialog-icon';
    iconWrap.innerHTML = danger
      ? '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>'
      : '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>';

    const content = document.createElement('div');
    content.className = 'confirm-dialog-content';
    const msgEl = document.createElement('div');
    msgEl.className = 'confirm-dialog-message';
    msgEl.textContent = message || '确定执行这个操作吗？';
    content.appendChild(msgEl);
    if (detail) {
      const detailEl = document.createElement('div');
      detailEl.className = 'confirm-dialog-detail';
      detailEl.textContent = detail;
      content.appendChild(detailEl);
    }

    const body = document.createElement('div');
    body.className = 'confirm-dialog-body';
    body.appendChild(iconWrap);
    body.appendChild(content);

    const actions = document.createElement('div');
    actions.className = 'confirm-dialog-actions';
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn btn-secondary';
    cancelBtn.textContent = cancelText;
    if (hideCancel) cancelBtn.style.display = 'none';
    const confirmBtn = document.createElement('button');
    confirmBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';
    confirmBtn.textContent = confirmText;
    actions.appendChild(cancelBtn);
    actions.appendChild(confirmBtn);

    panel.appendChild(body);
    panel.appendChild(actions);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    let settled = false;
    function close(result) {
      if (settled) return;
      settled = true;
      overlay.remove();
      document.removeEventListener('keydown', escHandler);
      resolve(result);
    }
    function escHandler(e) {
      if (e.key === 'Escape') close(false);
    }

    cancelBtn.addEventListener('click', () => close(false));
    confirmBtn.addEventListener('click', () => close(true));
    overlay.addEventListener('click', (e) => { if (e.target === overlay && _backdropMouseDownTarget === overlay) close(false); });
    document.addEventListener('keydown', escHandler);

    // 自动聚焦确认按钮，回车直接确认
    requestAnimationFrame(() => {
      confirmBtn.focus();
    });
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); close(true); }
    });
  });
}

// 汉语拼音标调转换函数：将带声调数字的拼音（如 da 4）智能自动换算生成为带标准声调符号的拼音（如 dà）
function phoneticToPinyin(phoneticStr) {
  const cleaned = phoneticStr.trim().toLowerCase().replace(/\s+/g, '');
  const match = cleaned.match(/^([a-züü]+)([1-5])$/);
  if (!match) return phoneticStr;

  let word = match[1];
  const tone = parseInt(match[2], 10);
  if (tone === 5) {
    return word;
  }

  const toneMap = {
    'a': ['ā', 'á', 'ǎ', 'à'],
    'o': ['ō', 'ó', 'ǒ', 'ò'],
    'e': ['ē', 'é', 'ě', 'è'],
    'i': ['ī', 'í', 'ǐ', 'ì'],
    'u': ['ū', 'ú', 'ǔ', 'ù'],
    'v': ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
    'ü': ['ǖ', 'ǘ', 'ǚ', 'ǜ']
  };

  let pos = -1;
  if (word.indexOf('a') !== -1) {
    pos = word.indexOf('a');
  } else if (word.indexOf('o') !== -1) {
    pos = word.indexOf('o');
  } else if (word.indexOf('e') !== -1) {
    pos = word.indexOf('e');
  } else if (word.indexOf('ui') !== -1) {
    pos = word.indexOf('i');
  } else if (word.indexOf('iu') !== -1) {
    pos = word.indexOf('u');
  } else {
    for (let i = 0; i < word.length; i++) {
      if ('iuvü'.indexOf(word[i]) !== -1) {
        pos = i;
        break;
      }
    }
  }

  if (pos !== -1) {
    const charToReplace = word[pos];
    const tonedChar = toneMap[charToReplace][tone - 1];
    word = word.slice(0, pos) + tonedChar + word.slice(pos + 1);
  }

  return word;
}

// 静默规整与治愈自定义字典里的旧无空格脏数据（如 da4 自动升级为 da 4）并全自动落盘
function sanitizePolyphonicDict(dict) {
  if (!dict || !dict.length) return dict;
  let isDirty = false;
  const sanitized = dict.map(entry => {
    let ph = (entry.phonetic || '').trim();
    if (ph && !ph.includes(' ')) {
      const replaced = ph.replace(/^([a-zA-Züü]+)([1-5])$/i, '$1 $2');
      if (replaced !== ph) {
        isDirty = true;
        return { ...entry, phonetic: replaced };
      }
    }
    return entry;
  });
  if (isDirty) {
    state.polyphonicDict = sanitized;
    setTimeout(() => {
      savePolyDictAutomatically().catch(() => { });
    }, 100);
  }
  return sanitized;
}

// 全自动、静默持久化用户自定义多音字词典到硬盘文件，消除数据无故丢失风险
async function savePolyDictAutomatically() {
  try {
    const settingsToSave = readSettingsFromForm(true);
    settingsToSave.polyphonicDict = state.polyphonicDict;
    state.settings = await window.momoVoiceSub.saveSettings(settingsToSave);
    log('用户多音字词典已全自动静默持久化到硬盘');
  } catch (error) {
    log('用户多音字词典自动落盘失败: ' + error.message);
  }
}

function showRefreshHint(message = '已刷新达芬奇状态') {
  showToast(message, 'ok');
}

function updateRangeLabels() {
  for (const prefix of ['subtitle', 'manual']) {
    const rate = $(`${prefix}Rate`);
    const pitch = $(`${prefix}Pitch`);
    const vol = $(`${prefix}Volume`);
    const sd = $(`${prefix}Styledegree`);
    if (rate) $(`${prefix}RateValue`).textContent = `${rate.value}%`;
    if (pitch) $(`${prefix}PitchValue`).textContent = `${pitch.value}%`;
    if (vol) $(`${prefix}VolumeValue`).textContent = `${vol.value}%`;
    if (sd) $(`${prefix}StyledegreeValue`).textContent = `${sd.value}%`;
  }
}

function getPolyphonicDict() {
  const user = (state.settings && state.settings.polyphonicDict) || [];
  const all = [...user];
  const existingKeys = new Set(all.map(e => `${e.char}_${e.phonetic}`));
  for (const builtin of state.builtinPolyDict) {
    const key = `${builtin.char}_${builtin.phonetic}`;
    if (!existingKeys.has(key)) {
      all.push(builtin);
      existingKeys.add(key);
    }
  }
  return all;
}

function findPolyEntries(char) {
  return getPolyphonicDict().filter(e => e.char === char);
}

// ─── Node Version Warning ───

function showNodeWarning(warning) {
  const banner = $('nodeWarningBanner');
  if (!banner) return;

  if (!warning) {
    banner.classList.add('hidden');
    return;
  }

  const titleEl = $('nodeWarningTitle');
  const msgEl = $('nodeWarningMessage');
  const sugEl = $('nodeWarningSuggestion');
  if (titleEl) titleEl.textContent = warning.title || '';
  if (msgEl) msgEl.textContent = warning.message || '';
  if (sugEl) sugEl.textContent = warning.suggestion || '';
  banner.classList.remove('hidden');
}

// ─── Toast System ───

function showToast(message, kind) {
  kind = kind || 'info';
  const area = document.getElementById('toastArea');
  if (!area) return;
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.textContent = message;
  area.appendChild(el);

  requestAnimationFrame(() => el.classList.add('toast-show'));

  setTimeout(() => {
    el.classList.remove('toast-show');
    setTimeout(() => el.remove(), 300);
  }, 4000);
}

function highlightText(text) {
  if (!text) return '';
  const escaped = escapeHtml(text);
  let count = 0;
  return escaped.replace(/(?:(.)\[([a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ1-4\s]+)\]|(\[pause:(none|\d+(?:ms|s)?)\]))/g, (match, char, phonetic, pauseFull, pauseVal) => {
    const idx = count++;
    if (char) {
      return `<span class="poly-highlight" data-idx="${idx}">${char}[${phonetic}]<span class="ann-remove" data-idx="${idx}">×</span></span>`;
    } else {
      // 旧数据纯数字补 ms 单位；'none'/'1s' 等原样展示
      const shown = /^\d+$/.test(pauseVal) ? `${pauseVal}ms` : pauseVal;
      return `<span class="ann-pause" data-idx="${idx}">⏸ ${shown}<span class="ann-remove" data-idx="${idx}">×</span></span>`;
    }
  });
}

function removeAnnotationByIndex(annotatedText, targetIndex) {
  if (!annotatedText) return '';
  const regex = /(?:(.)\[([a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ1-4\s]+)\]|(\[pause:(?:none|\d+(?:ms|s)?)\]))/g;
  let match;
  let currentIndex = 0;
  let result = '';
  let lastIndex = 0;

  while ((match = regex.exec(annotatedText)) !== null) {
    if (currentIndex === targetIndex) {
      result += annotatedText.slice(lastIndex, match.index);
      if (match[1]) {
        result += match[1];
      }
      lastIndex = regex.lastIndex;
      result += annotatedText.slice(lastIndex);
      return result;
    }
    currentIndex++;
  }
  return annotatedText;
}

function updateAnnotationByIndex(annotatedText, targetIndex, newPhoneticOrDuration) {
  if (!annotatedText) return '';
  const regex = /(?:(.)\[([a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ1-4\s]+)\]|(\[pause:(?:none|\d+(?:ms|s)?)\]))/g;
  let match;
  let currentIndex = 0;
  let result = '';
  let lastIndex = 0;

  while ((match = regex.exec(annotatedText)) !== null) {
    if (currentIndex === targetIndex) {
      result += annotatedText.slice(lastIndex, match.index);
      if (match[1]) {
        // 多音字，修改拼音标注
        result += `${match[1]}[${newPhoneticOrDuration}]`;
      } else {
        // 停顿标记，修改停顿值（'none'/'50ms'/'1s' 等）
        result += `[pause:${newPhoneticOrDuration}]`;
      }
      lastIndex = regex.lastIndex;
      result += annotatedText.slice(lastIndex);
      return result;
    }
    currentIndex++;
  }
  return annotatedText;
}

function updateSubtitleHighlighter(ta, hl) {
  if (!ta || !hl) return;
  const frame = Number(ta.dataset.frame);
  const item = state.subtitleItems.find(s => s.startFrame === frame);

  const text = item ? item.text : ta.value;
  if (!text) {
    hl.classList.add('hidden');
    hl.innerHTML = '';
    return;
  }

  const { annotations } = parseTextAndGenerateAnnotations(text);

  if (annotations && annotations.length > 0) {
    hl.classList.remove('hidden');
    const highlighted = highlightText(text);
    hl.innerHTML = highlighted + (highlighted.endsWith('\n') ? ' ' : '');
  } else {
    hl.classList.add('hidden');
    hl.innerHTML = '';
  }
}

function getAnnotatedPos(annotatedText, plainPos) {
  if (!annotatedText) return plainPos;
  const regex = /(?:\[[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ1-4\s]+\]|\[pause:(?:none|\d+(?:ms|s)?)\])/g;
  let match;
  let skippedLength = 0;
  while ((match = regex.exec(annotatedText)) !== null) {
    const matchStart = match.index;
    const matchLength = match[0].length;
    if (matchStart - skippedLength <= plainPos) {
      skippedLength += matchLength;
    } else {
      break;
    }
  }
  return plainPos + skippedLength;
}

function syncAnnotatedText(oldAnnotated, newPlain) {
  if (!oldAnnotated) return newPlain;
  const { cleanText: oldPlain, annotations } = parseTextAndGenerateAnnotations(oldAnnotated);
  if (oldPlain === newPlain) return oldAnnotated;

  const list = [];
  for (let i = 0; i < oldPlain.length; i++) {
    list.push({
      char: oldPlain[i],
      phoneme: null,
      breaks: []
    });
  }

  for (const ann of annotations) {
    if (ann.type === 'phoneme') {
      const idx = ann.start;
      if (list[idx]) {
        list[idx].phoneme = ann.phonetic;
      }
    } else if (ann.type === 'break') {
      // break 的 start 表示插入位置（在 cleanText 的该下标之前）；
      // start 超出文本长度的是末尾停顿
      if (ann.start >= 0 && ann.start < list.length) {
        list[ann.start].breaks.push(ann.duration);
      } else if (ann.start >= list.length) {
        list.trailingBreaks = list.trailingBreaks || [];
        list.trailingBreaks.push(ann.duration);
      } else {
        list.headerBreaks = list.headerBreaks || [];
        list.headerBreaks.push(ann.duration);
      }
    }
  }

  let oldIdx = 0;
  let result = '';

  if (list.headerBreaks) {
    for (const ms of list.headerBreaks) {
      result += `[pause:${ms}]`;
    }
  }

  for (let i = 0; i < newPlain.length; i++) {
    const newChar = newPlain[i];
    let foundIdx = -1;
    for (let j = oldIdx; j < list.length; j++) {
      if (list[j].char === newChar) {
        foundIdx = j;
        break;
      }
    }

    if (foundIdx !== -1) {
      const item = list[foundIdx];
      // 停顿在字符之前输出（与 parseTextAndGenerateAnnotations 的 start 语义一致），
      // 否则每次编辑迁移停顿都会往后漂移一格
      for (const ms of item.breaks) {
        result += `[pause:${ms}]`;
      }
      result += item.char;
      if (item.phoneme) {
        result += `[${item.phoneme}]`;
      }
      oldIdx = foundIdx + 1;
    } else {
      result += newChar;
    }
  }

  if (list.trailingBreaks) {
    for (const ms of list.trailingBreaks) {
      result += `[pause:${ms}]`;
    }
  }

  return result;
}

function updateManualHighlighter() {
  const ta = $('manualText');
  const hl = $('manualTextHighlight');
  const title = $('manualPreviewTitle');
  if (!ta || !hl) return;

  const text = state.manualTextWithAnnotations || ta.value;
  if (!text) {
    if (title) title.classList.add('hidden');
    hl.classList.add('hidden');
    hl.innerHTML = '';
    localStorage.removeItem('manualTextWithAnnotations'); // 清空后彻底清退存储，避免脏残留
    return;
  }

  const { annotations } = parseTextAndGenerateAnnotations(text);

  // 全自动实时将带标注文本静默同步持久化至 localStorage，消灭重启数据丢失Bug
  localStorage.setItem('manualTextWithAnnotations', state.manualTextWithAnnotations || '');

  // 只有当存在纠音或停顿等有效标注时，才展现效果预览区
  if (annotations && annotations.length > 0) {
    if (title) title.classList.remove('hidden');
    hl.classList.remove('hidden');
    const highlighted = highlightText(text);
    hl.innerHTML = highlighted + (highlighted.endsWith('\n') ? ' ' : '');
  } else {
    if (title) title.classList.add('hidden');
    hl.classList.add('hidden');
    hl.innerHTML = '';
  }
}

function parseTextAndGenerateAnnotations(rawText) {
  const finalAnns = [];

  // 联合正则：同时捕获 字[拼音] 以及 [pause:值]（'none'/'500'/'50ms'/'1s'）
  const regex = /(?:(.)\[([a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ1-4\s]+)\]|\[pause:(none|\d+(?:ms|s)?)\])/g;
  let match;
  const matches = [];

  while ((match = regex.exec(rawText)) !== null) {
    if (match[1]) {
      // 捕获到多音字
      matches.push({
        start: match.index,
        end: regex.lastIndex,
        type: 'phoneme',
        char: match[1],
        phonetic: match[2]
      });
    } else if (match[3]) {
      // 捕获到停顿：'none' 保留字符串（azure-tts 生成 <break strength="none"/>），
      // 纯数字（旧数据）转 Number 按毫秒处理，带单位字符串原样保留
      matches.push({
        start: match.index,
        end: regex.lastIndex,
        type: 'break',
        duration: match[3] === 'none' ? 'none' : (/^\d+$/.test(match[3]) ? Number.parseInt(match[3], 10) : match[3])
      });
    }
  }

  let cleanText = "";
  let lastIdx = 0;

  for (const m of matches) {
    cleanText += rawText.slice(lastIdx, m.start);
    const start = cleanText.length;

    if (m.type === 'phoneme') {
      cleanText += m.char;
      const end = cleanText.length;

      const allDict = getPolyphonicDict();
      const matchedEntry = allDict.find(e => e.char === m.char && (e.pinyin === m.phonetic || e.phonetic === m.phonetic));
      let phonetic = matchedEntry ? matchedEntry.phonetic : m.phonetic;
      if (phonetic) {
        const cleanPh = phonetic.trim().replace(/\s+/g, '').toLowerCase();
        if (/^([a-züü]+)[1-5]$/.test(cleanPh)) {
          phonetic = cleanPh.replace(/^([a-züü]+)([1-5])$/, '$1 $2');
        }
      }

      finalAnns.push({
        start,
        end,
        type: 'phoneme',
        phonetic,
        char: m.char
      });
    } else if (m.type === 'break') {
      // 停顿在 Azure TTS 中是一个 position 标记，发给后端的 annotations 中其 start 与 end 需保持一致且不占文本位
      finalAnns.push({
        start,
        end: start,
        type: 'break',
        duration: m.duration
      });
    }

    lastIdx = m.end;
  }

  if (lastIdx < rawText.length) {
    cleanText += rawText.slice(lastIdx);
  }

  return { cleanText, annotations: finalAnns };
}

// ─── 连读分组：把相邻字幕合并成一整句再配音 ───

/** 文本是否含中文/日文（决定自动补齐的标点用全角还是半角） */
function hasCJK(text) {
  return /[\u3400-\u4dbf\u4e00-\u9fff\u3040-\u30ff]/.test(text || '');
}

/**
 * 两段字幕拼成一句话时中间需要补的分隔符。
 * 目的是让 TTS 把合并后的文本当成一句话来断句，而不是一长串没有停顿的字。
 * - 前段以空白结尾 → 不补
 * - 前段以句末标点结尾 → 英文补空格，中文不补
 * - 前段以句中停顿标点结尾 → 仅英文补空格
 * - 其余（裸字结尾）→ 中文补「，」，英文补 ", "
 */
function linkSeparator(prev, next) {
  if (!prev) return '';
  const last = prev.slice(-1);
  if (/\s/.test(last)) return '';
  if (/[。！？!?…]/.test(last)) return /[A-Za-z0-9]/.test(last) ? ' ' : '';
  if (/[，、；：,;:]/.test(last)) return /[A-Za-z0-9]/.test((next || '').slice(0, 1)) ? ' ' : '';
  return hasCJK(prev) ? '，' : ', ';
}

/** 合并后的整句末尾若没有句末标点，补一个句号，避免 TTS 读成"话没说完"的悬浮语气 */
function finalizeLinkedSentence(text) {
  if (!text) return text;
  const last = text.slice(-1);
  if (/[。！？!?…]/.test(last)) return text;
  if (/[，、；：,;:]/.test(last)) return text.slice(0, -1) + (hasCJK(text) ? '。' : '.');
  return text + (hasCJK(text) ? '。' : '.');
}

/**
 * 把一个连读组内所有字幕的（带标注）文本合并成一段，
 * 并按拼接后 cleanText 的新位置修正 annotations 的 start/end 偏移。
 */
function mergeLinkedGroupTexts(rawTexts) {
  const parts = rawTexts.map(t => parseTextAndGenerateAnnotations(t || ''));
  let cleanText = '';
  const annotations = [];
  for (let i = 0; i < parts.length; i++) {
    if (i > 0) cleanText += linkSeparator(cleanText, parts[i].cleanText);
    const offset = cleanText.length;
    for (const ann of parts[i].annotations || []) {
      const s = ann.start || 0;
      annotations.push({ ...ann, start: s + offset, end: (ann.end != null ? ann.end : s) + offset });
    }
    cleanText += parts[i].cleanText;
  }
  return { cleanText: finalizeLinkedSentence(cleanText), annotations };
}

/**
 * 按「连读」标记把当前字幕列表切分为若干组。
 * 被禁用的行不参与分组，且会强制断开它所在的组。
 * @returns {{items: Array, startFrame: number, endFrame: number}[]}
 */
function buildSubtitleLinkGroups() {
  const groups = [];
  let cur = null;
  for (const item of state.subtitleItems) {
    if (state.disabledFrames.has(item.startFrame)) { cur = null; continue; }
    const linked = !!cur && state.linkedFrames.has(item.startFrame);
    if (!linked) {
      cur = { items: [], startFrame: item.startFrame, endFrame: item.endFrame };
      groups.push(cur);
    }
    cur.items.push(item);
    const end = item.endFrame != null ? item.endFrame : (item.startFrame + (item.durationFrames || 1));
    if (end > cur.endFrame) cur.endFrame = end;
  }
  return groups;
}

// ─── Voice Picker (Complete Redesign) ───

/**
 * 移除微软语音 API 返回的技术后缀，不影响原始数据
 * 例："晓晓 Dragon HD Flash Latest" → "晓晓"
 */
function cleanVoiceName(name) {
  if (!name) return name;
  return name
    .replace(/\b(Dragon|HD|Flash|Latest|Neural|Multilingual|Online|TTS|V\d+|\d+[KkMm]Hz)\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// 音色兼容性提示：首次进入音色选择弹窗时展示一次，手动关闭后不再出现。
// 如需重新展示，在控制台执行：localStorage.removeItem('momoVoiceSub.voiceCompatHintDismissed')，关闭并重新打开音色弹窗即可。
const VOICE_HINT_STORAGE_KEY = 'momoVoiceSub.voiceCompatHintDismissed';
const VOICE_HINT_HTML = `
  <div class="vp-hint" id="voiceCompatHint">
    <span class="vp-hint-text">少数音色对停顿、多音字等标注支持不完整，合成时可能出现异常停顿或读音问题。<br>若遇到此类情况，建议更换其他标准神经音色后重试。</span>
    <button class="vp-hint-close" title="不再提示">&times;</button>
  </div>`;

function createVoicePicker(container, options) {
  const {
    mode = 'compact', onSelect, onPreview, onToggleFavorite, onRefresh
  } = options;

  // 提示条是否展示：仅非本地部署通道（如 Azure/云端）且未手动关闭时展示
  function hintHTML() {
    if (isLocalChannelActive()) return '';
    try {
      if (localStorage.getItem(VOICE_HINT_STORAGE_KEY)) return '';
    } catch (_) { }
    return VOICE_HINT_HTML;
  }

  function bindHintDismiss() {
    const hint = container.querySelector('#voiceCompatHint');
    if (!hint) return;
    const closeBtn = hint.querySelector('.vp-hint-close');
    if (closeBtn) closeBtn.addEventListener('click', () => {
      try { localStorage.setItem(VOICE_HINT_STORAGE_KEY, '1'); } catch (_) { }
      hint.remove();
    });
  }

  let selected = options.selected || '';
  let pendingSelected = selected;
  let filterText = '';
  let filterLocaleGroup = 'zh';
  let filterLocaleSub = 'zh-CN';
  let filterGender = 'all';
  let filterVoiceType = 'all';
  let filterStyle = 'all';
  let filterLocalAvatar = 'all';
  let filterLocalEmotion = 'all';
  let filterLocalLang = 'all';
  let showFavoritesOnly = false;
  let voices = options.voices || [];
  let favorites = options.favorites || [];
  let isOpen = false;

  function getLocalLanguages() {
    const langSet = new Set();
    for (const v of voices) {
      const l = (v.promptLang || v.locale || 'zh').toLowerCase();
      if (l) {
        const norm = l.startsWith('zh') ? 'zh' : (l.startsWith('en') ? 'en' : (l.startsWith('ja') ? 'ja' : (l.startsWith('ko') ? 'ko' : (l.startsWith('yue') ? 'yue' : l))));
        langSet.add(norm);
      }
    }
    return Array.from(langSet);
  }

  function getLocalEmotions() {
    const emotions = new Set();
    for (const v of voices) {
      const em = (v.emotion || '').trim();
      if (em) emotions.add(em);
    }
    return Array.from(emotions);
  }

  function useVoices() { return voices; }

  function localeLabel(locale) {
    const map = {
      'zh-CN': '普通话', 'zh-HK': '粤语(香港)', 'zh-TW': '国语(台湾)',
      'yue-CN': '粤语', 'wuu-CN': '吴语(上海)',
      // 中文方言/地方口音
      'zh-CN-liaoning': '辽宁', 'zh-CN-guangxi': '广西',
      'zh-CN-henan': '河南', 'zh-CN-shaanxi': '陕西',
      'zh-CN-shandong': '山东', 'zh-CN-sichuan': '四川',
      // 英语
      'en-US': '美国', 'en-GB': '英国', 'en-AU': '澳洲',
      'en-CA': '加拿大', 'en-IN': '印度',
      'ja-JP': '日本', 'ko-KR': '韩国',
      'fr-FR': '法国', 'fr-CA': '加拿大(法)', 'fr-CH': '瑞士(法)',
      'de-DE': '德国', 'de-AT': '奥地利', 'de-CH': '瑞士(德)',
      'es-ES': '西班牙', 'es-MX': '墨西哥',
      'pt-BR': '巴西', 'pt-PT': '葡萄牙',
      'it-IT': '意大利', 'ru-RU': '俄罗斯',
      'ar-SA': '沙特', 'ar-EG': '埃及', 'ar-AE': '阿联酋', 'ar-DZ': '阿尔及利亚',
      'ar-IQ': '伊拉克', 'ar-KW': '科威特', 'ar-MA': '摩洛哥', 'ar-QA': '卡塔尔',
      'ar-SY': '叙利亚', 'ar-BH': '巴林', 'ar-JO': '约旦', 'ar-LB': '黎巴嫩',
      'ar-OM': '阿曼', 'ar-TN': '突尼斯', 'ar-YE': '也门'
    };
    return map[locale] || locale;
  }

  function isChineseLocale(locale) {
    return locale && (locale.startsWith('zh-') || locale.startsWith('yue-') || locale.startsWith('wuu-'));
  }

  function getLocaleGroups() {
    return LOCALE_GROUPS.map(g => {
      const count = voices.filter(v => g.match(v.locale)).length;
      return { ...g, count };
    }).filter(g => g.count > 0 || g.id === 'all');
  }

  function getActiveSubLocales() {
    const group = LOCALE_GROUPS.find(g => g.id === filterLocaleGroup);
    if (!group || !Object.keys(group.subs).length) return [];

    // 1. 预定义的 subs
    const result = Object.entries(group.subs)
      .map(([key, subDef]) => {
        const count = voices.filter(v => group.match(v.locale) && subMatchesLocale(subDef, v.locale)).length;
        return [key, { label: subDef.label, count }];
      })
      .filter(([, { count }]) => count > 0);

    // 2. 收集已被预定义 subs 覆盖的所有 locale
    const coveredLocales = new Set(
      Object.values(group.subs).flatMap(subDef => subDef.locales || [])
    );

    // 3. 找出未被覆盖的 locale，每个单独作为子分类追加
    const uncovered = {};
    for (const v of voices) {
      if (group.match(v.locale) && v.locale && !coveredLocales.has(v.locale)) {
        uncovered[v.locale] = (uncovered[v.locale] || 0) + 1;
      }
    }
    for (const [loc, count] of Object.entries(uncovered)) {
      result.push([loc, { label: localeLabel(loc), count }]);
    }

    return result.sort((a, b) => b[1].count - a[1].count);
  }

  function getAllStyles() {
    const styleSet = new Set();
    for (const v of voices) {
      if (v.styles) v.styles.forEach(s => styleSet.add(s));
    }
    return Array.from(styleSet).sort();
  }

  /**
   * 按 Azure 官方音色技术模型分类。
   *
   * - HD 高清音色：ShortName 含 ":"（DragonHD 系列，如 Yunye:DragonHDFlashLatestNeural）
   * - 多语言音色：ShortName 含 Multilingual
   * - 多情感音色：有 StyleList（支持情感样式切换）
   * - 标准神经音色：其他普通 Neural 音色
   *
   * 判断顺序很重要：HD 优先（HD 音色也可能有 styles），
   * 然后多语言，然后多情感，最后标准。
   */
  function voiceTypeCat(voice) {
    const sn = voice.shortName || '';
    if (sn.includes(':')) return 'hd';
    if (/Multilingual/i.test(sn)) return 'multilingual';
    if (voice.styles && voice.styles.length > 0) return 'expressive';
    return 'standard';
  }

  function filteredVoices() {
    const isLocal = isLocalChannelActive();
    if (isLocal) {
      return voices.filter((v) => {
        const vLang = (v.promptLang || v.locale || 'zh').toLowerCase();
        const normLang = vLang.startsWith('zh') ? 'zh' : (vLang.startsWith('en') ? 'en' : (vLang.startsWith('ja') ? 'ja' : (vLang.startsWith('ko') ? 'ko' : (vLang.startsWith('yue') ? 'yue' : vLang))));
        if (filterLocalLang !== 'all' && normLang !== filterLocalLang) return false;
        const vAvatar = v.avatarType || (v.gender === 'Male' ? 'man' : 'woman');
        if (filterLocalAvatar !== 'all' && vAvatar !== filterLocalAvatar) return false;
        if (filterLocalEmotion !== 'all' && (v.emotion || '通用') !== filterLocalEmotion) return false;
        if (!filterText) return true;
        const q = filterText.toLowerCase();
        const name = cleanVoiceName(v.localName || v.displayName || v.shortName || v.name || '').toLowerCase();
        const roleTag = ((AVATAR_CONFIG[vAvatar]?.label) || '').toLowerCase();
        const emotionTag = (v.emotion || '').toLowerCase();
        const modelTag = (v.modelName || v.model || v.modelVersion || '').toLowerCase();
        const langTag = (PROMPT_LANG_MAP[normLang] || normLang).toLowerCase();
        return name.includes(q) || (v.shortName || '').toLowerCase().includes(q) || roleTag.includes(q) || emotionTag.includes(q) || modelTag.includes(q) || langTag.includes(q);
      });
    }

    let result = voices.filter((v) => {
      if (filterText) {
        const q = filterText.toLowerCase();
        const name = cleanVoiceName(v.localName || v.displayName || v.shortName).toLowerCase();
        if (!name.includes(q) && !v.shortName.toLowerCase().includes(q) && !(v.locale || '').toLowerCase().includes(q)) {
          return false;
        }
      }
      if (filterLocaleGroup !== 'all') {
        const group = LOCALE_GROUPS.find(g => g.id === filterLocaleGroup);
        if (!group || !group.match(v.locale)) return false;
      }
      if (filterLocaleSub !== null) {
        const group = LOCALE_GROUPS.find(g => g.id === filterLocaleGroup);
        const subDef = group && group.subs[filterLocaleSub];
        if (subDef) {
          // 预定义的 sub：按 locales 数组匹配
          if (!subMatchesLocale(subDef, v.locale)) return false;
        } else {
          // 动态追加的未覆盖 locale：直接按 locale 匹配
          if (v.locale !== filterLocaleSub) return false;
        }
      }
      if (filterGender !== 'all' && v.gender !== filterGender) return false;
      if (showFavoritesOnly && !favorites.includes(v.shortName)) return false;
      if (filterVoiceType !== 'all') {
        if (voiceTypeCat(v) !== filterVoiceType) return false;
      }
      if (filterStyle !== 'all') {
        if (!(v.styles || []).includes(filterStyle)) return false;
      }
      return true;
    });
    if (filterLocaleGroup === 'all' && !filterText) {
      result.sort((a, b) => {
        const aCN = isChineseLocale(a.locale);
        const bCN = isChineseLocale(b.locale);
        if (aCN && !bCN) return -1;
        if (!aCN && bCN) return 1;
        return 0;
      });
    }
    return result;
  }

  function renderCard(voice) {
    const isLocal = isLocalChannelActive();
    const isSelected = voice.shortName === pendingSelected;
    const isFav = favorites.includes(voice.shortName);
    const avatarSrc = getVoiceAvatar(voice);
    const styleTags = (voice.styles || []).slice(0, 2);
    const extraStyles = (voice.styles || []).length - 2;

    let metaHtml = '';
    if (isLocal) {
      const vAvatar = voice.avatarType || (voice.gender === 'Male' ? 'man' : 'woman');
      const roleLabel = (AVATAR_CONFIG[vAvatar]?.label) || (voice.gender === 'Male' ? '男声' : '女声');
      const emotionLabel = (voice.emotion || '').trim();
      let modelLabel = voice.modelName || voice.model || voice.modelVersion || '';
      if (modelLabel.includes('通用底模')) {
        modelLabel = '通用底模';
      }
      const vLang = (voice.promptLang || voice.locale || 'zh').toLowerCase();
      const normLang = vLang.startsWith('zh') ? 'zh' : (vLang.startsWith('en') ? 'en' : (vLang.startsWith('ja') ? 'ja' : (vLang.startsWith('ko') ? 'ko' : (vLang.startsWith('yue') ? 'yue' : vLang))));
      const langLabel = PROMPT_LANG_MAP[normLang] || normLang.toUpperCase();
      metaHtml = `
        <span class="vp-card-tag">${escHtml(langLabel)}</span>
        <span class="vp-card-tag">${escHtml(roleLabel)}</span>
        ${emotionLabel && emotionLabel !== '通用' ? `<span class="vp-card-tag style-tag">${escHtml(emotionLabel)}</span>` : ''}
        ${modelLabel ? `<span class="vp-card-tag">${escHtml(modelLabel)}</span>` : ''}
      `;
    } else {
      metaHtml = `
        <span class="vp-card-tag">${localeLabel(voice.locale) || voice.locale}</span>
        <span class="vp-card-tag">${voice.gender === 'Female' ? '女声' : voice.gender === 'Male' ? '男声' : voice.gender || ''}</span>
        ${styleTags.map(s => `<span class="vp-card-tag style-tag">${styleCn(s)}</span>`).join('')}
        ${extraStyles > 0 ? `<span class="vp-card-tag">+${extraStyles}</span>` : ''}
      `;
    }

    const card = document.createElement('div');
    card.className = `vp-card${isSelected ? ' selected' : ''}`;
    card.dataset.shortName = voice.shortName;

    card.innerHTML = `
      <img class="vp-card-avatar" src="${avatarSrc}" alt="" loading="lazy">
      <div class="vp-card-info">
        <div class="vp-card-name">${cleanVoiceName(voice.localName || voice.displayName || voice.shortName || voice.name)}</div>
        <div class="vp-card-meta">
          ${metaHtml}
        </div>
      </div>
      <div class="vp-card-actions">
        <button class="vp-card-preview-btn" title="试听">▶</button>
        ${!isLocal ? `<button class="vp-card-fav-btn${isFav ? ' favorited' : ''}" title="${isFav ? '取消收藏' : '收藏'}">${isFav ? '❤' : '♡'}</button>` : ''}
      </div>
    `;

    card.addEventListener('click', (e) => {
      if (e.target.closest('.vp-card-preview-btn') || e.target.closest('.vp-card-fav-btn')) return;
      pendingSelected = voice.shortName;
      renderGrid();
    });

    card.querySelector('.vp-card-preview-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      if (onPreview) onPreview(voice.shortName, e.currentTarget);
    });

    const favBtn = card.querySelector('.vp-card-fav-btn');
    if (favBtn) {
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onToggleFavorite) onToggleFavorite(voice.shortName);
      });
    }

    return card;
  }

  function renderGrid() {
    const grid = container.querySelector('.vp-grid');
    const filtered = filteredVoices();
    const isLocal = isLocalChannelActive();
    grid.innerHTML = '';
    if (!voices.length) {
      const empty = document.createElement('div');
      empty.className = 'vp-grid-empty';
      empty.textContent = isLocal
        ? '暂无本地音色，请前往「设置 -> 本地部署」添加或从服务器同步音色'
        : '暂无音色数据，请点「刷新音色」获取';
      grid.appendChild(empty);
      return;
    }
    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'vp-grid-empty';
      empty.textContent = isLocal
        ? '未找到匹配的本地音色'
        : (showFavoritesOnly ? '暂无收藏的音色' : '没有匹配的音色');
      grid.appendChild(empty);
      return;
    }
    for (const voice of filtered) {
      grid.appendChild(renderCard(voice));
    }
  }

  function updateTrigger() {
    const trigger = container.querySelector('.vp-trigger');
    if (!trigger) return;
    const isLocal = isLocalChannelActive();
    const voice = voices.find(v => v.shortName === selected);
    const avatar = trigger.querySelector('.vp-trigger-avatar');
    const name = trigger.querySelector('.vp-trigger-name');
    const locale = trigger.querySelector('.vp-trigger-locale');
    if (avatar) avatar.src = getVoiceAvatar(voice);
    if (name) name.textContent = voice ? cleanVoiceName(voice.localName || voice.displayName || voice.shortName || voice.name) : '选择音色';
    if (locale) {
      if (voice) {
        if (isLocal) {
          const l = (voice.promptLang || voice.locale || 'zh').toLowerCase();
          const norm = l.startsWith('zh') ? 'zh' : (l.startsWith('en') ? 'en' : (l.startsWith('ja') ? 'ja' : (l.startsWith('ko') ? 'ko' : (l.startsWith('yue') ? 'yue' : l))));
          locale.textContent = PROMPT_LANG_MAP[norm] || norm.toUpperCase();
        } else {
          locale.textContent = localeLabel(voice.locale) || voice.locale || '';
        }
      } else {
        locale.textContent = '';
      }
    }
  }

  function renderCompact() {
    const isLocal = isLocalChannelActive();
    const selectedVoice = voices.find(v => v.shortName === selected);
    const avatarSrc = getVoiceAvatar(selectedVoice);
    const displayName = selectedVoice ? cleanVoiceName(selectedVoice.localName || selectedVoice.displayName || selectedVoice.shortName || selectedVoice.name) : '选择音色';
    let localeTxt = '';
    if (selectedVoice) {
      if (isLocal) {
        const l = (selectedVoice.promptLang || selectedVoice.locale || 'zh').toLowerCase();
        const norm = l.startsWith('zh') ? 'zh' : (l.startsWith('en') ? 'en' : (l.startsWith('ja') ? 'ja' : (l.startsWith('ko') ? 'ko' : (l.startsWith('yue') ? 'yue' : l))));
        localeTxt = PROMPT_LANG_MAP[norm] || norm.toUpperCase();
      } else {
        localeTxt = localeLabel(selectedVoice.locale) || '';
      }
    }

    container.innerHTML = `
      <button class="vp-trigger" data-action="open">
        <img class="vp-trigger-avatar" src="${avatarSrc}" alt="">
        <div class="vp-trigger-info">
          <span class="vp-trigger-name">${displayName}</span>
          <span class="vp-trigger-locale">${localeTxt}</span>
        </div>
        <span class="vp-trigger-arrow">▼</span>
      </button>
      <div class="vp-modal-overlay${isOpen ? ' open' : ''}">
        <div class="vp-modal-panel">
          ${hintHTML()}
          <div class="vp-filter-bar">
            ${renderFilterBarHTML()}
          </div>
          <div class="vp-grid"></div>
          <div class="vp-modal-footer">
            ${isLocal ? '<button class="vp-modal-manage btn btn-secondary">管理本地音色</button>' : '<button class="vp-modal-refresh btn btn-secondary">刷新音色</button>'}
            <button class="vp-modal-cancel">取消</button>
            <button class="vp-modal-confirm">确认选择</button>
          </div>
        </div>
      </div>
    `;

    renderGrid();
    bindFilterEvents();

    container.querySelector('[data-action="open"]').addEventListener('click', () => openModal());
    container.querySelector('.vp-modal-overlay').addEventListener('click', (e) => {
      const vpOverlay = container.querySelector('.vp-modal-overlay');
      if (e.target === vpOverlay && _backdropMouseDownTarget === vpOverlay) closeModal();
    });
    container.querySelector('.vp-modal-cancel').addEventListener('click', () => cancelSelection());
    container.querySelector('.vp-modal-confirm').addEventListener('click', () => confirmSelection());
    bindHintDismiss();

    const refreshBtn = container.querySelector('.vp-modal-refresh');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', async () => {
        if (typeof onRefresh !== 'function') return;
        const originalText = refreshBtn.textContent;
        refreshBtn.disabled = true;
        refreshBtn.textContent = '刷新中…';
        try {
          await onRefresh();
        } finally {
          refreshBtn.disabled = false;
          refreshBtn.textContent = originalText;
        }
      });
    }

    const manageBtn = container.querySelector('.vp-modal-manage');
    if (manageBtn) {
      manageBtn.addEventListener('click', () => {
        closeModal();
        document.querySelectorAll('.nav-btn[data-tab]').forEach(item => item.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach(item => item.classList.remove('active'));
        document.querySelector('.nav-btn[data-tab="settings"]')?.classList.add('active');
        $('settings')?.classList.add('active');
        document.querySelector('.auth-tab[data-auth-tab="local"]')?.click();
      });
    }
  }

  function renderFull() {
    container.innerHTML = `
      <div class="vp-filter-bar">
        ${renderFilterBarHTML()}
      </div>
      <div class="vp-grid"></div>
    `;
    renderGrid();
    bindFilterEvents();
  }

  function renderFilterBarHTML() {
    const isLocal = isLocalChannelActive();
    if (isLocal) {
      const langs = getLocalLanguages();
      const emotions = getLocalEmotions();
      const avatarTypes = Object.entries(AVATAR_CONFIG).map(([key, cfg]) => ({
        id: key,
        label: cfg.label
      }));
      return `
        <input class="vp-filter-search" type="text" placeholder="搜索音色名、语种、模型、形象或情绪..." value="${escHtml(filterText)}">
        <div class="vp-filter-rows">
          <div class="vp-filter-group">
            <span class="vp-filter-label">语种</span>
            <span class="tag${filterLocalLang === 'all' ? ' active' : ''}" data-local-lang="all">全部</span>
            ${langs.map(l => `<span class="tag${filterLocalLang === l ? ' active' : ''}" data-local-lang="${l}">${PROMPT_LANG_MAP[l] || l.toUpperCase()}</span>`).join('')}
          </div>
        </div>
        <div class="vp-filter-rows">
          <div class="vp-filter-group">
            <span class="vp-filter-label">形象</span>
            <span class="tag${filterLocalAvatar === 'all' ? ' active' : ''}" data-local-avatar="all">全部</span>
            ${avatarTypes.map(a => `<span class="tag${filterLocalAvatar === a.id ? ' active' : ''}" data-local-avatar="${a.id}">${a.label}</span>`).join('')}
          </div>
        </div>
        ${emotions.length > 0 ? `
        <div class="vp-filter-rows vp-filter-rows-spaced">
          <div class="vp-filter-group">
            <span class="vp-filter-label">情绪</span>
            <span class="tag${filterLocalEmotion === 'all' ? ' active' : ''}" data-local-emotion="all">全部</span>
            ${emotions.map(e => `<span class="tag${filterLocalEmotion === e ? ' active' : ''}" data-local-emotion="${escHtml(e)}">${escHtml(e)}</span>`).join('')}
          </div>
        </div>` : ''}
      `;
    }

    const groups = getLocaleGroups();

    const localeHTML = groups.map(g =>
      `<span class="tag${filterLocaleGroup === g.id ? ' active' : ''}" data-locale-group="${g.id}">${g.label} (${g.count})</span>`
    ).join('');

    let subLocaleHTML = '';
    if (filterLocaleGroup !== 'all' && getActiveSubLocales().length > 0) {
      subLocaleHTML = `
      <div class="vp-filter-rows">
        <div class="vp-filter-group">
          <span class="vp-filter-label">子类</span>
          <span class="tag${filterLocaleSub === null ? ' active' : ''}" data-locale-sub="">全部</span>
          ${getActiveSubLocales().map(([key, { label, count }]) =>
        `<span class="tag${filterLocaleSub === key ? ' active' : ''}" data-locale-sub="${key}">${label} (${count})</span>`
      ).join('')}
        </div>
      </div>`;
    }

    return `
      <input class="vp-filter-search" type="text" placeholder="搜索音色..." value="${filterText}">
      <div class="vp-filter-rows">
        <div class="vp-filter-group">
          <span class="vp-filter-label">语种</span>
          ${localeHTML}
        </div>
      </div>
      ${subLocaleHTML}
      <div class="vp-filter-rows vp-filter-rows-spaced">
        <div class="vp-filter-group">
          <span class="vp-filter-label">性别</span>
          <span class="tag${filterGender === 'all' ? ' active' : ''}" data-gender="all">全部</span>
          <span class="tag${filterGender === 'Female' ? ' active' : ''}" data-gender="Female">女声</span>
          <span class="tag${filterGender === 'Male' ? ' active' : ''}" data-gender="Male">男声</span>
        </div>
        <div class="vp-filter-group">
          <span class="vp-filter-label">类型</span>
          <span class="tag${filterVoiceType === 'all' ? ' active' : ''}" data-voice-type="all">全部</span>
          <span class="tag${filterVoiceType === 'hd' ? ' active' : ''}" data-voice-type="hd">高清 HD</span>
          <span class="tag${filterVoiceType === 'expressive' ? ' active' : ''}" data-voice-type="expressive">多情感</span>
          <span class="tag${filterVoiceType === 'multilingual' ? ' active' : ''}" data-voice-type="multilingual">多语言</span>
          <span class="tag${filterVoiceType === 'standard' ? ' active' : ''}" data-voice-type="standard">标准</span>
        </div>
        <button class="vp-fav-btn${showFavoritesOnly ? ' active' : ''}">❤ 收藏</button>
      </div>
    `;
  }

  function refreshFilterBar() {
    const bar = container.querySelector('.vp-filter-bar');
    if (!bar) return;
    bar.innerHTML = renderFilterBarHTML();
    bindFilterEvents();
    renderGrid();
  }

  function bindFilterEvents() {
    const search = container.querySelector('.vp-filter-search');
    if (search) search.addEventListener('input', () => { filterText = search.value; renderGrid(); });

    container.querySelectorAll('[data-local-lang]').forEach(el => {
      el.addEventListener('click', () => {
        container.querySelectorAll('[data-local-lang]').forEach(t => t.classList.remove('active'));
        el.classList.add('active');
        filterLocalLang = el.dataset.localLang;
        renderGrid();
      });
    });

    container.querySelectorAll('[data-local-avatar]').forEach(el => {
      el.addEventListener('click', () => {
        container.querySelectorAll('[data-local-avatar]').forEach(t => t.classList.remove('active'));
        el.classList.add('active');
        filterLocalAvatar = el.dataset.localAvatar;
        renderGrid();
      });
    });

    container.querySelectorAll('[data-local-emotion]').forEach(el => {
      el.addEventListener('click', () => {
        container.querySelectorAll('[data-local-emotion]').forEach(t => t.classList.remove('active'));
        el.classList.add('active');
        filterLocalEmotion = el.dataset.localEmotion;
        renderGrid();
      });
    });

    container.querySelectorAll('[data-locale-group]').forEach(el => {
      el.addEventListener('click', () => {
        filterLocaleGroup = el.dataset.localeGroup;
        filterLocaleSub = null;
        filterText = '';
        refreshFilterBar();
      });
    });
    container.querySelectorAll('[data-locale-sub]').forEach(el => {
      el.addEventListener('click', () => {
        filterLocaleSub = el.dataset.localeSub || null;
        refreshFilterBar();
      });
    });


    container.querySelectorAll('[data-gender]').forEach(el => {
      el.addEventListener('click', () => {
        container.querySelectorAll('[data-gender]').forEach(t => t.classList.remove('active'));
        el.classList.add('active');
        filterGender = el.dataset.gender;
        renderGrid();
      });
    });

    container.querySelectorAll('[data-voice-type]').forEach(el => {
      el.addEventListener('click', () => {
        container.querySelectorAll('[data-voice-type]').forEach(t => t.classList.remove('active'));
        el.classList.add('active');
        filterVoiceType = el.dataset.voiceType;
        renderGrid();
      });
    });

    const favBtn = container.querySelector('.vp-fav-btn');
    if (favBtn) favBtn.addEventListener('click', () => { showFavoritesOnly = !showFavoritesOnly; favBtn.classList.toggle('active'); renderGrid(); });
  }

  function openModal() {
    if (isOpen) return;
    pendingSelected = selected;
    isOpen = true;
    const overlay = container.querySelector('.vp-modal-overlay');
    overlay.classList.add('open');
    renderGrid();
    document.addEventListener('keydown', handleKeydown);
  }

  function closeModal() {
    isOpen = false;
    const overlay = container.querySelector('.vp-modal-overlay');
    if (overlay) overlay.classList.remove('open');
    document.removeEventListener('keydown', handleKeydown);
  }

  function confirmSelection() {
    if (selected !== pendingSelected) {
      selected = pendingSelected;
      updateTrigger();
      if (onSelect) onSelect(selected);
    }
    closeModal();
  }

  function cancelSelection() {
    pendingSelected = selected;
    closeModal();
  }

  function handleKeydown(e) {
    if (e.key === 'Escape') cancelSelection();
    if (e.key === 'Enter') confirmSelection();
  }

  function render() {
    if (mode === 'full') renderFull();
    else renderCompact();
  }

  function getSelected() { return selected; }
  function setSelected(value) { selected = value; render(); }

  function update(newVoices, newFavorites) {
    voices = newVoices || voices;
    favorites = newFavorites || favorites;
    const oldSelectedExists = voices.some(v => v.shortName === selected);
    if (!oldSelectedExists && voices.length) selected = voices[0].shortName;

    // 模态框打开时只增量更新 trigger 和 grid，不重建 DOM，避免视觉闪烁
    if (isOpen) {
      updateTrigger();
      renderGrid();
    } else {
      render();
    }
  }

  function refreshFavorites(newFavorites) {
    favorites = newFavorites;
    container.querySelectorAll('.vp-card').forEach((card) => {
      const shortName = card.dataset.shortName;
      const btn = card.querySelector('.vp-card-fav-btn');
      if (!btn) return;
      const isFav = favorites.includes(shortName);
      btn.classList.toggle('favorited', isFav);
      btn.textContent = isFav ? '❤' : '♡';
      btn.title = isFav ? '取消收藏' : '收藏';
    });
    if (showFavoritesOnly) renderGrid();
  }

  function destroy() {
    closeModal();
    container.innerHTML = '';
  }

  render();
  return { getSelected, setSelected, update, refreshFavorites, destroy, useVoices };
}

// ─── Favorites ───

async function toggleFavorite(shortName) {
  try {
    const favorites = await window.momoVoiceSub.toggleFavorite(shortName);
    state.settings.favoriteVoices = favorites;
    for (const key of Object.keys(voicePickers)) {
      voicePickers[key].refreshFavorites(favorites);
    }
  } catch (error) {
    log(`收藏失败: ${friendlyErrorMessage(error)}`);
    showToast(`收藏失败: ${friendlyErrorMessage(error)}`, 'error');
  }
}

// ─── Track Tags ───

function populateTrackTags() {
  const trackContainer = $('subtitleTrackTags');
  if (trackContainer) trackContainer.innerHTML = '';

  if (!state.subtitleTracks.length) {
    const emptyTag = tag('无字幕轨', 'empty', true);
    emptyTag.classList.add('tag-disabled');
    emptyTag.style.pointerEvents = 'none';
    if (trackContainer) trackContainer.appendChild(emptyTag);
  }

  for (const track of state.subtitleTracks) {
    const t = tag(`${track.name || '字幕轨'} (${track.itemCount}条)`, String(track.index), state.selectedSubtitleTrack === String(track.index));
    t.addEventListener('click', () => {
      if (trackContainer) trackContainer.querySelectorAll('.tag').forEach(el => el.classList.remove('active'));
      t.classList.add('active');
      state.selectedSubtitleTrack = t.dataset.value;
      loadSubtitleTable();
      updateImportSrtBtnVisibility();
    });
    if (trackContainer) trackContainer.appendChild(t);
  }
  // 已导入 SRT 时，在末尾追加「本地SRT」标签（作为虚拟字幕源，点击切换查看）
  if (state.srtItems && state.srtItems.length) {
    const srtTag = tag('📄 本地SRT', 'srt', state.selectedSubtitleTrack === 'srt');
    srtTag.addEventListener('click', () => {
      if (trackContainer) trackContainer.querySelectorAll('.tag').forEach(el => el.classList.remove('active'));
      srtTag.classList.add('active');
      switchToSrtMode();
    });
    if (trackContainer) trackContainer.appendChild(srtTag);
  }
  if (state.selectedSubtitleTrack && trackContainer && !trackContainer.querySelector('.active')) {
    state.selectedSubtitleTrack = null;
  }
  updateImportSrtBtnVisibility();

  const audioContainer = $('subtitleAudioTrackTags');
  if (audioContainer) audioContainer.innerHTML = '';
  const autoTag = tag('自动', 'auto', state.selectedAudioTrack === 'auto');
  autoTag.addEventListener('click', () => {
    if (audioContainer) audioContainer.querySelectorAll('.tag').forEach(el => el.classList.remove('active'));
    autoTag.classList.add('active');
    state.selectedAudioTrack = 'auto';
  });
  if (audioContainer) audioContainer.appendChild(autoTag);
  for (const track of state.audioTracks) {
    const val = String(track.index);
    const t = tag(`${track.name || 'Audio'}`, val, state.selectedAudioTrack === val);
    t.addEventListener('click', () => {
      if (audioContainer) audioContainer.querySelectorAll('.tag').forEach(el => el.classList.remove('active'));
      t.classList.add('active');
      state.selectedAudioTrack = val;
    });
    if (audioContainer) audioContainer.appendChild(t);
  }

  const overwriteContainer = $('subtitleOverwriteTags');
  if (overwriteContainer) overwriteContainer.innerHTML = '';
  for (const opt of OVERWRITE_OPTIONS) {
    const t = tag(opt.label, opt.value, state.selectedOverwrite === opt.value);
    t.addEventListener('click', () => {
      if (overwriteContainer) overwriteContainer.querySelectorAll('.tag').forEach(el => el.classList.remove('active'));
      t.classList.add('active');
      state.selectedOverwrite = t.dataset.value;
    });
    if (overwriteContainer) overwriteContainer.appendChild(t);
  }

  // 手动配音界面：音频轨 + 覆盖策略（与自动配音界面选项一致，仅无字幕轨）
  const manualAudioContainer = $('manualAudioTrackTags');
  if (manualAudioContainer) manualAudioContainer.innerHTML = '';
  const manualAutoTag = tag('自动', 'auto', state.selectedManualAudioTrack === 'auto');
  manualAutoTag.addEventListener('click', () => {
    if (manualAudioContainer) manualAudioContainer.querySelectorAll('.tag').forEach(el => el.classList.remove('active'));
    manualAutoTag.classList.add('active');
    state.selectedManualAudioTrack = 'auto';
  });
  if (manualAudioContainer) manualAudioContainer.appendChild(manualAutoTag);
  for (const track of state.audioTracks) {
    const val = String(track.index);
    const t = tag(`${track.name || 'Audio'}`, val, state.selectedManualAudioTrack === val);
    t.addEventListener('click', () => {
      if (manualAudioContainer) manualAudioContainer.querySelectorAll('.tag').forEach(el => el.classList.remove('active'));
      t.classList.add('active');
      state.selectedManualAudioTrack = val;
    });
    if (manualAudioContainer) manualAudioContainer.appendChild(t);
  }

  const manualOverwriteContainer = $('manualOverwriteTags');
  if (manualOverwriteContainer) manualOverwriteContainer.innerHTML = '';
  for (const opt of OVERWRITE_OPTIONS) {
    const t = tag(opt.label, opt.value, state.selectedManualOverwrite === opt.value);
    t.addEventListener('click', () => {
      if (manualOverwriteContainer) manualOverwriteContainer.querySelectorAll('.tag').forEach(el => el.classList.remove('active'));
      t.classList.add('active');
      state.selectedManualOverwrite = t.dataset.value;
    });
    if (manualOverwriteContainer) manualOverwriteContainer.appendChild(t);
  }
}

// ─── Subtitle Table ───

function updateImportSrtBtnVisibility() {
  const btn = $('subtitleImportSrtBtn');
  if (!btn) return;
  // 无论当前项目是否有字幕轨，都显示「导入SRT」按钮。
  // 已有字幕轨时，仍可用 SRT 作为另一字幕源；再次导入会替换之前导入的 SRT。
  btn.classList.remove('hidden');
}

function switchToSrtMode() {
  state.selectedSubtitleTrack = 'srt';
  state.loadedSubtitleTrack = 'srt';
  state.subtitleItems = (state.srtItems || []).slice();
  state.subtitleAnnotations = new Map();
  state.disabledFrames = new Set();
  state.linkedFrames = new Set();
  for (const item of state.subtitleItems) {
    state.subtitleAnnotations.set(item.startFrame, JSON.parse(JSON.stringify(item.annotations || [])));
  }
  renderSubtitleTable();
  updateImportSrtBtnVisibility();
}

async function importSrtFile() {
  const btn = $('subtitleImportSrtBtn');
  const originText = btn ? btn.innerHTML : '📂 导入SRT';
  try {
    // 点击后立刻显示导入中状态，用户选完文件关闭窗口后能第一时间看到
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '⏳ 导入中...';
    }
    const result = await window.momoVoiceSub.importSrt();
    if (!result || !result.items || !result.items.length) {
      // 用户取消文件选择
      return;
    }

    state.srtItems = result.items;
    state.srtFileName = result.fileName || '';
    switchToSrtMode();
    // 刷新字幕轨区，显示「本地SRT」标签
    populateTrackTags();
    showToast(`SRT 导入成功：${result.items.length} 条字幕${state.srtFileName ? `（${state.srtFileName}）` : ''}`, 'ok');
  } catch (error) {
    log(`SRT 导入失败: ${friendlyErrorMessage(error)}`);
    showToast(`SRT 导入失败: ${friendlyErrorMessage(error)}`, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originText;
    }
  }
}

async function loadSubtitleTable() {
  const wrap = $('subtitleTable');
  if (!state.selectedSubtitleTrack) {
    wrap.innerHTML = '<div class="table-placeholder">请选择字幕轨</div>';
    return;
  }
  // SRT 模式：字幕列表由 switchToSrtMode/importSrtFile 负责渲染，此处直接返回
  if (state.selectedSubtitleTrack === 'srt') {
    return;
  }
  try {
    // 仅在切换字幕轨时重置禁用集合，同一字幕轨的多次加载（如生成完成后刷新）应保留禁用状态
    const trackChanged = state.loadedSubtitleTrack !== state.selectedSubtitleTrack;
    const freshItems = await window.momoVoiceSub.getSubtitleItems(Number(state.selectedSubtitleTrack));

    if (trackChanged) {
      // 切换到新字幕轨：完全使用 DR 返回的数据
      state.subtitleItems = freshItems;
      state.subtitleAnnotations = new Map();
      state.disabledFrames = new Set();
      state.linkedFrames = new Set();
    } else {
      // 同一字幕轨刷新（如配音完成后自动刷新）：
      // DR 返回的是纯文本，若直接覆盖会丢失 item.text 中内联的 [拼音] / [pause:] 标注。
      // 以 DR 返回的结构（帧号、时间码等）为准，但若本地已有标注/编辑过的文本则保留。
      const oldByFrame = new Map();
      for (const old of state.subtitleItems) {
        oldByFrame.set(old.startFrame, old);
      }
      state.subtitleItems = freshItems.map(fresh => {
        const old = oldByFrame.get(fresh.startFrame);
        if (old && old.text && old.text !== fresh.text) {
          // 本地文本与 DR 返回不同 → 用户在插件内做过纠音标注或编辑，保留本地版本
          return { ...fresh, text: old.text };
        }
        return fresh;
      });
    }

    state.loadedSubtitleTrack = state.selectedSubtitleTrack;
    state.subtitleAnnotations = new Map();
    for (const item of state.subtitleItems) {
      state.subtitleAnnotations.set(item.startFrame, JSON.parse(JSON.stringify(item.annotations || [])));
    }
    renderSubtitleTable();
  } catch (error) {
    wrap.innerHTML = `<div class="table-placeholder error">加载失败: ${friendlyErrorMessage(error)}</div>`;
    log(friendlyErrorMessage(error));
  }
}

function renderSubtitleTable() {
  const wrap = $('subtitleTable');
  if (!state.subtitleItems.length) {
    const placeholderMsg = state.selectedSubtitleTrack === 'srt'
      ? '请点击上方「📂 导入SRT」按钮选择字幕文件'
      : '该字幕轨没有字幕';
    wrap.innerHTML = `<div class="table-placeholder">${placeholderMsg}</div>`;
    return;
  }

  // 1. 不再在渲染时强制激活第一行，保留"未选中任何行"的整轨状态
  const hasActive = state.subtitleItems.some(item => item.startFrame === activeSubtitleFrame);
  if (!hasActive) {
    activeSubtitleFrame = null;
  }

  // 2. 计算连读分组：为每行分配左侧色条 class（同组同色、相邻组异色，与 PR 版一致）
  // 被禁用的行不参与连读，且会强制断开所在分组，保证 UI 与最终配音结果一致
  const isRowDisabled = (idx) => state.disabledFrames.has(state.subtitleItems[idx].startFrame);
  const prevLinked = (idx) => idx > 0
    && !isRowDisabled(idx)
    && !isRowDisabled(idx - 1)
    && state.linkedFrames.has(state.subtitleItems[idx].startFrame);

  // 颜色写死在 CSS 的 .link-group-* 类里；仅连读组（size>1）占用一个颜色位，保证相邻连读组颜色必然不同
  const LINK_GROUP_CLASSES = ['link-group-0', 'link-group-1', 'link-group-2', 'link-group-3', 'link-group-4'];
  const linkGroupCls = new Map();
  let groupStart = 0;
  let groupIdx = 0;
  for (let i = 0; i < state.subtitleItems.length; i++) {
    const nextLinked = (i + 1 < state.subtitleItems.length) && prevLinked(i + 1);
    if (!nextLinked) {
      const size = i - groupStart + 1;
      const cls = size > 1 ? LINK_GROUP_CLASSES[groupIdx % LINK_GROUP_CLASSES.length] : '';
      for (let j = groupStart; j <= i; j++) {
        linkGroupCls.set(state.subtitleItems[j].startFrame, cls);
      }
      if (size > 1) groupIdx++;
      groupStart = i + 1;
    }
  }

  let html = '<table class="subtitle-table"><thead><tr><th class="subtitle-link" title="把相邻字幕合并为一整句配音，语气更连贯">连读</th><th class="subtitle-index">#</th><th class="subtitle-timecode">时间码</th><th class="subtitle-text">文本</th></tr></thead><tbody>';
  for (let idx = 0; idx < state.subtitleItems.length; idx++) {
    const item = state.subtitleItems[idx];
    const tc = framesToTimecode(item.startFrame);
    const isActive = activeSubtitleFrame === item.startFrame;
    const isDisabled = state.disabledFrames.has(item.startFrame);
    const groupCls = linkGroupCls.get(item.startFrame) || '';
    const rowClass = [
      isActive ? 'is-active-row' : '',
      isDisabled ? 'is-disabled-row' : '',
      groupCls
    ].filter(Boolean).join(' ');

    // 渲染时只将不含中括号等标记的纯净汉字填入 textarea 视图中，确保打字无光标漂移
    const { cleanText } = parseTextAndGenerateAnnotations(item.text);

    // 连读按钮：第一行没有"上一句"可连；上一行被禁用时无法连读
    let linkCell = '<span class="sub-link-placeholder"></span>';
    if (idx > 0) {
      const linked = prevLinked(idx);
      const prevDisabled = isRowDisabled(idx - 1);
      const tip = prevDisabled
        ? '上一行已被禁用，无法连读'
        : (linked
          ? '已与上一句连读，点击断开'
          : '点击与上一句连读：合并为一句话配音，语气更连贯；Shift+点击：连读到本行为止（不并入已有连读组）');
      linkCell = `<button type="button" class="sub-link-btn${linked ? ' is-linked' : ''}" data-frame="${item.startFrame}"${prevDisabled ? ' disabled' : ''} title="${tip}">🔗</button>`;
    }

    html += `<tr data-frame="${item.startFrame}" class="${rowClass}" title="右键以临时 禁用/启用 此列">
       <td class="subtitle-link">${linkCell}</td>
       <td class="subtitle-index">${item.index + 1}</td>
       <td class="subtitle-timecode">${tc}</td>
       <td class="subtitle-text">
         <div class="sub-textarea-wrap">
           <textarea class="subtitle-text-input" spellcheck="false" title="" data-frame="${item.startFrame}"${isDisabled ? ' disabled' : ''}>${escapeHtml(cleanText)}</textarea>
         </div>
         <!-- 字幕行内效果效果预览卡片，默认隐藏，只有需要它显示时才按需显示 -->
         <div class="subtitle-preview-box hidden" title="" data-frame="${item.startFrame}"></div>
       </td>
     </tr>`;
  }
  html += '</tbody></table>';
  wrap.innerHTML = html;

  // 连读按钮：切换本行是否与上一行合并为同一句话
  // Shift+点击：连读到本行为止 —— 把本行及上方连续可连的行全部打上连读标记
  wrap.querySelectorAll('.sub-link-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (btn.disabled) return;
      const frame = Number(btn.dataset.frame);
      if (e.shiftKey) {
        // 向上逐行打连读标记：
        // - 本行已有连读标记 → 它属于上方某个已有组，到此为止，不并入
        // - 上一行已有连读标记 → 再连会把上一行的组整个吸收进来，同样停止
        // - 遇到被禁用的行也停止（禁用行会强制断开分组）
        const idx = state.subtitleItems.findIndex(it => it.startFrame === frame);
        for (let k = idx; k >= 1; k--) {
          const cur = state.subtitleItems[k];
          const prev = state.subtitleItems[k - 1];
          if (!cur || !prev) break;
          if (state.linkedFrames.has(cur.startFrame)) break;
          if (state.linkedFrames.has(prev.startFrame)) break;
          if (state.disabledFrames.has(cur.startFrame) || state.disabledFrames.has(prev.startFrame)) break;
          state.linkedFrames.add(cur.startFrame);
        }
      } else if (state.linkedFrames.has(frame)) {
        state.linkedFrames.delete(frame);
      } else {
        state.linkedFrames.add(frame);
      }
      // 抑制 re-render 期间浏览器自动 focus textarea 导致的"第x行"误触发
      suppressActivation = true;
      renderSubtitleTable();
      setTimeout(() => { suppressActivation = false; }, 0);
    });
  });

  // 右键行（非文本输入区域）切换禁用/启用状态
  wrap.querySelectorAll('tr[data-frame]').forEach(row => {
    row.addEventListener('contextmenu', (e) => {
      // 如果点击的是 textarea 或预览区域，不做切换
      if (e.target.closest('.subtitle-text-input') || e.target.closest('.subtitle-preview-box')) {
        return;
      }
      e.preventDefault();
      const frame = Number(row.dataset.frame);
      if (state.disabledFrames.has(frame)) {
        state.disabledFrames.delete(frame);
      } else {
        state.disabledFrames.add(frame);
      }
      // 抑制 re-render 期间浏览器自动 focus textarea 导致的"第x行"误触发
      suppressActivation = true;
      renderSubtitleTable();
      // 延迟一帧解除抑制，确保异步 focus 事件也被拦截
      setTimeout(() => { suppressActivation = false; }, 0);
    });
  });

  wrap.querySelectorAll('.subtitle-text-input').forEach(textarea => {
    const frame = Number(textarea.dataset.frame);
    const hl = wrap.querySelector(`.subtitle-preview-box[data-frame="${frame}"]`);
    const item = state.subtitleItems.find(s => s.startFrame === frame);

    // 初始化高亮
    updateSubtitleHighlighter(textarea, hl);

    textarea.addEventListener('input', () => {
      activeSubtitleFrame = frame;
      const newPlain = textarea.value;
      if (item) {
        item.text = syncAnnotatedText(item.text, newPlain);
      }
      updateSubtitleHighlighter(textarea, hl);
    });

    // 绑定多重事件（focus、click、select），确保在用户进行点击、选中文字或打字时，100% 正确激活对应行
    const activateRow = () => {
      // 渲染期间（如右键禁用触发的 re-render）浏览器可能自动 focus 新 textarea，需抑制
      if (suppressActivation) return;
      activeSubtitleFrame = frame;
      wrap.querySelectorAll('tr').forEach(r => r.classList.remove('is-active-row'));
      const row = textarea.closest('tr');
      if (row) row.classList.add('is-active-row');
      updateSubtitleToolbar();
    };

    textarea.addEventListener('focus', activateRow);
    textarea.addEventListener('click', activateRow);
    textarea.addEventListener('select', activateRow);

    // 绑定字幕预览区的点击事件委托，实现极致的一键撤销与重新弹窗修改
    if (hl) {
      hl.addEventListener('click', (e) => {
        const removeBtn = e.target.closest('.ann-remove');
        const polyTag = e.target.closest('.poly-highlight');
        const pauseTag = e.target.closest('.ann-pause');

        if (removeBtn) {
          // 1. 点击了右上角微型 "×" 按钮，直接撤销抹除该标注
          e.stopPropagation();
          const idx = parseInt(removeBtn.dataset.idx, 10);
          if (item) {
            item.text = removeAnnotationByIndex(item.text, idx);
            const { cleanText } = parseTextAndGenerateAnnotations(item.text);
            textarea.value = cleanText;
            updateSubtitleHighlighter(textarea, hl);
            showToast('已撤销配置', 'ok');
          }
        } else if (polyTag) {
          // 2. 点击了多音字标签本身，重新弹出拼音选择弹窗修改
          const idx = parseInt(polyTag.dataset.idx, 10);
          const char = polyTag.textContent.slice(0, 1);
          openPolyPopup({
            title: `修改「${char}」的读音`,
            char,
            onSelect: (entry) => {
              const phonetic = entry.phonetic || entry.pinyin;
              if (item) {
                item.text = updateAnnotationByIndex(item.text, idx, phonetic);
                const { cleanText } = parseTextAndGenerateAnnotations(item.text);
                textarea.value = cleanText;
                updateSubtitleHighlighter(textarea, hl);
                showToast(`发音已修改为 ${entry.pinyin}`, 'ok');
              }
              $('polyPopup').classList.add('hidden');
            }
          });
        } else if (pauseTag) {
          // 3. 点击了停顿标签本身，重新弹出停顿选择弹窗修改
          const idx = parseInt(pauseTag.dataset.idx, 10);
          openPausePopup((duration) => {
            if (item) {
              item.text = updateAnnotationByIndex(item.text, idx, duration);
              const { cleanText } = parseTextAndGenerateAnnotations(item.text);
              textarea.value = cleanText;
              updateSubtitleHighlighter(textarea, hl);
              showToast(`停顿已设为 ${PAUSE_LABELS[duration] || duration}`, 'ok');
            }
          });
        }
      });
    }
  });

  // 点击表格非文本输入区域 → 回到整轨模式
  wrap.addEventListener('click', (e) => {
    if (e.target.closest('.subtitle-text-input') || e.target.closest('.subtitle-preview-box') || e.target.closest('.sub-link-btn')) return;
    if (activeSubtitleFrame !== null) {
      activeSubtitleFrame = null;
      suppressActivation = true;
      renderSubtitleTable();
      setTimeout(() => { suppressActivation = false; }, 0);
    }
  });

  // 3. 更新模式指示器与禁用按钮状态（按钮为静态 HTML 元素，此处仅更新文本/可见性）
  updateSubtitleToolbar();
}

function updateSubtitleToolbar() {
  const disableBtn = $('subtitleDisableAllBtn');
  const modeLabel = $('subtitleModeLabel');

  if (!disableBtn || !modeLabel) return;

  // 全部禁用按钮文字切换
  const allDisabled = state.disabledFrames.size === state.subtitleItems.length && state.subtitleItems.length > 0;
  if (allDisabled) {
    disableBtn.innerHTML = '✅ 全部启用';
    disableBtn.title = '取消禁用所有字幕条目';
  } else {
    disableBtn.innerHTML = '🚫 全部禁用';
    disableBtn.title = '一键禁用所有字幕条目，之后可单独右键行序号/时间码启用需要的条目';
  }

  // 「清除连读」按钮：仅在存在连读分组时可用，并回显当前分组数
  const clearLinkBtn = $('subtitleClearLinkBtn');
  if (clearLinkBtn) {
    const groupCount = buildSubtitleLinkGroups().filter(g => g.items.length > 1).length;
    if (groupCount > 0) {
      clearLinkBtn.disabled = false;
      clearLinkBtn.textContent = `清除连读(${groupCount})`;
      clearLinkBtn.title = '当前有 ' + groupCount + ' 组连读，点击全部取消';
    } else {
      clearLinkBtn.disabled = true;
      clearLinkBtn.textContent = '清除连读';
      clearLinkBtn.title = '当前没有连读分组。在左侧「连读」列点击 🔗 可把相邻字幕合并为一整句配音';
    }
  }

  // 模式指示器：始终显示当前是整轨还是单行模式
  if (activeSubtitleFrame !== null && activeSubtitleFrame !== undefined) {
    const item = state.subtitleItems.find(s => s.startFrame === activeSubtitleFrame);
    const idx = item ? item.index + 1 : '?';
    modeLabel.textContent = `📍 第${idx}行`;
    modeLabel.title = '当前操作仅针对该行字幕，点击此处返回整轨模式';
    modeLabel.classList.add('is-active-mode');
  } else {
    modeLabel.textContent = '📋 整轨';
    modeLabel.title = '纠音/停顿操作将对整轨字幕生效，右键行序号/时间码可禁用该行';
    modeLabel.classList.remove('is-active-mode');
  }
}

function toggleDisableAll() {
  if (state.disabledFrames.size === state.subtitleItems.length) {
    state.disabledFrames = new Set();
  } else {
    state.disabledFrames = new Set(state.subtitleItems.map(item => item.startFrame));
  }
  renderSubtitleTable();
}

function clearAllSubtitleLinks() {
  if (!state.linkedFrames.size) return;
  state.linkedFrames = new Set();
  suppressActivation = true;
  renderSubtitleTable();
  setTimeout(() => { suppressActivation = false; }, 0);
  showToast('已清除所有连读分组', 'ok');
}

function framesToTimecode(frames) {
  const fps = 24;
  const h = Math.floor(frames / (3600 * fps));
  const m = Math.floor((frames % (3600 * fps)) / (60 * fps));
  const s = Math.floor((frames % (60 * fps)) / fps);
  const f = frames % fps;
  return `${pad(h)}:${pad(m)}:${pad(s)}:${pad(f)}`;
}

function pad(n) { return String(n).padStart(2, '0'); }

function escapeHtml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ─── Polyphonic Popup ───

function openPolyPopup(options) {
  const { title, char, onSelect, globalOption } = options;
  $('polyPopupTitle').textContent = title || '选择读音';
  const body = $('polyPopupBody');
  const entries = findPolyEntries(char);
  if (!entries.length) {
    body.innerHTML = `<div class="poly-popup-empty">未找到「${char}」的多音字记录</div>`;
  } else {
    body.innerHTML = '<div class="poly-popup-options">' +
      entries.map((e, i) =>
        `<div class="poly-popup-option" data-pinyin="${e.pinyin}" data-phonetic="${e.phonetic}">
          <div>
            <span class="poly-opt-pinyin">${e.pinyin}</span>
            <span class="poly-opt-context">（${e.context || ''}）</span>
          </div>
          <span class="poly-opt-select">选择</span>
        </div>`
      ).join('') + '</div>';

    body.querySelectorAll('.poly-popup-option').forEach(el => {
      el.addEventListener('click', () => {
        body.querySelectorAll('.poly-popup-option').forEach(o => o.classList.remove('selected'));
        el.classList.add('selected');
        const selectedEntry = entries[Array.from(el.parentNode.children).indexOf(el)];
        const isGlobal = $('polyPopupGlobal') ? $('polyPopupGlobal').checked : false;
        if (onSelect) onSelect(selectedEntry, isGlobal);
      });
    });
  }

  const globalRow = $('polyPopupGlobal');
  if (globalRow) {
    globalRow.checked = false;
    globalRow.parentElement.style.display = globalOption !== undefined ? 'flex' : 'none';
  }

  $('polyPopup').classList.remove('hidden');
  $('polyPopupClose').onclick = () => $('polyPopup').classList.add('hidden');
}

function openPausePopup(onSelect) {
  const body = $('pausePopup').querySelector('.popup-body');
  body.innerHTML = '<div class="pause-options">' +
    PAUSE_MS_OPTIONS.map(opt =>
      `<button class="btn btn-sm btn-outline" data-pause="${opt.value}">${opt.label}</button>`
    ).join('') + '</div>';

  body.querySelectorAll('[data-pause]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (onSelect) onSelect(btn.dataset.pause);
      $('pausePopup').classList.add('hidden');
    });
  });

  $('pausePopup').classList.remove('hidden');
  $('pausePopupClose').onclick = () => $('pausePopup').classList.add('hidden');
}

function parseTextToTokens(text) {
  const tokens = [];
  // 同时匹配 字[拼音] 与 [pause:值]：停顿标签作为整体 token 原样保留，避免被拆成单字符乱码后丢失
  const regex = /(?:(.)\[([a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ1-4\s]+)\]|\[pause:(none|\d+(?:ms|s)?)\])/g;
  let match;
  const matches = [];
  while ((match = regex.exec(text)) !== null) {
    if (match[3] !== undefined) {
      matches.push({
        start: match.index,
        end: regex.lastIndex,
        raw: `[pause:${match[3]}]`
      });
    } else {
      matches.push({
        start: match.index,
        end: regex.lastIndex,
        char: match[1],
        phonetic: match[2]
      });
    }
  }

  const allDict = getPolyphonicDict();
  const polySet = new Set(allDict.map(e => e.char));

  let lastIdx = 0;
  for (const m of matches) {
    if (m.start > lastIdx) {
      const part = text.slice(lastIdx, m.start);
      for (const char of part) {
        tokens.push({
          char,
          isPoly: polySet.has(char),
          isCorrected: false,
          phonetic: ''
        });
      }
    }
    if (m.raw !== undefined) {
      tokens.push({
        raw: m.raw,
        isPause: true,
        isPoly: false,
        isCorrected: false,
        phonetic: ''
      });
    } else {
      tokens.push({
        char: m.char,
        isPoly: true,
        isCorrected: true,
        phonetic: m.phonetic
      });
    }
    lastIdx = m.end;
  }

  if (lastIdx < text.length) {
    const part = text.slice(lastIdx);
    for (const char of part) {
      tokens.push({
        char,
        isPoly: polySet.has(char),
        isCorrected: false,
        phonetic: ''
      });
    }
  }

  return tokens;
}

// ─── 通用多音字与停顿业务处理逻辑 ───

function handleSingleCorrect(ta) {
  if (!ta) return;
  const plainStart = ta.selectionStart;
  const plainEnd = ta.selectionEnd;
  if (plainStart === plainEnd) {
    log('请先在文本中选中要纠音的字');
    showToast('请先在文本中选中要纠音的字', 'info');
    return;
  }
  const selectedText = ta.value.slice(plainStart, plainEnd).trim();
  if (selectedText.length !== 1) {
    log('请选择单个汉字进行纠音');
    showToast('请选择单个汉字进行纠音', 'info');
    return;
  }

  const allDict = getPolyphonicDict();
  const matches = allDict.filter(e => e.char === selectedText);
  if (!matches.length) {
    log(`「${selectedText}」未找到多音字记录，可先在设置中添加`);
    showToast(`「${selectedText}」未找到多音字记录，可先先在设置中添加`, 'info');
    return;
  }

  const char = selectedText;
  openPolyPopup({
    title: `选择「${char}」的读音`,
    char,
    onSelect: (entry) => {
      const phonetic = entry.phonetic || entry.pinyin;

      // 1. 兼容获取对应的底层标注完整数据
      let annotatedText = "";
      let isManual = (ta.id === 'manualText');
      let item = null;
      let frame = null;

      if (isManual) {
        annotatedText = state.manualTextWithAnnotations || ta.value;
      } else {
        frame = Number(ta.dataset.frame);
        item = state.subtitleItems.find(s => s.startFrame === frame);
        annotatedText = item ? item.text : ta.value;
      }

      const start = getAnnotatedPos(annotatedText, plainStart);
      // 拼音标签必须紧贴选中字之后插入。不能用 getAnnotatedPos(plainEnd)：
      // 若字后紧跟 [pause:xxx]（停顿标签起始位置恰好等于 plainEnd），
      // 该映射会把停顿标签一并跳过，导致拼音被插到停顿之后（结[pause:50ms][jie 2]合），
      // 脱离汉字的拼音标签将无法被解析和高亮。选中区为连续明文，直接平移即可。
      const end = start + (plainEnd - plainStart);
      const before = annotatedText.slice(0, end);
      const after = annotatedText.slice(end);

      const nextMatch = after.match(/^\[([a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ1-4\s]+)\]/);
      let newVal = "";
      if (nextMatch) {
        newVal = before + `[${phonetic}]` + after.slice(nextMatch[0].length);
      } else {
        newVal = before + `[${phonetic}]` + after;
      }

      // 2. 存回各自的底层变量中
      if (isManual) {
        state.manualTextWithAnnotations = newVal;
      } else if (item) {
        item.text = newVal;
      }

      // 3. 将剥离标记后的干净普通汉字刷入文本框视图
      const { cleanText } = parseTextAndGenerateAnnotations(newVal);
      ta.value = cleanText;

      // 4. 完美保持用户的汉字选择选区
      ta.setSelectionRange(plainStart, plainEnd);

      // 5. 条件触发高亮层预览刷新
      if (isManual) {
        updateManualHighlighter();
      } else {
        const hl = document.querySelector(`.subtitle-preview-box[data-frame="${frame}"]`);
        if (hl) updateSubtitleHighlighter(ta, hl);
      }

      log(`已标注「${char}」读音为 ${entry.pinyin}`);
      showToast(`已标注「${char}」读音为 ${entry.pinyin}`, 'ok');
      $('polyPopup').classList.add('hidden');
    }
  });
}

function handleBatchCorrect(ta) {
  if (!ta) return;
  // 必须基于底层带标注文本（含 [pause:] 等标签），而非文本框中的干净文本，
  // 否则确认后重建的文本会丢失已有的停顿标注
  let text = '';
  if (ta.id === 'manualText') {
    text = state.manualTextWithAnnotations || ta.value;
  } else {
    const frame = Number(ta.dataset.frame);
    const item = state.subtitleItems.find(s => s.startFrame === frame);
    text = item ? item.text : ta.value;
  }
  if (!text) {
    log('请先输入文本');
    showToast('请先输入文本', 'info');
    return;
  }

  const allDict = getPolyphonicDict();
  const polySet = new Set(allDict.map(e => e.char));

  let hasPoly = false;
  for (const char of text) {
    if (polySet.has(char)) {
      hasPoly = true;
      break;
    }
  }
  if (!hasPoly) {
    log('文本中未检测到已知多音字');
    showToast('文本中未检测到已知多音字', 'info');
    return;
  }
  const container = $('batchCorrectContent');
  if (!container) return;
  container.innerHTML = '';

  const tokens = parseTextToTokens(text);
  tokens.forEach((tok) => {
    const span = document.createElement('span');
    span.textContent = tok.isPause ? tok.raw : (tok.isCorrected ? `${tok.char}[${tok.phonetic}]` : tok.char);
    if (tok.isPause) {
      span.className = 'batch-pause-tag';
    } else
      if (tok.isPoly) {
        span.className = 'batch-poly-char' + (tok.isCorrected ? ' is-corrected' : '');
        span.addEventListener('click', () => {
          openPolyPopup({
            title: `选择「${tok.char}」的读音`,
            char: tok.char,
            onSelect: (entry) => {
              const phonetic = entry.phonetic || entry.pinyin;
              tok.isCorrected = true;
              tok.phonetic = phonetic;

              span.textContent = `${tok.char}[${phonetic}]`;
              span.classList.add('is-corrected');
              $('polyPopup').classList.add('hidden');
            }
          });
        });
      }
    container.appendChild(span);
  });

  const popup = $('batchCorrectPopup');
  popup.classList.remove('hidden');

  $('batchCorrectClose').onclick = () => popup.classList.add('hidden');

  $('batchCorrectConfirm').onclick = () => {
    let resultText = '';
    tokens.forEach(tok => {
      if (tok.isPause) {
        // 停顿标签原样保留
        resultText += tok.raw;
      } else if (tok.isCorrected) {
        resultText += `${tok.char}[${tok.phonetic}]`;
      } else {
        resultText += tok.char;
      }
    });

    if (ta.id === 'manualText') {
      state.manualTextWithAnnotations = resultText;
      const { cleanText } = parseTextAndGenerateAnnotations(resultText);
      ta.value = cleanText;
      updateManualHighlighter();
    } else {
      const frame = Number(ta.dataset.frame);
      const item = state.subtitleItems.find(s => s.startFrame === frame);
      if (item) {
        item.text = resultText;
      }
      const { cleanText } = parseTextAndGenerateAnnotations(resultText);
      ta.value = cleanText;
      const hl = document.querySelector(`.subtitle-preview-box[data-frame="${frame}"]`);
      if (hl) updateSubtitleHighlighter(ta, hl);
    }

    popup.classList.add('hidden');
    log('批量多音字纠音已成功写入文本框！');
    showToast('批量多音字纠音已成功写入文本框', 'ok');
  };
}

function handleSubtitleTrackBatchCorrect() {
  if (!state.subtitleItems || !state.subtitleItems.length) {
    log('字幕列表为空，无法进行批量纠音');
    showToast('字幕列表为空，无法进行批量纠音', 'info');
    return;
  }

  // 1. 解析每行的 tokens，并检查是否有至少一个多音字
  const rowsData = state.subtitleItems.map((item, index) => {
    return {
      item,
      index,
      tokens: parseTextToTokens(item.text)
    };
  });

  let hasPoly = false;
  for (const row of rowsData) {
    if (row.tokens.some(tok => tok.isPoly)) {
      hasPoly = true;
      break;
    }
  }

  if (!hasPoly) {
    log('整轨字幕中未检测到已知多音字');
    showToast('整轨字幕中未检测到已知多音字', 'info');
    return;
  }

  const container = $('batchCorrectContent');
  if (!container) return;
  container.innerHTML = '';

  // 3. 过滤并只渲染含有已知多音字的项目行，节省空间并消除视觉疲劳
  const filteredRows = rowsData.filter(row => row.tokens.some(tok => tok.isPoly));

  filteredRows.forEach((rowData) => {
    const rowEl = document.createElement('div');
    rowEl.className = 'batch-correct-row';

    const label = document.createElement('div');
    label.className = 'batch-correct-row-label';
    label.textContent = `第 ${rowData.index + 1} 行`;
    rowEl.appendChild(label);

    const wordsContainer = document.createElement('div');
    wordsContainer.className = 'batch-correct-row-words';

    rowData.tokens.forEach((tok) => {
      const span = document.createElement('span');
      span.textContent = tok.isPause ? tok.raw : (tok.isCorrected ? `${tok.char}[${tok.phonetic}]` : tok.char);

      if (tok.isPause) {
        span.className = 'batch-pause-tag';
      } else
        if (tok.isPoly) {
          span.className = 'batch-poly-char' + (tok.isCorrected ? ' is-corrected' : '');
          span.addEventListener('click', () => {
            openPolyPopup({
              title: `选择「${tok.char}」的读音`,
              char: tok.char,
              onSelect: (entry) => {
                const phonetic = entry.phonetic || entry.pinyin;
                tok.isCorrected = true;
                tok.phonetic = phonetic;

                span.textContent = `${tok.char}[${phonetic}]`;
                span.classList.add('is-corrected');
                $('polyPopup').classList.add('hidden');
              }
            });
          });
        }
      wordsContainer.appendChild(span);
    });

    rowEl.appendChild(wordsContainer);
    container.appendChild(rowEl);
  });

  const popup = $('batchCorrectPopup');
  popup.classList.remove('hidden');

  $('batchCorrectClose').onclick = () => popup.classList.add('hidden');

  $('batchCorrectConfirm').onclick = () => {
    // 4. 用户点击确定，将修改后带标注的文本精确回写到各行对应的底层数据中，并同步视图与预览高亮
    rowsData.forEach((rowData) => {
      let resultText = '';
      rowData.tokens.forEach((tok) => {
        if (tok.isPause) {
          // 停顿标签原样保留
          resultText += tok.raw;
        } else if (tok.isCorrected) {
          resultText += `${tok.char}[${tok.phonetic}]`;
        } else {
          resultText += tok.char;
        }
      });

      // 回写底层数据
      rowData.item.text = resultText;

      // 刷新对应行的文本框内容
      const frame = rowData.item.startFrame;
      const ta = document.querySelector(`.subtitle-text-input[data-frame="${frame}"]`);
      if (ta) {
        const { cleanText } = parseTextAndGenerateAnnotations(resultText);
        ta.value = cleanText;

        // 刷新对应行的高亮预览层
        const hl = document.querySelector(`.subtitle-preview-box[data-frame="${frame}"]`);
        if (hl) {
          updateSubtitleHighlighter(ta, hl);
        }
      }
    });

    popup.classList.add('hidden');
    log('整轨批量多音字纠音已成功写入各字幕行！');
    showToast('整轨批量纠音已成功写入各字幕行', 'ok');
  };
}

function handleInsertPause(ta) {
  if (!ta) return;
  const plainPos = ta.selectionStart;
  openPausePopup((duration) => {
    // duration 为选项原值（'none'/'50ms'/'1s'...），原样写入标签，
    // 由 parseTextAndGenerateAnnotations / azure-tts 统一解析

    // 1. 获取对应的底层带标记完整文本
    let annotatedText = "";
    let isManual = (ta.id === 'manualText');
    let item = null;
    let frame = null;

    if (isManual) {
      annotatedText = state.manualTextWithAnnotations || ta.value;
    } else {
      frame = Number(ta.dataset.frame);
      item = state.subtitleItems.find(s => s.startFrame === frame);
      annotatedText = item ? item.text : ta.value;
    }

    const pos = getAnnotatedPos(annotatedText, plainPos);
    const before = annotatedText.slice(0, pos);
    const after = annotatedText.slice(pos);
    const newVal = before + `[pause:${duration}]` + after;

    // 2. 存回对应位置
    if (isManual) {
      state.manualTextWithAnnotations = newVal;
    } else if (item) {
      item.text = newVal;
    }

    // 3. 将剥离标记后的干净文本填入文本框
    const { cleanText } = parseTextAndGenerateAnnotations(newVal);
    ta.value = cleanText;
    ta.setSelectionRange(plainPos, plainPos);

    // 4. 条件触发预览刷新
    if (isManual) {
      updateManualHighlighter();
    } else {
      const hl = document.querySelector(`.subtitle-preview-box[data-frame="${frame}"]`);
      if (hl) updateSubtitleHighlighter(ta, hl);
    }

    log(`已在位置 ${plainPos} 插入停顿标记：[pause:${duration}]`);
    showToast(`已设定${PAUSE_LABELS[duration] || duration}`, 'ok');
  });
}

// ─── 手动配音操作映射 ───

function handleManualSingleCorrect() {
  handleSingleCorrect($('manualText'));
}

function handleManualBatchCorrect() {
  handleBatchCorrect($('manualText'));
}

function handleManualInsertPause() {
  handleInsertPause($('manualText'));
}

// ─── 自动配音操作映射 ───

function handleSubtitleSingleCorrect() {
  if (activeSubtitleFrame === null || activeSubtitleFrame === undefined) {
    log('请先在字幕列表中点击选择要纠音的字幕行');
    showToast('请先在字幕列表中点击选择要纠音的字幕行', 'info');
    return;
  }
  const ta = document.querySelector(`.subtitle-text-input[data-frame="${activeSubtitleFrame}"]`);
  if (ta) {
    handleSingleCorrect(ta);
  }
}

function handleSubtitleBatchCorrect() {
  if (activeSubtitleFrame === null || activeSubtitleFrame === undefined) {
    handleSubtitleTrackBatchCorrect();
    return;
  }
  const ta = document.querySelector(`.subtitle-text-input[data-frame="${activeSubtitleFrame}"]`);
  if (ta) {
    handleBatchCorrect(ta);
  }
}

function handleSubtitleInsertPause() {
  if (activeSubtitleFrame === null || activeSubtitleFrame === undefined) {
    log('请先在字幕列表中点击选择要插入停顿的字幕行');
    showToast('请先在字幕列表中点击选择要插入停顿的字幕行', 'info');
    return;
  }
  const ta = document.querySelector(`.subtitle-text-input[data-frame="${activeSubtitleFrame}"]`);
  if (ta) {
    handleInsertPause(ta);
  }
}

// ─── Style / Role Tags ───

function stylesForVoice(shortName) {
  const voice = state.voices.find(v => v.shortName === shortName);
  return { styles: voice?.styles || [], roles: voice?.roles || [] };
}

function populateStyleTags(prefix, styles) {
  const container = $(`${prefix}StyleTags`);
  if (!container) return;
  container.innerHTML = '';
  const defaultTag = tag('默认', '', true);
  defaultTag.addEventListener('click', () => {
    container.querySelectorAll('.tag').forEach(t => t.classList.remove('active'));
    defaultTag.classList.add('active');
    onStyleChange(prefix, '');
  });
  container.appendChild(defaultTag);

  for (const style of styles) {
    const t = tag(styleCn(style), style);
    t.addEventListener('click', () => {
      container.querySelectorAll('.tag').forEach(item => item.classList.remove('active'));
      t.classList.add('active');
      onStyleChange(prefix, style);
    });
    container.appendChild(t);
  }

  // 默认选中“默认”风格，隐藏风格程度调节区
  onStyleChange(prefix, '');
}

function populateRoleTags(prefix, roles) {
  const container = $(`${prefix}RoleTags`);
  if (!container) return;
  container.innerHTML = '';
  const defaultTag = tag('默认', '', true);
  defaultTag.addEventListener('click', () => {
    container.querySelectorAll('.tag').forEach(t => t.classList.remove('active'));
    defaultTag.classList.add('active');
  });
  container.appendChild(defaultTag);
  for (const role of roles) {
    const t = tag(role, role);
    t.addEventListener('click', () => {
      container.querySelectorAll('.tag').forEach(item => item.classList.remove('active'));
      t.classList.add('active');
    });
    container.appendChild(t);
  }

  const area = $(`${prefix}RoleArea`);
  if (area) area.classList.toggle('hidden', !roles || !roles.length);
}

function onStyleChange(prefix, style) {
  const sdArea = $(`${prefix}StyledegreeArea`);
  if (sdArea) sdArea.classList.toggle('hidden', !style);
}

function getChannelVoiceList() {
  const isLocal = isLocalChannelActive();
  if (isLocal) {
    const rawVoices = state.settings?.localTts?.voices || [];
    return rawVoices.map(v => {
      const avatarType = v.avatarType || (v.gender === 'Male' ? 'man' : 'woman');
      const avatarCfg = AVATAR_CONFIG[avatarType] || AVATAR_CONFIG.woman;
      const gender = v.gender || avatarCfg.gender;
      const emotion = v.emotion || '通用';
      const promptLang = v.promptLang || 'zh';
      return {
        shortName: v.id,
        displayName: v.name || v.id,
        localName: v.name || v.id,
        locale: promptLang,
        gender: gender,
        avatarType: avatarType,
        avatar: v.avatar || avatarCfg.img,
        emotion: emotion,
        promptLang: promptLang,
        refAudioPath: v.refAudioPath,
        model: v.modelName || '本地',
        modelName: v.modelName || '',
        modelVersion: v.modelVersion || '',
        styles: emotion && emotion !== '通用' ? [emotion] : [],
        roles: [],
        wordsPerMinute: null,
        voiceType: 'LocalTTS',
        channel: 'local'
      };
    });
  }
  return state.voices || [];
}

// ─── Populate Voices ───

function populateVoices() {
  const voices = getChannelVoiceList();
  const favorites = state.settings?.favoriteVoices || [];
  const defaultVoice = isLocalChannelActive()
    ? (state.settings?.localTts?.lastVoice || voices[0]?.shortName || '')
    : (state.settings?.defaultVoice || 'zh-CN-XiaoxiaoNeural');

  function makeOptions(prefix) {
    return {
      mode: 'compact',
      selected: isLocalChannelActive()
        ? (state.settings?.localTts?.lastVoice || defaultVoice)
        : (state.settings?.[prefix === 'defaultVoice' ? 'defaultVoice' : `${prefix}Voice`] || defaultVoice),
      voices,
      favorites,
      onSelect: (shortName) => {
        if (isLocalChannelActive()) {
          state.settings = state.settings || {};
          state.settings.localTts = state.settings.localTts || {};
          state.settings.localTts.lastVoice = shortName;
        }
        if (prefix !== 'defaultVoice') {
          const info = stylesForVoice(shortName);
          populateStyleTags(prefix, info.styles);
          populateRoleTags(prefix, info.roles);
        }
        if (prefix === 'defaultVoice') updateSaveButton();
      },
      onPreview: (shortName, btn) => playPreview(shortName, btn),
      onToggleFavorite: (shortName) => toggleFavorite(shortName),
      onRefresh: async () => {
        if (isLocalChannelActive()) {
          renderLocalVoicesList();
          populateVoices();
        } else {
          await refreshVoices();
        }
      }
    };
  }

  if (!voicePickers.subtitle) {
    voicePickers.subtitle = createVoicePicker($('subtitleVoiceContainer'), makeOptions('subtitle'));
  } else {
    voicePickers.subtitle.update(voices, favorites);
  }

  if (!voicePickers.manual) {
    voicePickers.manual = createVoicePicker($('manualVoiceContainer'), makeOptions('manual'));
  } else {
    voicePickers.manual.update(voices, favorites);
  }

  applyChannelCapabilityUI(isLocalChannelActive());

  // 确保当 voices 真正加载更新完毕后，根据下拉框当前选中的预设（或默认预设）重新绘制风格与参数
  // 仅在首次初始化且非本地通道时应用预设，避免后续 refreshState（如生成完成后）误重置用户手动调整的音色
  if (!state.initialized && !isLocalChannelActive()) {
    const channelPresets = getChannelPresets();
    for (const prefix of ['subtitle', 'manual']) {
      const sel = $(`${prefix}PresetSelect`);
      const targetPreset = channelPresets.find(p => p.id === state.defaultPresetId) || channelPresets[0];
      if (targetPreset) {
        applyPresetToPanel(prefix, targetPreset.id);
        if (sel) sel.value = targetPreset.id;
      }
    }
  }
}

function cssAttrEscape(value) {
  return String(value).replace(/["\\]/g, '\\$&');
}

function playPreview(shortName, triggerBtn = null) {
  const audio = $('previewAudio');
  const esc = cssAttrEscape(shortName);
  // 获取当前所有对应的试听按钮（包括：字幕面板选择器、手动面板选择器、设置页本地音色库）
  const btns = Array.from(document.querySelectorAll(
    `.vp-card[data-short-name="${esc}"] .vp-card-preview-btn,` +
    `.vp-card-preview-btn[data-short-name="${esc}"]`
  ));
  if (triggerBtn && !btns.includes(triggerBtn)) {
    btns.push(triggerBtn);
  }

  // 同一音色正在合成中 → 忽略重复点击，避免重复合成
  if (btns.some(b => b.classList.contains('loading'))) return;

  // 同一音色正在播放 → 视为“重新试听”：从头重播已有缓存音频，不再触发合成
  if (btns.some(b => b.classList.contains('playing')) && audio && audio.src && !audio.paused) {
    audio.currentTime = 0;
    audio.play().catch(() => { });
    return;
  }

  // 1. 停止当前正在播放的音频并重置所有试听按钮状态
  stopRefAudioPreview();
  audio.pause();
  document.querySelectorAll('.vp-card-preview-btn').forEach((b) => {
    b.classList.remove('loading', 'playing');
  });

  btns.forEach(b => b.classList.add('loading'));

  // 记录本次试听标识，防止快速连续点击时旧请求覆盖新状态
  const previewToken = shortName + '|' + Date.now();
  btns.forEach(b => { b.dataset.previewToken = previewToken; });

  // 用双重 rAF 确保浏览器先完成 loading 状态的绘制，再发起 IPC 调用。
  // 否则缓存命中时 IPC 在同一帧内返回，loading class 还没来得及绘制就被移除，
  // 用户看不到任何转圈动画。
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      // 如果用户在 rAF 期间又点了别的试听按钮，放弃本次请求
      if (btns.some(b => b.dataset.previewToken !== previewToken)) return;

      window.momoVoiceSub.previewVoice(shortName)
        .then((dataUri) => {
          // 检查此时按钮是否依然属于当前试听
          if (btns.some(b => b.dataset.previewToken !== previewToken || !b.classList.contains('loading'))) return;

          audio.src = dataUri;
          audio.onplaying = () => {
            btns.forEach(b => {
              if (b.dataset.previewToken === previewToken && b.classList.contains('loading')) {
                b.classList.remove('loading');
                b.classList.add('playing');
              }
            });
          };
          audio.onended = () => {
            btns.forEach(b => b.classList.remove('loading', 'playing'));
          };
          audio.play().catch(() => {
            btns.forEach(b => b.classList.remove('loading', 'playing'));
          });
        })
        .catch((error) => {
          btns.forEach(b => {
            if (b.dataset.previewToken === previewToken) {
              b.classList.remove('loading', 'playing');
            }
          });
          if (handleCloudAuthError(error)) {
            showToast('试听失败：请先登录云端账号', 'error');
          } else {
            log(`试听失败: ${friendlyErrorMessage(error)}`);
            showToast(`试听失败: ${friendlyErrorMessage(error)}`, 'error');
          }
        });
    });
  });
}

// ─── Voice Settings ───

function voiceSettings(prefix) {
  const picker = voicePickers[prefix];
  const voice = picker ? picker.getSelected() : '';
  const styleContainer = $(`${prefix}StyleTags`);
  const roleContainer = $(`${prefix}RoleTags`);
  const style = styleContainer ? (styleContainer.querySelector('.active')?.dataset?.value || '') : '';
  const role = roleContainer ? (roleContainer.querySelector('.active')?.dataset?.value || '') : '';

  return {
    voice,
    style,
    styledegree: `${$(`${prefix}Styledegree`)?.value || '100'}%`,
    role,
    rate: `${$(`${prefix}Rate`)?.value || '0'}%`,
    pitch: `${$(`${prefix}Pitch`)?.value || '0'}%`,
    volume: `${$(`${prefix}Volume`)?.value || '100'}%`,
    annotations: prefix === 'manual' ? (state.manualAnnotations || []) : undefined,
    polyphonicDict: getPolyphonicDict(),
    enablePolyphonic: prefix === 'subtitle' ? $('subtitlePolyToggle').checked : $('manualPolyToggle').checked
  };
}

// ─── Generate Subtitles ───

async function generateSubtitles() {
  if (!state.selectedSubtitleTrack) {
    setResult('subtitleResult', '请选择字幕轨。', 'error');
    return;
  }

  setBusy(true);
  setResult('subtitleResult', '正在生成字幕配音...');

  try {
    // 按禁用状态 + 连读标记把字幕切分为若干「配音单元」：
    // 一个连读组 → 一次 TTS 合成 → 一个音频片段（语气连贯）
    const groups = buildSubtitleLinkGroups();
    const disabledCount = state.subtitleItems.filter(item => state.disabledFrames.has(item.startFrame)).length;

    if (groups.length === 0) {
      setResult('subtitleResult', '所有字幕已被禁用，请至少启用一条字幕后再生成配音。', 'error');
      setBusy(false);
      return;
    }

    const subtitleItems = groups.map(group => {
      if (group.items.length === 1) {
        const { cleanText, annotations } = parseTextAndGenerateAnnotations(group.items[0].text);
        return { ...group.items[0], text: cleanText, annotations };
      }
      // 连读组：合并为一段完整句子，首条起点为插入点，末条终点为可用时长上限
      const { cleanText, annotations } = mergeLinkedGroupTexts(group.items.map(i => i.text));
      return {
        ...group.items[0],
        text: cleanText,
        annotations,
        startFrame: group.startFrame,
        endFrame: group.endFrame,
        durationFrames: Math.max(1, group.endFrame - group.startFrame),
        linkedCount: group.items.length
      };
    });
    const linkedGroupCount = subtitleItems.filter(item => item.linkedCount > 1).length;

    const payload = {
      audioTrackIndex: state.selectedAudioTrack,
      overwriteMode: state.selectedOverwrite,
      voiceSettings: voiceSettings('subtitle'),
      subtitleItems
    };
    // SRT 模式不传 subtitleTrackIndex（后端只用 subtitleItems）；字幕轨模式传索引
    if (state.selectedSubtitleTrack !== 'srt') {
      payload.subtitleTrackIndex = Number(state.selectedSubtitleTrack);
    }
    const result = await window.momoVoiceSub.generateFromSubtitles(payload);

    setResult('subtitleResult', `完成：共 ${result.total} 段，插入 ${result.inserted} 段，跳过 ${result.skipped} 段${linkedGroupCount > 0 ? `，其中 ${linkedGroupCount} 段为连读合并` : ''}${disabledCount > 0 ? `，忽略已禁用 ${disabledCount} 条` : ''}。目标音频轨：${result.audioTrackIndex}`, 'ok');
    await refreshState();
  } catch (error) {
    if (handleCloudAuthError(error)) {
      setResult('subtitleResult', '云端登录已过期，请重新登录后重试。', 'error');
    } else {
      setResult('subtitleResult', friendlyErrorMessage(error), 'error');
    }
  } finally {
    setBusy(false);
  }
}

// ─── Insert Manual ───

async function insertManual() {
  const rawText = (state.manualTextWithAnnotations || $('manualText').value).trim();
  if (!rawText) {
    setResult('manualResult', '请输入要生成配音的文字。', 'error');
    return;
  }

  setBusy(true);
  setResult('manualResult', '正在生成并插入...');

  try {
    const { cleanText, annotations } = parseTextAndGenerateAnnotations(rawText);
    const settings = voiceSettings('manual');
    settings.annotations = annotations;

    const result = await window.momoVoiceSub.insertManual({
      text: cleanText,
      audioTrackIndex: state.selectedManualAudioTrack,
      voiceSettings: settings,
      overwriteMode: state.selectedManualOverwrite
    });

    setResult('manualResult', `已插入到 ${result.currentTimecode}（帧 ${result.recordFrame}），目标音频轨：${result.audioTrackIndex}`, 'ok');
    await refreshState();
  } catch (error) {
    if (handleCloudAuthError(error)) {
      setResult('manualResult', '云端登录已过期，请重新登录后重试。', 'error');
    } else {
      setResult('manualResult', friendlyErrorMessage(error), 'error');
    }
  } finally {
    setBusy(false);
  }
}

// ─── Parameters & Voice Presets Management ───
function getChannelPresets() {
  const all = state.presets || [];
  return all.filter(p => !p.channel || p.channel === 'azure' || p.channel === 'cloud');
}

function renderPresetsGrid() {
  const grid = $('presetsGrid');
  if (!grid) return;

  const channelPresets = getChannelPresets();
  const isLocal = isLocalChannelActive();

  if (channelPresets.length === 0) {
    grid.innerHTML = `
      <div class="table-placeholder" style="grid-column: 1 / -1; padding: 24px; text-align: center; color: var(--muted); font-size: 12px;">
        当前通道（${isLocal ? '本地部署' : '自填 Key / 云端'}）暂无预设，可在配音面板调整参数后点击「💾 保存」创建
      </div>
    `;
    return;
  }

  let html = '';
  channelPresets.forEach(preset => {
    const isDefault = preset.id === state.defaultPresetId;
    const currentVoice = voicePickers.subtitle ? voicePickers.subtitle.getSelected() : '';
    const isActive = preset.voice === currentVoice;
    const isSystemDefault = preset.id === 'preset-default';
    const voiceCleaned = cleanVoiceName(preset.voice.split('-').pop() || preset.voice);
    const styleLabel = preset.style ? styleCn(preset.style) : '默认';

    let metaHtml = `<span class="preset-tag">${voiceCleaned}</span>`;
    if (!isLocal) {
      metaHtml += `<span class="preset-tag">${styleLabel}</span>`;
    }

    if (preset.rate && preset.rate !== '0%') {
      metaHtml += `<span class="preset-tag">语速 ${preset.rate}</span>`;
    }
    if (!isLocal && preset.pitch && preset.pitch !== '0%') {
      metaHtml += `<span class="preset-tag">音调 ${preset.pitch}</span>`;
    }
    if (!isLocal && preset.volume && preset.volume !== '100%') {
      metaHtml += `<span class="preset-tag">音量 ${preset.volume}</span>`;
    }

    // 默认预设不可改名，渲染为 span 文本
    const titleHtml = isSystemDefault
      ? `<span class="preset-card-name-label">内置预设</span>`
      : `<input type="text" class="preset-card-name" value="${preset.name}" data-id="${preset.id}" placeholder="预设名称" spellcheck="false">`;

    // 默认预设不可删除，直接不渲染删除按钮
    const deleteHtml = isSystemDefault
      ? ''
      : `<div class="preset-card-delete" title="删除预设" data-id="${preset.id}">×</div>`;

    html += `
      <div class="preset-card ${isActive ? 'is-active' : ''} ${isDefault ? 'is-default-preset' : ''}" data-id="${preset.id}">
        <div class="preset-card-header">
          ${titleHtml}
          <span class="preset-card-star" title="${isDefault ? '当前已是默认预设' : '设为默认预设'}" data-id="${preset.id}">★</span>
        </div>
        <div class="preset-card-meta">${metaHtml}</div>
        ${deleteHtml}
      </div>
    `;
  });

  grid.innerHTML = html;

  // 绑定事件
  grid.querySelectorAll('.preset-card-name').forEach(inp => {
    inp.addEventListener('click', (e) => e.stopPropagation());
    inp.addEventListener('input', () => {
      const id = inp.dataset.id;
      const preset = state.presets.find(p => p.id === id);
      if (preset) {
        preset.name = inp.value.trim();
      }
    });
    inp.addEventListener('change', () => {
      const id = inp.dataset.id;
      const preset = state.presets.find(p => p.id === id);
      if (preset) {
        preset.name = inp.value.trim();
        savePresetsAutomatically();
      }
    });
  });

  grid.querySelectorAll('.preset-card').forEach(card => {
    card.addEventListener('click', (e) => {
      // 点击名称输入框、删除按钮、星星时不触发卡片点击
      const tgt = e.target;
      if (tgt && tgt.closest && (tgt.closest('.preset-card-name') || tgt.closest('.preset-card-delete') || tgt.closest('.preset-card-star'))) return;
      const id = card.dataset.id;
      if (!id) return;
      const preset = state.presets.find(p => p.id === id);
      if (!preset || !preset.voice) return;
      // 将自动配音与手动配音的当前音色切换为该预设的音色（不修改默认预设）
      for (const prefix of ['subtitle', 'manual']) {
        const picker = voicePickers[prefix];
        if (picker) picker.setSelected(preset.voice);
        const info = stylesForVoice(preset.voice);
        populateStyleTags(prefix, info.styles);
        populateRoleTags(prefix, info.roles);
      }
      renderPresetsGrid();
      showToast(`已切换音色为「${cleanVoiceName(preset.voice)}」`, 'info');
    });
  });

  grid.querySelectorAll('.preset-card-star').forEach(star => {
    star.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = star.dataset.id;
      if (id) {
        state.defaultPresetId = id;
        renderPresetsGrid();
        savePresetsAutomatically();
      }
    });
  });

  grid.querySelectorAll('.preset-card-delete').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      if (id) {
        const confirmed = await showConfirmPopup('确定要删除这个配音预设吗？');
        if (!confirmed) return;
        state.presets = state.presets.filter(p => p.id !== id);
        if (state.defaultPresetId === id) {
          const remaining = getChannelPresets();
          state.defaultPresetId = remaining[0] ? remaining[0].id : '';
        }
        renderPresetsGrid();
        savePresetsAutomatically();
      }
    });
  });
}

async function savePresetsAutomatically() {
  try {
    const settings = {
      ...state.settings,
      presets: state.presets,
      defaultPresetId: state.defaultPresetId,
      defaultVoice: state.defaultPresetId ? (state.presets.find(p => p.id === state.defaultPresetId)?.voice || 'zh-CN-XiaoxiaoNeural') : 'zh-CN-XiaoxiaoNeural'
    };
    state.settings = await window.momoVoiceSub.saveSettings(settings);
    updatePresetDropdowns();
    state.settingsBaseline = settingsSnapshotFromForm();
    updateSaveButton();
    log('预设已自动保存');
  } catch (error) {
    log('预设自动保存失败: ' + error.message);
    showToast('预设自动保存失败', 'error');
  }
}

function updatePresetDropdowns() {
  const channelPresets = getChannelPresets();
  for (const prefix of ['subtitle', 'manual']) {
    const select = $(`${prefix}PresetSelect`);
    if (!select) continue;

    const currentVal = select.value;

    let html = '';
    if (channelPresets.length === 0) {
      html = '<option value="">-- 当前通道暂无预设 --</option>';
    } else {
      channelPresets.forEach(p => {
        const isDefault = p.id === state.defaultPresetId;
        html += `<option value="${p.id}">${p.name}${isDefault ? ' (默认)' : ''}</option>`;
      });
    }
    select.innerHTML = html;

    if (currentVal && channelPresets.some(p => p.id === currentVal)) {
      select.value = currentVal;
    } else if (channelPresets.length > 0) {
      const matched = channelPresets.find(p => p.id === state.defaultPresetId) || channelPresets[0];
      select.value = matched.id;
    } else {
      select.value = '';
    }
  }
}

function applyPresetToPanel(prefix, presetId, options = {}) {
  if (!presetId) return;
  const preset = state.presets.find(p => p.id === presetId);
  if (!preset) return;

  const picker = voicePickers[prefix];
  const channelVoices = getChannelVoiceList();
  const matchedVoice = channelVoices.find(v => v.shortName === preset.voice);
  if (!matchedVoice && picker) {
    if (options.userAction) {
      showToast(`预设「${preset.name}」绑定的音色在当前通道中未找到，已应用语速等参数，音色请重新选择`, 'info');
    }
  } else if (picker) {
    picker.setSelected(preset.voice);
  }

  const info = stylesForVoice(preset.voice);
  populateStyleTags(prefix, info.styles);
  populateRoleTags(prefix, info.roles);

  const styleBtn = document.querySelector(`#${prefix}StyleTags .tag[data-value="${preset.style || ''}"]`);
  if (styleBtn) {
    document.querySelectorAll(`#${prefix}StyleTags .tag`).forEach(b => b.classList.remove('active'));
    styleBtn.classList.add('active');
    onStyleChange(prefix, preset.style);
  } else {
    // preset 保存的风格在当前音色中不存在，回退选中“默认”
    const defaultStyleBtn = document.querySelector(`#${prefix}StyleTags .tag[data-value=""]`);
    document.querySelectorAll(`#${prefix}StyleTags .tag`).forEach(b => b.classList.remove('active'));
    if (defaultStyleBtn) defaultStyleBtn.classList.add('active');
    onStyleChange(prefix, '');
  }

  const roleBtn = document.querySelector(`#${prefix}RoleTags .tag[data-value="${preset.role || ''}"]`);
  if (roleBtn) {
    document.querySelectorAll(`#${prefix}RoleTags .tag`).forEach(b => b.classList.remove('active'));
    roleBtn.classList.add('active');
  } else {
    // preset 保存的角色在当前音色中不存在，回退选中“默认”
    const defaultRoleBtn = document.querySelector(`#${prefix}RoleTags .tag[data-value=""]`);
    document.querySelectorAll(`#${prefix}RoleTags .tag`).forEach(b => b.classList.remove('active'));
    if (defaultRoleBtn) defaultRoleBtn.classList.add('active');
  }

  const rate = $(`${prefix}Rate`);
  const pitch = $(`${prefix}Pitch`);
  const vol = $(`${prefix}Volume`);
  const sd = $(`${prefix}Styledegree`);

  if (rate) rate.value = Number.parseInt(preset.rate || '0', 10) || 0;
  if (pitch) pitch.value = Number.parseInt(preset.pitch || '0', 10) || 0;
  if (vol) vol.value = Number.parseInt(preset.volume || '100', 10) || 100;
  if (sd) sd.value = Number.parseInt(preset.styleDegree || '100', 10) || 100;

  updateRangeLabels();
}

async function savePresetFromPanel(prefix) {
  if (isLocalChannelActive()) return;
  const currentChannel = 'azure';
  const channelPresets = getChannelPresets();
  const presetName = `新预设 ${channelPresets.length + 1}`;

  const selectedVoice = voicePickers[prefix] ? voicePickers[prefix].getSelected() : (isLocal ? '' : 'zh-CN-XiaoxiaoNeural');
  const activeStyle = document.querySelector(`#${prefix}StyleTags .tag.active`);
  const activeRole = document.querySelector(`#${prefix}RoleTags .tag.active`);

  const newPreset = {
    id: 'preset-' + Date.now(),
    name: presetName,
    channel: currentChannel,
    voice: selectedVoice,
    style: activeStyle ? activeStyle.dataset.value : '',
    role: activeRole ? activeRole.dataset.value : '',
    styleDegree: `${$(`${prefix}Styledegree`)?.value || '100'}%`,
    volume: `${$(`${prefix}Volume`)?.value || '100'}%`,
    rate: `${$(`${prefix}Rate`)?.value || '0'}%`,
    pitch: `${$(`${prefix}Pitch`)?.value || '0'}%`
  };

  state.presets.push(newPreset);
  state.defaultPresetId = newPreset.id;

  state.settings.presets = state.presets;
  state.settings.defaultPresetId = state.defaultPresetId;
  state.settings.defaultVoice = newPreset.voice;

  setBusy(true);
  try {
    state.settings = await window.momoVoiceSub.saveSettings(state.settings);
    renderPresetsGrid();
    updatePresetDropdowns();
    $(`${prefix}PresetSelect`).value = newPreset.id;
    // 直接赋 select.value 不会触发 change；显式应用，保证面板状态与选择器一致。
    applyPresetToPanel(prefix, newPreset.id);
    showToast(`已存为"${presetName}"，可去设置页重命名。`, 'ok');
  } catch (error) {
    setResult(`${prefix}Result`, friendlyErrorMessage(error), 'error');
  } finally {
    setBusy(false);
  }
}

// ─── Settings ───

function toggleHidden(el, isHidden) {
  if (!el) return;
  el.classList.toggle('hidden', Boolean(isHidden));
}

function getEffectiveChannel() {
  const explicit = state.settings?.activeChannel;
  if (explicit === 'local' || explicit === 'cloud' || explicit === 'azure') return explicit;
  if (state.settings?.hasAzureKey) return 'azure';
  if (state.cloudState?.isLoggedIn) return 'cloud';
  if (state.settings?.localTts?.baseUrl && Array.isArray(state.settings?.localTts?.voices) && state.settings.localTts.voices.length > 0) {
    return 'local';
  }
  return 'azure';
}

function isLocalChannelActive() {
  return getEffectiveChannel() === 'local';
}

function updateChannelEnableButtons() {
  const effective = getEffectiveChannel();
  document.querySelectorAll('.channel-enable-btn').forEach((btn) => {
    const channel = btn.dataset.enableChannel;
    const isActive = channel === effective;
    btn.classList.toggle('active', isActive);
    btn.textContent = isActive ? '✓ 使用中' : '启用此通道';
  });
}

function applyChannelCapabilityUI(isLocal) {
  for (const prefix of ['subtitle', 'manual']) {
    toggleHidden($(`${prefix}PresetBar`), isLocal);
    toggleHidden($(`${prefix}PolyToggleRow`), isLocal);
    toggleHidden($(`${prefix}StyleArea`), isLocal);
    toggleHidden($(`${prefix}PitchArea`), isLocal);
    toggleHidden($(`${prefix}VolumeArea`), isLocal);
    toggleHidden($(`${prefix}InsertPause`), isLocal);
    toggleHidden($(`${prefix}SingleCorrect`), isLocal);
    toggleHidden($(`${prefix}BatchCorrect`), isLocal);
  }
  toggleHidden($('polyDictCard'), isLocal);
  toggleHidden($('presetsCard'), isLocal);
  if (!isLocal) {
    renderPresetsGrid();
    updatePresetDropdowns();
  }
}

function getLocalTextLang() {
  return $('localTextLang')?.value || 'auto';
}

/**
 * 本地通道是否已具备可用配置。
 * 地址由端口推导，只要目录填了就行。
 */
function isLocalConfigured() {
  return Boolean($('localRootDir')?.value.trim());
}

function renderLocalVoicesList() {
  const container = $('localVoicesList');
  if (!container) return;
  const voices = state.settings?.localTts?.voices || [];
  if (!voices.length) {
    container.innerHTML = '<div class="table-placeholder">暂未配置音色。点击「+ 新增音色」，选择已训练的模型并指定参考音频即可。</div>';
    return;
  }

  container.innerHTML = voices.map(v => {
    const avatarType = v.avatarType || (v.gender === 'Male' ? 'man' : 'woman');
    const avatarCfg = AVATAR_CONFIG[avatarType] || AVATAR_CONFIG.woman;
    const avatarImg = v.avatar || avatarCfg.img;
    const model = v.sovitsWeightsPath || v.gptWeightsPath
      ? `${v.sovitsWeightsPath || '—'} / ${v.gptWeightsPath || '—'}`
      : '未指定模型';
    const meta = v.refAudioPath ? `${model}｜参考：${v.refAudioPath.split(/[\\/]/).pop()}` : model;
    const langLabel = PROMPT_LANG_MAP[v.promptLang] || (v.promptLang ? v.promptLang.toUpperCase() : '中文');
    return `
      <div class="local-voice-item" data-voice-id="${escHtml(v.id)}">
        <img class="local-voice-avatar" src="${escHtml(avatarImg)}" alt="" title="${escHtml(avatarCfg.label)}">
        <div class="local-voice-info">
          <div class="local-voice-title-wrap">
            <span class="local-voice-name" title="${escHtml(v.name || v.id)}">${escHtml(v.name || v.id)}</span>
            <span class="local-voice-tag" title="参考音频语种：${escHtml(langLabel)}">${escHtml(langLabel)}</span>
            <span class="local-voice-tag" title="${escHtml(avatarCfg.label)}">${escHtml(avatarCfg.label)}</span>
            ${v.emotion && v.emotion !== '通用' ? `<span class="local-voice-tag local-voice-emotion-tag" title="情绪风格：${escHtml(v.emotion)}">${escHtml(v.emotion)}</span>` : ''}
          </div>
          <span class="local-voice-meta" title="${escHtml(meta)}">(${escHtml(meta)})</span>
        </div>
        <div class="local-voice-actions">
          <button class="vp-card-preview-btn local-preview-btn" data-short-name="${escHtml(v.id)}" data-voice-id="${escHtml(v.id)}" title="试听 ${escHtml(v.name || v.id)}"></button>
          <button class="btn btn-xs btn-ghost local-rename-btn" data-voice-id="${escHtml(v.id)}" title="编辑">✏️</button>
          <button class="btn btn-xs btn-ghost local-export-btn" data-voice-id="${escHtml(v.id)}" title="导出">⬆</button>
          <button class="btn btn-xs btn-ghost text-danger local-del-btn" data-voice-id="${escHtml(v.id)}" title="删除">🗑️</button>
        </div>
      </div>
    `;
  }).join('');

  // 绑定列表内操作事件
  container.querySelectorAll('.local-preview-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const voiceId = btn.dataset.voiceId;
      playPreview(voiceId, e.currentTarget);
    });
  });

  container.querySelectorAll('.local-rename-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const voiceId = btn.dataset.voiceId;
      const target = (state.settings?.localTts?.voices || []).find(v => v.id === voiceId);
      if (target) await openVoiceEditor(target);
    });
  });

  container.querySelectorAll('.local-export-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const voiceId = btn.dataset.voiceId;
      const target = (state.settings?.localTts?.voices || []).find(v => v.id === voiceId);
      if (target) await exportLocalVoices([target], 'single');
    });
  });

  container.querySelectorAll('.local-del-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const voiceId = btn.dataset.voiceId;
      const target = (state.settings?.localTts?.voices || []).find(v => v.id === voiceId);
      if (!target) return;
      if (!confirm(`确定删除本地音色「${target.name || target.id}」吗？`)) return;
      state.settings.localTts.voices = state.settings.localTts.voices.filter(v => v.id !== voiceId);
      await saveSettings();
      renderLocalVoicesList();
      populateVoices();
      showToast('已删除音色', 'ok');
    });
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   本地音色导入导出（与 PR 版互通，参考音频以 base64 内嵌 JSON）
   ═══════════════════════════════════════════════════════════════════════ */

async function exportLocalVoices(voices, scope) {
  const list = (voices || []).filter(v => v && v.refAudioPath);
  if (!list.length) {
    showToast('当前没有可导出的本地音色', 'error');
    return;
  }
  const rootDir = $('localRootDir')?.value.trim() || state.settings?.localTts?.engine?.rootDir || '';
  showToast(`正在打包导出 ${list.length} 个音色（含模型权重与参考音频）...`, 'ok');
  try {
    const res = await window.momoVoiceSub.exportLocalVoices({ voices: list, scope, rootDir });
    if (!res || res.canceled) return;
    if (!res.ok) {
      showToast(res.error || '导出失败', 'error');
      return;
    }
    const weightNote = typeof res.packedWeightsCount === 'number'
      ? `，内嵌 ${res.packedWeightsCount} 个模型权重文件`
      : '';
    const warnParts = [];
    if (res.missingAudio) warnParts.push(`${res.missingAudio} 个参考音频未找到`);
    if (res.missingWeights) warnParts.push(`${res.missingWeights} 个模型权重未找到`);
    showToast(
      `已导出 ${res.count} 个音色（含参考音频${weightNote}）` +
      (warnParts.length ? `；注意：${warnParts.join('、')}` : ''),
      warnParts.length ? 'info' : 'ok'
    );
  } catch (error) {
    showToast('导出失败：' + cleanErrorMessage(error), 'error');
  }
}

async function importLocalVoicesFromFile() {
  try {
    const rootDir = $('localRootDir')?.value.trim() || state.settings?.localTts?.engine?.rootDir || '';
    const readRes = await window.momoVoiceSub.importLocalVoices({ rootDir });
    if (!readRes || readRes.canceled) return;
    if (!readRes.ok) {
      showToast(readRes.error || '导入文件无效', 'error');
      return;
    }
    const items = readRes.voices || [];
    if (!items.length) {
      showToast('导入文件中没有有效的本地音色（缺少参考音频数据）', 'error');
      return;
    }

    const voices = (state.settings?.localTts?.voices || []).slice();
    const existingNames = new Set(voices.map(v => v.name));
    let renamed = 0;
    let added = 0;
    const weightMissing = [];

    for (const item of items) {
      if (!item.refAudioPath) continue;
      // 同名自动另建副本：xxx (导入) → xxx (导入2) → ...
      let name = String(item.name);
      if (existingNames.has(name)) {
        renamed++;
        let n = 2;
        let candidate = `${name} (导入)`;
        while (existingNames.has(candidate)) {
          candidate = `${name} (导入${n})`;
          n++;
        }
        name = candidate;
      }
      const avatarType = item.avatarType && AVATAR_CONFIG[item.avatarType] ? item.avatarType : 'woman';
      const avatarCfg = AVATAR_CONFIG[avatarType] || AVATAR_CONFIG.woman;
      existingNames.add(name);

      voices.push({
        id: item.id || `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        name,
        avatarType,
        emotion: item.emotion || '通用',
        gender: item.gender || avatarCfg.gender,
        avatar: item.avatar || avatarCfg.img,
        modelName: item.modelName || '',
        modelVersion: item.modelVersion || '',
        gptWeightsPath: item.gptWeightsPath || '',
        sovitsWeightsPath: item.sovitsWeightsPath || '',
        refAudioPath: item.refAudioPath,
        sourceRootDir: rootDir || item.sourceRootDir || '',
        promptText: item.promptText || '',
        promptLang: item.promptLang || 'zh'
      });
      if (item.weightsMissing) weightMissing.push(name);
      added++;
    }

    if (!added) {
      showToast('导入失败：参考音频写入失败，请重试', 'error');
      return;
    }
    state.settings.localTts.voices = voices;
    await saveSettings();
    renderLocalVoicesList();
    populateVoices();
    if (rootDir) {
      await scanModelsIntoEditor().catch(() => {});
    }

    const weightSummaryParts = [];
    if (readRes.installedWeights > 0) weightSummaryParts.push(`自动安装模型权重 ${readRes.installedWeights} 个`);
    if (readRes.reusedWeights > 0) weightSummaryParts.push(`复用本机已有相同权重 ${readRes.reusedWeights} 个`);
    const weightSummary = weightSummaryParts.length ? `（${weightSummaryParts.join('，')}）` : '';

    showToast(
      `已导入 ${added} 个音色${renamed ? `（${renamed} 个同名另存为副本）` : ''}${weightSummary}` +
      (weightMissing.length ? `；${weightMissing.length} 个音色的模型权重在本机不存在，请打开音色编辑重新选择` : ''),
      'ok'
    );
  } catch (error) {
    showToast('导入失败：' + cleanErrorMessage(error), 'error');
  }
}

/**
 * 检测当前配置的音色是否有模型权重留在旧整合包中，若有则弹窗提示一键迁移到当前整合包
 */
async function checkAndPromptWeightMigration(targetRootDir) {
  const rootDir = (targetRootDir || $('localRootDir')?.value || '').trim();
  const voices = state.settings?.localTts?.voices || [];
  if (!rootDir || !voices.length || !window.momoVoiceSub?.engineInspectMissingWeights) return;

  try {
    const previousRootDir = state.settings?.localTts?.engine?.rootDir || '';
    const check = await window.momoVoiceSub.engineInspectMissingWeights({
      voices,
      rootDir,
      previousRootDir
    });
    if (!check || !Array.isArray(check.migratableItems) || !check.migratableItems.length) return;

    const voiceNames = [...new Set(check.migratableItems.flatMap(i => i.voiceNames || []))];
    const sourceRoots = [...new Set(check.migratableItems.map(i => i.sourceRoot).filter(Boolean))];
    const confirmed = await showConfirmDialog({
      message: `检测到 ${check.migratableItems.length} 个已训练模型权重仍在旧整合包目录，是否自动迁移到当前整合包？`,
      detail: `关联音色：${voiceNames.join('、')}\n旧整合包位置：${sourceRoots.join('；')}\n\n确认后将自动把对应的 GPT (.ckpt) 与 SoVITS (.pth) 权重复制到新整合包对应目录（相同模型会自动复用，不重复占用空间）。`,
      confirmText: '立即自动迁移',
      cancelText: '暂不迁移',
      wide: true
    });
    if (!confirmed) return;

    showToast('正在将模型权重迁移到新整合包，请稍候...', 'ok');
    const migRes = await window.momoVoiceSub.engineMigrateMissingWeights({
      voices,
      rootDir,
      previousRootDir
    });
    if (migRes?.ok) {
      const pathMap = migRes.updatedPathMap || {};
      let updated = false;
      for (const v of voices) {
        if (v.gptWeightsPath && pathMap[v.gptWeightsPath]) {
          v.gptWeightsPath = pathMap[v.gptWeightsPath];
          updated = true;
        }
        if (v.sovitsWeightsPath && pathMap[v.sovitsWeightsPath]) {
          v.sovitsWeightsPath = pathMap[v.sovitsWeightsPath];
          updated = true;
        }
        v.sourceRootDir = rootDir;
      }
      if (updated) {
        await saveSettings();
        renderLocalVoicesList();
      }
      await scanModelsIntoEditor().catch(() => {});
      showToast(
        `模型迁移完成：新复制 ${migRes.migratedCount || 0} 个权重` +
        (migRes.reusedCount ? `，复用已有 ${migRes.reusedCount} 个` : ''),
        'ok'
      );
    }
  } catch (err) {
    console.warn('[checkAndPromptWeightMigration] 迁移检测失败:', err);
  }
}

/* ═══════════════════════════════════════════════════════════════════════
   本地引擎（GPT-SoVITS 托管模式）
   训练在整合包 webui 中完成，插件只负责拉起 api_v2 并使用训练产物。
   ═══════════════════════════════════════════════════════════════════════ */

function cleanErrorMessage(err) {
  if (!err) return '未知错误';
  let msg = typeof err === 'string' ? err : (err.message || String(err));
  msg = msg.replace(/^Error invoking remote method '[^']+':\s*Error:\s*/i, '');
  msg = msg.replace(/^Error:\s*/i, '');
  return msg.trim();
}

let lastEngineInfo = { running: false, port: 9880, pid: null, state: 'stopped', errorMsg: '' };

/**
 * 设置「启动服务」按钮的加载态：
 * 本地服务启动过程中，按钮左侧的 ▶ 图标切换为旋转的加载圈。
 * 加载态用按钮内的 .engine-start-icon-slot：▶ 图标位置替换为旋转加载圈（槽宽固定，按钮宽度不抖动）。
 */
function setEngineStartLoading(loading) {
  const btn = $('engineStartBtn');
  if (!btn) return;
  // 启动中：按钮内的 ▶ 图标位置替换为旋转加载圈（图标槽宽度固定，按钮宽度不抖动）
  const icon = $('engineStartIcon');
  if (icon) icon.style.display = loading ? 'none' : '';
  const spinner = $('engineStartSpinner');
  if (spinner) spinner.classList.toggle('is-active', loading);
}

function syncEngineStartBtnState() {
  setEngineStartLoading(lastEngineInfo.state === 'starting');
}

function updateLocalHeaderStatus() {
  // 按钮加载态需与引擎状态同步（徽标会因切换页签提前 return，按钮态不能被跳过）
  syncEngineStartBtnState();
  const badge = $('localHeaderEngineStatus');
  if (!badge) return;

  const currentTab = document.querySelector('.auth-tab.active')?.dataset.authTab;
  if (currentTab !== 'local') {
    badge.classList.add('hidden');
    return;
  }
  badge.classList.remove('hidden');

  if (lastEngineInfo.state === 'starting') {
    badge.className = 'header-engine-badge status-starting';
    badge.textContent = '🟡 启动中...';
    badge.title = '正在拉起 Python 引擎并载入模型';
  } else if (lastEngineInfo.state === 'stopping') {
    badge.className = 'header-engine-badge status-starting';
    badge.textContent = '🟡 停止中...';
    badge.title = '正在停止本地服务';
  } else if (lastEngineInfo.state === 'error') {
    badge.className = 'header-engine-badge status-error';
    badge.textContent = '🔴 启动失败';
    badge.title = lastEngineInfo.errorMsg || '服务启动失败，请查看下方引擎日志';
  } else if (lastEngineInfo.running) {
    badge.className = 'header-engine-badge status-running';
    badge.textContent = lastEngineInfo.reused
      ? `🟢 运行中: ${lastEngineInfo.port || 9880}（已接管）`
      : `🟢 运行中: ${lastEngineInfo.port || 9880}`;
    badge.title = lastEngineInfo.reused
      ? `服务运行中（外部实例，端口: ${lastEngineInfo.port || 9880}）`
      : `服务运行中 (PID: ${lastEngineInfo.pid || '—'}，端口: ${lastEngineInfo.port || 9880})`;
  } else {
    badge.className = 'header-engine-badge';
    badge.textContent = '⚪ 未启动';
    badge.title = '本地服务未启动';
  }
}

function setEngineLogVisible(visible) {
  const shell = $('engineLogShell');
  const box = $('engineLog');
  if (shell) shell.classList.toggle('hidden', !visible);
  if (box) box.classList.toggle('hidden', !visible);
}

function appendEngineLog(entry) {
  const box = $('engineLog');
  if (!box || !entry) return;
  if (activeJobLogTargetId) {
    const liveLineId = activeJobLogTargetId === 'insertManual' ? 'manualLiveEngineLog' : 'subtitleLiveEngineLog';
    const liveLine = $(liveLineId);
    if (liveLine) liveLine.textContent = String(entry.message || '').replace(/\s+/g, ' ').trim();
  }
  setEngineLogVisible(true);
  const line = document.createElement('div');
  line.className = entry.level === 'error' ? 'log-error'
    : entry.level === 'warn' ? 'log-warn'
      : 'log-info';
  line.textContent = entry.message;
  box.appendChild(line);
  box.scrollTop = box.scrollHeight;
}

function renderEngineLogs(logs) {
  const box = $('engineLog');
  if (!box) return;
  box.innerHTML = '';
  if (!Array.isArray(logs) || !logs.length) {
    setEngineLogVisible(false);
    return;
  }
  setEngineLogVisible(true);
  logs.forEach(appendEngineLog);
}

async function refreshEngineStatus() {
  try {
    const status = await window.momoVoiceSub.engineStatus();
    const isRunning = Boolean(status.running);
    const isReused = Boolean(status.reused);
    const port = status.port || parseInt($('localPort')?.value || '9880', 10) || 9880;

    lastEngineInfo = {
      running: isRunning,
      reused: isReused,
      port,
      pid: status.pid,
      state: isRunning ? 'running' : 'stopped',
      errorMsg: ''
    };
    updateLocalHeaderStatus();
    if ($('engineStartBtn')) $('engineStartBtn').disabled = isRunning;
    if ($('engineStopBtn')) $('engineStopBtn').disabled = !isRunning;
    renderEngineLogs(status.logs);
  } catch {
    lastEngineInfo = { running: false, port: 9880, pid: null, state: 'stopped', errorMsg: '' };
    updateLocalHeaderStatus();
  }
}

/**
 * 将引擎探测问题列表压缩成短语（与 PR 版文案一致），避免整段长文案。
 */
function shortEngineIssues(issues) {
  return [...new Set((issues || []).map(i => i.includes('Python') ? '未找到 Python 解释器' : '缺少 api_v2.py / webui.py 脚本'))];
}

/**
 * 校验整合包目录，把探测结果显示在面板上。
 */
async function detectRootDir({ silent = false } = {}) {
  const rootDir = $('localRootDir')?.value.trim() || '';
  const box = $('localDetectResult');
  if (!rootDir) {
    if (box) { box.className = 'detect-result hidden'; box.innerHTML = ''; }
    return null;
  }
  try {
    // 以自动探测为准：切换整合包目录后，解释器路径必须跟随新目录，避免沿用旧目录的路径
    const res = await window.momoVoiceSub.engineDetect({ rootDir });
    if ($('localPythonPath')) $('localPythonPath').value = res.pythonPath || '';
    if (box) {
      box.className = `detect-result ${res.ok ? 'ok' : 'error'}`;
      box.innerHTML = res.ok
        ? `✔ 已识别到正确的 GPT-SoVITS 整合包（${res.hasRuntime ? '自带 Python' : '系统 Python'}）`
          + (res.versions?.length ? `，可用权重版本：${escHtml(res.versions.join(' / '))}` : '')
        : `未在该目录识别到有效的 GPT-SoVITS 整合包结构（${shortEngineIssues(res.issues).join('；') || '缺少必要脚本'}）`;
    }
    if (res.ok && !silent) {
      showToast(`已识别到正确的 GPT-SoVITS 整合包（${res.hasRuntime ? '自带 Python' : '系统 Python'}）`, 'ok');
      await checkAndPromptWeightMigration(rootDir);
    }
    return res;
  } catch (err) {
    if (box) {
      box.className = 'detect-result error';
      box.textContent = `✘ 探测失败：${err.message}`;
    }
    return null;
  }
}

function bindLocalEngineControls() {
  $('browseRootDir')?.addEventListener('click', async () => {
    // 选目录 + 探测整合包结构耗时较长，期间按钮显示加载圈
    const spinner = $('browseRootSpinner');
    spinner?.classList.add('is-active');
    try {
      const res = await window.momoVoiceSub.engineBrowseFolder();
      if (res?.canceled) return;
      if ($('localRootDir')) $('localRootDir').value = res.rootDir || '';
      // 解释器路径始终跟随新选的整合包目录（留空表示该目录未探测到解释器）
      if ($('localPythonPath')) $('localPythonPath').value = res?.detection?.pythonPath || '';
      // 浏览回来的探测结果已在主进程算好，直接渲染，省一次 IPC
      const box = $('localDetectResult');
      if (box && res?.detection) {
        const d = res.detection;
        box.className = `detect-result ${d.ok ? 'ok' : 'error'}`;
        box.innerHTML = d.ok
          ? `✔ 已识别到正确的 GPT-SoVITS 整合包（${d.hasRuntime ? '自带 Python' : '系统 Python'}）`
            + (d.versions?.length ? `，可用权重版本：${escHtml(d.versions.join(' / '))}` : '')
          : `未在该目录识别到有效的 GPT-SoVITS 整合包结构（${shortEngineIssues(d.issues).join('；') || '缺少必要脚本'}）`;
        // 识别结果已展示 → 结束加载圈（不再等迁移弹窗关闭）
        spinner?.classList.remove('is-active');
        if (d.ok) {
          showToast(`已识别到正确的 GPT-SoVITS 整合包（${d.hasRuntime ? '自带 Python' : '系统 Python'}）`, 'ok');
          await checkAndPromptWeightMigration(res.rootDir);
        }
      }
      updateSaveButton();
      await scanModelsIntoEditor();
    } finally {
      spinner?.classList.remove('is-active');
    }
  });

  $('localRootDir')?.addEventListener('change', () => detectRootDir());

  $('engineStartBtn')?.addEventListener('click', async () => {
    const btn = $('engineStartBtn');
    // 点击后立即显示加载圈（权重迁移、落盘等前置步骤耗时较长）
    setEngineStartLoading(true);
    try {
      await checkAndPromptWeightMigration($('localRootDir')?.value.trim() || '');
      // 先落盘，保证主进程读到的是最新的 engine 配置
      await saveSettings();
      btn.disabled = true;
      lastEngineInfo.state = 'starting';
      updateLocalHeaderStatus();
      setEngineLogVisible(true);

      const started = await window.momoVoiceSub.engineStart({
        rootDir: $('localRootDir')?.value.trim() || '',
        pythonPath: $('localPythonPath')?.value.trim() || '',
        script: $('localScript')?.value.trim() || 'api_v2.py',
        port: Number($('localPort')?.value) || 9880
      });
      renderEngineLogs(started.logs);

      if (started.status === 'reused') {
        lastEngineInfo = { running: true, port: started.port || 9880, pid: started.pid, state: 'running', errorMsg: '', reused: true };
        updateLocalHeaderStatus();
        showToast('已接管运行中的服务', 'ok');
        if ($('engineStartBtn')) $('engineStartBtn').disabled = true;
        if ($('engineStopBtn')) $('engineStopBtn').disabled = false;
      } else {
        await window.momoVoiceSub.engineWaitReady({});
        lastEngineInfo = { running: true, port: started.port || 9880, pid: started.pid, state: 'running', errorMsg: '', reused: false };
        updateLocalHeaderStatus();
        showToast('服务已就绪，可以配音了', 'ok');
        state.settings = await window.momoVoiceSub.loadSettings();
      }
      await refreshEngineStatus();
    } catch (err) {
      const cleanMsg = cleanErrorMessage(err);
      lastEngineInfo.state = 'error';
      lastEngineInfo.errorMsg = cleanMsg;
      updateLocalHeaderStatus();
      showToast(`启动失败: ${cleanMsg}`, 'error');
      await refreshEngineStatus();
    }
  });

  $('engineStopBtn')?.addEventListener('click', async () => {
    try {
      // 如果当前是外部独立命令行（如 PR 版或外部 bat）启动的实例，仅提示用户手动关闭
      if (lastEngineInfo.reused || !lastEngineInfo.pid) {
        await showConfirmDialog({
          message: 'GPT-SoVITS 正在外部独立命令行窗口中运行。',
          detail: '当前服务是由外部控制台或 PR 版启动的独立进程。请直接在系统任务栏关闭黑色的控制台窗口，关闭后插件会自动更新状态。',
          confirmText: '我知道了',
          hideCancel: true
        });
        // 外部启动的服务，点击后不执行 engineStop 也不显示 toast
        return;
      }
      lastEngineInfo.state = 'stopping';
      updateLocalHeaderStatus();
      await window.momoVoiceSub.engineStop();
      lastEngineInfo = { running: false, port: 9880, pid: null, state: 'stopped', errorMsg: '' };
      updateLocalHeaderStatus();
      showToast('服务已停止', 'ok');
      await refreshEngineStatus();
    } catch (err) {
      showToast(`停止失败: ${cleanErrorMessage(err)}`, 'error');
      await refreshEngineStatus();
    }
  });

  // 引擎日志工具条：复制全部 / 清空窗口
  $('engineLogCopy')?.addEventListener('click', async () => {
    const box = $('engineLog');
    if (!box) return;
    const text = Array.from(box.children).map(el => el.textContent || '').join('\n');
    if (!text) return;
    try {
      await window.momoVoiceSub.copyLog(text);
      showToast('引擎日志已复制到剪贴板', 'ok');
    } catch (err) {
      showToast(`复制失败: ${err.message}`, 'error');
    }
  });

  $('engineLogClear')?.addEventListener('click', async () => {
    try {
      await window.momoVoiceSub.engineClearLogs();
      setEngineLogVisible(false);
      const box = $('engineLog');
      if (box) box.innerHTML = '';
      showToast('引擎日志已清空', 'ok');
    } catch (err) {
      showToast(`清空失败: ${err.message}`, 'error');
    }
  });
}

/* ═══════════════════════════════════════════════════════════════════════
   音色编辑器：一个音色 = 模型权重 + 参考音频 + 参考文本（配一次，长期复用）
   ═══════════════════════════════════════════════════════════════════════ */

let scannedModels = [];
let editingVoiceId = null;

async function scanModelsIntoEditor() {
  const select = $('voiceModelSelect');
  if (!select) return;
  const rootDir = $('localRootDir')?.value.trim() || '';
  if (!rootDir) {
    select.innerHTML = '<option value="">-- 请先选择整合包目录 --</option>';
    return;
  }
  try {
    scannedModels = await window.momoVoiceSub.engineScanModels({ rootDir }) || [];
    if (!scannedModels.length) {
      select.innerHTML = '<option value="">-- 未扫描到已训练模型 --</option>';
      return;
    }
    const customItems = [];
    const baseItems = [];

    scannedModels.forEach((m, i) => {
      const label = m.isBase
        ? m.name
        : `${m.name}（${m.version}）${m.complete ? '' : ' — 权重不完整'}`;
      if (m.isBase) {
        baseItems.push({ index: i, label });
      } else {
        customItems.push({ index: i, label });
      }
    });

    let html = '';
    if (customItems.length && baseItems.length) {
      html += '<optgroup label="已训练模型">';
      html += customItems.map(item => `<option value="${item.index}">${escHtml(item.label)}</option>`).join('');
      html += '</optgroup>';
      html += '<option disabled class="select-divider">──────── 官方通用底模，配合参考音频快速使用 ────────</option>';
      html += '<optgroup label="通用底模">';
      html += baseItems.map(item => `<option value="${item.index}">${escHtml(item.label)}</option>`).join('');
      html += '</optgroup>';
    } else if (customItems.length) {
      html = customItems.map(item => `<option value="${item.index}">${escHtml(item.label)}</option>`).join('');
    } else if (baseItems.length) {
      html = '<optgroup label="通用底模">' +
        baseItems.map(item => `<option value="${item.index}">${escHtml(item.label)}</option>`).join('') +
        '</optgroup>';
    }
    select.innerHTML = html;
    fillWeightSelects();
  } catch (err) {
    select.innerHTML = '<option value="">-- 扫描失败 --</option>';
    showToast(`扫描模型失败: ${err.message}`, 'error');
  }
}

function currentEditorModel() {
  const select = $('voiceModelSelect');
  if (!select) return null;
  const idx = Number(select.value);
  return (Number.isInteger(idx) && idx >= 0 && idx < scannedModels.length) ? scannedModels[idx] : null;
}

function fillWeightSelects() {
  const model = currentEditorModel();
  const gpt = $('voiceGptSelect');
  const sovits = $('voiceSovitsSelect');
  if (!gpt || !sovits) return;

  const build = list => (list && list.length)
    ? list.map(w => `<option value="${escHtml(w.path)}">${escHtml(w.file)}</option>`).join('')
    : '<option value="">-- 无 --</option>';

  gpt.innerHTML = build(model?.gpt);
  sovits.innerHTML = build(model?.sovits);
  // 权重按文件名自然序排列，最后一个 epoch 最大，通常效果最好，作为默认值
  if (gpt.options.length) gpt.selectedIndex = gpt.options.length - 1;
  if (sovits.options.length) sovits.selectedIndex = sovits.options.length - 1;
}

const PRESET_EMOTIONS = ['通用', '高兴', '悲伤', '愤怒', '温柔', '严肃', '激动', '低语', '冷淡', '讲故事'];

function setVoiceEmotionUI(val) {
  const emotion = (val || '通用').trim();
  const select = $('voiceEmotionSelect');
  const customBox = $('voiceEmotionCustomBox');
  const customInput = $('voiceEmotionCustom');
  if (!select) return;

  if (PRESET_EMOTIONS.includes(emotion)) {
    select.value = emotion;
    select.classList.remove('hidden');
    if (customBox) customBox.classList.add('hidden');
    if (customInput) customInput.value = '';
  } else {
    select.value = '__custom__';
    select.classList.add('hidden');
    if (customBox) customBox.classList.remove('hidden');
    if (customInput) customInput.value = emotion;
  }
}

function getVoiceEmotionUI() {
  const select = $('voiceEmotionSelect');
  if (!select) return '通用';
  if (select.value === '__custom__') {
    return $('voiceEmotionCustom')?.value.trim() || '通用';
  }
  return select.value || '通用';
}

async function openVoiceEditor(voice) {
  stopRefAudioPreview();
  if (!scannedModels.length) await scanModelsIntoEditor();

  editingVoiceId = voice?.id || null;
  $('localVoiceEditorTitle').textContent = voice ? '编辑音色' : '新增音色';
  $('voiceName').value = voice?.name || '';
  $('voiceRefAudio').value = voice?.refAudioPath || '';
  $('voicePromptText').value = voice?.promptText || '';
  $('voicePromptLang').value = voice?.promptLang || 'zh';

  const avatarType = voice?.avatarType || (voice?.gender === 'Male' ? 'man' : 'woman');
  if ($('voiceAvatarType')) $('voiceAvatarType').value = avatarType;
  if ($('voiceAvatarPreview')) {
    const cfg = AVATAR_CONFIG[avatarType] || AVATAR_CONFIG.woman;
    $('voiceAvatarPreview').src = voice?.avatar || cfg.img;
  }
  setVoiceEmotionUI(voice?.emotion || '通用');

  const idx = voice
    ? scannedModels.findIndex(m => m.name === voice.modelName && m.version === voice.modelVersion)
    : 0;
  $('voiceModelSelect').value = idx >= 0 ? String(idx) : '';
  fillWeightSelects();
  if (voice?.gptWeightsPath) $('voiceGptSelect').value = voice.gptWeightsPath;
  if (voice?.sovitsWeightsPath) $('voiceSovitsSelect').value = voice.sovitsWeightsPath;

  $('localVoiceEditor').classList.remove('hidden');
}

function closeVoiceEditor() {
  editingVoiceId = null;
  $('localVoiceEditor')?.classList.add('hidden');
  stopRefAudioPreview();
}

function stopRefAudioPreview() {
  const btn = $('playRefAudio');
  if (btn) {
    btn.classList.remove('playing');
    btn.disabled = false;
    btn.textContent = '试听';
  }
  const audio = $('previewAudio');
  if (audio && audio.dataset.previewType === 'refAudio') {
    audio.pause();
    audio.currentTime = 0;
    delete audio.dataset.previewType;
  }
}

/**
 * 选中训练切片后，从 logs/<模型名>/2-name2text.txt 自动回填参考文本，
 * 省去用户手动听打；参考音频与训练素材同源时音色也最准。
 */
async function autoFillPromptText(filePath) {
  const rootDir = $('localRootDir')?.value.trim() || '';
  const model = currentEditorModel();
  if (!rootDir || !model?.name || !filePath) return;
  try {
    const text = await window.momoVoiceSub.engineLookupPromptText({
      rootDir,
      modelName: model.name,
      wavFileName: filePath
    });
    if (text) {
      $('voicePromptText').value = text;
      const hint = $('refAudioHint');
      if (hint) hint.textContent = '已自动填入该切片对应的文本，请确认无误。';
    }
  } catch { }
}

async function saveVoiceFromEditor() {
  const name = $('voiceName')?.value.trim();
  if (!name) return showToast('请填写音色名称', 'error');

  const gptWeightsPath = $('voiceGptSelect')?.value || '';
  const sovitsWeightsPath = $('voiceSovitsSelect')?.value || '';
  if (!gptWeightsPath || !sovitsWeightsPath) {
    return showToast('请完整选择 GPT 与 SoVITS 权重（缺一方无法推理）', 'error');
  }

  const refAudioPath = $('voiceRefAudio')?.value.trim();
  if (!refAudioPath) return showToast('请选择参考音频（建议 3~10 秒）', 'error');

  const targetVoiceId = editingVoiceId || `local_${Date.now().toString(36)}`;

  // —— 校验参考音频：GPT-SoVITS 要求 3~10 秒且可解析时长的 WAV ——
  // 参考音频始终从本地选择并归档到插件安全目录（两种接入模式一致）
  let finalRefAudioPath = refAudioPath;
  const durationRes = await window.momoVoiceSub?.engineReadAudioDuration?.({ filePath: refAudioPath });
  if (!durationRes?.ok) {
    return showToast('参考音频无法解析时长，请选择 3-10 秒的参考音频，且需要 wav 格式', 'error');
  }
  if (durationRes.durationSeconds < 3 || durationRes.durationSeconds > 10) {
    return showToast(`参考音频时长需在 3~10 秒之间（当前 ${durationRes.durationSeconds} 秒），请更换后重试`, 'error');
  }

  // 自动将参考音频归档到插件的安全数据目录，防止外部原始文件移动或删除导致音色失效
  try {
    if (window.momoVoiceSub?.engineArchiveRefAudio) {
      const archiveRes = await window.momoVoiceSub.engineArchiveRefAudio({
        sourcePath: refAudioPath,
        voiceId: targetVoiceId
      });
      if (archiveRes?.ok && archiveRes.archivedPath) {
        finalRefAudioPath = archiveRes.archivedPath;
      }
    }
  } catch (err) {
    console.warn('[saveVoiceFromEditor] 归档参考音频失败，沿用原路径:', err);
  }

  const avatarType = $('voiceAvatarType')?.value || 'woman';
  const avatarCfg = AVATAR_CONFIG[avatarType] || AVATAR_CONFIG.woman;
  const emotion = getVoiceEmotionUI();
  const model = currentEditorModel();
  const payload = {
    name,
    avatarType,
    emotion,
    gender: avatarCfg.gender,
    avatar: avatarCfg.img,
    modelName: model?.name || '',
    modelVersion: model?.version || '',
    gptWeightsPath,
    sovitsWeightsPath,
    refAudioPath: finalRefAudioPath,
    sourceRootDir: $('localRootDir')?.value.trim() || '',
    promptText: $('voicePromptText')?.value.trim() || '',
    promptLang: $('voicePromptLang')?.value || 'zh'
  };

  const voices = state.settings?.localTts?.voices || [];
  if (editingVoiceId) {
    const target = voices.find(v => v.id === editingVoiceId);
    if (target) Object.assign(target, payload);
  } else {
    voices.push({ id: targetVoiceId, ...payload });
  }
  state.settings.localTts.voices = voices;

  await saveSettings();
  renderLocalVoicesList();
  populateVoices();
  closeVoiceEditor();
  showToast('音色已保存', 'ok');
}

function bindLocalVoiceEditor() {
  $('scanModelsBtn')?.addEventListener('click', () => scanModelsIntoEditor());
  $('voiceModelSelect')?.addEventListener('change', fillWeightSelects);
  $('localVoiceEditorClose')?.addEventListener('click', closeVoiceEditor);
  $('voiceEditorCancel')?.addEventListener('click', closeVoiceEditor);
  $('voiceEditorSave')?.addEventListener('click', saveVoiceFromEditor);

  // 音色库标题栏：导入 / 导出全部
  $('exportLocalVoicesBtn')?.addEventListener('click', () => exportLocalVoices(state.settings?.localTts?.voices || [], 'all'));
  $('importLocalVoicesBtn')?.addEventListener('click', importLocalVoicesFromFile);

  $('voiceEmotionSelect')?.addEventListener('change', (e) => {
    if (e.target.value === '__custom__') {
      e.target.classList.add('hidden');
      $('voiceEmotionCustomBox')?.classList.remove('hidden');
      $('voiceEmotionCustom')?.focus();
    }
  });

  $('voiceEmotionBackBtn')?.addEventListener('click', () => {
    $('voiceEmotionCustomBox')?.classList.add('hidden');
    $('voiceEmotionSelect')?.classList.remove('hidden');
    if ($('voiceEmotionSelect')) $('voiceEmotionSelect').value = '通用';
  });

  $('voiceAvatarType')?.addEventListener('change', (e) => {
    const type = e.target.value;
    const cfg = AVATAR_CONFIG[type] || AVATAR_CONFIG.woman;
    if ($('voiceAvatarPreview')) {
      $('voiceAvatarPreview').src = cfg.img;
    }
  });

  $('browseRefAudio')?.addEventListener('click', async () => {
    stopRefAudioPreview();
    const rootDir = $('localRootDir')?.value.trim() || '';
    const model = currentEditorModel();
    // 优先定位到训练切片目录：与训练素材同源，音色一致性最好（基础底模无对应 logs 切片，直接定位到 output 或整合包目录）
    let defaultPath = '';
    if (rootDir && model?.name && !model.isBase) {
      defaultPath = `${rootDir}\\logs\\${model.name}\\5-wav32k`;
    } else if (rootDir) {
      defaultPath = `${rootDir}\\output\\slicer_opt`;
    }
    const res = await window.momoVoiceSub.engineBrowseAudio({ defaultPath });
    if (res?.canceled) return;
    if ($('voiceRefAudio')) $('voiceRefAudio').value = res.filePath;
    await autoFillPromptText(res.filePath);
  });

  $('playRefAudio')?.addEventListener('click', async () => {
    const audio = $('previewAudio');
    const btn = $('playRefAudio');
    if (!btn || !audio) return;

    if (btn.classList.contains('playing')) {
      stopRefAudioPreview();
      return;
    }

    const filePath = $('voiceRefAudio')?.value?.trim();
    if (!filePath) {
      showToast('请先选择参考音频', 'error');
      return;
    }

    // 停止其它可能正在播放的试听
    audio.pause();
    document.querySelectorAll('.vp-card-preview-btn').forEach(b => b.classList.remove('loading', 'playing'));

    btn.textContent = '加载…';
    btn.disabled = true;

    try {
      const res = await window.momoVoiceSub.engineReadAudioPreviewDataUri({ filePath });
      if (!res?.ok || !res.dataUri) {
        showToast(res?.error || '无法读取参考音频文件', 'error');
        btn.textContent = '试听';
        btn.disabled = false;
        return;
      }

      btn.disabled = false;
      audio.src = res.dataUri;
      audio.dataset.previewType = 'refAudio';

      audio.onplaying = () => {
        btn.classList.add('playing');
        btn.textContent = '停止';
      };
      audio.onended = () => {
        stopRefAudioPreview();
      };
      audio.onerror = () => {
        stopRefAudioPreview();
        showToast('音频播放失败', 'error');
      };

      await audio.play();
    } catch (err) {
      stopRefAudioPreview();
      showToast('试听失败: ' + (err?.message || err), 'error');
    }
  });
}

function loadSettingsToForm() {
  const settings = state.settings || {};
  $('azureRegion').value = settings.region || '';
  $('rememberKey').checked = Boolean(settings.rememberKey);
  $('cacheDir').value = settings.cacheDir || '';
  if (settings.hasAzureKey) {
    $('azureKey').value = '__SAVED_KEY_PLACEHOLDER__';
  } else {
    $('azureKey').value = '';
  }

  // 本地部署设置
  const localTts = settings.localTts || {};
  const engine = localTts.engine || {};
  if ($('localServiceType')) $('localServiceType').value = localTts.serviceType || 'gpt-sovits';
  if ($('localRootDir')) $('localRootDir').value = engine.rootDir || '';
  if ($('localPort')) $('localPort').value = engine.port || 9880;
  if ($('localPythonPath')) $('localPythonPath').value = engine.pythonPath || '';
  if ($('localScript')) $('localScript').value = engine.script || 'api_v2.py';
  if ($('localTextLang')) $('localTextLang').value = localTts.textLang || 'auto';
  renderLocalVoicesList();
  updateChannelEnableButtons();
  applyChannelCapabilityUI(isLocalChannelActive());

  // 仅在首次初始化时将参数滑块重置为全局默认值，避免后续 refreshState（如生成完成后）覆盖用户手动调整的参数
  if (!state.initialized) {
    for (const prefix of ['subtitle', 'manual']) {
      const rate = $(`${prefix}Rate`);
      const pitch = $(`${prefix}Pitch`);
      const vol = $(`${prefix}Volume`);
      const sd = $(`${prefix}Styledegree`);
      if (rate) rate.value = Number.parseInt(settings.defaultRate || '0', 10) || 0;
      if (pitch) pitch.value = Number.parseInt(settings.defaultPitch || '0', 10) || 0;
      if (vol) vol.value = Number.parseInt(settings.defaultVolume || '100', 10) || 100;
      if (sd) sd.value = Number.parseInt(settings.defaultStyledegree || '100', 10) || 100;
    }
  }
  updateRangeLabels();

  // 加载并初始化预设
  const prevDefaultVoice = settings.defaultVoice || 'zh-CN-XiaoxiaoNeural';
  const prevDefaultRate = settings.defaultRate || '0%';
  const prevDefaultPitch = settings.defaultPitch || '0%';
  const prevDefaultVolume = settings.defaultVolume || '100%';
  const prevDefaultStyle = settings.defaultStyle || '';
  const prevDefaultRole = settings.defaultRole || '';
  const prevDefaultStyleDegree = settings.defaultStyledegree || '100%';

  const rawPresets = settings.presets || [
    {
      id: 'preset-default',
      name: '内置预设',
      voice: prevDefaultVoice,
      style: prevDefaultStyle,
      role: prevDefaultRole,
      styleDegree: prevDefaultStyleDegree,
      volume: prevDefaultVolume,
      rate: prevDefaultRate,
      pitch: prevDefaultPitch
    }
  ];
  // 过滤清理历史残留的本地通道预设
  state.presets = rawPresets.filter(p => p.channel !== 'local');

  // 确保系统默认预设 'preset-default' 一定在数组开头，且数据保持最新
  let defaultPreset = state.presets.find(p => p.id === 'preset-default');
  if (!defaultPreset) {
    defaultPreset = {
      id: 'preset-default',
      name: '内置预设',
      voice: prevDefaultVoice,
      style: prevDefaultStyle,
      role: prevDefaultRole,
      styleDegree: prevDefaultStyleDegree,
      volume: prevDefaultVolume,
      rate: prevDefaultRate,
      pitch: prevDefaultPitch
    };
    state.presets.unshift(defaultPreset);
  }

  // ─── 强力防呆兜底健康修复 ───
  let defaultPresetNameChanged = false;
  if (defaultPreset) {
    if (defaultPreset.name !== '内置预设') {
      defaultPreset.name = '内置预设';
      defaultPresetNameChanged = true;
    }
    if (!defaultPreset.voice) defaultPreset.voice = prevDefaultVoice;
    if (defaultPreset.style === undefined || defaultPreset.style === null) defaultPreset.style = prevDefaultStyle;
    if (defaultPreset.role === undefined || defaultPreset.role === null) defaultPreset.role = prevDefaultRole;
    if (defaultPreset.styleDegree === undefined) defaultPreset.styleDegree = prevDefaultStyleDegree;
    if (defaultPreset.volume === undefined) defaultPreset.volume = prevDefaultVolume;
    if (defaultPreset.rate === undefined) defaultPreset.rate = prevDefaultRate;
    if (defaultPreset.pitch === undefined) defaultPreset.pitch = prevDefaultPitch;
  }

  // 同时也对其它的用户预设做防御性健康恢复，确保不包含 undefined / null 导致界面报错
  state.presets.forEach(p => {
    if (!p.voice) p.voice = 'zh-CN-XiaoxiaoNeural';
    if (p.style === undefined || p.style === null) p.style = '';
    if (p.role === undefined || p.role === null) p.role = '';
    if (p.styleDegree === undefined) p.styleDegree = '100%';
    if (p.volume === undefined) p.volume = '100%';
    if (p.rate === undefined) p.rate = '0%';
    if (p.pitch === undefined) p.pitch = '0%';
  });

  state.defaultPresetId = settings.defaultPresetId || 'preset-default';
  if (!state.presets.some(p => p.id === state.defaultPresetId)) {
    state.defaultPresetId = 'preset-default';
  }

  // 如果默认预设名字发生了更改，自动静默保存一次，实现物理 settings.json 文件无缝自动升级
  if (defaultPresetNameChanged) {
    setTimeout(() => {
      savePresetsAutomatically().catch(() => { });
    }, 100);
  }

  // 渲染设置网格与配音界面下拉选项
  renderPresetsGrid();
  updatePresetDropdowns();

  state.polyphonicDict = sanitizePolyphonicDict(settings.polyphonicDict || []);
  renderPolyDictTable();
}

function settingsSnapshotFromForm() {
  return {
    region: $('azureRegion')?.value.trim() || '',
    rememberKey: $('rememberKey')?.checked || false,
    azureKeyDraft: $('azureKey')?.value.trim() || '',
    localRootDir: $('localRootDir')?.value.trim() || '',
    localPort: $('localPort')?.value.trim() || '',
    localPythonPath: $('localPythonPath')?.value.trim() || '',
    localScript: $('localScript')?.value.trim() || '',
    localTextLang: getLocalTextLang()
  };
}

function captureSettingsBaseline() {
  state.settingsBaseline = settingsSnapshotFromForm();
  updateSaveButton();
}

function settingsAreDirty() {
  if (!state.settingsBaseline) return false;
  return JSON.stringify(settingsSnapshotFromForm()) !== JSON.stringify(state.settingsBaseline);
}

function updateSaveButton() {
  const button = $('saveSettings');
  const localButton = $('saveLocalSettings');
  const isDirty = settingsAreDirty();
  if (button) button.disabled = state.busy || !isDirty;
  if (localButton) localButton.disabled = state.busy || !isDirty;
}

function readSettingsFromForm(includeKey = true) {
  // baseUrl 是推导值（127.0.0.1:<port>），不进表单，
  // 交由主进程在启动服务时写回，这里不能覆盖成空串。
  const serviceType = $('localServiceType')?.value || 'gpt-sovits';
  const localTts = {
    ...(state.settings?.localTts || {}),
    serviceType,
    mode: 'managed',
    engine: {
      ...(state.settings?.localTts?.engine || {}),
      rootDir: $('localRootDir')?.value.trim() || '',
      port: Number($('localPort')?.value) || 9880,
      pythonPath: $('localPythonPath')?.value.trim() || '',
      script: $('localScript')?.value.trim() || 'api_v2.py'
    },
    textLang: getLocalTextLang(),
    voices: state.settings?.localTts?.voices || []
  };

  const settings = {
    region: $('azureRegion')?.value.trim() || '',
    endpoint: state.settings?.endpoint || '',
    rememberKey: $('rememberKey')?.checked || false,
    activeChannel: state.settings?.activeChannel || '',
    localTts,
    defaultVoice: state.defaultPresetId ? (state.presets.find(p => p.id === state.defaultPresetId)?.voice || 'zh-CN-XiaoxiaoNeural') : 'zh-CN-XiaoxiaoNeural',
    presets: state.presets,
    defaultPresetId: state.defaultPresetId,
    defaultStyle: '',
    defaultStyledegree: `${$('subtitleStyledegree')?.value || '100'}%`,
    defaultRole: '',
    defaultVolume: `${$('subtitleVolume')?.value || '100'}%`,
    defaultRate: `${$('subtitleRate')?.value || '0'}%`,
    defaultPitch: `${$('subtitlePitch')?.value || '0'}%`,
    overwriteMode: state.selectedOverwrite || 'skip',
    polyphonicDict: state.polyphonicDict
  };
  if (includeKey && $('azureKey')) {
    const keyVal = $('azureKey').value.trim();
    if (keyVal && keyVal !== '__SAVED_KEY_PLACEHOLDER__') {
      settings.azureKey = keyVal;
    }
  }
  return settings;
}

async function saveSettings() {
  setBusy(true);
  try {
    state.settings = await window.momoVoiceSub.saveSettings(readSettingsFromForm(true));
    $('azureKey').value = '';
    loadSettingsToForm();
    populateVoices();
    captureSettingsBaseline();
    setResult('settingsResult', '设置已保存', 'ok');
  } catch (error) {
    setResult('settingsResult', friendlyErrorMessage(error), 'error');
  } finally {
    setBusy(false);
  }
}

async function testAzure() {
  setBusy(true);
  try {
    const result = await window.momoVoiceSub.testConnection(readSettingsFromForm(true));
    setResult('settingsResult', `连接成功，可用音色 ${result.count} 个。`, 'ok');
  } catch (error) {
    setResult('settingsResult', friendlyErrorMessage(error), 'error');
  } finally {
    setBusy(false);
  }
}

async function refreshVoices() {
  try {
    state.voices = await window.momoVoiceSub.listVoices(readSettingsFromForm(true));
    populateVoices();
    showToast(`已刷新 ${state.voices.length} 个音色`, 'ok');
  } catch (error) {
    if (handleCloudAuthError(error)) {
      showToast('云端登录已过期，请重新登录', 'error');
    } else {
      showToast(friendlyErrorMessage(error), 'error');
    }
  }
}

async function openDevTools() {
  try {
    await window.momoVoiceSub.openDevTools();
  } catch (error) {
    setResult('settingsResult', friendlyErrorMessage(error), 'error');
  }
}

// ─── Polyphonic Dictionary Management ───

// 动态多音字读音数据状态数组
let activePinyinRows = [];

// 罗马数字辅助换算
function romanNumber(num) {
  const roman = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
  return roman[num - 1] || String(num);
}

// 动态渲染拼音/注音/上下文示例的子表单块
function renderPinyinRows() {
  const container = $('polyPinyinsContainer');
  if (!container) return;

  if (activePinyinRows.length === 0) {
    activePinyinRows = [{ phonetic: '', context: '' }];
  }

  let html = '';
  activePinyinRows.forEach((row, index) => {
    // 自动联动转换生成拼音
    const tonedPinyin = row.phonetic ? phoneticToPinyin(row.phonetic) : '';
    html += `
      <div class="poly-pinyin-block" data-idx="${index}">
        <div class="poly-pinyin-block-header">
          <span>拼音 ${romanNumber(index + 1)}</span>
          ${activePinyinRows.length > 1 ? `<span class="poly-pinyin-block-del" data-idx="${index}" title="删除此拼音">×</span>` : ''}
        </div>
        <div class="poly-pinyin-row">
          <input type="text" class="popup-input pinyin-input-val" placeholder="声调数字，如：xing 2" value="${escapeHtml(row.phonetic)}" data-idx="${index}" spellcheck="false">
          <input type="text" class="popup-input pinyin-display-val" placeholder="拼音符号" value="${escapeHtml(tonedPinyin)}" readonly tabindex="-1" spellcheck="false">
        </div>
        <div class="poly-context-row">
          <input type="text" class="popup-input pinyin-context-val" placeholder="上下文示例（选填，如：行为）" value="${escapeHtml(row.context || '')}" data-idx="${index}" spellcheck="false">
        </div>
      </div>
    `;
  });

  // 在尾部追加虚线添加按钮作为网格的最后一个子格子单元
  html += `
    <div id="addPinyinRowBtn" class="add-pinyin-block-btn" title="添加新的拼音">
      <span>+ 添加拼音</span>
    </div>
  `;

  container.innerHTML = html;

  // 联动绑定子输入控件事件
  container.querySelectorAll('.poly-pinyin-block').forEach(block => {
    const idx = Number(block.dataset.idx);
    const input = block.querySelector('.pinyin-input-val');
    const display = block.querySelector('.pinyin-display-val');
    const contextInput = block.querySelector('.pinyin-context-val');

    // 联动实时声调转换
    input.addEventListener('input', () => {
      const val = input.value;
      activePinyinRows[idx].phonetic = val;
      display.value = val ? phoneticToPinyin(val) : '';
    });

    contextInput.addEventListener('input', () => {
      activePinyinRows[idx].context = contextInput.value;
    });

    // 绑定删除按钮
    const delBtn = block.querySelector('.poly-pinyin-block-del');
    if (delBtn) {
      delBtn.addEventListener('click', () => {
        activePinyinRows.splice(idx, 1);
        renderPinyinRows();
      });
    }
  });

  // 绑定网格最末尾追加按钮的点击事件
  const addBtn = $('addPinyinRowBtn');
  if (addBtn) {
    addBtn.addEventListener('click', () => {
      activePinyinRows.push({ phonetic: '', context: '' });
      renderPinyinRows();
    });
  }
}

// 根据窗口宽度推断内置字典网格的当前列数（与 CSS media query 保持一致）
function getPolyGridCols() {
  const w = window.innerWidth;
  if (w <= 600) return 1;
  if (w <= 900) return 2;
  return 3;
}

function renderBuiltinPolyTable() {
  const wrap = $('polyBuiltinTable');
  if (!wrap) return;
  const searchTerm = $('polyBuiltinSearch')?.value?.toLowerCase() || '';
  const dict = state.builtinPolyDict || [];

  let filtered = dict;
  if (searchTerm) {
    filtered = dict.filter(e =>
      e.char?.includes(searchTerm) || e.pinyin?.includes(searchTerm)
    );
  }

  if (!filtered.length) {
    wrap.innerHTML = '<div class="table-placeholder">暂无匹配的内置词条</div>';
    return;
  }

  // 按汉字聚合归类（只读展示，不可编辑/删除）
  const groups = {};
  filtered.forEach(e => {
    if (!e.char) return;
    if (!groups[e.char]) groups[e.char] = [];
    groups[e.char].push(e);
  });

  const groupKeys = Object.keys(groups);
  const collapsedCount = getPolyGridCols() * 2; // 默认只显示 2 行
  const expanded = state.builtinPolyExpanded;
  const visibleKeys = expanded ? groupKeys : groupKeys.slice(0, collapsedCount);
  const hasMore = groupKeys.length > collapsedCount;

  let html = '<div class="poly-dict-grid">';
  for (const char of visibleKeys) {
    const entries = groups[char];
    html += `
      <div class="poly-dict-card poly-dict-card-builtin">
        <div class="poly-card-header">
          <span class="poly-card-char">${escapeHtml(char)}</span>
          <span class="poly-card-badge">内置</span>
        </div>
        <div class="poly-card-body">
    `;
    entries.forEach((e, idx) => {
      html += `
        <div class="poly-card-pinyin-row">
          <span class="poly-card-index">${romanNumber(idx + 1)}</span>
          <span class="poly-card-pinyin-val">${escapeHtml(e.pinyin)} <span class="poly-card-phonetic">(${escapeHtml(e.phonetic)})</span></span>
          <span class="poly-card-context-val" title="${escapeHtml(e.context || '')}">${escapeHtml(e.context || '')}</span>
        </div>
      `;
    });
    html += `
        </div>
      </div>
    `;
  }
  html += '</div>';

  if (hasMore) {
    html += `<div class="poly-dict-expand-bar">
      <button class="btn btn-xs btn-ghost poly-dict-expand-btn">${expanded ? '收起' : '展开全部'}（共 ${groupKeys.length} 个汉字）</button>
    </div>`;
  }

  wrap.innerHTML = html;

  const expandBtn = wrap.querySelector('.poly-dict-expand-btn');
  if (expandBtn) {
    expandBtn.addEventListener('click', () => {
      state.builtinPolyExpanded = !state.builtinPolyExpanded;
      renderBuiltinPolyTable();
    });
  }
}

function renderPolyDictTable() {
  const wrap = $('polyDictTable');
  if (!wrap) return;
  const searchTerm = $('polyDictSearch')?.value?.toLowerCase() || '';
  const dict = state.polyphonicDict || [];

  let filtered = dict;
  if (searchTerm) {
    filtered = dict.filter(e =>
      e.char?.includes(searchTerm) || e.pinyin?.includes(searchTerm)
    );
  }

  if (!filtered.length) {
    wrap.innerHTML = '<div class="table-placeholder">暂无词条，点击右上角「+ 添加词条」添加</div>';
    return;
  }

  // 按汉字进行聚合归类合并，高密度呈现
  const groups = {};
  filtered.forEach(e => {
    if (!e.char) return;
    if (!groups[e.char]) groups[e.char] = [];
    groups[e.char].push(e);
  });

  let html = '<div class="poly-dict-grid">';
  for (const [char, entries] of Object.entries(groups)) {
    html += `
      <div class="poly-dict-card">
        <div class="poly-card-header">
          <span class="poly-card-char">${escapeHtml(char)}</span>
          <div class="poly-card-actions">
            <button class="btn btn-xs btn-ghost poly-dict-edit" data-char="${escapeHtml(char)}" title="编辑词条">✎</button>
            <button class="btn btn-xs btn-ghost poly-dict-del text-danger" data-char="${escapeHtml(char)}" title="删除词条">✕</button>
          </div>
        </div>
        <div class="poly-card-body">
    `;

    entries.forEach((e, idx) => {
      html += `
        <div class="poly-card-pinyin-row">
          <span class="poly-card-index">${romanNumber(idx + 1)}</span>
          <span class="poly-card-pinyin-val">${escapeHtml(e.pinyin)} <span class="poly-card-phonetic">(${escapeHtml(e.phonetic)})</span></span>
          <span class="poly-card-context-val" title="${escapeHtml(e.context || '')}">${escapeHtml(e.context || '')}</span>
        </div>
      `;
    });

    html += `
        </div>
      </div>
    `;
  }
  html += '</div>';
  wrap.innerHTML = html;

  wrap.querySelectorAll('.poly-dict-del').forEach(btn => {
    btn.addEventListener('click', async () => {
      const char = btn.dataset.char;
      const confirmed = await showConfirmPopup(`确定要删除多音字「${char}」的所有读音词条吗？`);
      if (confirmed) {
        state.polyphonicDict = state.polyphonicDict.filter(e => e.char !== char);
        renderPolyDictTable();
        renderQuickPolyList();
        await savePolyDictAutomatically();
      }
    });
  });

  wrap.querySelectorAll('.poly-dict-edit').forEach(btn => {
    btn.addEventListener('click', () => {
      const char = btn.dataset.char;
      $('polyEntryTitle').textContent = '编辑词条';
      $('polyEntryChar').value = char || '';

      // 聚合同一个汉字的所有读音装载入 activePinyinRows
      const sameCharEntries = state.polyphonicDict.filter(e => e.char === char);
      activePinyinRows = sameCharEntries.map(e => {
        const ph = e.phonetic || '';
        const formattedPhonetic = ph.replace(/([a-zü]+)([1-5])/, '$1 $2').trim();
        return {
          phonetic: formattedPhonetic,
          context: e.context || ''
        };
      });

      renderPinyinRows();
      $('polyEntrySave').dataset.editChar = char; // 记住被编辑的字词
      delete $('polyEntrySave').dataset.editIdx;
      $('polyEntryPopup').classList.remove('hidden');
    });
  });
}

function openAddPolyEntry() {
  $('polyEntryTitle').textContent = '添加词条';
  $('polyEntryChar').value = '';
  delete $('polyEntrySave').dataset.editIdx;
  delete $('polyEntrySave').dataset.editChar;

  activePinyinRows = [{ phonetic: '', context: '' }];
  renderPinyinRows();

  $('polyEntryPopup').classList.remove('hidden');
}

// ─── Cache ───

function showConfirmPopup(message, options = {}) {
  return new Promise((resolve) => {
    const popup = $('confirmPopup');
    $('confirmPopupMessage').textContent = message;
    const header = popup.querySelector('.popup-header span');
    const okButton = $('confirmPopupOk');
    const cancelButton = $('confirmPopupCancel');
    if (header) header.textContent = options.title || '操作确认';
    if (okButton) {
      okButton.textContent = options.confirmText || '确定删除';
      okButton.classList.toggle('btn-danger', options.danger !== false);
      okButton.classList.toggle('btn-primary', options.danger === false);
    }
    if (cancelButton) cancelButton.style.display = options.hideCancel ? 'none' : '';
    popup.classList.remove('hidden');

    function cleanup(result) {
      popup.classList.add('hidden');
      $('confirmPopupOk').removeEventListener('click', onOk);
      $('confirmPopupCancel').removeEventListener('click', onCancel);
      $('confirmPopupClose').removeEventListener('click', onCancel);
      resolve(result);
    }
    function onOk() { cleanup(true); }
    function onCancel() { cleanup(false); }

    $('confirmPopupOk').addEventListener('click', onOk);
    $('confirmPopupCancel').addEventListener('click', onCancel);
    $('confirmPopupClose').addEventListener('click', onCancel);
  });
}

async function runCacheAction({ action, confirmMessage, successMessage }) {
  try {
    if (confirmMessage) {
      const confirmed = await showConfirmPopup(confirmMessage);
      if (!confirmed) { log('操作已取消'); showToast('操作已取消', 'info'); return; }
    }
    setBusy(true);
    setResult('settingsResult', '正在清理缓存...');
    const result = await action();
    setResult('settingsResult', successMessage(result), 'ok');
  } catch (error) {
    setResult('settingsResult', friendlyErrorMessage(error), 'error');
    log('缓存操作失败：' + friendlyErrorMessage(error));
    showToast('缓存操作失败：' + friendlyErrorMessage(error), 'error');
  } finally {
    setBusy(false);
  }
}

async function deleteUnusedCache() {
  log('开始清理未使用缓存...');
  await runCacheAction({
    action: () => window.momoVoiceSub.deleteUnusedCurrentProjectCache(),
    successMessage: (result) => result.conservative
      ? `扫描 ${result.scanned} 个缓存，但有 ${result.unresolved} 个片段无法确认，已保留全部`
      : `扫描 ${result.scanned} 个缓存，删除 ${result.deleted} 个，保留 ${result.kept} 个`
  });
}

async function deleteCurrentProjectCache() {
  log('准备删除当前项目缓存...');
  await runCacheAction({
    action: () => window.momoVoiceSub.deleteCurrentProjectCache(),
    confirmMessage: '删除当前项目的所有配音缓存后，该项目时间线中已插入的配音素材将变为离线。确定继续吗？',
    successMessage: (result) => `已删除当前项目缓存 ${result.deleted} 个文件。`
  });
}

async function deleteAllProjectCache() {
  log('准备删除全部项目缓存...');
  await runCacheAction({
    action: () => window.momoVoiceSub.deleteAllProjectCache(),
    confirmMessage: '删除所有项目的配音缓存后，时间线中已插入的配音素材将变为离线。试听缓存不会被删除。确定继续吗？',
    successMessage: (result) => `已删除所有项目缓存 ${result.deleted} 个文件。`
  });
}

async function openCacheFolder() {
  try {
    setBusy(true);
    const result = await window.momoVoiceSub.openCacheFolder();
    if (result && result.ok) {
      log(`已打开缓存目录: ${result.cacheDir}`);
    }
  } catch (error) {
    log(`打开缓存目录失败: ${friendlyErrorMessage(error)}`);
  } finally {
    setBusy(false);
  }
}

// ─── 检查更新 ───

/** 比较两个版本号字符串（格式：主.次.修订），返回 1 表示 a > b，-1 表示 a < b，0 表示相等 */
function compareVersion(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const na = pa[i] || 0;
    const nb = pb[i] || 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

const PROD_BASE_URL = 'https://momovoicesub.sxrec.com';
const VERSION_PATTERN = /^\d+(\.\d+)+$/;
const UPDATE_CHECK_TIMEOUT_MS = 6000;

async function checkForUpdate(manual = false) {
  state.updateStatus = 'checking';
  renderUpdateStatus();
  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), UPDATE_CHECK_TIMEOUT_MS) : null;
    let resp;
    try {
      resp = await fetch(`${PROD_BASE_URL}/api/version`, {
        cache: 'no-cache',
        ...(controller ? { signal: controller.signal } : {}),
      });
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();
    const remoteVersion = String(data.dr_version || '').trim().replace(/^v/i, '');
    if (!VERSION_PATTERN.test(remoteVersion)) throw new Error(`无效的远程 DR 版本号: ${remoteVersion || '(空)'}`);
    state.updateLatestVersion = remoteVersion;
    const downloadUrl = data.download_url || PROD_BASE_URL;
    state.updateDownloadUrl = downloadUrl;

    const cmp = compareVersion(remoteVersion, state.appVersion);
    if (cmp > 0) {
      state.updateStatus = 'available';
      // 弹出更新提示弹窗
      showUpdateDialog({
        currentVersion: state.appVersion,
        latestVersion: remoteVersion,
        downloadUrl,
      });
    } else {
      state.updateStatus = 'latest';
      if (manual) showToast('已是最新版本', 'ok');
    }
  } catch (e) {
    log('检查更新失败: ' + (e && e.message ? e.message : e));
    state.updateStatus = 'error';
    if (manual) showToast('检查更新失败', 'error');
  }
  renderUpdateStatus();
}

/**
 * 弹出新版本更新提醒弹窗
 */
function showUpdateDialog({ currentVersion, latestVersion, downloadUrl }) {
  if (document.querySelector('.update-dialog-overlay')) return;

  const url = downloadUrl || PROD_BASE_URL;

  const overlay = document.createElement('div');
  overlay.className = 'popup-overlay confirm-dialog-overlay update-dialog-overlay';

  const panel = document.createElement('div');
  panel.className = 'popup-panel popup-sm confirm-dialog-panel';

  const iconWrap = document.createElement('div');
  iconWrap.className = 'confirm-dialog-icon';
  iconWrap.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#818cf8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v8"/><path d="m16 6-4-4-4 4"/><circle cx="12" cy="12" r="10"/></svg>';

  const content = document.createElement('div');
  content.className = 'confirm-dialog-content';

  const titleEl = document.createElement('div');
  titleEl.className = 'confirm-dialog-message';
  titleEl.textContent = '发现新版本可用';
  content.appendChild(titleEl);

  const detailEl = document.createElement('div');
  detailEl.className = 'confirm-dialog-detail';
  detailEl.style.lineHeight = '1.6';
  detailEl.innerHTML = `当前版本：<span style="color:var(--text-muted)">v${escHtml(currentVersion || '')}</span><br>最新版本：<span style="color:#4ade80;font-weight:700">v${escHtml(latestVersion || '')}</span><br><br>新版本已发布，建议前往官网下载以获得最新功能与优化。`;
  content.appendChild(detailEl);

  const body = document.createElement('div');
  body.className = 'confirm-dialog-body';
  body.appendChild(iconWrap);
  body.appendChild(content);

  const actions = document.createElement('div');
  actions.className = 'confirm-dialog-actions';

  const laterBtn = document.createElement('button');
  laterBtn.className = 'btn btn-secondary';
  laterBtn.textContent = '稍后再说';

  const downloadBtn = document.createElement('button');
  downloadBtn.className = 'btn btn-primary';
  downloadBtn.textContent = '前往下载';

  actions.appendChild(laterBtn);
  actions.appendChild(downloadBtn);

  panel.appendChild(body);
  panel.appendChild(actions);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);

  function close() {
    overlay.remove();
    document.removeEventListener('keydown', escHandler);
  }
  function escHandler(e) {
    if (e.key === 'Escape') close();
  }

  laterBtn.addEventListener('click', close);
  downloadBtn.addEventListener('click', () => {
    window.momoVoiceSub.openExternal(url);
    close();
  });
  overlay.addEventListener('click', (e) => { if (e.target === overlay && _backdropMouseDownTarget === overlay) close(); });
  document.addEventListener('keydown', escHandler);

  requestAnimationFrame(() => {
    downloadBtn.focus();
  });
}

function renderUpdateStatus() {
  const el = document.getElementById('updateStatus');
  const verNumEl = document.querySelector('#appVersion .app-version-num');
  if (!el) return;
  el.className = 'update-status';
  // 重置版本号颜色
  if (verNumEl) verNumEl.classList.remove('app-version-latest');
  switch (state.updateStatus) {
    case 'idle':
      el.textContent = '';
      el.className += ' update-status-hidden';
      break;
    case 'checking':
      el.textContent = '检查更新中...';
      el.className += ' update-status-checking';
      break;
    case 'latest':
      // 已是最新：不显示额外文字，仅版本号变绿
      if (verNumEl) verNumEl.classList.add('app-version-latest');
      el.textContent = '';
      el.className += ' update-status-hidden';
      break;
    case 'available':
      el.innerHTML = `发现新版本 v${state.updateLatestVersion} — <a class="update-link" href="javascript:void(0)" id="updateLink">前往下载</a>`;
      el.className += ' update-status-available';
      break;
    case 'error':
      el.textContent = '';
      el.className += ' update-status-hidden';
      break;
  }
  // 为新版本绑定跳转链接
  const linkEl = document.getElementById('updateLink');
  if (linkEl) {
    linkEl.addEventListener('click', () => {
      const url = state.updateDownloadUrl || PROD_BASE_URL;
      window.momoVoiceSub.openExternal(url);
    });
  }
}

// ─── Refresh State ───

async function refreshState() {
  try {
    const appState = await window.momoVoiceSub.getState();
    state.appVersion = appState.version || '';
    const settingsBtn = document.querySelector('.nav-btn[data-tab="settings"]');
    if (settingsBtn && state.appVersion) {
      settingsBtn.setAttribute('data-tooltip', `插件设置 v${state.appVersion}`);
    }
    state.settings = appState.settings;
    state.voices = appState.settings.voices || [];
    state.subtitleTracks = appState.resolve.subtitleTracks || [];
    state.audioTracks = appState.resolve.audioTracks || [];

    // 检测时间线切换：若与上次缓存的时间线名不同，则视为切到了新时间线，
    // 此时 selectedSubtitleTrack / 已加载的字幕列表都应失效（已导入的 SRT 保留）。
    const timelineChanged = !!appState.resolve.timelineName
      && state.currentTimelineName
      && state.currentTimelineName !== appState.resolve.timelineName;
    state.currentTimelineName = appState.resolve.timelineName || '';

    // 时间线切换后，若当前未处于 SRT 模式，则原 selectedSubtitleTrack 多半
    // 不再属于新时间线，需重置；SRT 模式不受时间线切换影响，保留。
    if (timelineChanged && state.selectedSubtitleTrack !== 'srt') {
      state.selectedSubtitleTrack = null;
      state.loadedSubtitleTrack = null;
    }
    // 选中字幕轨已不在新时间线里（或本身为 null）时，回退到第一条
    if (!state.selectedSubtitleTrack && state.subtitleTracks.length > 0) {
      state.selectedSubtitleTrack = String(state.subtitleTracks[0].index);
    }
    // 若选中了不存在的字幕轨（且不是 SRT 模式），清空选中
    if (state.selectedSubtitleTrack
      && state.selectedSubtitleTrack !== 'srt'
      && !state.subtitleTracks.some(t => String(t.index) === state.selectedSubtitleTrack)) {
      state.selectedSubtitleTrack = null;
      state.loadedSubtitleTrack = null;
    }
    state.polyphonicDict = sanitizePolyphonicDict(appState.settings.polyphonicDict || []);
    // 加载内置多音字字典（仅加载一次，数据源为打包内的 polyphonic-builtin.json）
    if (!state.builtinPolyDict.length) {
      try {
        state.builtinPolyDict = await window.momoVoiceSub.loadBuiltinPoly() || [];
      } catch (e) {
        log('加载内置多音字字典失败: ' + (e && e.message ? e.message : e));
        state.builtinPolyDict = [];
      }
    }
    renderBuiltinPolyTable();
    // 页脚版本号：「momoVoicesub」为指向官网的超链接
    const appVersionEl = $('appVersion');
    if (appVersionEl) {
      appVersionEl.innerHTML = state.appVersion
        ? `默默配音助手（<a id="appVersionLink" class="app-version-link" href="javascript:void(0)">momoVoicesub</a>） <span id="appVersionNumber" class="app-version-num">v${state.appVersion}</span>`
        : '';
      const linkEl = $('appVersionLink');
      if (linkEl) {
        linkEl.addEventListener('click', () => {
          window.momoVoiceSub.openExternal('https://momovoicesub.sxrec.com/');
        });
      }
      $('appVersionNumber')?.addEventListener('click', () => checkForUpdate(true));
    }

    showNodeWarning(appState.nodeWarning);

    const resolveOk = appState.resolve.ok;
    const dot = $('resolveDot');
    const statusBtn = $('sidebarStatusBtn');
    const pHeaderText = $('projectHeaderText');
    const statusLabel = $('resolveStatusText');

    if (resolveOk) {
      dot.className = 'dot connected';
      const label = `${appState.resolve.projectName} / ${appState.resolve.timelineName}`;
      if (statusBtn) statusBtn.removeAttribute('title');
      if (statusLabel) statusLabel.textContent = `${appState.resolve.timelineName} (点击刷新)`;
      if (pHeaderText) pHeaderText.textContent = label;
    } else {
      dot.className = 'dot error';
      const errorMsg = appState.resolve.error || '连接失败';
      if (statusBtn) statusBtn.removeAttribute('title');
      if (statusLabel) statusLabel.textContent = `${errorMsg} (点击刷新状态)`;
      if (pHeaderText) pHeaderText.textContent = errorMsg;
    }

    loadSettingsToForm();
    populateTrackTags();
    populateVoices();

    // 首次安装 / 音色列表为空时，自动从公开接口获取（不阻塞初始化）
    if (!state.voices || state.voices.length === 0) {
      window.momoVoiceSub.listVoices({}).then(async (voices) => {
        if (voices && voices.length > 0) {
          state.voices = voices;
          populateVoices();
        }
      }).catch(err => log(`自动获取音色列表失败: ${err.message || err}`));
    }
    // 启动时自动将当前通道的默认预设应用到两个面板上（仅限非本地部署通道）
    if (!state.initialized && !isLocalChannelActive()) {
      const channelPresets = getChannelPresets();
      const targetPreset = channelPresets.find(p => p.id === state.defaultPresetId) || channelPresets[0];
      if (targetPreset) {
        applyPresetToPanel('subtitle', targetPreset.id);
        applyPresetToPanel('manual', targetPreset.id);
        const subSel = $('subtitlePresetSelect');
        const manSel = $('manualPresetSelect');
        if (subSel) subSel.value = targetPreset.id;
        if (manSel) manSel.value = targetPreset.id;
      }
    }
    state.initialized = true;
    captureSettingsBaseline();
    renderPolyDictTable();
    // 仅当当前是本地部署通道时同步一次引擎进程状态
    if (isLocalChannelActive()) {
      refreshEngineStatus();
    }

    if (state.selectedSubtitleTrack === 'srt') {
      // SRT 模式：保持已有字幕列表不变，仅刷新按钮可见性
      updateImportSrtBtnVisibility();
    } else if (state.selectedSubtitleTrack && state.subtitleTracks.some(t => String(t.index) === state.selectedSubtitleTrack)) {
      loadSubtitleTable();
      updateImportSrtBtnVisibility();
    } else {
      // 当前时间线无字幕轨且未导入 SRT：清空残留字幕列表，显示「无字幕轨」占位
      // 注意：已导入的 SRT 内容保留在 state.srtItems 中，重启后不再保留（符合需求）
      state.subtitleItems = [];
      state.subtitleAnnotations = new Map();
      state.disabledFrames = new Set();
      state.linkedFrames = new Set();
      state.loadedSubtitleTrack = null;
      const wrap = $('subtitleTable');
      if (wrap) wrap.innerHTML = '<div class="table-placeholder">当前时间线无字幕轨，可点击「📂 导入SRT」加载本地字幕</div>';
      updateImportSrtBtnVisibility();
    }
  } catch (error) {
    log(friendlyErrorMessage(error));
  }
}

// ─── Log Actions ───

async function copyLog() {
  try {
    await window.momoVoiceSub.copyLog($('logOutput').textContent);
    log('运行日志已复制到剪贴板');
    showToast('运行日志已复制到剪贴板', 'ok');
  } catch (error) { log(friendlyErrorMessage(error)); }
}

async function exportLog() {
  try {
    const result = await window.momoVoiceSub.exportLog($('logOutput').textContent);
    if (!result.canceled) { log(`运行日志已导出：${result.filePath}`); showToast('运行日志已导出', 'ok'); }
  } catch (error) { log(friendlyErrorMessage(error)); }
}

function clearLog() { $('logOutput').textContent = ''; }

// ─── Quick Poly List (Manual Sidebar) ───

function renderQuickPolyList() {
  const list = $('polyQuickList');
  if (!list) return;
  const dict = state.polyphonicDict || [];
  if (!dict.length) {
    list.innerHTML = '<div class="poly-quick-empty">暂无自定义词条</div>';
    return;
  }
  list.innerHTML = dict.slice(0, 8).map(e =>
    `<div class="poly-quick-item">
      <div>
        <span class="poly-q-char">${escapeHtml(e.char)}</span>
        <span class="poly-q-pinyin">${escapeHtml(e.pinyin)}</span>
      </div>
      <span class="poly-q-context">${escapeHtml((e.context || '').slice(0, 12))}</span>
    </div>`
  ).join('');
}

// ─── Event Setup ───

function setupEvents() {
  document.querySelectorAll('.nav-btn[data-tab]').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn[data-tab]').forEach(item => item.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(item => item.classList.remove('active'));
      button.classList.add('active');
      $(button.dataset.tab).classList.add('active');

      // 跟踪当前激活的标签页，供 setBusy 选择正确的触发按钮
      state.currentTab = button.dataset.tab;

      // 切到设置页时，根据登录状态自动切换"连接设置"选项卡：
      // 已登录云端 → 显示"登录账号"面板；未登录 → 显示"自填 Key"面板
      if (button.dataset.tab === 'settings') {
        autoSelectAuthTab();
      }
    });
  });

  const handleRefresh = async () => {
    try { await refreshState(); showRefreshHint(); }
    catch { showRefreshHint('刷新失败'); }
  };
  const statusBtnEl = $('sidebarStatusBtn');
  if (statusBtnEl) statusBtnEl.addEventListener('click', handleRefresh);

  bindAboutPopup();

  $('saveSettings').addEventListener('click', saveSettings);
  $('testAzure').addEventListener('click', testAzure);
  $('openDevTools').addEventListener('click', openDevTools);
  $('showLogPanel').addEventListener('click', toggleLogPanel);
  $('deleteUnusedCache').addEventListener('click', deleteUnusedCache);
  $('deleteCurrentProjectCache').addEventListener('click', deleteCurrentProjectCache);
  $('deleteAllProjectCache').addEventListener('click', deleteAllProjectCache);
  $('openCacheFolder').addEventListener('click', openCacheFolder);
  $('generateSubtitles').addEventListener('click', generateSubtitles);
  $('insertManual').addEventListener('click', insertManual);
  $('copyLog').addEventListener('click', copyLog);
  $('exportLog').addEventListener('click', exportLog);
  $('clearLog').addEventListener('click', clearLog);
  $('toggleExpandLog').addEventListener('click', () => {
    // 右上角按钮：直接关闭整个日志面板（而非收起/展开切换）
    const logPanel = document.querySelector('.log-panel');
    if (logPanel) {
      logPanel.classList.remove('visible');
    }
  });

  const taEl = $('manualText');
  const hlEl = $('manualTextHighlight');
  if (taEl && hlEl) {
    taEl.addEventListener('input', () => {
      const newPlain = taEl.value;
      state.manualTextWithAnnotations = syncAnnotatedText(state.manualTextWithAnnotations, newPlain);
      updateManualHighlighter();
    });

    // 绑定「一键清空」按钮点击逻辑，支持快速文字清除
    const clearBtn = $('manualClearText');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        taEl.value = '';
        state.manualTextWithAnnotations = '';
        updateManualHighlighter();
        showToast('已清空文本输入框', 'ok');
      });
    }

    // 绑定手动预览区的点击事件委托，实现极致的一键撤销与重新弹窗修改
    hlEl.addEventListener('click', (e) => {
      const removeBtn = e.target.closest('.ann-remove');
      const polyTag = e.target.closest('.poly-highlight');
      const pauseTag = e.target.closest('.ann-pause');

      if (removeBtn) {
        // 1. 点击了右上角微型 "×" 按钮，直接撤销抹除该标注
        e.stopPropagation();
        const idx = parseInt(removeBtn.dataset.idx, 10);
        state.manualTextWithAnnotations = removeAnnotationByIndex(state.manualTextWithAnnotations, idx);

        const { cleanText } = parseTextAndGenerateAnnotations(state.manualTextWithAnnotations);
        taEl.value = cleanText;
        updateManualHighlighter();
        showToast('已撤销配置', 'ok');

      } else if (polyTag) {
        // 2. 点击了多音字标签本身，重新弹出拼音选择弹窗修改
        const idx = parseInt(polyTag.dataset.idx, 10);
        const char = polyTag.textContent.slice(0, 1);

        openPolyPopup({
          title: `修改「${char}」的读音`,
          char,
          onSelect: (entry) => {
            const phonetic = entry.phonetic || entry.pinyin;
            state.manualTextWithAnnotations = updateAnnotationByIndex(state.manualTextWithAnnotations, idx, phonetic);

            const { cleanText } = parseTextAndGenerateAnnotations(state.manualTextWithAnnotations);
            taEl.value = cleanText;
            updateManualHighlighter();
            showToast(`发音已修改为 ${entry.pinyin}`, 'ok');
            $('polyPopup').classList.add('hidden');
          }
        });

      } else if (pauseTag) {
        // 3. 点击了停顿标签本身，重新弹出停顿选择弹窗修改
        const idx = parseInt(pauseTag.dataset.idx, 10);
        openPausePopup((duration) => {
          state.manualTextWithAnnotations = updateAnnotationByIndex(state.manualTextWithAnnotations, idx, duration);

          const { cleanText } = parseTextAndGenerateAnnotations(state.manualTextWithAnnotations);
          taEl.value = cleanText;
          updateManualHighlighter();
          showToast(`停顿已设为 ${PAUSE_LABELS[duration] || duration}`, 'ok');
        });
      }
    });
  }
  $('manualSingleCorrect').addEventListener('click', handleManualSingleCorrect);
  $('manualBatchCorrect').addEventListener('click', handleManualBatchCorrect);
  $('manualInsertPause').addEventListener('click', handleManualInsertPause);

  $('subtitleSingleCorrect').addEventListener('click', handleSubtitleSingleCorrect);
  $('subtitleBatchCorrect').addEventListener('click', handleSubtitleBatchCorrect);
  $('subtitleInsertPause').addEventListener('click', handleSubtitleInsertPause);
  $('subtitleImportSrtBtn')?.addEventListener('click', importSrtFile);
  $('subtitleDisableAllBtn').addEventListener('click', toggleDisableAll);
  $('subtitleClearLinkBtn')?.addEventListener('click', clearAllSubtitleLinks);
  $('subtitleModeLabel').addEventListener('click', () => {
    if (activeSubtitleFrame !== null) {
      activeSubtitleFrame = null;
      suppressActivation = true;
      renderSubtitleTable();
      setTimeout(() => { suppressActivation = false; }, 0);
    }
  });

  $('addPolyEntry').addEventListener('click', openAddPolyEntry);

  // 导出自定义多音字词典（格式与 PR 版互通）
  $('exportPolyDict').addEventListener('click', async () => {
    const dict = state.polyphonicDict || [];
    if (!dict.length) {
      showToast('当前没有自定义词条可导出', 'info');
      return;
    }
    try {
      const result = await window.momoVoiceSub.exportPolyDict(dict);
      if (result && !result.canceled) {
        showToast(`已导出 ${dict.length} 条自定义词条`, 'ok');
        log(`自定义多音字词典已导出：${result.filePath}`);
      }
    } catch (error) {
      log('导出自定义多音字词典失败: ' + error.message);
      showToast('导出失败：' + error.message, 'error');
    }
  });

  // 导入自定义多音字词典（兼容 DR/PR 版导出的格式）
  $('importPolyDict').addEventListener('click', async () => {
    try {
      const result = await window.momoVoiceSub.importPolyDict();
      if (!result || result.canceled) return;

      const imported = (Array.isArray(result.entries) ? result.entries : [])
        .filter(e => e && e.char && (e.phonetic || e.pinyin));
      if (!imported.length) {
        showToast('导入文件中没有有效的词条', 'info');
        return;
      }
      const confirmed = await showConfirmPopup(`将导入 ${imported.length} 条词条（涉及 ${new Set(imported.map(e => e.char)).size} 个字）。\n若导入的汉字在本机词典中已存在，其读音将以导入内容覆盖；其他汉字的读音保持不变。是否继续？`);
      if (!confirmed) return;

      // 合并：导入词条中出现的 char 覆盖本机对应条目，其余保留
      const importedChars = new Set(imported.map(e => e.char));
      const keepExisting = (state.polyphonicDict || []).filter(e => !importedChars.has(e.char));
      state.polyphonicDict = [...keepExisting, ...imported];
      renderPolyDictTable();
      renderQuickPolyList();
      await savePolyDictAutomatically();
      showToast(`已导入 ${imported.length} 条自定义词条`, 'ok');
      log(`自定义多音字词典已导入：${result.filePath}`);
    } catch (error) {
      log('导入自定义多音字词典失败: ' + error.message);
      showToast('导入失败：' + error.message, 'error');
    }
  });

  $('polyEntrySave').addEventListener('click', async () => {
    const char = $('polyEntryChar').value.trim();
    if (!char) { log('请填写汉字'); showToast('请填写汉字', 'info'); return; }

    // 过滤出有有效拼音输入的行
    const validRows = activePinyinRows.filter(row => row.phonetic.trim());
    if (!validRows.length) {
      log('请至少填写一个拼音');
      showToast('请至少填写一个拼音', 'info');
      return;
    }

    // 校验和转换拼音格式
    const entries = [];
    for (let i = 0; i < validRows.length; i++) {
      const row = validRows[i];
      const phoneticInput = row.phonetic.trim();

      // 检验拼音数字声调格式是否正确（例如必须以 1-5 的数字结尾）
      const cleaned = phoneticInput.replace(/\s+/g, '').toLowerCase();
      if (!/^([a-züü]+)[1-5]$/.test(cleaned)) {
        log(`拼音格式不正确: "${phoneticInput}"。请使用带声调数字的格式，如 xing 2 或 de 5`);
        showToast(`拼音 "${phoneticInput}" 格式不正确。请使用带声调数字格式，如 xing 2`, 'error');
        return;
      }

      const phonetic = cleaned.replace(/^([a-züü]+)([1-5])$/, '$1 $2');
      const pinyin = phoneticToPinyin(phoneticInput);
      entries.push({
        char,
        pinyin,
        phonetic,
        context: row.context.trim()
      });
    }

    const editChar = $('polyEntrySave').dataset.editChar;
    if (editChar) {
      // 编辑模式下：先过滤清除掉原库中该汉字的所有读音记录，以实现全量覆盖更新
      state.polyphonicDict = state.polyphonicDict.filter(e => e.char !== editChar);
    }

    // 将新生成的一个或多个读音实体项追加到词典中
    state.polyphonicDict.push(...entries);

    renderPolyDictTable();
    renderQuickPolyList();
    $('polyEntryPopup').classList.add('hidden');

    // 全自动、无缝静默落盘保存到硬盘，消除丢失Bug
    await savePolyDictAutomatically();
  });

  $('polyEntryCancel').addEventListener('click', () => $('polyEntryPopup').classList.add('hidden'));
  $('polyEntryClose').addEventListener('click', () => $('polyEntryPopup').classList.add('hidden'));
  $('polyPopupClose').addEventListener('click', () => $('polyPopup').classList.add('hidden'));
  $('pausePopupClose').addEventListener('click', () => $('pausePopup').classList.add('hidden'));
  const openPolyBtn = $('openPolyDictFromManual');
  if (openPolyBtn) {
    openPolyBtn.addEventListener('click', () => {
      document.querySelectorAll('.nav-btn[data-tab]').forEach(item => item.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach(item => item.classList.remove('active'));
      document.querySelector('.nav-btn[data-tab="settings"]').classList.add('active');
      $('settings').classList.add('active');
    });
  }

  for (const id of ['azureRegion', 'azureKey', 'rememberKey', 'localServiceType',
    'localRootDir', 'localPort',
    'localPythonPath', 'localScript',
    'localTextLang']) {
    const el = $(id);
    if (el) {
      el.addEventListener('input', updateSaveButton);
      el.addEventListener('change', updateSaveButton);
    }
  }

  if ($('saveLocalSettings')) {
    $('saveLocalSettings').addEventListener('click', saveSettings);
  }

  bindLocalEngineControls();
  bindLocalVoiceEditor();

  // 引擎进程实时日志
  if (typeof window.momoVoiceSub.onEngineLog === 'function') {
    window.momoVoiceSub.onEngineLog(appendEngineLog);
  }

  // 新增音色 → 打开音色编辑器
  $('addLocalVoiceBtn')?.addEventListener('click', () => {
    openVoiceEditor(null);
  });

  // 通道启用按钮互斥切换与保存
  document.querySelectorAll('.channel-enable-btn').forEach((button) => {
    button.addEventListener('click', async (e) => {
      e.preventDefault();
      const targetChannel = button.dataset.enableChannel;
      const currentChannel = getEffectiveChannel();
      if (targetChannel === currentChannel) return;

      // 软校验提示（不阻断操作）
      if (targetChannel === 'azure' && !state.settings?.hasAzureKey && !$('azureKey').value.trim()) {
        showToast('尚未保存 Azure 密钥，启用后配音可能失败，建议先填写并保存', 'info');
      } else if (targetChannel === 'cloud') {
        const cloudState = await window.momoVoiceSub.cloudGetState().catch(() => ({ isLoggedIn: false }));
        if (!cloudState?.isLoggedIn) {
          showToast('尚未登录云端账号，启用后配音可能失败，建议先登录', 'info');
        }
      } else if (targetChannel === 'local' && !isLocalConfigured()) {
        showToast('尚未配置整合包目录，建议先选择目录并启动服务', 'info');
      }

      state.settings = { ...(state.settings || {}), activeChannel: targetChannel };
      await saveSettings();
      const channelLabel = targetChannel === 'local' ? '本地部署' : (targetChannel === 'cloud' ? '登录账号' : '自填 Key');
      showToast(`已切换至通道：${channelLabel}`, 'ok');
    });
  });

  // 绑定参数预设选择和保存事件
  for (const prefix of ['subtitle', 'manual']) {
    const sel = $(`${prefix}PresetSelect`);
    const btn = $(`save${prefix.charAt(0).toUpperCase() + prefix.slice(1)}Preset`);
    if (sel) {
      sel.addEventListener('change', (e) => {
        applyPresetToPanel(prefix, e.target.value, { userAction: true });
      });
    }
    if (btn) {
      btn.addEventListener('click', () => {
        savePresetFromPanel(prefix);
      });
    }
  }

  const azureKeyEl = $('azureKey');
  if (azureKeyEl) {
    azureKeyEl.addEventListener('focus', () => {
      if (azureKeyEl.value === '__SAVED_KEY_PLACEHOLDER__') {
        azureKeyEl.value = '';
        updateSaveButton();
      }
    });
    azureKeyEl.addEventListener('blur', () => {
      if (azureKeyEl.value.trim() === '') {
        if (state.settings && state.settings.hasAzureKey) {
          azureKeyEl.value = '__SAVED_KEY_PLACEHOLDER__';
          updateSaveButton();
        }
      }
    });
  }

  for (const id of ['subtitleRate', 'subtitlePitch', 'subtitleStyledegree', 'subtitleVolume',
    'manualRate', 'manualPitch', 'manualStyledegree', 'manualVolume']) {
    const el = $(id);
    if (el) {
      el.addEventListener('input', updateRangeLabels);
      el.addEventListener('change', updateRangeLabels);
    }
  }

  $('polyDictSearch').addEventListener('input', renderPolyDictTable);
  $('polyBuiltinSearch').addEventListener('input', renderBuiltinPolyTable);

  // 多音字字典管理：内置/自定义选项卡切换
  document.querySelectorAll('.poly-dict-tab').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.poly-dict-tab').forEach(item => item.classList.remove('active'));
      document.querySelectorAll('.poly-dict-panel').forEach(item => item.classList.remove('active'));
      button.classList.add('active');
      const panel = document.querySelector(`.poly-dict-panel[data-poly-panel="${button.dataset.polyTab}"]`);
      if (panel) panel.classList.add('active');
      // 切换到内置选项卡时重新渲染，以适应当前窗口宽度的列数
      if (button.dataset.polyTab === 'builtin') renderBuiltinPolyTable();
    });
  });

  // 连接设置：自填 Key / 登录账号 / 本地部署 选项卡切换
  document.querySelectorAll('.auth-tab').forEach((button) => {
    button.addEventListener('click', () => {
      document.querySelectorAll('.auth-tab').forEach(item => item.classList.remove('active'));
      document.querySelectorAll('.auth-panel').forEach(item => item.classList.remove('active'));
      document.querySelectorAll('.auth-tab').forEach(item => item.setAttribute('aria-selected', 'false'));
      button.classList.add('active');
      button.setAttribute('aria-selected', 'true');
      const panel = document.querySelector(`.auth-panel[data-auth-panel="${button.dataset.authTab}"]`);
      if (panel) panel.classList.add('active');

      updateLocalHeaderStatus();
    });
  });

  // 登录弹窗：打开/关闭
  const openLoginPopup = () => {
    const popup = $('loginPopup');
    if (!popup) return;
    popup.classList.remove('hidden');
    const emailInput = $('loginEmail');
    if (emailInput) setTimeout(() => emailInput.focus(), 50);
  };
  const closeLoginPopup = () => {
    const popup = $('loginPopup');
    if (popup) popup.classList.add('hidden');
  };
  const openLoginPopupBtn = $('openLoginPopup');
  if (openLoginPopupBtn) openLoginPopupBtn.addEventListener('click', openLoginPopup);
  const loginPopupCloseBtn = $('loginPopupClose');
  if (loginPopupCloseBtn) loginPopupCloseBtn.addEventListener('click', closeLoginPopup);

  // ═══ 云端账号：刷新账号状态 + 配额显示 ═══

  /**
   * 根据当前 activeChannel 设置或认证状态自动切换"连接设置"的选项卡：
   *   1. 显式设置 activeChannel: 'local' → 'local', 'cloud' → 'account', 'azure' → 'apikey'
   *   2. 未显式设置时隐式推断：
   *      a. 有自填 Azure Key → "自填 Key" (apikey)
   *      b. 已登录云端 → "登录账号" (account)
   *      c. 有 local 配置 → "本地部署" (local)
   *      d. 默认 → "自填 Key" (apikey)
   * 仅在用户切到设置页时触发，不干扰用户手动切换。
   */
  async function autoSelectAuthTab() {
    try {
      const explicit = state.settings?.activeChannel;
      let targetTab = 'apikey';
      if (explicit === 'local') {
        targetTab = 'local';
      } else if (explicit === 'cloud') {
        targetTab = 'account';
      } else if (explicit === 'azure') {
        targetTab = 'apikey';
      } else {
        if (state.settings?.hasAzureKey) {
          targetTab = 'apikey';
        } else {
          const cloudState = await window.momoVoiceSub.cloudGetState().catch(() => ({ isLoggedIn: false }));
          if (cloudState?.isLoggedIn) {
            targetTab = 'account';
          } else if (state.settings?.localTts?.baseUrl && Array.isArray(state.settings?.localTts?.voices) && state.settings.localTts.voices.length > 0) {
            targetTab = 'local';
          } else {
            targetTab = 'apikey';
          }
        }
      }
      const tabBtn = document.querySelector(`.auth-tab[data-auth-tab="${targetTab}"]`);
      if (tabBtn && !tabBtn.classList.contains('active')) {
        tabBtn.click();
      }
    } catch {
      // 查询失败时不干扰默认状态（保持"自填 Key"激活）
    }
  }

  async function refreshCloudAccount() {
    const loadingDiv = $('accountLoading');
    const loggedOutDiv = $('accountLoggedOut');
    const loggedInDiv = $('accountLoggedIn');
    if (!loggedOutDiv || !loggedInDiv) return;

    // 进入加载态：隐藏 loggedOut/loggedIn，显示 loading
    // 避免 DOMContentLoaded 后异步查询期间闪现"登录账号"按钮
    if (loadingDiv) loadingDiv.classList.remove('hidden');
    loggedOutDiv.classList.add('hidden');
    loggedInDiv.classList.add('hidden');

    try {
      const state = await window.momoVoiceSub.cloudGetState();
      if (!state.isLoggedIn) {
        if (loadingDiv) loadingDiv.classList.add('hidden');
        loggedOutDiv.classList.remove('hidden');
        return;
      }

      // 已登录，获取配额
      const quotaRes = await window.momoVoiceSub.cloudGetQuota();
      if (!quotaRes.isLoggedIn) {
        // token 过期
        if (loadingDiv) loadingDiv.classList.add('hidden');
        loggedOutDiv.classList.remove('hidden');
        showToast('登录已过期，请重新登录', 'info');
        openLoginPopup();
        return;
      }

      if (loadingDiv) loadingDiv.classList.add('hidden');
      loggedOutDiv.classList.add('hidden');
      loggedInDiv.classList.remove('hidden');

      // 更新账号信息
      const emailEl = $('accountEmail');
      if (emailEl) emailEl.textContent = state.email || quotaRes.quota?.email || 'user@example.com';

      const planBadge = $('accountPlanBadge');
      if (planBadge) {
        const plan = quotaRes.quota?.plan || 'free';
        planBadge.textContent = plan === 'free' ? '免费版' : (plan === 'pro' ? '专业版' : plan);
      }

      const planExpire = $('accountPlanExpire');
      if (planExpire) {
        const exp = quotaRes.quota?.expires_at;
        planExpire.textContent = exp ? `有效期至 ${new Date(exp).toLocaleDateString()}` : '长期有效';
      }

      // 更新配额显示
      const std = quotaRes.quota?.std_chars;
      if (std) {
        const stdLabelEl = $('quotaStdLabel');
        if (stdLabelEl) stdLabelEl.textContent = `标准语音（${std.reset_period === 'monthly' ? '本月' : '终身'}）`;
        const leftEl = $('quotaCharsLeft');
        const totalEl = $('quotaCharsTotal');
        const barEl = $('quotaCharsBar');
        if (leftEl) leftEl.textContent = (std.remaining ?? 0).toLocaleString();
        if (totalEl) totalEl.textContent = (std.total ?? 0).toLocaleString();
        if (barEl && std.total > 0) {
          const pct = Math.max(0, Math.min(100, (std.remaining / std.total) * 100));
          barEl.style.width = `${pct}%`;
        }
      }

      // 神经语音配额
      const neural = quotaRes.quota?.neural_chars;
      if (neural) {
        const neuralLabelEl = $('quotaNeuralLabel');
        if (neuralLabelEl) neuralLabelEl.textContent = `神经语音（${neural.reset_period === 'monthly' ? '本月' : '终身'}）`;
        const nLeftEl = $('quotaNeuralLeft');
        const nTotalEl = $('quotaNeuralTotal');
        const nBarEl = $('quotaNeuralBar');
        if (nLeftEl) nLeftEl.textContent = (neural.remaining ?? 0).toLocaleString();
        if (nTotalEl) nTotalEl.textContent = (neural.total ?? 0).toLocaleString();
        if (nBarEl && neural.total > 0) {
          const nPct = Math.max(0, Math.min(100, (neural.remaining / neural.total) * 100));
          nBarEl.style.width = `${nPct}%`;
        }
      }

      const dev = quotaRes.quota?.devices;
      if (dev) {
        const devEl = $('quotaDevices');
        const devMaxEl = $('quotaDevicesMax');
        if (devEl) devEl.textContent = String(dev.count ?? 0);
        if (devMaxEl) devMaxEl.textContent = dev.is_unlimited ? '无限制' : String(dev.max ?? 0);
      }

      // 已登录状态下，后台静默注册/刷新设备绑定（确保 Web 端能看到本机）
      window.momoVoiceSub.cloudRegisterDevice().catch(err => {
        log(`[云端] 设备注册失败: ${err.message}`);
      });
    } catch (err) {
      log(`[云端] 刷新账号状态失败: ${err.message}`);
      // 查询失败时降级为未登录状态（隐藏 loading，显示登录按钮）
      if (loadingDiv) loadingDiv.classList.add('hidden');
      loggedOutDiv.classList.remove('hidden');
      loggedInDiv.classList.add('hidden');
    }
  }

  // ═══ 登录表单：调用云端 API ═══
  const signinForm = $('loginSigninForm');
  if (signinForm) {
    signinForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = $('loginEmail')?.value?.trim();
      const password = $('loginPassword')?.value;
      if (!email || !password) {
        showToast('请输入邮箱和密码', 'error');
        return;
      }

      const submitBtn = signinForm.querySelector('.login-submit');
      const originalText = submitBtn?.textContent;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.classList.add('btn-loading');
        submitBtn.innerHTML = '<span class="btn-spinner"></span><span class="btn-loading-text">登录中...</span>';
      }

      try {
        await window.momoVoiceSub.cloudLogin(email, password);
        showToast('登录成功', 'ok');
        closeLoginPopup();
        if ($('loginPassword')) $('loginPassword').value = '';
        await refreshCloudAccount();
        // 自动切换到"登录账号"面板
        const accountTab = document.querySelector('.auth-tab[data-auth-tab="account"]');
        if (accountTab) accountTab.click();
      } catch (err) {
        showToast(err.message || '登录失败', 'error');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.classList.remove('btn-loading');
          submitBtn.textContent = originalText || '登录';
        }
      }
    });
  }

  // 微信登录（暂未启用）
  const wechatBtn = $('loginWechat');
  if (wechatBtn) {
    wechatBtn.addEventListener('click', () => {
      showToast('微信扫码登录暂未启用，请用邮箱登录', 'info');
    });
  }

  // 跳转到官网注册
  const signupWebLink = $('openSignupWeb');
  if (signupWebLink) {
    signupWebLink.addEventListener('click', (e) => {
      e.preventDefault();
      window.momoVoiceSub.openExternal(window.momoVoiceSub.webBaseUrl + '/login');
    });
  }

  // 忘记密码 → 跳转官网
  const forgotLink = $('loginForgot');
  if (forgotLink) {
    forgotLink.addEventListener('click', (e) => {
      e.preventDefault();
      window.momoVoiceSub.openExternal(window.momoVoiceSub.webBaseUrl + '/login');
    });
  }

  // 用户协议 → 在浏览器打开
  const termsLink = $('openTerms');
  if (termsLink) {
    termsLink.addEventListener('click', (e) => {
      e.preventDefault();
      window.momoVoiceSub.openExternal(window.momoVoiceSub.webBaseUrl + '/terms');
    });
  }

  // 隐私政策 → 在浏览器打开
  const privacyLink = $('openPrivacy');
  if (privacyLink) {
    privacyLink.addEventListener('click', (e) => {
      e.preventDefault();
      window.momoVoiceSub.openExternal(window.momoVoiceSub.webBaseUrl + '/privacy');
    });
  }

  // 退出登录
  const logoutBtn = $('accountLogout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      const confirmed = await showConfirmDialog({
        message: '确认退出云端登录？',
        detail: '退出后将无法使用云端配音配额，音色列表也会被清空。',
        confirmText: '退出登录',
        danger: true,
      });
      if (!confirmed) return;
      await window.momoVoiceSub.cloudLogout();
      // 退出后清空内存中的音色列表并重绘，让 UI 与实际可用状态一致
      state.voices = [];
      populateVoices();
      await refreshCloudAccount();
      showToast('已退出登录', 'info');
    });
  }

  // 刷新配额
  const refreshQuotaBtn = $('refreshQuota');
  if (refreshQuotaBtn) {
    refreshQuotaBtn.addEventListener('click', async () => {
      refreshQuotaBtn.disabled = true;
      try {
        await refreshCloudAccount();
        showToast('配额已刷新', 'ok');
      } catch (err) {
        showToast(err.message || '刷新失败', 'error');
      } finally {
        refreshQuotaBtn.disabled = false;
      }
    });
  }

  // 续费/升级 → 跳转官网
  const buyPlanBtn = $('openBuyPlan');
  if (buyPlanBtn) {
    buyPlanBtn.addEventListener('click', () => {
      window.momoVoiceSub.openExternal(window.momoVoiceSub.webBaseUrl + '/pricing');
    });
  }

  // 初始化时检查云端登录状态
  refreshCloudAccount().catch(err => log(`[云端] 初始化失败: ${err.message}`));

  window.addEventListener('beforeunload', () => {
    window.momoVoiceSub.cleanupResolveInterface();
  });

  window.momoVoiceSub.onLog((payload) => log(payload));

  document.addEventListener('click', (e) => {
    const pwToggleBtn = e.target && e.target.closest ? e.target.closest('.pw-toggle[data-pw-target]') : null;
    if (pwToggleBtn) {
      togglePw(pwToggleBtn.getAttribute('data-pw-target'));
      return;
    }
    if (e.target === $('polyPopup') && _backdropMouseDownTarget === $('polyPopup')) $('polyPopup').classList.add('hidden');
    if (e.target === $('pausePopup') && _backdropMouseDownTarget === $('pausePopup')) $('pausePopup').classList.add('hidden');
    if (e.target === $('loginPopup') && _backdropMouseDownTarget === $('loginPopup')) $('loginPopup').classList.add('hidden');
    if (e.target === $('aboutPopup') && _backdropMouseDownTarget === $('aboutPopup')) $('aboutPopup').classList.add('hidden');
    if (e.target === $('qrcodeZoomModal') && _backdropMouseDownTarget === $('qrcodeZoomModal')) $('qrcodeZoomModal').classList.add('hidden');
  });

  // Esc 键关闭弹窗（二维码放大、登录弹窗、关于弹窗）
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const qzm = $('qrcodeZoomModal');
      if (qzm && !qzm.classList.contains('hidden')) {
        qzm.classList.add('hidden');
        return;
      }
      const lp = $('loginPopup');
      if (lp && !lp.classList.contains('hidden')) lp.classList.add('hidden');
      const ap = $('aboutPopup');
      if (ap && !ap.classList.contains('hidden')) ap.classList.add('hidden');
    }
  });
}

function bindAboutPopup() {
  const openBtn = $('aboutBtn') || $('githubBtn');
  const popup = $('aboutPopup');
  const closeBtn = $('aboutPopupClose');
  if (!popup) return;

  const openPopup = () => {
    if ($('aboutAppVersion') && state.appVersion) {
      $('aboutAppVersion').textContent = `v${state.appVersion}`;
    }
    popup.classList.remove('hidden');
  };
  const closePopup = () => {
    popup.classList.add('hidden');
  };

  openBtn?.addEventListener('click', openPopup);
  $('openAboutLink')?.addEventListener('click', (event) => {
    event.preventDefault();
    openPopup();
  });
  closeBtn?.addEventListener('click', closePopup);

  $('aboutOfficialSiteLink')?.addEventListener('click', () => {
    window.momoVoiceSub.openExternal('https://momovoicesub.sxrec.com/');
  });

  $('aboutGithubRepoLink')?.addEventListener('click', () => {
    window.momoVoiceSub.openExternal('https://github.com/hcllmsx/momovoicesub');
  });

  // QQ 群二维码放大查看
  const qrcodeWrap = $('aboutQrcodeWrap');
  const qrcodeModal = $('qrcodeZoomModal');
  const qrcodeZoomImg = qrcodeModal?.querySelector('.qrcode-zoom-img');

  qrcodeWrap?.addEventListener('click', () => {
    qrcodeModal?.classList.remove('hidden');
  });

  const closeZoom = () => {
    qrcodeModal?.classList.add('hidden');
  };

  qrcodeZoomImg?.addEventListener('click', closeZoom);

  $('copyQqGroupBtn')?.addEventListener('click', async () => {
    const qqNumber = '967672306';
    try {
      if (window.momoVoiceSub?.copyLog) {
        await window.momoVoiceSub.copyLog(qqNumber);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(qqNumber);
      }
      showToast('QQ群号已复制到剪贴板: 967672306', 'ok');
    } catch {
      showToast('官方QQ群号: 967672306', 'info');
    }
  });
}

// ─── Init ───

window.addEventListener('DOMContentLoaded', async () => {
  // ═══ 致命错误阻断检测（低版本达芬奇等） ═══
  // 主进程通过 preload 的 fatalError 字段传递致命错误信息，
  // 检测到后直接显示阻断覆盖层，不调用任何业务 IPC（低版本下未注册）
  const fatal = window.momoVoiceSub && window.momoVoiceSub.fatalError;
  if (fatal) {
    const overlay = $('fatalOverlay');
    if (overlay) overlay.classList.remove('hidden');
    const titleEl = $('fatalTitle');
    const msgEl = $('fatalMessage');
    const sugEl = $('fatalSuggestion');
    if (titleEl) titleEl.textContent = fatal.title || '';
    if (msgEl) msgEl.textContent = fatal.message || '';
    if (sugEl) sugEl.textContent = fatal.suggestion || '';
    const btn = $('fatalConfirmBtn');
    if (btn) {
      btn.addEventListener('click', () => {
        if (window.momoVoiceSub && typeof window.momoVoiceSub.quitApp === 'function') {
          window.momoVoiceSub.quitApp();
        }
      });
    }
    return; // 不走正常启动流程
  }

  setupEvents();

  $('gptSovitsKnownIssueBtn')?.addEventListener('click', () => {
    showConfirmPopup(
      '不完整的短句可能无法正常读出，甚至整句漏读；可以尝试与相邻字幕连读或补充上下文。该问题不知道是谁的锅，我懒得去搞了。',
      { title: 'GPT-SoVITS 已知问题', confirmText: '我知道了', hideCancel: true, danger: false }
    );
  });

  const nodeWarningClose = $('nodeWarningClose');
  if (nodeWarningClose) {
    nodeWarningClose.addEventListener('click', () => {
      const banner = $('nodeWarningBanner');
      if (banner) banner.classList.add('hidden');
    });
  }

  // 恢复手动配音的上次文本记忆，消除重启自动清空之缺陷
  try {
    const savedAnnotatedText = localStorage.getItem('manualTextWithAnnotations');
    if (savedAnnotatedText) {
      state.manualTextWithAnnotations = savedAnnotatedText;
      const { cleanText } = parseTextAndGenerateAnnotations(savedAnnotatedText);
      const taEl = $('manualText');
      if (taEl) {
        taEl.value = cleanText;
      }
    }
  } catch (err) {
    log('恢复上次文本失败: ' + err.message);
  }

  try {
    await refreshState();
    renderQuickPolyList();
    updateManualHighlighter();
    checkForUpdate(); // 启动后异步检查更新
    // 启动后异步发送轻量启动心跳（匿名全量装机统计）
    setTimeout(() => {
      sendStartupHeartbeat();
    }, 1500);
    log('插件已启动');

  } catch (error) {
    $('resolveStatus').textContent = friendlyErrorMessage(error);
    log(friendlyErrorMessage(error));
  }
});

async function sendStartupHeartbeat() {
  try {
    // dev 开发版不参与统计
    if (window.momoVoiceSub?.isDev) return;

    let mode = 'unconfigured';
    try {
      const cloudState = await window.momoVoiceSub.cloudGetState();
      if (cloudState && cloudState.isLoggedIn) {
        mode = 'cloud';
      }
    } catch (_) { }

    if (mode === 'unconfigured') {
      const key = state.settings?.speechKey || '';
      if (key && key.trim()) {
        mode = 'custom_key';
      }
    }

    await window.momoVoiceSub.cloudSendHeartbeat({
      mode,
      version: state.appVersion || ''
    });
  } catch (_) {
    // 容错防崩：心跳失败静默忽略
  }
}

