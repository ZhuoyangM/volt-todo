const fc = require('fast-check');
const fs = require('fs');
const path = require('path');
const { 
  initDatabase, 
  getAllTodos, 
  createTodo, 
  getTodoById, 
  updateTodo, 
  deleteTodo, 
  clearCompletedTodos, 
  resetAllTodos,
  executeWithRetry
} = require('./db');

/**
 * Property-Based Test for Database Initialization
 * Feature: todo-database-storage
 * 
 * **Validates: Requirements 1.5**
 */

describe('Database Initialization Property Tests', () => {
  // Clean up test databases after each test
  afterEach(() => {
    // Clean up any test database files
    const testDbPattern = /^test-db-.*\.db$/;
    const dataDir = './data';
    
    if (fs.existsSync(dataDir)) {
      const files = fs.readdirSync(dataDir);
      files.forEach(file => {
        if (testDbPattern.test(file)) {
          const filePath = path.join(dataDir, file);
          try {
            fs.unlinkSync(filePath);
            // Also remove WAL and SHM files if they exist
            const walPath = filePath + '-wal';
            const shmPath = filePath + '-shm';
            if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
            if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
          } catch (err) {
            // Ignore errors during cleanup
          }
        }
      });
    }
  });

  /**
   * Property: Database table creation
   * 
   * For any valid database path, initializing the database should:
   * 1. Create the database file if it doesn't exist
   * 2. Create the todos table with the correct schema
   * 3. Allow the database to be queried successfully
   * 
   * This property verifies that the database initialization is idempotent
   * and creates the necessary schema on first run.
   */
  test('Property: Database and table are created successfully on first run', () => {
    fc.assert(
      fc.property(
        // Generate random database paths to test initialization
        fc.string({ minLength: 1, maxLength: 20 }).map(str => {
          // Create safe filename from random string
          const safeName = str.replace(/[^a-zA-Z0-9]/g, '_');
          return `./data/test-db-${safeName}.db`;
        }),
        (dbPath) => {
          // Ensure the database doesn't exist before testing
          if (fs.existsSync(dbPath)) {
            fs.unlinkSync(dbPath);
          }
          
          // Initialize the database
          const db = initDatabase(dbPath);
          
          try {
            // Verify 1: Database file was created
            expect(fs.existsSync(dbPath)).toBe(true);
            
            // Verify 2: The todos table exists and has the correct schema
            const tableInfo = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='todos'").get();
            expect(tableInfo).toBeDefined();
            expect(tableInfo.name).toBe('todos');
            
            // Verify 3: The table has the correct columns
            const columns = db.prepare("PRAGMA table_info(todos)").all();
            expect(columns).toHaveLength(3);
            
            const columnNames = columns.map(col => col.name);
            expect(columnNames).toContain('id');
            expect(columnNames).toContain('text');
            expect(columnNames).toContain('done');
            
            // Verify 4: Column types are correct
            const idColumn = columns.find(col => col.name === 'id');
            const textColumn = columns.find(col => col.name === 'text');
            const doneColumn = columns.find(col => col.name === 'done');
            
            expect(idColumn.type).toBe('TEXT');
            expect(idColumn.pk).toBe(1); // Primary key
            
            expect(textColumn.type).toBe('TEXT');
            expect(textColumn.notnull).toBe(1); // NOT NULL
            
            expect(doneColumn.type).toBe('INTEGER');
            expect(doneColumn.notnull).toBe(1); // NOT NULL
            expect(doneColumn.dflt_value).toBe('0'); // DEFAULT 0
            
            // Verify 5: Database can be queried successfully
            const result = db.prepare("SELECT COUNT(*) as count FROM todos").get();
            expect(result.count).toBe(0);
            
            // Verify 6: Idempotency - calling initDatabase again should not fail
            const db2 = initDatabase(dbPath);
            const result2 = db2.prepare("SELECT COUNT(*) as count FROM todos").get();
            expect(result2.count).toBe(0);
            
            db2.close();
          } finally {
            // Clean up
            db.close();
            if (fs.existsSync(dbPath)) {
              fs.unlinkSync(dbPath);
              // Also remove WAL and SHM files if they exist
              const walPath = dbPath + '-wal';
              const shmPath = dbPath + '-shm';
              if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
              if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
            }
          }
        }
      ),
      { numRuns: 100 } // Run 100 iterations as specified in design document
    );
  });

  /**
   * Additional test: Verify CHECK constraints are properly set
   * This ensures the database schema includes validation constraints
   */
  test('Property: Database schema includes CHECK constraints for data validation', () => {
    fc.assert(
      fc.property(
        fc.constant('./data/test-db-constraints.db'),
        (dbPath) => {
          // Clean up before test
          if (fs.existsSync(dbPath)) {
            fs.unlinkSync(dbPath);
          }
          
          const db = initDatabase(dbPath);
          
          try {
            // Get the CREATE TABLE statement to verify constraints
            const schema = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='todos'").get();
            expect(schema).toBeDefined();
            expect(schema.sql).toBeDefined();
            
            const createTableSQL = schema.sql;
            
            // Verify CHECK constraints exist in the schema
            expect(createTableSQL).toContain('CHECK');
            expect(createTableSQL).toContain('length(text) <= 120');
            expect(createTableSQL).toContain('length(text) > 0');
            expect(createTableSQL).toContain('done IN (0, 1)');
            
            // Verify PRIMARY KEY constraint
            expect(createTableSQL).toContain('PRIMARY KEY');
            
            // Verify NOT NULL constraints
            expect(createTableSQL.toLowerCase()).toContain('not null');
          } finally {
            db.close();
            if (fs.existsSync(dbPath)) {
              fs.unlinkSync(dbPath);
              const walPath = dbPath + '-wal';
              const shmPath = dbPath + '-shm';
              if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
              if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
            }
          }
        }
      ),
      { numRuns: 10 } // Fewer runs since this is checking static schema
    );
  });
});


