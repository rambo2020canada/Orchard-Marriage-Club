// Marriage Scoring Calculator core logic and UI interactions

import { loadState, saveState, clearState } from './db.js';

// Generate simple unique IDs
function uid(prefix = 'id') {
  return (
    prefix +
    '_' +
    Math.random().toString(36).substr(2, 9) +
    '_' +
    Date.now().toString(36)
  );
}

// Global application state
const state = {
  players: [], // {id, name, order, archived}
  rounds: [],
  settings: {
    theme: 'system',
  },
};

// DOM elements
const playerListEl = document.getElementById('playerList');
const newPlayerNameEl = document.getElementById('newPlayerName');
const addPlayerBtn = document.getElementById('addPlayerBtn');
const startGameBtn = document.getElementById('startGameBtn');
const setupSection = document.getElementById('setup');
const gameSection = document.getElementById('game');
const roundFieldsEl = document.getElementById('roundFields');
const calculateBtn = document.getElementById('calculateBtn');
const saveRoundBtn = document.getElementById('saveRoundBtn');
const resultContainerEl = document.getElementById('resultContainer');
const historyListEl = document.getElementById('historyList');
const undoBtn = document.getElementById('undoBtn');
const toastEl = document.getElementById('toast');
const themeToggleBtn = document.getElementById('themeToggle');

// Initialize app
function init() {
  // Load state from storage
  const saved = loadState();
  if (saved) {
    Object.assign(state, saved);
  }
  // Apply theme
  applyTheme(state.settings.theme || 'system');
  // Render players in setup
  renderPlayersSetup();
  // Render start button state
  updateStartButton();
  // If players exist and game started previously, jump to game view
  if (state.players && state.players.length >= 2) {
    setupSection.classList.add('hidden');
    gameSection.classList.remove('hidden');
    renderRoundForm();
    renderHistory();
  }
  // Event listeners
  addPlayerBtn.addEventListener('click', () => {
    const name = newPlayerNameEl.value.trim();
    if (name) {
      addPlayer(name);
      newPlayerNameEl.value = '';
    }
  });
  newPlayerNameEl.addEventListener('keyup', (e) => {
    if (e.key === 'Enter') {
      addPlayerBtn.click();
    }
  });
  startGameBtn.addEventListener('click', () => {
    startGame();
  });
  calculateBtn.addEventListener('click', () => {
    calculateRound();
  });
  saveRoundBtn.addEventListener('click', () => {
    saveRound();
  });
  undoBtn.addEventListener('click', () => {
    undoLast();
  });
  themeToggleBtn.addEventListener('click', () => {
    toggleTheme();
  });
}

// Theme handling
function applyTheme(theme) {
  state.settings.theme = theme;
  if (theme === 'dark') {
    document.documentElement.classList.add('dark');
    themeToggleBtn.textContent = '☀️';
  } else if (theme === 'light') {
    document.documentElement.classList.remove('dark');
    themeToggleBtn.textContent = '🌙';
  } else {
    // system: remove explicit class, fallback to OS
    document.documentElement.classList.remove('dark');
    themeToggleBtn.textContent = '🌙';
  }
  saveState(state);
}

function toggleTheme() {
  const current = state.settings.theme || 'system';
  let next;
  if (current === 'system') next = 'dark';
  else if (current === 'dark') next = 'light';
  else next = 'system';
  applyTheme(next);
}

// Player management
function addPlayer(name) {
  if (state.players.length >= 8) {
    showToast('Maximum 8 players allowed');
    return;
  }
  const id = uid('p');
  state.players.push({ id, name, order: state.players.length, archived: false });
  saveState(state);
  renderPlayersSetup();
  updateStartButton();
}

function removePlayer(id) {
  state.players = state.players.filter((p) => p.id !== id);
  // Reassign order
  state.players.forEach((p, idx) => (p.order = idx));
  saveState(state);
  renderPlayersSetup();
  updateStartButton();
}

