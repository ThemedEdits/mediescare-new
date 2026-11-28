// Custom Date Picker: Modern, accessible calendar popup with auto-formatted segmented keyboard entry, Today and Clear buttons.
import { h } from './dom.js';
import { icon } from './icons.js';
import { settings } from '../state.js';

let activePicker = null;

export function closeActiveDatePicker() {
  if (activePicker) {
    activePicker.close();
    activePicker = null;
  }
}

// Global dismiss listeners
if (typeof document !== 'undefined') {
  document.addEventListener('mousedown', (e) => {
    if (activePicker && !activePicker.popupEl.contains(e.target) && !activePicker.wrap.contains(e.target)) {
      closeActiveDatePicker();
    }
  }, true);

  window.addEventListener('resize', () => {
    if (activePicker) closeActiveDatePicker();
  }, { passive: true });

  window.addEventListener('scroll', () => {
    if (activePicker) activePicker.updatePosition();
  }, { capture: true, passive: true });
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const WEEKDAY_NAMES = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

function formatIso(year, month, day) {
  const y = String(year).padStart(4, '0');
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIso(str) {
  if (!str || typeof str !== 'string') return null;
  const match = str.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const y = parseInt(match[1], 10);
  const m = parseInt(match[2], 10) - 1;
  const d = parseInt(match[3], 10);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  return { year: y, month: m, day: d };
}

function getTodayIso() {
  const now = new Date();
  return formatIso(now.getFullYear(), now.getMonth(), now.getDate());
}

function getAppDateFormat() {
  try {
    return settings().dateFormat || 'DD/MM/YYYY';
  } catch (_) {
    return 'DD/MM/YYYY';
  }
}

function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function formatDisplayDate(iso, fmt) {
  if (!iso) return '';
  const parsed = parseIso(iso);
  if (!parsed) return iso;
  const { year, month, day } = parsed;
  const y = String(year).padStart(4, '0');
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  switch (fmt) {
    case 'MM/DD/YYYY': return `${m}/${d}/${y}`;
    case 'YYYY-MM-DD': return `${y}-${m}-${d}`;
    case 'DD-MMM-YYYY': return `${d}-${MONTH_NAMES[month].slice(0, 3)}-${y}`;
    case 'DD/MM/YYYY':
    default: return `${d}/${m}/${y}`;
  }
}

function getFormatPlaceholder(fmt) {
  switch (fmt) {
    case 'MM/DD/YYYY': return 'MM/DD/YYYY';
    case 'YYYY-MM-DD': return 'YYYY-MM-DD';
    case 'DD-MMM-YYYY': return 'DD-MMM-YYYY';
    case 'DD/MM/YYYY':
    default: return 'DD/MM/YYYY';
  }
}

function parseInputToIso(text, fmt) {
  if (!text) return null;
  const s = text.trim();
  // If already standard ISO
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    if (m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m - 1)) return s;
  }
  if (fmt === 'DD-MMM-YYYY') {
    const match = s.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
    if (match) {
      const d = parseInt(match[1], 10);
      const moStr = match[2].toLowerCase();
      const moIdx = MONTH_NAMES.findIndex((name) => name.slice(0, 3).toLowerCase() === moStr);
      const y = parseInt(match[3], 10);
      if (moIdx !== -1 && d >= 1 && d <= daysInMonth(y, moIdx)) {
        return formatIso(y, moIdx, d);
      }
    }
  }
  const digits = s.replace(/\D/g, '');
  if (digits.length === 8) {
    let y, m, d;
    if (fmt === 'YYYY-MM-DD') {
      y = parseInt(digits.slice(0, 4), 10);
      m = parseInt(digits.slice(4, 6), 10);
      d = parseInt(digits.slice(6, 8), 10);
    } else if (fmt === 'MM/DD/YYYY') {
      m = parseInt(digits.slice(0, 2), 10);
      d = parseInt(digits.slice(2, 4), 10);
      y = parseInt(digits.slice(4, 8), 10);
    } else {
      d = parseInt(digits.slice(0, 2), 10);
      m = parseInt(digits.slice(2, 4), 10);
      y = parseInt(digits.slice(4, 8), 10);
    }
    if (m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m - 1)) {
      return formatIso(y, m - 1, d);
    }
  }
  return null;
}

