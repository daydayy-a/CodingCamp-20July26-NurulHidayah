/* ============================================================
   EXPENSE TRACKER — app.js
   Vanilla JS | localStorage | No frameworks
   ============================================================ */

'use strict';

// ── Constants & Keys ─────────────────────────────────────────
const STORAGE_KEY_TRANSACTIONS = 'et_transactions';
const STORAGE_KEY_CATEGORIES   = 'et_categories';
const STORAGE_KEY_LIMIT        = 'et_spending_limit';
const STORAGE_KEY_THEME        = 'et_theme';

const DEFAULT_CATEGORIES = [
  'Food & Drink', 'Transport', 'Shopping', 'Bills',
  'Health', 'Entertainment', 'Education', 'Salary', 'Other'
];

const CATEGORY_ICONS = {
  'Food & Drink':  '🍔',
  'Transport':     '🚗',
  'Shopping':      '🛍️',
  'Bills':         '💡',
  'Health':        '💊',
  'Entertainment': '🎬',
  'Education':     '📚',
  'Salary':        '💼',
  'Other':         '📦',
};

// ── State ─────────────────────────────────────────────────────
let transactions  = [];
let categories    = [];
let spendingLimit = 0;
let summaryDate   = new Date();   // drives the monthly summary navigator

// ── DOM References ────────────────────────────────────────────
const $ = id => document.getElementById(id);

const els = {
  form:            $('transaction-form'),
  desc:            $('tx-description'),
  amount:          $('tx-amount'),
  type:            $('tx-type'),
  category:        $('tx-category'),
  date:            $('tx-date'),

  totalBalance:    $('total-balance'),
  totalIncome:     $('total-income'),
  totalExpense:    $('total-expense'),
  limitAlert:      $('limit-alert'),

  newCategory:     $('new-category'),
  addCategoryBtn:  $('add-category-btn'),
  categoryList:    $('category-list'),

  spendingLimit:   $('spending-limit'),
  saveLimitBtn:    $('save-limit-btn'),
  limitBarFill:    $('limit-bar-fill'),
  limitBarLabel:   $('limit-bar-label'),

  txList:          $('transaction-list'),
  filterMonth:     $('filter-month'),
  sortBy:          $('sort-by'),
  clearAllBtn:     $('clear-all-btn'),

  themeToggle:     $('theme-toggle'),

  summaryPrev:     $('summary-prev'),
  summaryNext:     $('summary-next'),
  summaryLabel:    $('summary-month-label'),
  summaryIncome:   $('summary-income'),
  summaryExpense:  $('summary-expense'),
  summaryNet:      $('summary-net'),
  categoryBreakdown: $('category-breakdown'),
};

// ── LocalStorage Helpers ──────────────────────────────────────
function loadFromStorage() {
  try {
    transactions  = JSON.parse(localStorage.getItem(STORAGE_KEY_TRANSACTIONS)) || [];
    categories    = JSON.parse(localStorage.getItem(STORAGE_KEY_CATEGORIES))   || [...DEFAULT_CATEGORIES];
    spendingLimit = parseFloat(localStorage.getItem(STORAGE_KEY_LIMIT))        || 0;
  } catch {
    transactions  = [];
    categories    = [...DEFAULT_CATEGORIES];
    spendingLimit = 0;
  }
}

function saveTransactions() {
  localStorage.setItem(STORAGE_KEY_TRANSACTIONS, JSON.stringify(transactions));
}

function saveCategories() {
  localStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(categories));
}

function saveLimit() {
  localStorage.setItem(STORAGE_KEY_LIMIT, spendingLimit);
}

// ── Formatting ────────────────────────────────────────────────
function formatMoney(amount) {
  return 'RM ' + Math.abs(amount).toFixed(2);
}

function formatDate(dateStr) {
  // dateStr is "YYYY-MM-DD"
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-MY', {
    day: 'numeric', month: 'short', year: 'numeric'
  });
}

function monthKey(dateStr) {
  // Returns "YYYY-MM"
  return dateStr.slice(0, 7);
}

