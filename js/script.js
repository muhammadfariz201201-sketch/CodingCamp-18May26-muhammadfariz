// Productivity Dashboard - Vanilla JS (no frameworks)
// Saves data using Local Storage and updates UI without page reload.

(function () {
  'use strict';

  // ===============
  // Helpers
  // ===============
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  const LS_KEYS = {
    name: 'pd_name',
    theme: 'pd_theme',
    tasks: 'pd_tasks',
    links: 'pd_links'
  };

  const safeJsonParse = (value, fallback) => {
    try {
      const parsed = JSON.parse(value);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  };

  const normalizeText = (text) => String(text || '').trim().replace(/\s+/g, ' ');
  const normalizeForDup = (text) => normalizeText(text).toLowerCase();

  const pad2 = (n) => String(n).padStart(2, '0');

  const isValidUrl = (url) => {
    try {
      const u = new URL(url);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  };

  const uid = () => {
    // Simple unique id for local apps
    return `${Date.now()}_${Math.random().toString(16).slice(2)}`;
  };

  // ===============
  // DOM Elements
  // ===============
  const themeToggleBtn = $('#themeToggle');

  // Greeting
  const greetingDateEl = $('#greetingDate');
  const clockEl = $('#liveClock');
  const greetingEl = $('#greetingText');
  const nameInput = $('#nameInput');
  const nameSaveBtn = $('#nameSaveBtn');

  // Pomodoro
  const durationInput = $('#pomodoroDuration');
  const startBtn = $('#pomodoroStart');
  const pauseBtn = $('#pomodoroPause');
  const resetBtn = $('#pomodoroReset');
  const timerDisplay = $('#pomodoroDisplay');
  const timerProgress = $('#pomodoroProgress');
  const pomodoroStatus = $('#pomodoroStatus');

  // To-Do
  const todoInput = $('#todoInput');
  const todoAddBtn = $('#todoAddBtn');
  const todoList = $('#todoList');

  // Quick Links
  const linkNameInput = $('#linkNameInput');
  const linkUrlInput = $('#linkUrlInput');
  const linkAddBtn = $('#linkAddBtn');
  const linksList = $('#linksList');

  // ===============
  // App State
  // ===============
  let tasks = safeJsonParse(localStorage.getItem(LS_KEYS.tasks), []);
  let links = safeJsonParse(localStorage.getItem(LS_KEYS.links), []);

  let currentTheme = localStorage.getItem(LS_KEYS.theme) || 'light';

  // Timer state
  let timerIntervalId = null;
  let timerRunning = false;
  let durationSeconds = 25 * 60;
  let remainingSeconds = 25 * 60;

  // Store last full duration to compute progress
  let fullDurationSeconds = 25 * 60;

  // ===============
  // Greeting
  // ===============
  const getGreetingByHour = (hour) => {
    if (hour >= 5 && hour < 12) return 'Morning';
    if (hour >= 12 && hour < 17) return 'Afternoon';
    return 'Evening';
  };

  const updateDateAndGreeting = () => {
    const now = new Date();

    // Date (e.g., Tue, 20 May 2026)
    const dateText = now.toLocaleDateString(undefined, {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
    greetingDateEl.textContent = dateText;

    greetingEl.textContent = getGreetingByHour(now.getHours());

    // Show greeting with name if available
    const name = normalizeText(localStorage.getItem(LS_KEYS.name));
    if (name) {
      greetingEl.textContent = `${greetingEl.textContent}, ${name}`;
    } else {
      greetingEl.textContent = greetingEl.textContent;
    }
  };

  const updateClock = () => {
    const now = new Date();
    clockEl.textContent = now.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  const loadName = () => {
    const saved = localStorage.getItem(LS_KEYS.name) || '';
    nameInput.value = saved;
  };

  const saveName = () => {
    const name = normalizeText(nameInput.value);
    if (!name) return; // keep previous if empty

    localStorage.setItem(LS_KEYS.name, name);
    updateDateAndGreeting();
  };

  // ===============
  // Theme
  // ===============
  const applyTheme = (theme) => {
    currentTheme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(LS_KEYS.theme, theme);

    const label = theme === 'dark' ? 'Dark' : 'Light';
    if (themeToggleBtn) themeToggleBtn.textContent = `Theme: ${label}`;
  };

  const toggleTheme = () => {
    const next = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  };

  // ===============
  // Pomodoro
  // ===============
  const setTimerUI = () => {
    const mm = Math.floor(remainingSeconds / 60);
    const ss = remainingSeconds % 60;
    timerDisplay.textContent = `${pad2(mm)}:${pad2(ss)}`;

    const pct = fullDurationSeconds === 0 ? 0 : (remainingSeconds / fullDurationSeconds);
    const progressPct = Math.max(0, Math.min(100, pct * 100));
    timerProgress.style.width = `${progressPct}%`;
  };

  const setStatus = (text) => {
    if (pomodoroStatus) pomodoroStatus.textContent = text;
  };

  const stopInterval = () => {
    if (timerIntervalId) clearInterval(timerIntervalId);
    timerIntervalId = null;
    timerRunning = false;
  };

  const updateButtons = () => {
    startBtn.disabled = timerRunning;
    pauseBtn.disabled = !timerRunning;
    resetBtn.disabled = false;
  };

  const readDurationFromInput = () => {
    const minutes = Number(durationInput.value);
    // Beginner-friendly: clamp to 1..180
    const clamped = Math.max(1, Math.min(180, Number.isFinite(minutes) ? minutes : 25));

    durationInput.value = String(clamped);
    durationSeconds = clamped * 60;
    fullDurationSeconds = durationSeconds;
    remainingSeconds = durationSeconds;
  };

  const startTimer = () => {
    if (timerRunning) return;

    // If timer already at 0, reset to full duration
    if (remainingSeconds <= 0) {
      readDurationFromInput();
    }

    timerRunning = true;
    updateButtons();
    setStatus('Focusing...');

    timerIntervalId = setInterval(() => {
      remainingSeconds -= 1;
      if (remainingSeconds <= 0) {
        remainingSeconds = 0;
        setTimerUI();
        stopInterval();
        updateButtons();
        setStatus('Done! Nice work.');
        return;
      }

      setTimerUI();
    }, 1000);

    setTimerUI();
  };

  const pauseTimer = () => {
    if (!timerRunning) return;
    stopInterval();
    updateButtons();
    setStatus('Paused');
  };

  const resetTimer = () => {
    stopInterval();
    readDurationFromInput();
    setStatus('Ready');
    updateButtons();
    setTimerUI();
  };

  // ===============
  // To-Do List
  // ===============
  const saveTasks = () => {
    localStorage.setItem(LS_KEYS.tasks, JSON.stringify(tasks));
  };

  const renderTasks = () => {
    if (!todoList) return;

    todoList.innerHTML = '';

    if (tasks.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'No tasks yet. Add one above!';
      todoList.appendChild(empty);
      return;
    }

    // Sort: incomplete first, then newest
    const sorted = [...tasks].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return b.createdAt - a.createdAt;
    });

    for (const t of sorted) {
      const row = document.createElement('div');
      row.className = `todo-row ${t.completed ? 'todo-completed' : ''}`;
      row.dataset.id = t.id;

      const left = document.createElement('div');
      left.className = 'todo-left';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = Boolean(t.completed);
      checkbox.className = 'todo-checkbox';
      checkbox.addEventListener('change', () => {
        t.completed = checkbox.checked;
        saveTasks();
        renderTasks();
      });

      const textWrap = document.createElement('div');
      textWrap.className = 'todo-text-wrap';

      const text = document.createElement('div');
      text.className = 'todo-text';
      text.textContent = t.text;

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'ghost todo-action';
      editBtn.textContent = 'Edit';
      editBtn.addEventListener('click', () => startEditTask(t.id));

      textWrap.appendChild(text);
      textWrap.appendChild(editBtn);

      left.appendChild(checkbox);
      left.appendChild(textWrap);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'ghost todo-action todo-delete';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => deleteTask(t.id));

      row.appendChild(left);
      row.appendChild(delBtn);

      todoList.appendChild(row);
    }
  };

  const addTask = () => {
    const raw = normalizeText(todoInput.value);
    if (!raw) return;

    const candidate = normalizeForDup(raw);
    const exists = tasks.some((t) => normalizeForDup(t.text) === candidate && !t.completed);

    // Prevent duplicates (case-insensitive). If a completed task exists with same text, still prevent.
    const existsAny = tasks.some((t) => normalizeForDup(t.text) === candidate);
    if (existsAny) {
      // Small beginner-friendly hint
      todoInput.value = '';
      todoInput.placeholder = 'Task already exists!';
      setTimeout(() => (todoInput.placeholder = 'Add a task...'), 1200);
      return;
    }

    const task = {
      id: uid(),
      text: raw,
      completed: false,
      createdAt: Date.now()
    };

    tasks.push(task);
    saveTasks();
    renderTasks();

    todoInput.value = '';
  };

  const deleteTask = (id) => {
    tasks = tasks.filter((t) => t.id !== id);
    saveTasks();
    renderTasks();
  };

  const startEditTask = (id) => {
    const task = tasks.find((t) => t.id === id);
    if (!task) return;

    // Replace the row contents with an edit input.
    const row = $(`.todo-row[data-id="${id}"]`);
    if (!row) return;

    const current = task.text;
    const input = document.createElement('input');
    input.type = 'text';
    input.value = current;
    input.className = 'todo-edit-input';

    const saveEditBtn = document.createElement('button');
    saveEditBtn.type = 'button';
    saveEditBtn.className = 'primary';
    saveEditBtn.textContent = 'Save';

    const cancelEditBtn = document.createElement('button');
    cancelEditBtn.type = 'button';
    cancelEditBtn.className = 'ghost';
    cancelEditBtn.textContent = 'Cancel';

    row.innerHTML = '';

    const left = document.createElement('div');
    left.className = 'todo-left';

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = Boolean(task.completed);
    checkbox.className = 'todo-checkbox';
    checkbox.addEventListener('change', () => {
      task.completed = checkbox.checked;
      saveTasks();
      renderTasks();
    });

    const wrap = document.createElement('div');
    wrap.className = 'todo-text-wrap';

    const actions = document.createElement('div');
    actions.className = 'todo-edit-actions';

    actions.appendChild(saveEditBtn);
    actions.appendChild(cancelEditBtn);

    wrap.appendChild(input);
    wrap.appendChild(actions);

    left.appendChild(checkbox);
    left.appendChild(wrap);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'ghost todo-action todo-delete';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () => deleteTask(id));

    row.appendChild(left);
    row.appendChild(delBtn);

    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);

    const commitEdit = () => {
      const nextText = normalizeText(input.value);
      if (!nextText) return;

      const candidate = normalizeForDup(nextText);
      const dup = tasks.some((t) => t.id !== id && normalizeForDup(t.text) === candidate);
      if (dup) {
        input.placeholder = 'That task text already exists';
        input.classList.add('shake');
        setTimeout(() => input.classList.remove('shake'), 500);
        return;
      }

      task.text = nextText;
      saveTasks();
      renderTasks();
    };

    saveEditBtn.addEventListener('click', commitEdit);
    cancelEditBtn.addEventListener('click', renderTasks);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') commitEdit();
      if (e.key === 'Escape') renderTasks();
    });
  };

  // ===============
  // Quick Links
  // ===============
  const saveLinks = () => {
    localStorage.setItem(LS_KEYS.links, JSON.stringify(links));
  };

  const renderLinks = () => {
    if (!linksList) return;
    linksList.innerHTML = '';

    if (links.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = 'No favorite links yet.';
      linksList.appendChild(empty);
      return;
    }

    const sorted = [...links].sort((a, b) => b.createdAt - a.createdAt);

    for (const l of sorted) {
      const row = document.createElement('div');
      row.className = 'link-row';
      row.dataset.id = l.id;

      const name = document.createElement('div');
      name.className = 'link-name';
      name.textContent = l.name;

      const url = document.createElement('div');
      url.className = 'link-url muted';
      url.textContent = l.url;

      const openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'secondary';
      openBtn.textContent = 'Open';
      openBtn.addEventListener('click', () => {
        window.open(l.url, '_blank', 'noopener,noreferrer');
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'ghost todo-action todo-delete';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => deleteLink(l.id));

      const actions = document.createElement('div');
      actions.className = 'link-actions';
      actions.appendChild(openBtn);
      actions.appendChild(delBtn);

      row.appendChild(name);
      row.appendChild(url);
      row.appendChild(actions);

      linksList.appendChild(row);
    }
  };

  const deleteLink = (id) => {
    links = links.filter((l) => l.id !== id);
    saveLinks();
    renderLinks();
  };

  const addLink = () => {
    const name = normalizeText(linkNameInput.value);
    let url = normalizeText(linkUrlInput.value);

    if (!name || !url) return;

    // If user forgets protocol, default to https
    if (!/^https?:\/\//i.test(url)) {
      url = `https://${url}`;
    }

    if (!isValidUrl(url)) {
      linkUrlInput.placeholder = 'Enter a valid http(s) URL';
      setTimeout(() => (linkUrlInput.placeholder = 'https://example.com'), 1200);
      return;
    }

    const dup = links.some((l) => normalizeForDup(l.url) === normalizeForDup(url));
    if (dup) {
      linkUrlInput.value = '';
      return;
    }

    const link = {
      id: uid(),
      name,
      url,
      createdAt: Date.now()
    };

    links.push(link);
    saveLinks();
    renderLinks();

    linkNameInput.value = '';
    linkUrlInput.value = '';
  };

  // ===============
  // Event Listeners
  // ===============
  const bindEvents = () => {
    // Theme
    if (themeToggleBtn) {
      themeToggleBtn.addEventListener('click', toggleTheme);
    }

    // Greeting Name
    if (nameSaveBtn) {
      nameSaveBtn.addEventListener('click', () => saveName());
    }

    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') saveName();
    });

    // Timer
    startBtn.addEventListener('click', startTimer);
    pauseBtn.addEventListener('click', pauseTimer);
    resetBtn.addEventListener('click', resetTimer);

    durationInput.addEventListener('change', () => {
      // Only update duration if timer isn't running
      if (timerRunning) return;
      readDurationFromInput();
      setStatus('Ready');
      setTimerUI();
    });

    // Tasks
    todoAddBtn.addEventListener('click', addTask);
    todoInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') addTask();
    });

    // Links
    linkAddBtn.addEventListener('click', addLink);
    linkUrlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') addLink();
    });
  };

  // ===============
  // Init
  // ===============
  const init = () => {
    // Theme
    applyTheme(currentTheme);

    // Greeting
    loadName();
    updateDateAndGreeting();
    updateClock();
    setInterval(() => {
      updateClock();
    }, 1000);

    // Timer
    if (durationInput) {
      // Ensure default reflects input
      const minutes = Number(durationInput.value || 25);
      durationSeconds = Math.max(1, Math.min(180, minutes)) * 60;
      fullDurationSeconds = durationSeconds;
      remainingSeconds = durationSeconds;
    } else {
      durationSeconds = 25 * 60;
      fullDurationSeconds = durationSeconds;
      remainingSeconds = durationSeconds;
    }
    setStatus('Ready');
    setTimerUI();
    updateButtons();

    // Tasks and Links
    renderTasks();
    renderLinks();

    bindEvents();
  };

  // Start app
  init();
})();

