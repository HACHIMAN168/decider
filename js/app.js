(function () {
  'use strict';

  const storage = window.DeciderStorage;
  const random = window.DeciderRandom;
  const wheel = window.DeciderWheel;
  const coin = window.DeciderCoin;
  const MAX_TEXT_LENGTH = 100;
  const COIN_TEXT_LIMIT = 14;

  let options = [];
  let history = [];
  let sets = [];
  let mode = 'quick';

  const els = {
    inputText: document.getElementById('input-text'),
    inputWeight: document.getElementById('input-weight'),
    btnAdd: document.getElementById('btn-add'),
    btnBatchToggle: document.getElementById('btn-batch-toggle'),
    batchBox: document.getElementById('batch-box'),
    batchTextarea: document.getElementById('batch-textarea'),
    btnBatchAdd: document.getElementById('btn-batch-add'),
    optionList: document.getElementById('option-list'),
    optionsEmpty: document.getElementById('options-empty'),
    btnClearOptions: document.getElementById('btn-clear-options'),
    btnDecide: document.getElementById('btn-decide'),
    result: document.getElementById('result'),
    modeTabs: document.querySelectorAll('.mode-tab'),
    modeQuick: document.getElementById('mode-quick'),
    modeWheel: document.getElementById('mode-wheel'),
    modeCoin: document.getElementById('mode-coin'),
    wheelVisual: document.getElementById('wheel-visual'),
    wheelCanvas: document.getElementById('wheel-canvas'),
    wheelEmpty: document.getElementById('wheel-empty'),
    btnWheelSpin: document.getElementById('btn-wheel-spin'),
    wheelResult: document.getElementById('wheel-result'),
    coinHint: document.getElementById('coin-hint'),
    coin: document.getElementById('coin'),
    coinFrontText: document.getElementById('coin-front-text'),
    coinBackText: document.getElementById('coin-back-text'),
    btnCoin: document.getElementById('btn-coin'),
    coinResult: document.getElementById('coin-result'),
    btnSetSaveToggle: document.getElementById('btn-set-save-toggle'),
    setSaveBox: document.getElementById('set-save-box'),
    setNameInput: document.getElementById('set-name-input'),
    btnSetSaveConfirm: document.getElementById('btn-set-save-confirm'),
    btnSetSaveCancel: document.getElementById('btn-set-save-cancel'),
    setList: document.getElementById('set-list'),
    setsEmpty: document.getElementById('sets-empty'),
    btnSetsClear: document.getElementById('btn-sets-clear'),
    historyList: document.getElementById('history-list'),
    historyEmpty: document.getElementById('history-empty'),
    btnClearHistory: document.getElementById('btn-clear-history')
  };

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function formatTime(ts) {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  let toastTimer = null;
  function showToast(text) {
    let toast = document.getElementById('toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'toast';
      toast.className = 'toast';
      document.body.appendChild(toast);
    }
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('show');
    }, 2000);
  }

  function persistOptions() {
    if (!storage.saveOptions(options)) showToast('保存失败，更改可能不会保留');
  }

  function persistHistory() {
    const res = storage.saveHistory(history);
    history = res.list;
    if (!res.ok) showToast('保存失败，更改可能不会保留');
  }

  function persistSets() {
    const res = storage.saveSets(sets);
    sets = res.list;
    if (!res.ok) showToast('保存失败，更改可能不会保留');
  }

  function updateDecideButton() {
    const empty = options.length === 0;
    els.btnDecide.disabled = empty;
    els.btnWheelSpin.disabled = empty || wheel.isSpinning();
    els.btnCoin.disabled = options.length !== 2 || coin.isFlipping();
  }

  function renderOptions() {
    els.optionList.textContent = '';
    const frag = document.createDocumentFragment();
    for (const opt of options) {
      const li = document.createElement('li');
      li.className = 'option-row';

      const textInput = document.createElement('input');
      textInput.type = 'text';
      textInput.className = 'option-text';
      textInput.value = opt.text;
      textInput.maxLength = MAX_TEXT_LENGTH;
      textInput.setAttribute('aria-label', '选项文本');

      const weightInput = document.createElement('input');
      weightInput.type = 'number';
      weightInput.className = 'option-weight';
      weightInput.min = '1';
      weightInput.step = '1';
      weightInput.value = String(opt.weight);
      weightInput.setAttribute('aria-label', '选项权重');

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-outline option-del';
      delBtn.textContent = '删除';

      textInput.addEventListener('change', function () {
        const text = textInput.value.trim();
        if (!text) {
          textInput.value = opt.text;
          return;
        }
        if (text !== opt.text) {
          opt.text = text;
          persistOptions();
        }
      });
      textInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') textInput.blur();
      });

      weightInput.addEventListener('change', function () {
        const w = random.normalizeWeight(weightInput.value);
        weightInput.value = String(w);
        if (w !== opt.weight) {
          opt.weight = w;
          persistOptions();
        }
      });

      delBtn.addEventListener('click', function () {
        if (!confirm('确定删除该选项吗？')) return;
        options = options.filter(function (o) {
          return o.id !== opt.id;
        });
        persistOptions();
        renderOptions();
        updateDecideButton();
      });

      li.append(textInput, weightInput, delBtn);
      frag.appendChild(li);
    }
    els.optionList.appendChild(frag);
    els.optionsEmpty.classList.toggle('hidden', options.length > 0);
    refreshWheel();
    refreshCoin();
  }

  function renderHistory() {
    els.historyList.textContent = '';
    const frag = document.createDocumentFragment();
    for (const rec of history) {
      const li = document.createElement('li');
      li.className = 'history-row';

      const timeEl = document.createElement('span');
      timeEl.className = 'h-time';
      timeEl.textContent = formatTime(rec.time);

      const textEl = document.createElement('span');
      textEl.className = 'h-text';
      textEl.textContent = rec.optionText;

      const weightEl = document.createElement('span');
      weightEl.className = 'h-weight';
      weightEl.textContent = '权重 ' + String(rec.weight);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-outline h-del';
      delBtn.textContent = '删除';

      delBtn.addEventListener('click', function () {
        if (!confirm('确定删除这条历史记录吗？')) return;
        history = history.filter(function (h) {
          return h.id !== rec.id;
        });
        persistHistory();
        renderHistory();
      });

      li.append(timeEl, textEl, weightEl, delBtn);
      frag.appendChild(li);
    }
    els.historyList.appendChild(frag);
    els.historyEmpty.classList.toggle('hidden', history.length > 0);
  }

  function renderResultInto(container, opt) {
    container.textContent = '';
    const textEl = document.createElement('span');
    textEl.className = 'result-text';
    textEl.textContent = opt.text;
    const badge = document.createElement('span');
    badge.className = 'result-badge';
    badge.textContent = '权重 ' + String(random.normalizeWeight(opt.weight));
    container.append(textEl, badge);
    container.classList.remove('hidden');
  }

  function recordDecision(picked) {
    history.unshift({
      id: uid(),
      time: Date.now(),
      optionText: picked.text,
      weight: random.normalizeWeight(picked.weight)
    });
    persistHistory();
    renderHistory();
  }

  function handleAddSingle() {
    const text = els.inputText.value.trim();
    if (!text) {
      showToast('请输入选项内容');
      els.inputText.focus();
      return;
    }
    options.push({ id: uid(), text: text, weight: random.normalizeWeight(els.inputWeight.value) });
    els.inputText.value = '';
    els.inputWeight.value = '1';
    persistOptions();
    renderOptions();
    updateDecideButton();
    els.inputText.focus();
  }

  function toggleBatch() {
    const hidden = els.batchBox.classList.toggle('hidden');
    els.btnBatchToggle.textContent = hidden ? '批量添加' : '收起';
    if (!hidden) els.batchTextarea.focus();
  }

  function handleAddBatch() {
    const lines = els.batchTextarea.value
      .split('\n')
      .map(function (s) {
        return s.trim();
      })
      .filter(Boolean);
    if (lines.length === 0) {
      showToast('请输入至少一个选项');
      els.batchTextarea.focus();
      return;
    }
    for (const line of lines) {
      options.push({ id: uid(), text: line, weight: 1 });
    }
    els.batchTextarea.value = '';
    persistOptions();
    renderOptions();
    updateDecideButton();
    showToast('已添加 ' + String(lines.length) + ' 个选项');
  }

  function handleClearOptions() {
    if (options.length === 0) return;
    if (!confirm('确定清空全部选项吗？')) return;
    options = [];
    persistOptions();
    renderOptions();
    updateDecideButton();
  }

  function handleClearHistory() {
    if (history.length === 0) return;
    if (!confirm('确定清空全部历史记录吗？')) return;
    history = [];
    persistHistory();
    renderHistory();
  }

  function handleDecide() {
    if (options.length === 0) return;
    const picked = random.weightedPick(options);
    if (!picked) return;
    renderResultInto(els.result, picked);
    recordDecision(picked);
  }

  function refreshWheel() {
    if (mode !== 'wheel') return;
    const empty = options.length === 0;
    els.wheelEmpty.classList.toggle('hidden', !empty);
    els.wheelVisual.classList.toggle('hidden', empty);
    if (!empty) wheel.render(els.wheelCanvas, options);
  }

  function handleWheelSpin() {
    if (options.length === 0 || wheel.isSpinning()) return;
    wheel.spin(els.wheelCanvas, options, function (picked) {
      renderResultInto(els.wheelResult, picked);
      recordDecision(picked);
      updateDecideButton();
    });
    updateDecideButton();
  }

  function fitCoinText(text) {
    if (text.length > COIN_TEXT_LIMIT) text = text.slice(0, COIN_TEXT_LIMIT) + '…';
    return text;
  }

  function refreshCoin() {
    if (mode !== 'coin') return;
    const valid = options.length === 2;
    els.coinHint.classList.toggle('hidden', valid);
    if (valid) {
      els.coinHint.textContent = '';
      els.coin.classList.remove('hidden');
      els.coinFrontText.textContent = fitCoinText(options[0].text);
      els.coinBackText.textContent = fitCoinText(options[1].text);
    } else {
      els.coinHint.textContent = '硬币决策需要恰好 2 个选项（当前 ' + options.length + ' 个）';
      els.coin.classList.add('hidden');
    }
    updateDecideButton();
  }

  function handleCoinFlip() {
    if (options.length !== 2 || coin.isFlipping()) return;
    const side = Math.random() < 0.5 ? 0 : 1;
    coin.flip(els.coin, side, function () {
      const picked = options[side];
      renderResultInto(els.coinResult, picked);
      recordDecision(picked);
      updateDecideButton();
    });
    updateDecideButton();
  }

  const MODE_LABELS = { quick: '快速决策', wheel: '转盘决策', coin: '硬币决策' };

  function cloneOption(opt) {
    return { id: opt.id, text: opt.text, weight: opt.weight };
  }

  function renderSets() {
    els.setList.textContent = '';
    const frag = document.createDocumentFragment();
    for (const set of sets) {
      const li = document.createElement('li');
      li.className = 'set-row';

      const info = document.createElement('div');
      info.className = 'set-info';

      const nameEl = document.createElement('span');
      nameEl.className = 'set-name';
      nameEl.textContent = set.name;

      const metaEl = document.createElement('span');
      metaEl.className = 'set-meta';
      metaEl.textContent = MODE_LABELS[set.mode] + ' · ' + String(set.options.length) + ' 个选项';

      const useBtn = document.createElement('button');
      useBtn.type = 'button';
      useBtn.className = 'set-use';
      useBtn.textContent = '使用';

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-outline set-del';
      delBtn.textContent = '删除';

      useBtn.addEventListener('click', function () {
        handleSetUse(set);
      });
      delBtn.addEventListener('click', function () {
        handleSetDelete(set);
      });

      info.append(nameEl, metaEl);
      li.append(info, useBtn, delBtn);
      frag.appendChild(li);
    }
    els.setList.appendChild(frag);
    els.setsEmpty.classList.toggle('hidden', sets.length > 0);
  }

  function openSetSaveBox() {
    els.setSaveBox.classList.remove('hidden');
    els.setNameInput.value = '配置 ' + String(sets.length + 1);
    els.setNameInput.focus();
  }

  function closeSetSaveBox() {
    els.setSaveBox.classList.add('hidden');
  }

  function handleSetSave() {
    if (options.length === 0) {
      showToast('请先添加选项');
      return;
    }
    const name = els.setNameInput.value.trim();
    if (!name) {
      showToast('请输入配置名称');
      els.setNameInput.focus();
      return;
    }
    sets.unshift({
      id: uid(),
      name: name,
      mode: mode,
      options: options.map(cloneOption),
      createdAt: Date.now()
    });
    persistSets();
    renderSets();
    closeSetSaveBox();
    showToast('已保存配置「' + name + '」');
  }

  function handleSetUse(set) {
    if (!confirm('确定载入配置「' + set.name + '」吗？当前选项将被替换')) return;
    options = set.options.map(cloneOption);
    mode = set.mode;
    els.result.classList.add('hidden');
    els.wheelResult.classList.add('hidden');
    els.coinResult.classList.add('hidden');
    persistOptions();
    renderOptions();
    renderModeTabs();
    showToast('已载入配置「' + set.name + '」');
  }

  function handleSetDelete(set) {
    if (!confirm('确定删除配置「' + set.name + '」吗？')) return;
    sets = sets.filter(function (s) {
      return s.id !== set.id;
    });
    persistSets();
    renderSets();
  }

  function handleSetsClear() {
    if (sets.length === 0) return;
    if (!confirm('确定清空全部配置吗？')) return;
    sets = [];
    persistSets();
    renderSets();
  }

  const MODE_PANELS = { quick: 'modeQuick', wheel: 'modeWheel', coin: 'modeCoin' };

  function renderModeTabs() {
    for (const tab of els.modeTabs) {
      tab.classList.toggle('active', tab.dataset.mode === mode);
    }
    for (const key of Object.keys(MODE_PANELS)) {
      els[MODE_PANELS[key]].classList.toggle('hidden', key !== mode);
    }
    refreshWheel();
    refreshCoin();
    updateDecideButton();
  }

  function handleModeSwitch(e) {
    const next = e.currentTarget.dataset.mode;
    if (!next || next === mode) return;
    mode = next;
    renderModeTabs();
  }

  function bindEvents() {
    els.btnAdd.addEventListener('click', handleAddSingle);
    els.inputText.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') handleAddSingle();
    });
    els.btnBatchToggle.addEventListener('click', toggleBatch);
    els.btnBatchAdd.addEventListener('click', handleAddBatch);
    els.btnClearOptions.addEventListener('click', handleClearOptions);
    els.btnDecide.addEventListener('click', handleDecide);
    els.btnClearHistory.addEventListener('click', handleClearHistory);
    els.btnWheelSpin.addEventListener('click', handleWheelSpin);
    els.btnCoin.addEventListener('click', handleCoinFlip);
    els.btnSetSaveToggle.addEventListener('click', openSetSaveBox);
    els.btnSetSaveConfirm.addEventListener('click', handleSetSave);
    els.btnSetSaveCancel.addEventListener('click', closeSetSaveBox);
    els.btnSetsClear.addEventListener('click', handleSetsClear);
    els.setNameInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') handleSetSave();
      if (e.key === 'Escape') closeSetSaveBox();
    });
    window.addEventListener('resize', refreshWheel);
    for (const tab of els.modeTabs) {
      tab.addEventListener('click', handleModeSwitch);
    }
  }

  function init() {
    options = storage.loadOptions();
    history = storage.loadHistory();
    sets = storage.loadSets();
    renderOptions();
    renderHistory();
    renderSets();
    renderModeTabs();
    refreshWheel();
    refreshCoin();
    bindEvents();
  }

  init();
})();