function monthLabel(year, month) {
  return new Date(year, month, 1).toLocaleDateString('en-MY', {
    month: 'long', year: 'numeric'
  });
}

function getCategoryIcon(cat) {
  return CATEGORY_ICONS[cat] || '🏷️';
}

// ── Totals ────────────────────────────────────────────────────
function calcTotals(txArray) {
  return txArray.reduce((acc, tx) => {
    if (tx.type === 'income')  acc.income  += tx.amount;
    else                       acc.expense += tx.amount;
    return acc;
  }, { income: 0, expense: 0 });
}

// ── Dashboard Summary Cards ───────────────────────────────────
function renderSummaryCards() {
  const { income, expense } = calcTotals(transactions);
  const balance = income - expense;

  els.totalIncome.textContent  = formatMoney(income);
  els.totalExpense.textContent = formatMoney(expense);
  els.totalBalance.textContent = formatMoney(balance);
  els.totalBalance.style.color = balance >= 0
    ? 'var(--color-income)'
    : 'var(--color-expense)';
}

// ── Spending Limit ────────────────────────────────────────────
function renderLimitBar() {
  if (!spendingLimit) {
    els.limitBarFill.style.width = '0%';
    els.limitBarLabel.textContent = 'No limit set.';
    els.limitBarFill.className = 'limit-bar-fill';
    els.limitAlert.classList.add('hidden');
    return;
  }

  // Only count current month's expenses
  const now     = new Date();
  const thisKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const spent   = transactions
    .filter(tx => tx.type === 'expense' && monthKey(tx.date) === thisKey)
    .reduce((sum, tx) => sum + tx.amount, 0);

  const pct = Math.min((spent / spendingLimit) * 100, 100);
  els.limitBarFill.style.width = pct + '%';

  let cls = 'limit-bar-fill';
  if (pct >= 100)      { cls += ' over';    els.limitAlert.classList.remove('hidden'); }
  else if (pct >= 75)  { cls += ' warning'; els.limitAlert.classList.add('hidden'); }
  else                 {                    els.limitAlert.classList.add('hidden'); }

  els.limitBarFill.className = cls;
  els.limitBarLabel.textContent =
    `${formatMoney(spent)} of ${formatMoney(spendingLimit)} spent this month (${Math.round(pct)}%)`;
}

// ── Category Dropdown & List ──────────────────────────────────
function renderCategoryDropdown() {
  const current = els.category.value;
  els.category.innerHTML = '';
  categories.forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    if (cat === current) opt.selected = true;
    els.category.appendChild(opt);
  });
}

function renderCategoryList() {
  els.categoryList.innerHTML = '';
  categories.forEach(cat => {
    const isDefault = DEFAULT_CATEGORIES.includes(cat);
    const li = document.createElement('li');
    li.className = isDefault ? 'default-cat' : '';

    const name = document.createElement('span');
    name.textContent = getCategoryIcon(cat) + ' ' + cat;
    li.appendChild(name);

    if (!isDefault) {
      const del = document.createElement('button');
      del.textContent = '×';
      del.title = `Remove ${cat}`;
      del.addEventListener('click', () => deleteCategory(cat));
      li.appendChild(del);
    }

    els.categoryList.appendChild(li);
  });
}

function deleteCategory(cat) {
  // Replace with "Other" in existing transactions
  transactions = transactions.map(tx =>
    tx.category === cat ? { ...tx, category: 'Other' } : tx
  );
  categories = categories.filter(c => c !== cat);
  saveTransactions();
  saveCategories();
  renderAll();
}

// ── Month Filter Dropdown ─────────────────────────────────────
function buildMonthFilter() {
  // Collect all unique months that have transactions + "All"
  const months = [...new Set(transactions.map(tx => monthKey(tx.date)))].sort().reverse();
  const prev   = els.filterMonth.value;

  els.filterMonth.innerHTML = '<option value="all">All Months</option>';
  months.forEach(m => {
    const [y, mo] = m.split('-').map(Number);
    const opt = document.createElement('option');
    opt.value = m;
    opt.textContent = monthLabel(y, mo - 1);
    if (m === prev) opt.selected = true;
    els.filterMonth.appendChild(opt);
  });
}