/**
 * CRUD Operations Tests
 * Feature: todo-database-storage
 * 
 * These tests verify the database CRUD operations work correctly.
 */

describe('Database CRUD Operations', () => {
  let testDb;
  const testDbPath = './data/test-crud.db';

  beforeEach(() => {
    // Clean up before each test
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
      const walPath = testDbPath + '-wal';
      const shmPath = testDbPath + '-shm';
      if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
      if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
    }
    
    // Create a fresh test database
    testDb = initDatabase(testDbPath);
  });

  afterEach(() => {
    // Clean up after each test
    if (testDb) {
      testDb.close();
    }
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
      const walPath = testDbPath + '-wal';
      const shmPath = testDbPath + '-shm';
      if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
      if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
    }
  });

  /**
   * Unit Tests for getAllTodos
   */
  describe('getAllTodos', () => {
    test('should return empty array when no todos exist', () => {
      const todos = getAllTodos(testDb);
      expect(todos).toEqual([]);
    });

    test('should return all todos ordered by newest first', () => {
      // Create todos in sequence
      createTodo('id1', 'First todo', false, testDb);
      createTodo('id2', 'Second todo', true, testDb);
      createTodo('id3', 'Third todo', false, testDb);

      const todos = getAllTodos(testDb);
      
      expect(todos).toHaveLength(3);
      // Newest first (reverse order of creation)
      expect(todos[0].id).toBe('id3');
      expect(todos[1].id).toBe('id2');
      expect(todos[2].id).toBe('id1');
    });

    test('should convert done field from INTEGER to boolean', () => {
      createTodo('id1', 'Todo 1', false, testDb);
      createTodo('id2', 'Todo 2', true, testDb);

      const todos = getAllTodos(testDb);
      
      expect(todos[0].done).toBe(true);
      expect(typeof todos[0].done).toBe('boolean');
      expect(todos[1].done).toBe(false);
      expect(typeof todos[1].done).toBe('boolean');
    });
  });

  /**
   * Unit Tests for createTodo
   */
  describe('createTodo', () => {
    test('should create a todo and return it', () => {
      const todo = createTodo('test-id', 'Test todo', false, testDb);
      
      expect(todo).toEqual({
        id: 'test-id',
        text: 'Test todo',
        done: false
      });
    });

    test('should store todo in database', () => {
      createTodo('test-id', 'Test todo', true, testDb);
      
      const todos = getAllTodos(testDb);
      expect(todos).toHaveLength(1);
      expect(todos[0]).toEqual({
        id: 'test-id',
        text: 'Test todo',
        done: true
      });
    });

    test('should handle boolean done field correctly', () => {
      createTodo('id1', 'Todo 1', false, testDb);
      createTodo('id2', 'Todo 2', true, testDb);
      
      const todos = getAllTodos(testDb);
      expect(todos[0].done).toBe(true);
      expect(todos[1].done).toBe(false);
    });
  });

  /**
   * Unit Tests for getTodoById
   */
  describe('getTodoById', () => {
    test('should return null when todo does not exist', () => {
      const todo = getTodoById('non-existent-id', testDb);
      expect(todo).toBeNull();
    });

    test('should return todo when it exists', () => {
      createTodo('test-id', 'Test todo', true, testDb);
      
      const todo = getTodoById('test-id', testDb);
      expect(todo).toEqual({
        id: 'test-id',
        text: 'Test todo',
        done: true
      });
    });

    test('should convert done field to boolean', () => {
      createTodo('test-id', 'Test todo', false, testDb);
      
      const todo = getTodoById('test-id', testDb);
      expect(todo.done).toBe(false);
      expect(typeof todo.done).toBe('boolean');
    });
  });

  /**
   * Unit Tests for updateTodo
   */
  describe('updateTodo', () => {
    test('should return null when todo does not exist', () => {
      const result = updateTodo('non-existent-id', 'Updated text', true, testDb);
      expect(result).toBeNull();
    });

    test('should update todo and return updated version', () => {
      createTodo('test-id', 'Original text', false, testDb);
      
      const updated = updateTodo('test-id', 'Updated text', true, testDb);
      
      expect(updated).toEqual({
        id: 'test-id',
        text: 'Updated text',
        done: true
      });
    });

    test('should persist updates to database', () => {
      createTodo('test-id', 'Original text', false, testDb);
      updateTodo('test-id', 'Updated text', true, testDb);
      
      const todo = getTodoById('test-id', testDb);
      expect(todo).toEqual({
        id: 'test-id',
        text: 'Updated text',
        done: true
      });
    });
  });

  /**
   * Unit Tests for deleteTodo
   */
  describe('deleteTodo', () => {
    test('should return false when todo does not exist', () => {
      const result = deleteTodo('non-existent-id', testDb);
      expect(result).toBe(false);
    });

    test('should return true when todo is deleted', () => {
      createTodo('test-id', 'Test todo', false, testDb);
      
      const result = deleteTodo('test-id', testDb);
      expect(result).toBe(true);
    });

    test('should remove todo from database', () => {
      createTodo('test-id', 'Test todo', false, testDb);
      deleteTodo('test-id', testDb);
      
      const todo = getTodoById('test-id', testDb);
      expect(todo).toBeNull();
    });
  });

  /**
   * Unit Tests for clearCompletedTodos
   */
  describe('clearCompletedTodos', () => {
    test('should return 0 when no completed todos exist', () => {
      createTodo('id1', 'Todo 1', false, testDb);
      createTodo('id2', 'Todo 2', false, testDb);
      
      const count = clearCompletedTodos(testDb);
      expect(count).toBe(0);
    });

    test('should delete only completed todos', () => {
      createTodo('id1', 'Todo 1', false, testDb);
      createTodo('id2', 'Todo 2', true, testDb);
      createTodo('id3', 'Todo 3', true, testDb);
      createTodo('id4', 'Todo 4', false, testDb);
      
      const count = clearCompletedTodos(testDb);
      expect(count).toBe(2);
      
      const remaining = getAllTodos(testDb);
      expect(remaining).toHaveLength(2);
      expect(remaining.every(t => !t.done)).toBe(true);
    });

    test('should return count of deleted todos', () => {
      createTodo('id1', 'Todo 1', true, testDb);
      createTodo('id2', 'Todo 2', true, testDb);
      createTodo('id3', 'Todo 3', true, testDb);
      
      const count = clearCompletedTodos(testDb);
      expect(count).toBe(3);
    });
  });

  /**
   * Unit Tests for resetAllTodos
   */
  describe('resetAllTodos', () => {
    test('should return 0 when no todos exist', () => {
      const count = resetAllTodos(testDb);
      expect(count).toBe(0);
    });

    test('should delete all todos', () => {
      createTodo('id1', 'Todo 1', false, testDb);
      createTodo('id2', 'Todo 2', true, testDb);
      createTodo('id3', 'Todo 3', false, testDb);
      
      const count = resetAllTodos(testDb);
      expect(count).toBe(3);
      
      const remaining = getAllTodos(testDb);
      expect(remaining).toEqual([]);
    });

    test('should return count of deleted todos', () => {
      createTodo('id1', 'Todo 1', false, testDb);
      createTodo('id2', 'Todo 2', true, testDb);
      
      const count = resetAllTodos(testDb);
      expect(count).toBe(2);
    });
  });
});

