const express = require('express');
const path = require('node:path');
const { createDatabase } = require('./db');
const { todayLocal, validateExpenseInput, validateFilters } = require('./validation');

function formatAmount(amountPaise) {
  return (amountPaise / 100).toFixed(2);
}

function serializeExpense(row) {
  return { id: row.id, title: row.title, amount: formatAmount(row.amount_paise), amountPaise: row.amount_paise, category: row.category, date: row.expense_date, note: row.note };
}

function createApp(database = createDatabase()) {
  const app = express();
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.post('/api/expenses', (req, res) => {
    try {
      const data = validateExpenseInput(req.body);
      const result = database.prepare('INSERT INTO expenses (title, amount_paise, category, expense_date, note) VALUES (?, ?, ?, ?, ?)').run(data.title, data.amountPaise, data.category, data.date, data.note ?? null);
      const expense = database.prepare('SELECT * FROM expenses WHERE id = ?').get(Number(result.lastInsertRowid));
      res.status(201).json(serializeExpense(expense));
    } catch (error) { res.status(400).json({ error: error.message }); }
  });

  app.get('/api/expenses', (req, res) => {
    try {
      const filters = validateFilters(req.query);
      const where = [];
      const params = [];
      if (filters.category) { where.push('category = ?'); params.push(filters.category); }
      if (filters.from) { where.push('expense_date >= ?'); params.push(filters.from); }
      if (filters.to) { where.push('expense_date <= ?'); params.push(filters.to); }
      if (filters.title) { where.push('LOWER(title) LIKE LOWER(?)'); params.push(`%${filters.title}%`); }
      const sql = `SELECT * FROM expenses ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY expense_date DESC, id DESC`;
      const expenses = database.prepare(sql).all(...params).map(serializeExpense);
      res.json(expenses);
    } catch (error) { res.status(400).json({ error: error.message }); }
  });

  app.put('/api/expenses/:id', (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Expense ID must be a positive integer.' });
      const data = validateExpenseInput(req.body, { partial: true });
      if (Object.keys(data).length === 0) return res.status(400).json({ error: 'At least one field is required to update an expense.' });
      const current = database.prepare('SELECT * FROM expenses WHERE id = ?').get(id);
      if (!current) return res.status(404).json({ error: 'Expense not found.' });
      const updated = { title: data.title ?? current.title, amountPaise: data.amountPaise ?? current.amount_paise, category: data.category ?? current.category, date: data.date ?? current.expense_date, note: Object.hasOwn(data, 'note') ? data.note : current.note };
      database.prepare('UPDATE expenses SET title = ?, amount_paise = ?, category = ?, expense_date = ?, note = ? WHERE id = ?').run(updated.title, updated.amountPaise, updated.category, updated.date, updated.note, id);
      res.json(serializeExpense(database.prepare('SELECT * FROM expenses WHERE id = ?').get(id)));
    } catch (error) { res.status(400).json({ error: error.message }); }
  });

  app.delete('/api/expenses/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Expense ID must be a positive integer.' });
    const result = database.prepare('DELETE FROM expenses WHERE id = ?').run(id);
    if (result.changes === 0) return res.status(404).json({ error: 'Expense not found.' });
    res.status(204).send();
  });

  app.get('/api/summary', (req, res) => {
    const currentDate = todayLocal();
    const month = currentDate.slice(0, 7);
    const rows = database.prepare("SELECT category, SUM(amount_paise) AS total_paise FROM expenses WHERE expense_date >= ? AND expense_date < date(?, '+1 month') GROUP BY category ORDER BY category").all(`${month}-01`, `${month}-01`);
    const totalPaise = rows.reduce((sum, row) => sum + Number(row.total_paise), 0);
    res.json({ month, total: formatAmount(totalPaise), totalPaise, categories: rows.map(row => ({ category: row.category, total: formatAmount(Number(row.total_paise)), totalPaise: Number(row.total_paise) })) });
  });

  app.use((error, req, res, next) => {
    if (error instanceof SyntaxError && error.status === 400 && error.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Request body must contain valid JSON.' });
    }
    next(error);
  });

  return app;
}

module.exports = { createApp };