// ── Transaction List ──────────────────────────────────────────
function getFilteredSorted() {
  const selectedMonth = els.filterMonth.value;
  const sortBy        = els.sortBy.value;

  let list = [...transactions];

  if (selectedMonth !== 'all') {
    list = list.filter(tx => monthKey(tx.date) === selectedMonth);
  }

  switch (sortBy) {
    case 'date-desc':   list.sort((a, b) => b.date.localeCompare(a.date)); break;
    case 'date-asc':    list.sort((a, b) => a.date.localeCompare(b.date)); break;
    case 'amount-desc': list.sort((a, b) => b.amount - a.amount);          break;
    case 'amount-asc':  list.sort((a, b) => a.amount - b.amount);          break;
    case 'category':    list.sort((a, b) => a.category.localeCompare(b.category)); break;
  }

  return list;
}

function renderTransactionList() {
  const list = getFilteredSorted();
  els.txList.innerHTML = '';

  if (!list.length) {
    els.txList.innerHTML = '<li class="empty-state">No transactions found.</li>';
    return;
  }

  list.forEach(tx => {
    const li = document.createElement('li');
    li.className = `tx-item ${tx.type}`;
    li.dataset.id = tx.id;

    li.innerHTML = `
      <div class="tx-icon">${getCategoryIcon(tx.category)}</div>
      <div class="tx-info">
        <div class="tx-desc" title="${escapeHtml(tx.description)}">${escapeHtml(tx.description)}</div>
        <div class="tx-meta">${escapeHtml(tx.category)} · ${formatDate(tx.date)}</div>
      </div>
      <div class="tx-amount">${tx.type === 'income' ? '+' : '−'}${formatMoney(tx.amount)}</div>
      <button class="tx-delete" data-id="${tx.id}" title="Delete transaction">🗑</button>
    `;

    els.txList.appendChild(li);
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Monthly Summary View ──────────────────────────────────────
function renderMonthlySummary() {
  const y  = summaryDate.getFullYear();
  const m  = summaryDate.getMonth(); // 0-indexed
  const mk = `${y}-${String(m + 1).padStart(2, '0')}`;

  els.summaryLabel.textContent = monthLabel(y, m);

  const monthTx = transactions.filter(tx => monthKey(tx.date) === mk);
  const { income, expense } = calcTotals(monthTx);
  const net = income - expense;

  els.summaryIncome.textContent  = formatMoney(income);
  els.summaryExpense.textContent = formatMoney(expense);
  els.summaryNet.textContent     = formatMoney(net);
  els.summaryNet.style.color     = net >= 0
    ? 'var(--color-income)'
    : 'var(--color-expense)';

  // Category breakdown (expenses only)
  const expTx = monthTx.filter(tx => tx.type === 'expense');
  const byCategory = {};
  expTx.forEach(tx => {
    byCategory[tx.category] = (byCategory[tx.category] || 0) + tx.amount;
  });

  const sorted = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const maxAmt = sorted[0]?.[1] || 0;

  els.categoryBreakdown.innerHTML = '';

  if (!sorted.length) {
    els.categoryBreakdown.innerHTML = '<li class="empty-state">No expenses this month.</li>';
    return;
  }

  sorted.forEach(([cat, amt]) => {
    const pct = maxAmt ? (amt / maxAmt) * 100 : 0;
    const li = document.createElement('li');
    li.className = 'breakdown-item';
    li.innerHTML = `
      <span class="breakdown-cat" title="${escapeHtml(cat)}">${getCategoryIcon(cat)} ${escapeHtml(cat)}</span>
      <div class="breakdown-bar-wrap">
        <div class="breakdown-bar" style="width:${pct}%"></div>
      </div>
      <span class="breakdown-amt">${formatMoney(amt)}</span>
    `;
    els.categoryBreakdown.appendChild(li);
  });
}

// ── Master Render ─────────────────────────────────────────────
function renderAll() {
  renderSummaryCards();
  renderLimitBar();
  renderCategoryDropdown();
  renderCategoryList();
  buildMonthFilter();
  renderTransactionList();
  renderMonthlySummary();
}

// ── Add Transaction ───────────────────────────────────────────
function handleAddTransaction(e) {
  e.preventDefault();

  const description = els.desc.value.trim();
  const amount      = parseFloat(els.amount.value);
  const type        = els.type.value;
  const category    = els.category.value;
  const date        = els.date.value;

  if (!description || isNaN(amount) || amount <= 0 || !date) return;

  const tx = {
    id: Date.now().toString(),
    description,
    amount,
    type,
    category,
    date,
  };

  transactions.unshift(tx);
  saveTransactions();
  renderAll();

  // Reset form (keep date & category for convenience)
  els.desc.value   = '';
  els.amount.value = '';
  els.desc.focus();
}

// ── Delete Transaction ────────────────────────────────────────
function handleDeleteTransaction(e) {
  const btn = e.target.closest('.tx-delete');
  if (!btn) return;

  const id = btn.dataset.id;
  if (!confirm('Delete this transaction?')) return;

  transactions = transactions.filter(tx => tx.id !== id);
  saveTransactions();
  renderAll();
}

// ── Clear All ─────────────────────────────────────────────────
function handleClearAll() {
  if (!transactions.length) return;
  if (!confirm('Delete ALL transactions? This cannot be undone.')) return;
  transactions = [];
  saveTransactions();
  renderAll();
}

// ── Add Custom Category ───────────────────────────────────────
function handleAddCategory() {
  const name = els.newCategory.value.trim();
  if (!name) return;

  if (categories.map(c => c.toLowerCase()).includes(name.toLowerCase())) {
    alert(`Category "${name}" already exists.`);
    return;
  }

  categories.push(name);
  saveCategories();
  els.newCategory.value = '';
  renderCategoryDropdown();
  renderCategoryList();
}

// ── Spending Limit ────────────────────────────────────────────
function handleSaveLimit() {
  const val = parseFloat(els.spendingLimit.value);
  spendingLimit = isNaN(val) || val < 0 ? 0 : val;
  saveLimit();
  renderLimitBar();
}

// ── Theme Toggle ──────────────────────────────────────────────
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  els.themeToggle.textContent = theme === 'dark' ? '☀️' : '🌙';
  localStorage.setItem(STORAGE_KEY_THEME, theme);
}

function handleThemeToggle() {
  const current = document.documentElement.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

// ── Monthly Summary Navigation ────────────────────────────────
function navigateSummary(direction) {
  summaryDate.setMonth(summaryDate.getMonth() + direction);
  renderMonthlySummary();
}

// ── Set Default Date to Today ─────────────────────────────────
function setDefaultDate() {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, '0');
  const d = String(today.getDate()).padStart(2, '0');
  els.date.value = `${y}-${m}-${d}`;
}

// ── Event Listeners ───────────────────────────────────────────
function bindEvents() {
  els.form.addEventListener('submit', handleAddTransaction);
  els.txList.addEventListener('click', handleDeleteTransaction);
  els.clearAllBtn.addEventListener('click', handleClearAll);

  els.addCategoryBtn.addEventListener('click', handleAddCategory);
  els.newCategory.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); handleAddCategory(); }
  });

  els.saveLimitBtn.addEventListener('click', handleSaveLimit);
  els.spendingLimit.addEventListener('keydown', e => {
    if (e.key === 'Enter') handleSaveLimit();
  });

  els.themeToggle.addEventListener('click', handleThemeToggle);

  els.filterMonth.addEventListener('change', renderTransactionList);
  els.sortBy.addEventListener('change', renderTransactionList);

  els.summaryPrev.addEventListener('click', () => navigateSummary(-1));
  els.summaryNext.addEventListener('click', () => navigateSummary(1));
}

// ── Init ──────────────────────────────────────────────────────
function init() {
  loadFromStorage();

  // Restore theme
  const savedTheme = localStorage.getItem(STORAGE_KEY_THEME) || 'light';
  applyTheme(savedTheme);

  // Restore spending limit field
  if (spendingLimit > 0) {
    els.spendingLimit.value = spendingLimit;
  }

  setDefaultDate();
  bindEvents();
  renderAll();
}

init();