function renamePlayer(id, newName) {
  const player = state.players.find((p) => p.id === id);
  if (player) {
    player.name = newName;
    saveState(state);
  }
}

function movePlayer(id, delta) {
  const idx = state.players.findIndex((p) => p.id === id);
  if (idx < 0) return;
  const newIndex = idx + delta;
  if (newIndex < 0 || newIndex >= state.players.length) return;
  const temp = state.players[idx];
  state.players[idx] = state.players[newIndex];
  state.players[newIndex] = temp;
  // update order
  state.players.forEach((p, i) => (p.order = i));
  saveState(state);
  renderPlayersSetup();
}

function renderPlayersSetup() {
  // Clear list
  playerListEl.innerHTML = '';
  // Sort players by order
  const players = [...state.players].sort((a, b) => a.order - b.order);
  players.forEach((p, index) => {
    const row = document.createElement('div');
    row.className = 'player-item';
    // Drag and drop not implemented; using up/down
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.value = p.name;
    nameInput.addEventListener('input', (e) => {
      renamePlayer(p.id, e.target.value);
    });
    nameInput.addEventListener('blur', () => {
      if (!nameInput.value.trim()) {
        nameInput.value = p.name;
      }
    });
    row.appendChild(nameInput);
    // Up button
    const upBtn = document.createElement('button');
    upBtn.textContent = '↑';
    upBtn.title = 'Move up';
    upBtn.disabled = index === 0;
    upBtn.addEventListener('click', () => movePlayer(p.id, -1));
    row.appendChild(upBtn);
    // Down button
    const downBtn = document.createElement('button');
    downBtn.textContent = '↓';
    downBtn.title = 'Move down';
    downBtn.disabled = index === players.length - 1;
    downBtn.addEventListener('click', () => movePlayer(p.id, 1));
    row.appendChild(downBtn);
    // Delete button
    const delBtn = document.createElement('button');
    delBtn.textContent = '✖';
    delBtn.title = 'Remove player';
    delBtn.addEventListener('click', () => removePlayer(p.id));
    row.appendChild(delBtn);
    playerListEl.appendChild(row);
  });
}

function updateStartButton() {
  startGameBtn.disabled = state.players.length < 2;
}

function startGame() {
  setupSection.classList.add('hidden');
  gameSection.classList.remove('hidden');
  renderRoundForm();
  renderHistory();
}

