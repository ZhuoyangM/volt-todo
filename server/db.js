const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

/**
 * Initialize the SQLite database and create the todos table if it doesn't exist.
 * 
 * @param {string} dbPath - Path to the database file (default: ./data/todos.db)
 * @returns {Database} - The initialized database instance
 */
function initDatabase(dbPath = './data/todos.db') {
  // Ensure the data directory exists
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // Create or open the database
  const db = new Database(dbPath);

  // Enable foreign keys and WAL mode for better performance
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');

  // Create the todos table with constraints
  const createTableSQL = `
    CREATE TABLE IF NOT EXISTS todos (
      id TEXT PRIMARY KEY,
      text TEXT NOT NULL CHECK(length(text) <= 120 AND length(text) > 0),
      done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0, 1))
    )
  `;

  db.exec(createTableSQL);

  return db;
}

/**
 * Execute a database operation with retry logic for locked database errors.
 * 
 * @param {Function} operation - The database operation to execute
 * @param {number} maxRetries - Maximum number of retry attempts (default: 3)
 * @returns {*} - The result of the operation
 * @throws {Error} - Throws the last error if all retries are exhausted
 */
function executeWithRetry(operation, maxRetries = 3) {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return operation();
    } catch (err) {
      lastError = err;
      
      // Only retry on SQLITE_BUSY errors
      if (err.code === 'SQLITE_BUSY' && attempt < maxRetries) {
        // Exponential backoff: 10ms, 20ms, 40ms
        const delay = 10 * Math.pow(2, attempt - 1);
        
        // Synchronous sleep using busy-wait
        const start = Date.now();
        while (Date.now() - start < delay) {
          // Busy wait
        }
        
        continue;
      }
      
      // If not SQLITE_BUSY or max retries reached, throw the error
      throw err;
    }
  }
  
  // This should never be reached, but just in case
  throw lastError;
}

// Initialize the database with default path or environment variable
const dbPath = process.env.DB_PATH || './data/todos.db';
const db = initDatabase(dbPath);

/**
 * Get all todos ordered by rowid DESC (newest first)
 * 
 * @param {Database} database - Optional database instance (defaults to global db)
 * @returns {Array} - Array of todo objects
 */
function getAllTodos(database = db) {
  const stmt = database.prepare('SELECT id, text, done FROM todos ORDER BY rowid DESC');
  const rows = stmt.all();
  
  // Convert done from INTEGER (0/1) to boolean
  return rows.map(row => ({
    id: row.id,
    text: row.text,
    done: row.done === 1
  }));
}

/**
 * Create a new todo
 * 
 * @param {string} id - UUID string identifier
 * @param {string} text - Todo description (1-120 characters)
 * @param {boolean} done - Completion status
 * @param {Database} database - Optional database instance (defaults to global db)
 * @returns {Object} - The created todo object
 */
function createTodo(id, text, done, database = db) {
  const stmt = database.prepare('INSERT INTO todos (id, text, done) VALUES (?, ?, ?)');
  
  // Convert boolean to INTEGER (0/1) for SQLite
  const doneInt = done ? 1 : 0;
  
  stmt.run(id, text, doneInt);
  
  // Return the created todo
  return {
    id,
    text,
    done
  };
}

/**
 * Get a single todo by id
 * 
 * @param {string} id - Todo ID
 * @param {Database} database - Optional database instance (defaults to global db)
 * @returns {Object|null} - Todo object or null if not found
 */
function getTodoById(id, database = db) {
  const stmt = database.prepare('SELECT id, text, done FROM todos WHERE id = ?');
  const row = stmt.get(id);
  
  if (!row) {
    return null;
  }
  
  // Convert done from INTEGER (0/1) to boolean
  return {
    id: row.id,
    text: row.text,
    done: row.done === 1
  };
}

/**
 * Update a todo
 * 
 * @param {string} id - Todo ID
 * @param {string} text - Updated todo description
 * @param {boolean} done - Updated completion status
 * @param {Database} database - Optional database instance (defaults to global db)
 * @returns {Object|null} - Updated todo object or null if not found
 */
function updateTodo(id, text, done, database = db) {
  // First check if the todo exists
  const existing = getTodoById(id, database);
  if (!existing) {
    return null;
  }
  
  // Convert boolean to INTEGER (0/1) for SQLite
  const doneInt = done ? 1 : 0;
  
  const stmt = database.prepare('UPDATE todos SET text = ?, done = ? WHERE id = ?');
  stmt.run(text, doneInt, id);
  
  // Return the updated todo
  return {
    id,
    text,
    done
  };
}

/**
 * Delete a todo by id
 * 
 * @param {string} id - Todo ID
 * @param {Database} database - Optional database instance (defaults to global db)
 * @returns {boolean} - True if deleted, false if not found
 */
function deleteTodo(id, database = db) {
  const stmt = database.prepare('DELETE FROM todos WHERE id = ?');
  const result = stmt.run(id);
  
  // result.changes indicates how many rows were affected
  return result.changes > 0;
}

/**
 * Delete all completed todos (where done=1)
 * 
 * @param {Database} database - Optional database instance (defaults to global db)
 * @returns {number} - Count of deleted todos
 */
function clearCompletedTodos(database = db) {
  const stmt = database.prepare('DELETE FROM todos WHERE done = 1');
  const result = stmt.run();
  
  return result.changes;
}

/**
 * Delete all todos
 * 
 * @param {Database} database - Optional database instance (defaults to global db)
 * @returns {number} - Count of deleted todos
 */
function resetAllTodos(database = db) {
  const stmt = database.prepare('DELETE FROM todos');
  const result = stmt.run();
  
  return result.changes;
}

// Export the database instance and all functions
module.exports = {
  db,
  initDatabase,
  getAllTodos,
  createTodo,
  getTodoById,
  updateTodo,
  deleteTodo,
  clearCompletedTodos,
  resetAllTodos,
  executeWithRetry
};