function applyAutoMask(raw, fmt) {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (!digits) return '';

  if (fmt === 'YYYY-MM-DD') {
    let y = digits.slice(0, 4);
    let m = digits.slice(4, 6);
    let d = digits.slice(6, 8);

    if (m.length === 1 && m > '1' && digits.length === 5) {
      m = '0' + m;
    }
    if (m.length === 2) {
      const mn = parseInt(m, 10);
      if (mn > 12) m = '12';
      else if (mn === 0) m = '01';
    }
    if (d.length === 1 && d > '3' && digits.length === 7) {
      d = '0' + d;
    }
    if (d.length === 2) {
      const dn = parseInt(d, 10);
      const mn = parseInt(m, 10) || 1;
      const yn = parseInt(y, 10) || new Date().getFullYear();
      const maxD = daysInMonth(yn, mn - 1);
      if (dn > maxD) d = String(maxD).padStart(2, '0');
      else if (dn === 0) d = '01';
    }

    let res = y;
    if (digits.length >= 4) {
      res += '-';
      if (m) res += m;
      if (digits.length >= 6 || m.length === 2) {
        res += '-';
        if (d) res += d;
      }
    }
    return res;
  }

  if (fmt === 'MM/DD/YYYY') {
    let m = digits.slice(0, 2);
    let d = digits.slice(2, 4);
    let y = digits.slice(4, 8);

    if (m.length === 1 && m > '1' && digits.length === 1) {
      m = '0' + m;
    }
    if (m.length === 2) {
      const mn = parseInt(m, 10);
      if (mn > 12) m = '12';
      else if (mn === 0) m = '01';
    }
    if (d.length === 1 && d > '3' && digits.length === 3) {
      d = '0' + d;
    }
    if (d.length === 2) {
      const dn = parseInt(d, 10);
      const mn = parseInt(m, 10) || 1;
      const yn = parseInt(y, 10) || new Date().getFullYear();
      const maxD = daysInMonth(yn, mn - 1);
      if (dn > maxD) d = String(maxD).padStart(2, '0');
      else if (dn === 0) d = '01';
    }

    let res = m;
    if (m.length === 2 || digits.length >= 2) {
      res += '/';
      if (d) res += d;
      if (d.length === 2 || digits.length >= 4) {
        res += '/';
        if (y) res += y;
      }
    }
    return res;
  }

  // DD/MM/YYYY and DD-MMM-YYYY numeric
  const sep = fmt === 'DD-MMM-YYYY' ? '-' : '/';
  let d = digits.slice(0, 2);
  let m = digits.slice(2, 4);
  let y = digits.slice(4, 8);

  if (d.length === 1 && d > '3' && digits.length === 1) {
    d = '0' + d;
  }
  if (d.length === 2) {
    const dn = parseInt(d, 10);
    if (dn > 31) d = '31';
    else if (dn === 0) d = '01';
  }
  if (m.length === 1 && m > '1' && digits.length === 3) {
    m = '0' + m;
  }
  if (m.length === 2) {
    const mn = parseInt(m, 10);
    if (mn > 12) m = '12';
    else if (mn === 0) m = '01';
  }
  if (d.length === 2 && m.length === 2 && y.length === 4) {
    const dn = parseInt(d, 10);
    const mn = parseInt(m, 10);
    const yn = parseInt(y, 10);
    const maxD = daysInMonth(yn, mn - 1);
    if (dn > maxD) d = String(maxD).padStart(2, '0');
  }

  let res = d;
  if (d.length === 2 || digits.length >= 2) {
    res += sep;
    if (m) res += m;
    if (m.length === 2 || digits.length >= 4) {
      res += sep;
      if (y) res += y;
    }
  }
  return res;
}