// Round form and calculation
function renderRoundForm() {
  // Clear
  roundFieldsEl.innerHTML = '';
  // Create header row for winner and dublees toggles
  const headerRow = document.createElement('div');
  headerRow.className = 'round-player-row';
  headerRow.style.fontWeight = 'bold';
  headerRow.innerHTML =
    '<span style="flex:2">Player</span>' +
    '<span>Winner</span>' +
    '<span>Maal</span>' +
    '<span>Seen</span>';
  roundFieldsEl.appendChild(headerRow);
  // Player rows
  const players = [...state.players].sort((a, b) => a.order - b.order);
  players.forEach((p) => {
    const row = document.createElement('div');
    row.className = 'round-player-row';
    // Name label
    const nameLabel = document.createElement('span');
    nameLabel.style.flex = '2';
    nameLabel.textContent = p.name;
    row.appendChild(nameLabel);
    // Winner radio
    const winnerRadio = document.createElement('input');
    winnerRadio.type = 'radio';
    winnerRadio.name = 'winner';
    winnerRadio.value = p.id;
    row.appendChild(winnerRadio);
    // Maal input
    const maalInput = document.createElement('input');
    maalInput.type = 'number';
    maalInput.min = '0';
    maalInput.value = '0';
    row.appendChild(maalInput);
    // Seen checkbox
    const seenLabel = document.createElement('label');
    const seenCheckbox = document.createElement('input');
    seenCheckbox.type = 'checkbox';
    // Derived: if maal > 0 then seen = true
    seenCheckbox.checked = false;
    seenLabel.appendChild(seenCheckbox);
    seenLabel.appendChild(document.createTextNode('Seen'));
    row.appendChild(seenLabel);
    // Bind interactions
    maalInput.addEventListener('input', () => {
      const value = parseInt(maalInput.value, 10);
      if (isNaN(value) || value < 0) {
        maalInput.value = '0';
      }
      if (parseInt(maalInput.value, 10) > 0) {
        seenCheckbox.checked = true;
      }
    });
    seenCheckbox.addEventListener('change', () => {
      if (!seenCheckbox.checked) {
        // Unseen implies maal must be 0
        maalInput.value = '0';
      }
    });
    row.dataset.playerId = p.id;
    row.dataset.playerName = p.name;
    roundFieldsEl.appendChild(row);
  });
  // Add dublees toggle and note
  const extraRow = document.createElement('div');
  extraRow.className = 'round-player-row';
  extraRow.style.flexDirection = 'column';
  extraRow.style.alignItems = 'flex-start';
  extraRow.innerHTML = `
    <label><input type="checkbox" id="winnerDublees" /> Winner ended with dublees (+5)</label>
    <label>Note: <input type="text" id="roundNote" placeholder="Optional notes" style="width: 100%; margin-top: 0.5rem;" /></label>
  `;
  roundFieldsEl.appendChild(extraRow);
  // Reset result container and buttons
  resultContainerEl.classList.add('hidden');
  resultContainerEl.innerHTML = '';
  saveRoundBtn.disabled = true;
}

function calculateRound() {
  // Validate winner
  const winnerRadio = roundFieldsEl.querySelector('input[name="winner"]:checked');
  if (!winnerRadio) {
    showToast('Please select a winner');
    return;
  }
  const winnerId = winnerRadio.value;
  const winnerEndedWithDublees = document.getElementById('winnerDublees').checked;
  // Gather entries
  const entries = [];
  const rows = roundFieldsEl.querySelectorAll('.round-player-row');
  rows.forEach((row) => {
    const pid = row.dataset.playerId;
    if (!pid) return;
    const maalInput = row.querySelector('input[type="number"]');
    const seenCheckbox = row.querySelector('input[type="checkbox"]');
    const maal = parseInt(maalInput.value, 10) || 0;
    const seen = seenCheckbox.checked || maal > 0;
    // Validation: if unseen, maal must be 0
    if (!seen && maal > 0) {
      showToast('Unseen players must have 0 maal');
      return;
    }
    entries.push({ playerId: pid, maal, seen });
  });
  if (entries.length !== state.players.length) {
    // error
    return;
  }
  // Build scoring
  const n = entries.length;
  const T = entries.reduce((sum, e) => sum + e.maal, 0);
  // w_i for each player
  const payments = {}; // P[i]: payment to winner
  entries.forEach((e) => {
    let w;
    if (e.playerId === winnerId) {
      w = 0;
      if (winnerEndedWithDublees) w += 5;
    } else {
      w = e.seen ? 3 : 10;
    }
    const P = T + w - n * e.maal;
    payments[e.playerId] = P;
  });
  // Compute nets: using transfer resolution
  const outputs = [];
  entries.forEach((e) => {
    if (e.playerId === winnerId) return;
    const P_i = payments[e.playerId];
    if (P_i > 0) {
      // player pays P_i to winner
      outputs.push({ from: e.playerId, to: winnerId, amount: P_i });
    } else if (P_i < 0) {
      // winner pays |P_i| to player
      outputs.push({ from: winnerId, to: e.playerId, amount: -P_i });
    }
  });
  // compute net per player
  const netMap = {};
  state.players.forEach((p) => (netMap[p.id] = 0));
  outputs.forEach((o) => {
    netMap[o.to] += o.amount;
    netMap[o.from] -= o.amount;
  });
  // Build final output object
  const outputsArr = state.players.map((p) => {
    return {
      playerId: p.id,
      net: netMap[p.id],
    };
  });
  // Validate sum zero
  const sumNet = outputsArr.reduce((s, o) => s + o.net, 0);
  if (sumNet !== 0) {
    console.warn('Sum of nets not zero', sumNet);
  }
  // Render results
  renderResults(entries, outputsArr, winnerId, winnerEndedWithDublees);
  // Save intermediate result to store for Save Round
  state._currentRound = {
    id: uid('r'),
    ts: new Date().toISOString(),
    winnerId,
    winnerEndedWithDublees,
    entries,
    outputs: outputsArr,
    note: document.getElementById('roundNote').value.trim() || '',
  };
  saveRoundBtn.disabled = false;
}

