#!/usr/bin/env node

const Database = require('better-sqlite3');
const path = require('path');

const dbPath = process.env.DB_PATH || path.join(__dirname, 'data', 'todos.db');
const db = new Database(dbPath, { readonly: true });

console.log('\n📊 Database Tables:\n');

// Get all tables
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log('Tables:', tables.map(t => t.name).join(', '));

console.log('\n📋 Todos Table Schema:\n');
const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='todos'").get();
console.log(schema.sql);

console.log('\n✅ All Todos:\n');
const todos = db.prepare('SELECT * FROM todos ORDER BY rowid DESC').all();

if (todos.length === 0) {
  console.log('  (No todos found)');
} else {
  todos.forEach((todo, index) => {
    console.log(`  ${index + 1}. [${todo.done ? '✓' : ' '}] ${todo.text}`);
    console.log(`     ID: ${todo.id}`);
  });
}

console.log(`\n📈 Total: ${todos.length} todo(s)\n`);

db.close();
