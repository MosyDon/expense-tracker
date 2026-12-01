const CATEGORIES = ['Food', 'Transport', 'Shopping', 'Bills', 'Entertainment', 'Other'];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidDate(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

function todayLocal() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseAmount(value) {
  if ((typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '') {
    throw new Error('Amount is required and must be a positive number with up to two decimal places.');
  }

  const text = String(value).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) {
    throw new Error('Amount must be a positive number with up to two decimal places.');
  }

  const [rupees, paise = ''] = text.split('.');
  const amountPaise = Number(rupees) * 100 + Number((paise + '00').slice(0, 2));
  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
    throw new Error('Amount must be a positive number with up to two decimal places.');
  }
  return amountPaise;
}

function validateExpenseInput(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error('Request body must be a JSON object.');
  }

  const data = {};
  if (!partial || Object.hasOwn(body, 'title')) {
    if (typeof body.title !== 'string' || body.title.trim().length < 1 || body.title.trim().length > 100) {
      throw new Error('Title is required and must be between 1 and 100 characters.');
    }
    data.title = body.title.trim();
  }
  if (!partial || Object.hasOwn(body, 'amount')) data.amountPaise = parseAmount(body.amount);
  if (!partial || Object.hasOwn(body, 'category')) {
    if (typeof body.category !== 'string' || !CATEGORIES.includes(body.category)) {
      throw new Error(`Category must be one of: ${CATEGORIES.join(', ')}.`);
    }
    data.category = body.category;
  }
  if (!partial || Object.hasOwn(body, 'date')) {
    const date = body.date === undefined || body.date === null || body.date === '' ? todayLocal() : body.date;
    if (!isValidDate(date)) throw new Error('Date must be a valid date in YYYY-MM-DD format.');
    data.date = date;
  }
  if (Object.hasOwn(body, 'note')) {
    if (body.note !== null && typeof body.note !== 'string') throw new Error('Note must be text.');
    if (typeof body.note === 'string' && body.note.length > 1000) throw new Error('Note must be 1000 characters or fewer.');
    data.note = body.note === null ? null : body.note.trim();
  }

  return data;
}

function validateFilters(query) {
  const filters = {};
  if (query.category !== undefined) {
    if (!CATEGORIES.includes(query.category)) throw new Error(`Category must be one of: ${CATEGORIES.join(', ')}.`);
    filters.category = query.category;
  }
  if (query.from !== undefined) {
    if (!isValidDate(query.from)) throw new Error('From date must be a valid date in YYYY-MM-DD format.');
    filters.from = query.from;
  }
  if (query.to !== undefined) {
    if (!isValidDate(query.to)) throw new Error('To date must be a valid date in YYYY-MM-DD format.');
    filters.to = query.to;
  }
  if (filters.from && filters.to && filters.from > filters.to) throw new Error('From date cannot be after To date.');
  if (query.title !== undefined) {
    if (typeof query.title !== 'string') throw new Error('Title filter must be text.');
    filters.title = query.title;
  }
  return filters;
}

module.exports = { CATEGORIES, isValidDate, todayLocal, validateExpenseInput, validateFilters };
