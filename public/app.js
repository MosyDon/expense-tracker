(function () {
  'use strict';

  const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Bills', 'Entertainment', 'Other'];
  const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const state = { editingId: null, listLoading: false, submitting: false, deleteSubmitting: false, pendingDelete: null, previousFocus: null, appliedFilters: { category: '', from: '', to: '', title: '' } };

  const elements = {
    form: document.querySelector('#expenseForm'),
    title: document.querySelector('#title'),
    amount: document.querySelector('#amount'),
    category: document.querySelector('#category'),
    date: document.querySelector('#date'),
    note: document.querySelector('#note'),
    submitButton: document.querySelector('#submitButton'),
    cancelButton: document.querySelector('#cancelButton'),
    formHeading: document.querySelector('#formHeading'),
    formEyebrow: document.querySelector('#formEyebrow'),
    filtersForm: document.querySelector('#filtersForm'),
    filterTitle: document.querySelector('#filterTitle'),
    filterCategory: document.querySelector('#filterCategory'),
    filterFrom: document.querySelector('#filterFrom'),
    filterTo: document.querySelector('#filterTo'),
    clearFiltersButton: document.querySelector('#clearFiltersButton'),
    expenseRows: document.querySelector('#expenseRows'),
    emptyState: document.querySelector('#emptyState'),
    listStatus: document.querySelector('#listStatus'),
    resultCount: document.querySelector('#resultCount'),
    summaryTotal: document.querySelector('#summaryTotal'),
    summaryMonth: document.querySelector('#summaryMonth'),
    categoryBreakdown: document.querySelector('#categoryBreakdown'),
    todayLabel: document.querySelector('#todayLabel'),
    toastRegion: document.querySelector('#toastRegion'),
    filterDateError: document.querySelector('#filterDateError'),
    deleteModal: document.querySelector('#deleteModal'),
    deleteExpenseTitle: document.querySelector('#deleteExpenseTitle'),
    cancelDeleteButton: document.querySelector('#cancelDeleteButton'),
    confirmDeleteButton: document.querySelector('#confirmDeleteButton')
  };

  function localDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function formatDate(value) {
    const [year, month, day] = value.split('-');
    return `${day}/${month}/${year}`;
  }

  function formatMonth(value) {
    const [year, month] = value.split('-');
    return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(new Date(Number(year), Number(month) - 1, 1));
  }

  function formatMoney(value) {
    return currency.format(Number(value));
  }

  function showToast(text, type = 'error') {
    if (!text) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    const content = document.createElement('span');
    content.textContent = text;
    const dismissButton = document.createElement('button');
    dismissButton.className = 'toast-dismiss';
    dismissButton.type = 'button';
    dismissButton.setAttribute('aria-label', 'Dismiss notification');
    dismissButton.textContent = '×';
    dismissButton.addEventListener('click', () => toast.remove());
    toast.append(content, dismissButton);
    elements.toastRegion.append(toast);
    if (type === 'success') window.setTimeout(() => toast.remove(), 4000);
  }

  function clearToasts() {
    elements.toastRegion.replaceChildren();
  }

  function populateCategories() {
    const blank = document.createElement('option');
    blank.value = '';
    blank.textContent = 'Choose a category';
    elements.category.append(blank);
    const filterBlank = document.createElement('option');
    filterBlank.value = '';
    filterBlank.textContent = 'All categories';
    elements.filterCategory.append(filterBlank);
    CATEGORIES.forEach(category => {
      const option = document.createElement('option');
      option.value = category;
      option.textContent = category;
      elements.category.append(option);
      const filterOption = option.cloneNode(true);
      elements.filterCategory.append(filterOption);
    });
  }

  async function request(url, options = {}) {
    const response = await fetch(url, { headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) { data = null; }
    if (!response.ok) throw new Error(data && data.error ? data.error : `Request failed (${response.status}).`);
    return data;
  }

  function setListLoading(isLoading) {
    state.listLoading = isLoading;
    elements.listStatus.textContent = isLoading ? 'Loading expenses…' : '';
    if (isLoading) elements.emptyState.hidden = true;
  }

  function filterParams(filters) {
    const params = new URLSearchParams();
    if (filters.category) params.set('category', filters.category);
    if (filters.from) params.set('from', filters.from);
    if (filters.to) params.set('to', filters.to);
    if (filters.title) params.set('title', filters.title);
    return params;
  }

  function readFilterForm() {
    return {
      category: elements.filterCategory.value,
      from: elements.filterFrom.value,
      to: elements.filterTo.value,
      title: elements.filterTitle.value.trim()
    };
  }

  function renderExpenses(expenses) {
    elements.expenseRows.replaceChildren();
    elements.resultCount.textContent = `${expenses.length} ${expenses.length === 1 ? 'expense' : 'expenses'}`;
    elements.emptyState.hidden = expenses.length !== 0;
    expenses.forEach(expense => {
      const row = document.createElement('tr');
      const details = document.createElement('td');
      const title = document.createElement('span');
      title.className = 'expense-title';
      title.textContent = expense.title;
      details.append(title);
      if (expense.note) {
        const note = document.createElement('span');
        note.className = 'expense-note';
        note.title = expense.note;
        note.textContent = expense.note;
        details.append(note);
      }
      const categoryCell = document.createElement('td');
      const category = document.createElement('span');
      category.className = 'category-pill';
      category.textContent = expense.category;
      categoryCell.append(category);
      const dateCell = document.createElement('td');
      dateCell.textContent = formatDate(expense.date);
      const amountCell = document.createElement('td');
      amountCell.className = 'amount';
      amountCell.textContent = formatMoney(expense.amount);
      const actionCell = document.createElement('td');
      const actions = document.createElement('span');
      actions.className = 'row-actions';
      const editButton = document.createElement('button');
      editButton.className = 'text-button';
      editButton.type = 'button';
      editButton.textContent = 'Edit';
      editButton.addEventListener('click', () => startEdit(expense));
      const deleteButton = document.createElement('button');
      deleteButton.className = 'text-button delete';
      deleteButton.type = 'button';
      deleteButton.textContent = 'Delete';
      deleteButton.addEventListener('click', () => openDeleteModal(expense));
      actions.append(editButton, deleteButton);
      actionCell.append(actions);
      row.append(details, categoryCell, dateCell, amountCell, actionCell);
      elements.expenseRows.append(row);
    });
  }

  async function loadExpenses(nextAppliedFilters = null) {
    setListLoading(true);
    const filters = nextAppliedFilters || state.appliedFilters;
    try {
      const expenses = await request(`/api/expenses?${filterParams(filters).toString()}`);
      if (nextAppliedFilters) state.appliedFilters = nextAppliedFilters;
      renderExpenses(expenses);
    } catch (error) {
      elements.expenseRows.replaceChildren();
      elements.emptyState.hidden = true;
      elements.resultCount.textContent = '';
      elements.listStatus.textContent = error.message;
      showToast(error.message);
    } finally {
      setListLoading(false);
    }
  }

  function renderSummary(summary) {
    elements.summaryTotal.textContent = formatMoney(summary.total);
    elements.summaryMonth.textContent = formatMonth(summary.month);
    const totals = new Map((summary.categories || []).map(item => [item.category, item.total]));
    elements.categoryBreakdown.replaceChildren();
    CATEGORIES.forEach(category => {
      const item = document.createElement('div');
      item.className = 'category-item';
      const name = document.createElement('span');
      name.textContent = category;
      const amount = document.createElement('strong');
      amount.textContent = formatMoney(totals.get(category) || '0');
      item.append(name, amount);
      elements.categoryBreakdown.append(item);
    });
  }

  async function loadSummary() {
    try {
      renderSummary(await request('/api/summary'));
    } catch (error) {
      elements.summaryTotal.textContent = 'Unavailable';
      elements.categoryBreakdown.replaceChildren();
      const errorText = document.createElement('span');
      errorText.className = 'muted';
      errorText.textContent = error.message;
      elements.categoryBreakdown.append(errorText);
      showToast(error.message);
    }
  }

  async function refreshDashboard() {
    await Promise.all([loadExpenses(), loadSummary()]);
  }

  function clearValidation() {
    document.querySelectorAll('.field-error').forEach(error => { error.textContent = ''; });
  }

  function validateForm() {
    clearValidation();
    let valid = true;
    const errors = {};
    if (!elements.title.value.trim()) errors.title = 'Enter a title.';
    const amountValue = elements.amount.value.trim();
    if (!amountValue) errors.amount = 'Enter an amount.';
    else if (Number.isFinite(Number(amountValue)) && Number(amountValue) <= 0) errors.amount = 'Amount must be greater than zero.';
    else if (!/^\d+(?:\.\d{1,2})?$/.test(amountValue)) errors.amount = 'Use up to two decimal places.';
    if (!elements.category.value) errors.category = 'Choose a category.';
    if (!elements.date.value) errors.date = 'Choose a date.';
    Object.entries(errors).forEach(([field, message]) => {
      const error = document.querySelector(`[data-error-for="${field}"]`);
      if (error) error.textContent = message;
      valid = false;
    });
    return valid;
  }

  function setSubmitting(isSubmitting) {
    state.submitting = isSubmitting;
    elements.submitButton.disabled = isSubmitting;
    elements.submitButton.textContent = isSubmitting ? 'Saving…' : (state.editingId ? 'Save changes' : 'Add expense');
  }

  function resetForm() {
    state.editingId = null;
    elements.form.reset();
    elements.date.value = localDateString();
    elements.formHeading.textContent = 'Add an expense';
    elements.formEyebrow.textContent = 'NEW EXPENSE';
    elements.cancelButton.hidden = true;
    clearValidation();
  }

  function startEdit(expense) {
    state.editingId = expense.id;
    elements.title.value = expense.title;
    elements.amount.value = expense.amount;
    elements.category.value = expense.category;
    elements.date.value = expense.date;
    elements.note.value = expense.note || '';
    elements.formHeading.textContent = 'Edit expense';
    elements.formEyebrow.textContent = 'UPDATE EXPENSE';
    elements.submitButton.textContent = 'Save changes';
    elements.cancelButton.hidden = false;
    clearValidation();
    elements.title.focus();
    elements.form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function saveExpense(event) {
    event.preventDefault();
    if (state.submitting || !validateForm()) return;
    clearToasts();
    setSubmitting(true);
    const body = { title: elements.title.value.trim(), amount: elements.amount.value, category: elements.category.value, date: elements.date.value, note: elements.note.value.trim() };
    try {
      const editing = state.editingId !== null;
      await request(editing ? `/api/expenses/${state.editingId}` : '/api/expenses', { method: editing ? 'PUT' : 'POST', body: JSON.stringify(body) });
      resetForm();
      showToast(editing ? 'Expense updated.' : 'Expense added.', 'success');
      await refreshDashboard();
    } catch (error) {
      showToast(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  function openDeleteModal(expense) {
    if (state.deleteSubmitting) return;
    state.pendingDelete = expense;
    state.previousFocus = document.activeElement;
    elements.deleteExpenseTitle.textContent = expense.title;
    elements.confirmDeleteButton.disabled = false;
    elements.cancelDeleteButton.disabled = false;
    elements.confirmDeleteButton.textContent = 'Delete expense';
    elements.deleteModal.hidden = false;
    elements.cancelDeleteButton.focus();
  }

  function closeDeleteModal() {
    state.pendingDelete = null;
    state.deleteSubmitting = false;
    elements.deleteModal.hidden = true;
    elements.confirmDeleteButton.disabled = false;
    elements.cancelDeleteButton.disabled = false;
    elements.confirmDeleteButton.textContent = 'Delete expense';
    if (state.previousFocus && typeof state.previousFocus.focus === 'function') state.previousFocus.focus();
    state.previousFocus = null;
  }

  async function confirmDelete() {
    if (state.deleteSubmitting || !state.pendingDelete) return;
    state.deleteSubmitting = true;
    const expense = state.pendingDelete;
    elements.confirmDeleteButton.disabled = true;
    elements.cancelDeleteButton.disabled = true;
    elements.confirmDeleteButton.textContent = 'Deleting...';
    clearToasts();
    try {
      await request(`/api/expenses/${expense.id}`, { method: 'DELETE' });
      if (state.editingId === expense.id) resetForm();
      closeDeleteModal();
      showToast('Expense deleted.', 'success');
      await refreshDashboard();
    } catch (error) {
      closeDeleteModal();
      showToast(error.message);
    }
  }

  function validateDateRange() {
    const reversed = elements.filterFrom.value && elements.filterTo.value && elements.filterFrom.value > elements.filterTo.value;
    elements.filterDateError.textContent = reversed ? 'From date cannot be after To date.' : '';
    return !reversed;
  }

  function handleModalKeydown(event) {
    if (elements.deleteModal.hidden) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!state.deleteSubmitting) closeDeleteModal();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = [elements.cancelDeleteButton, elements.confirmDeleteButton].filter(button => !button.disabled);
    if (focusable.length === 0) return;
    const currentIndex = focusable.indexOf(document.activeElement);
    const nextIndex = event.shiftKey
      ? (currentIndex <= 0 ? focusable.length - 1 : currentIndex - 1)
      : (currentIndex === focusable.length - 1 ? 0 : currentIndex + 1);
    event.preventDefault();
    focusable[nextIndex].focus();
  }

  elements.form.addEventListener('submit', saveExpense);
  elements.cancelButton.addEventListener('click', resetForm);
  elements.filtersForm.addEventListener('submit', event => {
    event.preventDefault();
    if (!validateDateRange()) {
      showToast('From date cannot be after To date.');
      return;
    }
    clearToasts();
    loadExpenses(readFilterForm());
  });
  elements.clearFiltersButton.addEventListener('click', () => {
    elements.filtersForm.reset();
    state.appliedFilters = { category: '', from: '', to: '', title: '' };
    elements.filterDateError.textContent = '';
    clearToasts();
    loadExpenses();
  });
  elements.filterFrom.addEventListener('input', validateDateRange);
  elements.filterTo.addEventListener('input', validateDateRange);
  elements.cancelDeleteButton.addEventListener('click', closeDeleteModal);
  elements.confirmDeleteButton.addEventListener('click', confirmDelete);
  elements.deleteModal.addEventListener('click', event => {
    if (event.target === elements.deleteModal && !state.deleteSubmitting) closeDeleteModal();
  });
  elements.deleteModal.addEventListener('keydown', handleModalKeydown);

  populateCategories();
  elements.date.value = localDateString();
  elements.todayLabel.textContent = new Intl.DateTimeFormat('en-IN', { dateStyle: 'full' }).format(new Date());
  refreshDashboard();
})();