/**
 * Property-Based Tests for CRUD Operations
 * Feature: todo-database-storage
 * 
 * These property tests verify universal correctness properties across
 * randomly generated inputs to ensure the CRUD operations work correctly
 * for all valid data.
 */

describe('CRUD Operations Property Tests', () => {
  let testDb;
  const testDbPath = './data/test-crud-properties.db';

  beforeEach(() => {
    // Clean up before each test
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
      const walPath = testDbPath + '-wal';
      const shmPath = testDbPath + '-shm';
      if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
      if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
    }
    
    // Create a fresh test database
    testDb = initDatabase(testDbPath);
  });

  afterEach(() => {
    // Clean up after each test
    if (testDb) {
      testDb.close();
    }
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
      const walPath = testDbPath + '-wal';
      const shmPath = testDbPath + '-shm';
      if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
      if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
    }
  });

  /**
   * Property 1: Todo Creation Round-Trip
   * 
   * **Validates: Requirements 3.1, 1.1**
   * 
   * For any valid todo with id, text (1-120 chars), and done status,
   * creating it via createTodo and then retrieving it via getAllTodos
   * should return a todo with identical field values.
   */
  test('Property 1: Todo Creation Round-Trip', () => {
    fc.assert(
      fc.property(
        fc.record({
          id: fc.uuid(),
          text: fc.string({ minLength: 1, maxLength: 120 }),
          done: fc.boolean()
        }),
        (todo) => {
          // Create the todo
          const created = createTodo(todo.id, todo.text, todo.done, testDb);
          
          // Verify the created todo matches input
          expect(created).toEqual(todo);
          
          // Retrieve all todos
          const todos = getAllTodos(testDb);
          
          // Find the created todo
          const retrieved = todos.find(t => t.id === todo.id);
          
          // Verify the retrieved todo matches the original
          expect(retrieved).toBeDefined();
          expect(retrieved).toEqual(todo);
          
          // Clean up for next iteration
          deleteTodo(todo.id, testDb);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 2: Todo Update Round-Trip
   * 
   * **Validates: Requirements 5.1, 1.1**
   * 
   * For any existing todo and any valid update (text or done field),
   * updating it via updateTodo and then retrieving it via getAllTodos
   * should return the todo with the updated values.
   */
  test('Property 2: Todo Update Round-Trip', () => {
    fc.assert(
      fc.property(
        fc.record({
          id: fc.uuid(),
          originalText: fc.string({ minLength: 1, maxLength: 120 }),
          originalDone: fc.boolean(),
          updatedText: fc.string({ minLength: 1, maxLength: 120 }),
          updatedDone: fc.boolean()
        }),
        (data) => {
          // Create the original todo
          createTodo(data.id, data.originalText, data.originalDone, testDb);
          
          // Update the todo
          const updated = updateTodo(data.id, data.updatedText, data.updatedDone, testDb);
          
          // Verify the update returned the correct values
          expect(updated).toEqual({
            id: data.id,
            text: data.updatedText,
            done: data.updatedDone
          });
          
          // Retrieve all todos
          const todos = getAllTodos(testDb);
          
          // Find the updated todo
          const retrieved = todos.find(t => t.id === data.id);
          
          // Verify the retrieved todo has the updated values
          expect(retrieved).toBeDefined();
          expect(retrieved).toEqual({
            id: data.id,
            text: data.updatedText,
            done: data.updatedDone
          });
          
          // Clean up for next iteration
          deleteTodo(data.id, testDb);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 3: Todo Deletion Removes Item
   * 
   * **Validates: Requirements 6.1**
   * 
   * For any existing todo, deleting it via deleteTodo should result in
   * that todo no longer appearing in subsequent getAllTodos responses.
   */
  test('Property 3: Todo Deletion Removes Item', () => {
    fc.assert(
      fc.property(
        fc.record({
          id: fc.uuid(),
          text: fc.string({ minLength: 1, maxLength: 120 }),
          done: fc.boolean()
        }),
        (todo) => {
          // Create the todo
          createTodo(todo.id, todo.text, todo.done, testDb);
          
          // Verify it exists
          let todos = getAllTodos(testDb);
          let found = todos.find(t => t.id === todo.id);
          expect(found).toBeDefined();
          
          // Delete the todo
          const deleted = deleteTodo(todo.id, testDb);
          expect(deleted).toBe(true);
          
          // Verify it no longer exists
          todos = getAllTodos(testDb);
          found = todos.find(t => t.id === todo.id);
          expect(found).toBeUndefined();
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 6: Boolean Done Field Round-Trip
   * 
   * **Validates: Requirements 1.4**
   * 
   * For any todo with done field set to true or false, storing it in
   * the database and retrieving it should preserve the boolean value
   * correctly (despite SQLite storing it as 0/1).
   */
  test('Property 6: Boolean Done Field Round-Trip', () => {
    fc.assert(
      fc.property(
        fc.record({
          id: fc.uuid(),
          text: fc.string({ minLength: 1, maxLength: 120 }),
          done: fc.boolean()
        }),
        (todo) => {
          // Create the todo
          createTodo(todo.id, todo.text, todo.done, testDb);
          
          // Retrieve via getTodoById
          const retrievedById = getTodoById(todo.id, testDb);
          expect(retrievedById).toBeDefined();
          expect(retrievedById.done).toBe(todo.done);
          expect(typeof retrievedById.done).toBe('boolean');
          
          // Retrieve via getAllTodos
          const todos = getAllTodos(testDb);
          const retrievedFromAll = todos.find(t => t.id === todo.id);
          expect(retrievedFromAll).toBeDefined();
          expect(retrievedFromAll.done).toBe(todo.done);
          expect(typeof retrievedFromAll.done).toBe('boolean');
          
          // Clean up for next iteration
          deleteTodo(todo.id, testDb);
        }
      ),
      { numRuns: 100 }
    );
  });

  /**
   * Property 10: Retrieval Ordering
   * 
   * **Validates: Requirements 4.4, 4.1**
   * 
   * For any sequence of todos created in chronological order,
   * getAllTodos should return them in reverse chronological order
   * (newest first).
   */
  test('Property 10: Retrieval Ordering', () => {
    fc.assert(
      fc.property(
        // Generate an array of 2-10 todos
        fc.array(
          fc.record({
            id: fc.uuid(),
            text: fc.string({ minLength: 1, maxLength: 120 }),
            done: fc.boolean()
          }),
          { minLength: 2, maxLength: 10 }
        ),
        (todos) => {
          // Ensure unique IDs (fast-check uuid should be unique, but let's be safe)
          const uniqueTodos = [];
          const seenIds = new Set();
          for (const todo of todos) {
            if (!seenIds.has(todo.id)) {
              uniqueTodos.push(todo);
              seenIds.add(todo.id);
            }
          }
          
          // Need at least 2 todos for ordering test
          if (uniqueTodos.length < 2) {
            return true; // Skip this iteration
          }
          
          // Create todos in sequence
          const createdIds = [];
          for (const todo of uniqueTodos) {
            createTodo(todo.id, todo.text, todo.done, testDb);
            createdIds.push(todo.id);
          }
          
          // Retrieve all todos
          const retrieved = getAllTodos(testDb);
          
          // Extract IDs from retrieved todos
          const retrievedIds = retrieved.map(t => t.id);
          
          // Verify the order is reversed (newest first)
          const expectedOrder = [...createdIds].reverse();
          expect(retrievedIds).toEqual(expectedOrder);
          
          // Clean up for next iteration
          resetAllTodos(testDb);
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Retry Logic Tests
 * Feature: todo-database-storage
 * 
 * These tests verify the database retry logic for locked database errors.
 */

describe('Database Retry Logic', () => {
  /**
   * Unit Tests for executeWithRetry
   */
  describe('executeWithRetry', () => {
    const { executeWithRetry } = require('./db');

    test('should return result on successful operation', () => {
      const operation = jest.fn(() => 'success');
      
      const result = executeWithRetry(operation);
      
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(1);
    });

    test('should throw error immediately for non-SQLITE_BUSY errors', () => {
      const error = new Error('Some other error');
      error.code = 'SQLITE_ERROR';
      const operation = jest.fn(() => { throw error; });
      
      expect(() => executeWithRetry(operation)).toThrow('Some other error');
      expect(operation).toHaveBeenCalledTimes(1);
    });

    test('should retry on SQLITE_BUSY error and succeed', () => {
      let attemptCount = 0;
      const operation = jest.fn(() => {
        attemptCount++;
        if (attemptCount < 2) {
          const error = new Error('Database is locked');
          error.code = 'SQLITE_BUSY';
          throw error;
        }
        return 'success';
      });
      
      const result = executeWithRetry(operation);
      
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(2);
    });

    test('should retry up to maxRetries times', () => {
      const error = new Error('Database is locked');
      error.code = 'SQLITE_BUSY';
      const operation = jest.fn(() => { throw error; });
      
      expect(() => executeWithRetry(operation, 3)).toThrow('Database is locked');
      expect(operation).toHaveBeenCalledTimes(3);
    });

    test('should use exponential backoff between retries', () => {
      let attemptCount = 0;
      const timestamps = [];
      
      const operation = jest.fn(() => {
        timestamps.push(Date.now());
        attemptCount++;
        if (attemptCount < 3) {
          const error = new Error('Database is locked');
          error.code = 'SQLITE_BUSY';
          throw error;
        }
        return 'success';
      });
      
      const result = executeWithRetry(operation, 3);
      
      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(3);
      
      // Verify delays are approximately 10ms and 20ms
      // Allow some tolerance for timing variations
      const delay1 = timestamps[1] - timestamps[0];
      const delay2 = timestamps[2] - timestamps[1];
      
      expect(delay1).toBeGreaterThanOrEqual(8); // ~10ms with tolerance
      expect(delay1).toBeLessThan(30);
      
      expect(delay2).toBeGreaterThanOrEqual(18); // ~20ms with tolerance
      expect(delay2).toBeLessThan(50);
    });

    test('should work with custom maxRetries', () => {
      const error = new Error('Database is locked');
      error.code = 'SQLITE_BUSY';
      const operation = jest.fn(() => { throw error; });
      
      expect(() => executeWithRetry(operation, 5)).toThrow('Database is locked');
      expect(operation).toHaveBeenCalledTimes(5);
    });

    test('should return result from operation', () => {
      const operation = jest.fn(() => ({ id: '123', text: 'test', done: false }));
      
      const result = executeWithRetry(operation);
      
      expect(result).toEqual({ id: '123', text: 'test', done: false });
    });
  });

  /**
   * Property 17: Database Retry on Lock
   * 
   * **Validates: Requirements 9.5**
   * 
   * For any database operation that encounters a locked database,
   * the backend should retry the operation up to 3 times before
   * returning an error.
   * 
   * This property test verifies that:
   * 1. Operations that fail with SQLITE_BUSY are retried
   * 2. Operations succeed if they pass within the retry limit
   * 3. Operations fail after exhausting all retries
   * 4. Non-SQLITE_BUSY errors are not retried
   * 5. The retry count respects the maxRetries parameter
   */
  describe('Property 17: Database Retry on Lock', () => {
    const { executeWithRetry } = require('./db');

    test('Property 17: Retry logic handles SQLITE_BUSY errors correctly', () => {
      fc.assert(
        fc.property(
          // Generate test scenarios with varying parameters
          fc.record({
            // Number of times the operation should fail before succeeding (0 = always succeed)
            failuresBeforeSuccess: fc.integer({ min: 0, max: 5 }),
            // Maximum number of retries allowed
            maxRetries: fc.integer({ min: 1, max: 5 }),
            // Whether to use SQLITE_BUSY error (true) or another error (false)
            isBusyError: fc.boolean(),
            // Return value for successful operation
            returnValue: fc.oneof(
              fc.string(),
              fc.integer(),
              fc.boolean(),
              fc.record({
                id: fc.uuid(),
                text: fc.string({ minLength: 1, maxLength: 120 }),
                done: fc.boolean()
              })
            )
          }),
          (scenario) => {
            let attemptCount = 0;
            
            const operation = () => {
              attemptCount++;
              
              // Fail for the specified number of attempts
              if (attemptCount <= scenario.failuresBeforeSuccess) {
                const error = new Error(
                  scenario.isBusyError ? 'Database is locked' : 'Some other error'
                );
                error.code = scenario.isBusyError ? 'SQLITE_BUSY' : 'SQLITE_ERROR';
                throw error;
              }
              
              // Succeed after the failures
              return scenario.returnValue;
            };
            
            // Determine expected behavior
            const shouldSucceed = scenario.isBusyError 
              ? scenario.failuresBeforeSuccess < scenario.maxRetries
              : scenario.failuresBeforeSuccess === 0;
            
            if (shouldSucceed) {
              // Operation should succeed
              const result = executeWithRetry(operation, scenario.maxRetries);
              expect(result).toEqual(scenario.returnValue);
              
              // Verify correct number of attempts
              if (scenario.isBusyError) {
                expect(attemptCount).toBe(scenario.failuresBeforeSuccess + 1);
              } else {
                expect(attemptCount).toBe(1);
              }
            } else {
              // Operation should fail
              expect(() => executeWithRetry(operation, scenario.maxRetries)).toThrow();
              
              // Verify correct number of attempts
              if (scenario.isBusyError) {
                // Should retry up to maxRetries times
                expect(attemptCount).toBe(scenario.maxRetries);
              } else {
                // Should not retry for non-SQLITE_BUSY errors
                expect(attemptCount).toBe(1);
              }
            }
          }
        ),
        { numRuns: 100 }
      );
    });

    /**
     * Additional property test: Verify retry behavior with real database operations
     * 
     * This test simulates real-world scenarios where database operations might
     * encounter locks and need to be retried.
     */
    test('Property 17: Retry logic works with database operations', () => {
      const testDbPath = './data/test-retry-property.db';
      
      // Clean up before test
      if (fs.existsSync(testDbPath)) {
        fs.unlinkSync(testDbPath);
        const walPath = testDbPath + '-wal';
        const shmPath = testDbPath + '-shm';
        if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
        if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
      }
      
      const testDb = initDatabase(testDbPath);
      
      try {
        fc.assert(
          fc.property(
            fc.record({
              id: fc.uuid(),
              text: fc.string({ minLength: 1, maxLength: 120 }),
              done: fc.boolean(),
              // Simulate intermittent lock failures
              shouldSimulateLock: fc.boolean(),
              failureCount: fc.integer({ min: 1, max: 2 })
            }),
            (data) => {
              let attemptCount = 0;
              
              // Wrap database operation with simulated lock failures
              const operation = () => {
                attemptCount++;
                
                // Simulate lock failure for first N attempts
                if (data.shouldSimulateLock && attemptCount <= data.failureCount) {
                  const error = new Error('Database is locked');
                  error.code = 'SQLITE_BUSY';
                  throw error;
                }
                
                // Perform actual database operation
                return createTodo(data.id, data.text, data.done, testDb);
              };
              
              // Execute with retry
              const result = executeWithRetry(operation, 3);
              
              // Verify the operation succeeded
              expect(result).toEqual({
                id: data.id,
                text: data.text,
                done: data.done
              });
              
              // Verify the todo was actually created in the database
              const retrieved = getTodoById(data.id, testDb);
              expect(retrieved).toEqual({
                id: data.id,
                text: data.text,
                done: data.done
              });
              
              // Verify retry behavior
              if (data.shouldSimulateLock) {
                // Should have retried and succeeded
                expect(attemptCount).toBe(data.failureCount + 1);
              } else {
                // Should have succeeded on first attempt
                expect(attemptCount).toBe(1);
              }
              
              // Clean up for next iteration
              deleteTodo(data.id, testDb);
            }
          ),
          { numRuns: 100 }
        );
      } finally {
        // Clean up
        testDb.close();
        if (fs.existsSync(testDbPath)) {
          fs.unlinkSync(testDbPath);
          const walPath = testDbPath + '-wal';
          const shmPath = testDbPath + '-shm';
          if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
          if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);
        }
      }
    });
  });
});
