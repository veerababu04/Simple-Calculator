// =============================================
//  VeeraBob - Calculator Logic
// =============================================

const VeeraBob = (() => {

  // ---- State ----
  let state = {
    current: '0',
    previous: '',
    operator: null,
    shouldReplace: false,
    justEvaled: false,
    expression: '',
    history: []
  };

  // ---- DOM References ----
  let els = {};

  // ---- Load config.json then init ----
  async function boot() {
    try {
      const res = await fetch('./config.json');
      const config = await res.json();
      init(config);
    } catch (e) {
      // fallback if fetch fails (e.g. opened as file://)
      init(null);
    }
  }

  // ---- Init ----
  function init(config) {
    els = {
      result:     document.getElementById('result'),
      expression: document.getElementById('expression'),
      themeToggle: document.getElementById('themeToggle'),
      themeLabel:  document.getElementById('themeLabel'),
      historyList: document.getElementById('historyList'),
      historyClear: document.getElementById('historyClear'),
      grid:        document.getElementById('btnGrid')
    };

    loadTheme(config?.app?.defaultTheme || 'dark');
    loadHistory();
    renderHistory();
    attachEvents();
    updateDisplay();
  }

  // ---- Theme ----
  function loadTheme(def) {
    const saved = localStorage.getItem('VeeraBob_theme') || def;
    applyTheme(saved);
    if (saved === 'light') {
      els.themeToggle.checked = true;
    }
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    els.themeLabel && (els.themeLabel.textContent = theme === 'dark' ? 'Dark' : 'Light');
    localStorage.setItem('calcx_theme', theme);
  }

  // ---- Events ----
  function attachEvents() {
    // Theme toggle
    els.themeToggle.addEventListener('change', () => {
      const t = els.themeToggle.checked ? 'light' : 'dark';
      applyTheme(t);
    });

    // Button clicks (delegated)
    els.grid.addEventListener('click', e => {
      const btn = e.target.closest('.btn');
      if (!btn) return;
      handleAction(btn.dataset.action);
    });

    // Keyboard support
    document.addEventListener('keydown', e => {
      const map = {
        '0':'0','1':'1','2':'2','3':'3','4':'4',
        '5':'5','6':'6','7':'7','8':'8','9':'9',
        '.':'dot',
        '+':'add', '-':'subtract', '*':'multiply', '/':'divide',
        'Enter':'equals', '=':'equals',
        'Backspace':'backspace',
        'Escape':'clear', 'Delete':'clear',
        '%':'percent'
      };
      if (map[e.key]) {
        e.preventDefault();
        handleAction(map[e.key]);
        highlightBtn(map[e.key]);
      }
    });

    // History clear
    els.historyClear.addEventListener('click', clearHistory);
  }

  function highlightBtn(action) {
    const btn = els.grid.querySelector(`[data-action="${action}"]`);
    if (!btn) return;
    btn.classList.add('active-op');
    setTimeout(() => btn.classList.remove('active-op'), 120);
  }

  // ---- Core Logic ----
  function handleAction(action) {
    if ('0123456789'.includes(action)) {
      inputDigit(action);
    } else {
      switch (action) {
        case 'dot':      inputDot();      break;
        case 'clear':    clear();         break;
        case 'negate':   negate();        break;
        case 'percent':  percent();       break;
        case 'add':      setOp('+');      break;
        case 'subtract': setOp('-');      break;
        case 'multiply': setOp('*');      break;
        case 'divide':   setOp('/');      break;
        case 'equals':   evaluate();      break;
        case 'backspace':backspace();     break;
      }
    }
    updateDisplay();
    updateOpHighlight();
  }

  function inputDigit(d) {
    if (state.shouldReplace || state.current === '0') {
      if (state.justEvaled && !state.operator) {
        state.expression = '';
      }
      state.current = d;
      state.shouldReplace = false;
      state.justEvaled = false;
    } else {
      if (state.current.replace(/[-.]/g,'').length >= 14) return;
      state.current += d;
    }
  }

  function inputDot() {
    if (state.shouldReplace) {
      state.current = '0.';
      state.shouldReplace = false;
      return;
    }
    if (!state.current.includes('.')) {
      state.current += '.';
    }
  }

  function clear() {
    state = {
      current: '0',
      previous: '',
      operator: null,
      shouldReplace: false,
      justEvaled: false,
      expression: '',
      history: state.history
    };
  }

  function backspace() {
    if (state.shouldReplace || state.justEvaled) return;
    state.current = state.current.length > 1
      ? state.current.slice(0, -1)
      : '0';
  }

  function negate() {
    if (state.current === '0') return;
    state.current = state.current.startsWith('-')
      ? state.current.slice(1)
      : '-' + state.current;
  }

  function percent() {
    const n = parseFloat(state.current);
    state.current = formatNum(n / 100);
  }

  function setOp(op) {
    if (state.operator && !state.shouldReplace) {
      // chain calculation
      const result = compute(parseFloat(state.previous), parseFloat(state.current), state.operator);
      state.previous = String(result);
      state.current = formatNum(result);
      state.expression = `${formatNum(result)} ${opSymbol(op)}`;
    } else {
      state.previous = state.current;
      const prev = state.expression.endsWith(opSymbol(state.operator) || '') && state.justEvaled
        ? state.current
        : state.current;
      state.expression = `${formatNum(parseFloat(state.current))} ${opSymbol(op)}`;
    }
    state.operator = op;
    state.shouldReplace = true;
    state.justEvaled = false;
  }

  function evaluate() {
    if (!state.operator || state.shouldReplace) return;
    const a = parseFloat(state.previous);
    const b = parseFloat(state.current);
    const sym = opSymbol(state.operator);

    if (state.operator === '/' && b === 0) {
      state.current = 'Error';
      state.expression = '';
      state.operator = null;
      state.shouldReplace = true;
      return;
    }

    const result = compute(a, b, state.operator);
    const exprStr = `${formatNum(a)} ${sym} ${formatNum(b)} =`;

    addHistory(exprStr, formatNum(result));

    state.expression = exprStr;
    state.current = formatNum(result);
    state.previous = '';
    state.operator = null;
    state.shouldReplace = true;
    state.justEvaled = true;
  }

  function compute(a, b, op) {
    switch (op) {
      case '+': return round(a + b);
      case '-': return round(a - b);
      case '*': return round(a * b);
      case '/': return round(a / b);
    }
  }

  function round(n) {
    return Math.round(n * 1e10) / 1e10;
  }

  function formatNum(n) {
    if (isNaN(n) || !isFinite(n)) return 'Error';
    const s = String(n);
    if (s.length > 14) {
      return parseFloat(n.toPrecision(8)).toString();
    }
    return s;
  }

  function opSymbol(op) {
    return { '+': '+', '-': '−', '*': '×', '/': '÷' }[op] || op;
  }

  // ---- Display ----
  function updateDisplay() {
    const val = state.current;
    els.result.textContent = formatDisplay(val);
    els.expression.textContent = state.expression;

    // Auto-shrink large numbers
    const len = val.length;
    els.result.classList.remove('small', 'xsmall');
    if (len > 12) els.result.classList.add('xsmall');
    else if (len > 8) els.result.classList.add('small');
  }

  function formatDisplay(val) {
    if (val === 'Error') return 'Error';
    if (val.includes('.')) return val;
    const n = parseFloat(val);
    if (isNaN(n)) return val;
    if (Math.abs(n) >= 1e9) return n.toExponential(3);
    return n.toLocaleString('en-IN', { maximumFractionDigits: 10 });
  }

  function updateOpHighlight() {
    document.querySelectorAll('.btn-op').forEach(b => b.classList.remove('active-op'));
    if (state.operator && state.shouldReplace) {
      const opMap = { '+':'add', '-':'subtract', '*':'multiply', '/':'divide' };
      const btn = document.querySelector(`[data-action="${opMap[state.operator]}"]`);
      if (btn) btn.classList.add('active-op');
    }
  }

  // ---- History ----
  function loadHistory() {
    try {
      state.history = JSON.parse(localStorage.getItem('calcx_history')) || [];
    } catch { state.history = []; }
  }

  function addHistory(expr, result) {
    state.history.unshift({ expr, result, time: Date.now() });
    if (state.history.length > 10) state.history.pop();
    localStorage.setItem('calcx_history', JSON.stringify(state.history));
    renderHistory();
  }

  function clearHistory() {
    state.history = [];
    localStorage.removeItem('calcx_history');
    renderHistory();
  }

  function renderHistory() {
    if (!els.historyList) return;
    if (state.history.length === 0) {
      els.historyList.innerHTML = '<div class="history-empty">No history yet</div>';
      return;
    }
    els.historyList.innerHTML = state.history.map((h, i) => `
      <div class="history-item" data-index="${i}">
        <div class="history-expr">${h.expr}</div>
        <div class="history-result">${h.result}</div>
      </div>
    `).join('');

    // Click to recall
    els.historyList.querySelectorAll('.history-item').forEach(item => {
      item.addEventListener('click', () => {
        const h = state.history[item.dataset.index];
        state.current = h.result;
        state.expression = h.expr;
        state.operator = null;
        state.shouldReplace = false;
        state.justEvaled = true;
        updateDisplay();
      });
    });
  }

  return { boot };
})();

document.addEventListener('DOMContentLoaded', VeeraBob.boot);
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  if (els.themeLabel) els.themeLabel.textContent = theme === 'dark' ? 'Dark' : 'Light';
  // Update toggle icon
  const icon = document.getElementById('toggleIcon');
  if (icon) icon.textContent = theme === 'light' ? '🌙' : '☀️';
  localStorage.setItem('calcx_theme', theme);
}