function renderResults(entries, outputsArr, winnerId, winnerEndedWithDublees) {
  resultContainerEl.innerHTML = '';
  resultContainerEl.classList.remove('hidden');
  const table = document.createElement('table');
  const thead = document.createElement('thead');
  thead.innerHTML = `<tr><th>Player</th><th>Maal</th><th>Seen</th><th>Net</th></tr>`;
  table.appendChild(thead);
  const tbody = document.createElement('tbody');
  outputsArr.forEach((out) => {
    const entry = entries.find((e) => e.playerId === out.playerId);
    const player = state.players.find((p) => p.id === out.playerId);
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${player.name}${out.playerId === winnerId ? ' (W)' : ''}</td><td>${entry.maal}</td><td>${entry.seen ? 'Yes' : 'No'}</td><td>${out.net > 0 ? '+' + out.net : out.net}</td>`;
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  resultContainerEl.appendChild(table);
}

function saveRound() {
  if (!state._currentRound) return;
  state.rounds.push(state._currentRound);
  // Clear temp
  delete state._currentRound;
  // Save state
  saveState(state);
  // Re-render history
  renderHistory();
  // Reset form
  renderRoundForm();
  saveRoundBtn.disabled = true;
  undoBtn.disabled = state.rounds.length === 0;
  showToast('Round saved');
}

function renderHistory() {
  historyListEl.innerHTML = '';
  if (!state.rounds || state.rounds.length === 0) {
    const empty = document.createElement('p');
    empty.textContent = 'No rounds yet.';
    historyListEl.appendChild(empty);
    undoBtn.disabled = true;
    return;
  }
  undoBtn.disabled = false;
  state.rounds.forEach((round, idx) => {
    const item = document.createElement('div');
    item.className = 'history-item';
    // Quick summary: timestamp (short), winner name, nets summary
    const winner = state.players.find((p) => p.id === round.winnerId);
    const date = new Date(round.ts);
    const timeStr = date.toLocaleString();
    // Compute totals per player quickly
    const nets = round.outputs
      .map((o) => {
        const p = state.players.find((pl) => pl.id === o.playerId);
        return `${p.name}: ${o.net > 0 ? '+' + o.net : o.net}`;
      })
      .join(', ');
    const summary = document.createElement('span');
    summary.textContent = `${timeStr} — Winner: ${winner ? winner.name : ''} — ${nets}`;
    item.appendChild(summary);
    // Delete button
    const deleteBtn = document.createElement('button');
    deleteBtn.textContent = 'Delete';
    deleteBtn.addEventListener('click', () => {
      if (confirm('Delete this round?')) {
        state.rounds.splice(idx, 1);
        saveState(state);
        renderHistory();
      }
    });
    item.appendChild(deleteBtn);
    historyListEl.appendChild(item);
  });
}

function undoLast() {
  if (!state.rounds || state.rounds.length === 0) return;
  state.rounds.pop();
  saveState(state);
  renderHistory();
  showToast('Last round removed');
}

// Toast message
let toastTimeout;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, 3000);
}

// Start application on DOM content loaded
document.addEventListener('DOMContentLoaded', init);