export function customDatePicker(props = {}) {
  const {
    style = {},
    class: className = '',
    id,
    value = '',
    min,
    max,
    disabled = false,
    readonly = false,
    onchange,
    oninput,
    ...rest
  } = props;

  let currentValue = value ? String(value) : '';
  let isDisabled = !!disabled;
  let isReadOnly = !!readonly;
  let isOpen = false;

  const todayIso = getTodayIso();
  const parsedCurrent = parseIso(currentValue);
  const now = new Date();
  let viewYear = parsedCurrent ? parsedCurrent.year : now.getFullYear();
  let viewMonth = parsedCurrent ? parsedCurrent.month : now.getMonth();

  // Root wrapper
  const wrap = h('div.custom-datepicker');
  if (className) {
    className.split(' ').forEach((c) => { if (c) wrap.classList.add(c); });
  }
  if (typeof style === 'object' && style !== null) {
    Object.assign(wrap.style, style);
  }
  if (isDisabled) wrap.classList.add('disabled');
  if (isReadOnly) wrap.classList.add('readonly');

  // Hidden native input to preserve native form behavior, test selectors (input[type="date"]), and events
  const nativeInput = h('input.custom-datepicker-native', {
    type: 'date',
    tabindex: '-1',
    'aria-hidden': 'true',
    value: currentValue,
    min: min || '',
    max: max || '',
    disabled: isDisabled ? 'disabled' : null,
    readonly: isReadOnly ? 'readonly' : null,
    ...rest,
  });
  if (id) nativeInput.id = id;

  // Display text field
  const textInput = h('input.input.custom-datepicker-input', {
    type: 'text',
    autocomplete: 'off',
    spellcheck: 'false',
    placeholder: getFormatPlaceholder(getAppDateFormat()),
    readonly: isReadOnly || isDisabled ? 'readonly' : null,
    disabled: isDisabled ? 'disabled' : null,
    'aria-label': props['aria-label'] || 'Select date',
  });

  // Calendar toggle icon button
  const toggleBtn = h('button.custom-datepicker-btn', {
    type: 'button',
    tabindex: '-1',
    'aria-label': 'Open calendar',
    disabled: isDisabled ? 'disabled' : null,
  }, icon('calendar', 'sm'));

  function updateDisplay() {
    const fmt = getAppDateFormat();
    textInput.placeholder = getFormatPlaceholder(fmt);
    textInput.value = formatDisplayDate(currentValue, fmt);
  }
  updateDisplay();

  // Intercept native input .value assignment so tests and scripts updating .value keep the custom display synchronized
  const nativeProtoDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  Object.defineProperty(nativeInput, 'value', {
    get() {
      return nativeProtoDesc ? nativeProtoDesc.get.call(nativeInput) : currentValue;
    },
    set(v) {
      if (nativeProtoDesc) nativeProtoDesc.set.call(nativeInput, v);
      currentValue = String(v || '');
      const p = parseIso(currentValue);
      if (p) {
        viewYear = p.year;
        viewMonth = p.month;
      }
      updateDisplay();
      if (isOpen) renderCalendar();
    },
    configurable: true,
  });

  // Handle direct manual typing in the text field with auto-delimiter and validation
  let isComposingMask = false;
  textInput.addEventListener('input', () => {
    if (isComposingMask) return;
    const fmt = getAppDateFormat();
    const raw = textInput.value;

    if (!raw.trim()) {
      currentValue = '';
      if (nativeProtoDesc) nativeProtoDesc.set.call(nativeInput, '');
      else nativeInput.value = '';
      nativeInput.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }

    isComposingMask = true;
    const masked = applyAutoMask(raw, fmt);
    textInput.value = masked;
    isComposingMask = false;

    const iso = parseInputToIso(masked, fmt);
    if (iso) {
      currentValue = iso;
      if (nativeProtoDesc) nativeProtoDesc.set.call(nativeInput, iso);
      else nativeInput.value = iso;
      const p = parseIso(iso);
      if (p) {
        viewYear = p.year;
        viewMonth = p.month;
      }
      if (isOpen) renderCalendar();
      nativeInput.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });

  textInput.addEventListener('keydown', (e) => {
    if (e.key === 'Backspace') {
      const pos = textInput.selectionStart;
      if (pos > 0 && textInput.selectionEnd === pos) {
        const charBefore = textInput.value[pos - 1];
        if (charBefore === '-' || charBefore === '/') {
          e.preventDefault();
          const val = textInput.value;
          textInput.value = val.slice(0, pos - 2) + val.slice(pos);
          textInput.setSelectionRange(pos - 2, pos - 2);
          textInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
    } else if (e.key === 'ArrowDown' || e.key === 'Enter') {
      if (!isOpen && !isDisabled && !isReadOnly) {
        e.preventDefault();
        open();
      }
    } else if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        close();
      }
    }
  });

  textInput.addEventListener('change', () => {
    const fmt = getAppDateFormat();
    const val = textInput.value.trim();
    const iso = parseInputToIso(val, fmt);
    if (iso) {
      currentValue = iso;
      if (nativeProtoDesc) nativeProtoDesc.set.call(nativeInput, iso);
      else nativeInput.value = iso;
      updateDisplay();
      nativeInput.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (val === '') {
      currentValue = '';
      if (nativeProtoDesc) nativeProtoDesc.set.call(nativeInput, '');
      else nativeInput.value = '';
      updateDisplay();
      nativeInput.dispatchEvent(new Event('change', { bubbles: true }));
    } else {
      updateDisplay();
    }
  });

  // Calendar Popup elements
  const popupEl = h('div.custom-datepicker-popup');
  popupEl.style.display = 'none';

  function updatePosition() {
    if (!isOpen || !popupEl.parentElement) return;
    const r = wrap.getBoundingClientRect();
    const w = 276;
    const spaceBelow = window.innerHeight - r.bottom - 8;
    const spaceAbove = r.top - 8;
    const openUp = spaceBelow < 310 && spaceAbove > spaceBelow;

    popupEl.style.position = 'fixed';
    popupEl.style.width = `${w}px`;
    popupEl.style.zIndex = '100000';

    let left = r.left;
    if (left + w > window.innerWidth - 12) {
      left = window.innerWidth - w - 12;
    }
    if (left < 12) left = 12;
    popupEl.style.left = `${left}px`;

    if (openUp) {
      popupEl.style.bottom = `${window.innerHeight - r.top + 6}px`;
      popupEl.style.top = 'auto';
      popupEl.style.transformOrigin = 'bottom left';
      popupEl.classList.add('open-up');
    } else {
      popupEl.style.top = `${r.bottom + 6}px`;
      popupEl.style.bottom = 'auto';
      popupEl.style.transformOrigin = 'top left';
      popupEl.classList.remove('open-up');
    }
  }

  function renderCalendar() {
    popupEl.replaceChildren();

    // 1. Header with Month select, Year select, and prev/next buttons
    const prevBtn = h('button.custom-dp-nav', { type: 'button', 'aria-label': 'Previous month' }, icon('chevronLeft', 'sm'));
    const nextBtn = h('button.custom-dp-nav', { type: 'button', 'aria-label': 'Next month' }, icon('chevronRight', 'sm'));

    prevBtn.onclick = (e) => {
      e.preventDefault();
      viewMonth--;
      if (viewMonth < 0) {
        viewMonth = 11;
        viewYear--;
      }
      renderCalendar();
    };

    nextBtn.onclick = (e) => {
      e.preventDefault();
      viewMonth++;
      if (viewMonth > 11) {
        viewMonth = 0;
        viewYear++;
      }
      renderCalendar();
    };

    // Month selector
    const monthSelect = h('select.custom-dp-select');
    MONTH_NAMES.forEach((m, idx) => {
      const opt = h('option', { value: String(idx) }, m);
      if (idx === viewMonth) opt.selected = true;
      monthSelect.append(opt);
    });
    monthSelect.onchange = () => {
      viewMonth = parseInt(monthSelect.value, 10);
      renderCalendar();
    };

    // Year selector
    const yearSelect = h('select.custom-dp-select');
    const startY = Math.min(viewYear - 15, now.getFullYear() - 10);
    const endY = Math.max(viewYear + 15, now.getFullYear() + 20);
    for (let y = startY; y <= endY; y++) {
      const opt = h('option', { value: String(y) }, String(y));
      if (y === viewYear) opt.selected = true;
      yearSelect.append(opt);
    }
    yearSelect.onchange = () => {
      viewYear = parseInt(yearSelect.value, 10);
      renderCalendar();
    };

    const header = h('div.custom-dp-head',
      prevBtn,
      h('div.custom-dp-selectors', monthSelect, yearSelect),
      nextBtn
    );

    // 2. Weekday labels (Mo - Su)
    const weekdaysEl = h('div.custom-dp-weekdays');
    WEEKDAY_NAMES.forEach((w) => {
      weekdaysEl.append(h('div.custom-dp-weekday', w));
    });

    // 3. Days grid
    const daysEl = h('div.custom-dp-days');
    const firstDayIndex = (new Date(viewYear, viewMonth, 1).getDay() + 6) % 7; // Monday = 0
    const dCount = daysInMonth(viewYear, viewMonth);
    const dPrevCount = new Date(viewYear, viewMonth, 0).getDate();

    // Previous month padding days
    for (let i = firstDayIndex - 1; i >= 0; i--) {
      const pDay = dPrevCount - i;
      const dayBtn = h('div.custom-dp-day.outside', String(pDay));
      daysEl.append(dayBtn);
    }

    // Current month days
    for (let d = 1; d <= dCount; d++) {
      const dayIso = formatIso(viewYear, viewMonth, d);
      const isSelected = dayIso === currentValue;
      const isToday = dayIso === todayIso;

      let isDayDisabled = false;
      if (min && dayIso < min) isDayDisabled = true;
      if (max && dayIso > max) isDayDisabled = true;

      const dayBtn = h('button.custom-dp-day', {
        type: 'button',
        class: [
          isSelected ? 'selected' : '',
          isToday ? 'today' : '',
          isDayDisabled ? 'disabled' : '',
        ].filter(Boolean).join(' '),
        disabled: isDayDisabled ? 'disabled' : null,
      }, String(d));

      dayBtn.onclick = (e) => {
        e.preventDefault();
        selectDate(dayIso);
      };

      daysEl.append(dayBtn);
    }

    // 4. Footer with Quick Actions: "Today" and "Clear"
    const todayBtn = h('button.custom-dp-quick-btn', { type: 'button' }, 'Today');
    todayBtn.onclick = (e) => {
      e.preventDefault();
      selectDate(todayIso);
    };

    const clearBtn = h('button.custom-dp-quick-btn.secondary', { type: 'button' }, 'Clear');
    clearBtn.onclick = (e) => {
      e.preventDefault();
      selectDate('');
    };

    const footer = h('div.custom-dp-footer', clearBtn, todayBtn);

    popupEl.append(header, weekdaysEl, daysEl, footer);
  }

  function selectDate(isoString) {
    currentValue = isoString;
    if (nativeProtoDesc) nativeProtoDesc.set.call(nativeInput, isoString);
    else nativeInput.value = isoString;
    updateDisplay();
    nativeInput.dispatchEvent(new Event('input', { bubbles: true }));
    nativeInput.dispatchEvent(new Event('change', { bubbles: true }));
    close();
  }

  function open() {
    if (isOpen || isDisabled || isReadOnly) return;
    if (activePicker && activePicker !== api) {
      closeActiveDatePicker();
    }
    const p = parseIso(currentValue);
    if (p) {
      viewYear = p.year;
      viewMonth = p.month;
    } else {
      const cur = new Date();
      viewYear = cur.getFullYear();
      viewMonth = cur.getMonth();
    }
    renderCalendar();
    document.body.append(popupEl);
    popupEl.style.display = 'block';
    isOpen = true;
    wrap.classList.add('open');
    updatePosition();
    activePicker = api;
  }

  function close() {
    if (!isOpen) return;
    popupEl.classList.add('closing');
    setTimeout(() => {
      popupEl.classList.remove('closing');
      popupEl.style.display = 'none';
      if (popupEl.parentElement) popupEl.parentElement.removeChild(popupEl);
    }, 140);
    isOpen = false;
    wrap.classList.remove('open');
    if (activePicker === api) activePicker = null;
  }

  toggleBtn.onclick = (e) => {
    e.preventDefault();
    if (isOpen) close();
    else open();
  };

  textInput.onclick = () => {
    if (!isOpen && !isReadOnly && !isDisabled) open();
  };

  wrap.append(nativeInput, textInput, toggleBtn);

  // Delegation on wrap so wrap can be used anywhere in place of the input
  wrap.control = nativeInput;
  wrap.input = nativeInput;

  const origAdd = wrap.addEventListener.bind(wrap);
  wrap.addEventListener = (type, listener, options) => {
    nativeInput.addEventListener(type, listener, options);
    origAdd(type, listener, options);
  };
  const origRemove = wrap.removeEventListener.bind(wrap);
  wrap.removeEventListener = (type, listener, options) => {
    nativeInput.removeEventListener(type, listener, options);
    origRemove(type, listener, options);
  };

  Object.defineProperty(wrap, 'value', {
    get() { return nativeInput.value; },
    set(v) { nativeInput.value = v; },
    configurable: true,
  });

  Object.defineProperty(wrap, 'disabled', {
    get() { return nativeInput.disabled; },
    set(v) {
      nativeInput.disabled = v;
      textInput.disabled = v;
      toggleBtn.disabled = v;
      isDisabled = !!v;
      wrap.classList.toggle('disabled', !!v);
    },
    configurable: true,
  });

  Object.defineProperty(wrap, 'readOnly', {
    get() { return nativeInput.readOnly; },
    set(v) {
      nativeInput.readOnly = v;
      textInput.readOnly = v;
      isReadOnly = !!v;
      wrap.classList.toggle('readonly', !!v);
    },
    configurable: true,
  });

  wrap.focus = (opts) => textInput.focus(opts);
  wrap.blur = () => textInput.blur();
  wrap.checkValidity = () => nativeInput.checkValidity();
  wrap.reportValidity = () => nativeInput.reportValidity();
  wrap.setCustomValidity = (msg) => nativeInput.setCustomValidity(msg);
  wrap.getValue = () => nativeInput.value;
  wrap.setValue = (v) => { nativeInput.value = v; };

  const api = {
    wrap,
    popupEl,
    input: nativeInput,
    textInput,
    open,
    close,
    updatePosition,
  };

  return wrap;
}
