const { db } = require('./server/db.js');

console.log('Database initialized successfully');

// Check if the todos table was created
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log('Tables:', tables);

// Check the schema of the todos table
const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='todos'").get();
console.log('\nTodos table schema:');
console.log(schema.sql);

db.close();
console.log('\nDatabase test completed successfully!');
