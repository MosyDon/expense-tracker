const { createServer } = require('node:http');
const { createApp } = require('./src/app');

const port = Number(process.env.PORT || 3000);
const server = createServer(createApp());
server.listen(port, () => console.log(`Expense Tracker API listening on http://localhost:${port}`));
