# Design Document: Todo Database Storage

## Overview

This design describes the implementation of persistent database storage for the Volt Todo application. The solution introduces a Node.js/Express backend with SQLite database to replace localStorage-based persistence. The architecture maintains the existing React frontend with minimal changes, using a REST API for all data operations.

The implementation follows a three-tier architecture:
1. **Presentation Layer**: Existing React frontend (modified to use API calls)
2. **Application Layer**: Express.js REST API server
3. **Data Layer**: SQLite database with better-sqlite3 driver

Key design principles:
- Maintain existing UI/UX without disruption
- Provide backward compatibility through data migration
- Use synchronous SQLite operations for simplicity and reliability
- Implement proper error handling and validation
- Keep the solution lightweight and easy to deploy

## Architecture

### System Components

```
┌─────────────────────────────────────────┐
│         React Frontend (Browser)        │
│  - UI Components                        │
│  - State Management (useState)          │
│  - API Client Functions                 │
└─────────────┬───────────────────────────┘
              │ HTTP/JSON
              │ REST API Calls
              ▼
┌─────────────────────────────────────────┐
│      Express.js Backend (Node.js)       │
│  - Route Handlers                       │
│  - Request Validation                   │
│  - Error Handling Middleware            │
│  - Static File Serving                  │
└─────────────┬───────────────────────────┘
              │ SQL Queries
              │ better-sqlite3
              ▼
┌─────────────────────────────────────────┐
│         SQLite Database                 │
│  - todos table                          │
│  - File: data/todos.db                  │
└─────────────────────────────────────────┘
```

### Technology Stack

- **Backend Runtime**: Node.js (v18+)
- **Web Framework**: Express.js (v4.x)
- **Database**: SQLite 3
- **Database Driver**: better-sqlite3 (synchronous, faster than async alternatives)
- **Frontend**: React 18 (existing, no changes to React version)
- **HTTP Client**: Fetch API (built-in browser API)

### Directory Structure

```
project-root/
├── server/
│   ├── server.js           # Express server setup and configuration
│   ├── db.js               # Database initialization and queries
│   └── routes/
│       └── todos.js        # Todo API route handlers
├── data/
│   └── todos.db            # SQLite database file (created automatically)
├── app.js                  # React frontend (modified)
├── index.html              # HTML entry point (modified)
├── styles.css              # Existing styles (no changes)
├── package.json            # Dependencies and scripts
└── README.md               # Updated documentation
```

## Components and Interfaces

### Database Schema

**Table: todos**

| Column | Type    | Constraints           | Description                    |
|--------|---------|----------------------|--------------------------------|
| id     | TEXT    | PRIMARY KEY          | UUID string identifier         |
| text   | TEXT    | NOT NULL, MAX 120    | Todo description               |
| done   | INTEGER | NOT NULL, DEFAULT 0  | Completion status (0 or 1)     |

**SQL Schema Definition**:
```sql
CREATE TABLE IF NOT EXISTS todos (
  id TEXT PRIMARY KEY,
  text TEXT NOT NULL CHECK(length(text) <= 120 AND length(text) > 0),
  done INTEGER NOT NULL DEFAULT 0 CHECK(done IN (0, 1))
);
```

### REST API Endpoints

#### GET /api/todos
- **Purpose**: Retrieve all todos
- **Request**: None
- **Response**: 
  - Status: 200 OK
  - Body: `{ todos: Todo[] }`
- **Error Responses**:
  - 500: Database error

#### POST /api/todos
- **Purpose**: Create a new todo
- **Request Body**: 
  ```json
  {
    "id": "uuid-string",
    "text": "Task description",
    "done": false
  }
  ```
- **Response**:
  - Status: 201 Created
  - Body: `{ todo: Todo }`
- **Error Responses**:
  - 400: Invalid request body (missing/empty text, text too long)
  - 500: Database error

#### PUT /api/todos/:id
- **Purpose**: Update an existing todo
- **Request Body**:
  ```json
  {
    "text": "Updated description",
    "done": true
  }
  ```
- **Response**:
  - Status: 200 OK
  - Body: `{ todo: Todo }`
- **Error Responses**:
  - 400: Invalid request body
  - 404: Todo not found
  - 500: Database error

#### DELETE /api/todos/:id
- **Purpose**: Delete a specific todo
- **Request**: None
- **Response**:
  - Status: 200 OK
  - Body: `{ message: "Todo deleted" }`
- **Error Responses**:
  - 404: Todo not found
  - 500: Database error

#### DELETE /api/todos/clear-done
- **Purpose**: Delete all completed todos
- **Request**: None
- **Response**:
  - Status: 200 OK
  - Body: `{ message: "Cleared N completed todos", count: N }`
- **Error Responses**:
  - 500: Database error

#### DELETE /api/todos/reset
- **Purpose**: Delete all todos
- **Request**: None
- **Response**:
  - Status: 200 OK
  - Body: `{ message: "All todos deleted" }`
- **Error Responses**:
  - 500: Database error

### Backend Module Interfaces

#### Database Module (db.js)

```javascript
// Initialize database and create tables
function initDatabase(): Database

// Get all todos ordered by creation (newest first)
function getAllTodos(): Todo[]

// Create a new todo
function createTodo(id: string, text: string, done: boolean): Todo

// Get a single todo by id
function getTodoById(id: string): Todo | null

// Update a todo
function updateTodo(id: string, text: string, done: boolean): Todo | null

// Delete a todo by id
function deleteTodo(id: string): boolean

// Delete all completed todos
function clearCompletedTodos(): number

// Delete all todos
function resetAllTodos(): number
```

#### Route Handlers (routes/todos.js)

```javascript
// Express route handlers
router.get('/api/todos', getAllTodosHandler)
router.post('/api/todos', createTodoHandler)
router.put('/api/todos/:id', updateTodoHandler)
router.delete('/api/todos/:id', deleteTodoHandler)
router.delete('/api/todos/clear-done', clearDoneHandler)
router.delete('/api/todos/reset', resetHandler)
```

### Frontend API Client

The React frontend will use a new API client module to replace localStorage operations:

```javascript
// API client functions
async function fetchTodos(): Promise<Todo[]>
async function createTodo(todo: Todo): Promise<Todo>
async function updateTodo(id: string, updates: Partial<Todo>): Promise<Todo>
async function deleteTodo(id: string): Promise<void>
async function clearCompletedTodos(): Promise<void>
async function resetAllTodos(): Promise<void>
```

### Frontend State Management Changes

The React App component will be modified to:
1. Replace `useEffect` localStorage read with API fetch on mount
2. Replace `useEffect` localStorage write with individual API calls per operation
3. Add loading states for async operations
4. Add error handling and user feedback
5. Implement migration logic for existing localStorage data

## Data Models

### Todo Type

```typescript
interface Todo {
  id: string;      // UUID v4 format
  text: string;    // 1-120 characters
  done: boolean;   // Completion status
}
```

**Validation Rules**:
- `id`: Must be a valid UUID string (generated client-side using crypto.randomUUID())
- `text`: Required, non-empty after trimming, maximum 120 characters
- `done`: Boolean value (stored as 0/1 in SQLite, converted to boolean in JavaScript)

### API Response Types

```typescript
// Success response for GET /api/todos
interface GetTodosResponse {
  todos: Todo[];
}

// Success response for POST /api/todos
interface CreateTodoResponse {
  todo: Todo;
}

// Success response for PUT /api/todos/:id
interface UpdateTodoResponse {
  todo: Todo;
}

// Success response for DELETE operations
interface DeleteResponse {
  message: string;
  count?: number;  // For clear-done operation
}

// Error response
interface ErrorResponse {
  error: string;
  details?: string;
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*


### Property 1: Todo Creation Round-Trip
*For any* valid todo with id, text (1-120 chars), and done status, creating it via POST /api/todos and then retrieving it via GET /api/todos should return a todo with identical field values.

**Validates: Requirements 3.1, 1.1**

### Property 2: Todo Update Round-Trip
*For any* existing todo and any valid update (text or done field), updating it via PUT /api/todos/:id and then retrieving it via GET /api/todos should return the todo with the updated values.

**Validates: Requirements 5.1, 1.1**

### Property 3: Todo Deletion Removes Item
*For any* existing todo, deleting it via DELETE /api/todos/:id should result in that todo no longer appearing in subsequent GET /api/todos responses.

**Validates: Requirements 6.1**

### Property 4: Text Length Validation
*For any* string with length greater than 120 characters, attempting to create or update a todo with that text should return HTTP status 400 and the todo should not be stored in the database.

**Validates: Requirements 1.3, 3.4**

### Property 5: Empty Text Rejection
*For any* string that is empty or contains only whitespace, attempting to create a todo with that text should return HTTP status 400 and the todo should not be stored in the database.

**Validates: Requirements 3.3, 3.4**

### Property 6: Boolean Done Field Round-Trip
*For any* todo with done field set to true or false, storing it in the database and retrieving it should preserve the boolean value correctly (despite SQLite storing it as 0/1).

**Validates: Requirements 1.4**

### Property 7: Duplicate ID Rejection
*For any* todo ID that already exists in the database, attempting to create another todo with the same ID should fail and not create a duplicate entry.

**Validates: Requirements 1.2**

### Property 8: Clear Completed Selective Deletion
*For any* set of todos with mixed done statuses, calling DELETE /api/todos/clear-done should remove only todos where done=true, and all todos where done=false should remain in the database.

**Validates: Requirements 6.4**

### Property 9: Reset Deletes All Todos
*For any* database state containing N todos, calling DELETE /api/todos/reset should result in GET /api/todos returning an empty array.

**Validates: Requirements 6.5**

### Property 10: Retrieval Ordering
*For any* sequence of todos created in chronological order, GET /api/todos should return them in reverse chronological order (newest first).

**Validates: Requirements 4.4, 4.1**

### Property 11: Non-Existent ID Returns 404
*For any* todo ID that does not exist in the database, attempting to update (PUT) or delete (DELETE) that ID should return HTTP status 404.

**Validates: Requirements 5.3, 6.3**

### Property 12: Successful Operations Return Correct Status Codes
*For any* successful API operation, the response should have the appropriate status code: 200 for GET/PUT/DELETE, 201 for POST.

**Validates: Requirements 2.7, 3.2, 4.2, 5.2, 6.2**

### Property 13: All Responses Are Valid JSON
*For any* API endpoint response (success or error), the response body should be valid JSON that can be parsed without errors.

**Validates: Requirements 2.8**

### Property 14: Database Error Returns 500
*For any* database operation that fails due to database errors (not validation errors), the API should return HTTP status 500 with a descriptive error message.

**Validates: Requirements 9.1**

### Property 15: Migration Preserves All Todos
*For any* set of todos in localStorage, when migration is triggered, all todos should be successfully created in the database with identical id, text, and done values.

**Validates: Requirements 8.2**

### Property 16: Migration Continues on Individual Failures
*For any* migration where some todos fail to create, the migration process should continue attempting to create the remaining todos rather than stopping at the first failure.

**Validates: Requirements 8.4**

### Property 17: Database Retry on Lock
*For any* database operation that encounters a locked database, the backend should retry the operation up to 3 times before returning an error.

**Validates: Requirements 9.5**

## Error Handling

### Backend Error Handling Strategy

**Validation Errors (400 Bad Request)**:
- Empty or whitespace-only text
- Text exceeding 120 characters
- Missing required fields (id, text)
- Invalid data types (done field not boolean)
- Response format: `{ error: "Validation failed", details: "specific reason" }`

**Not Found Errors (404 Not Found)**:
- Attempting to update non-existent todo
- Attempting to delete non-existent todo
- Response format: `{ error: "Todo not found", details: "No todo with id: {id}" }`

**Database Errors (500 Internal Server Error)**:
- SQLite constraint violations
- Database file access errors
- Database locked errors (after retry attempts)
- Response format: `{ error: "Database error", details: "error description" }`
- All database errors logged to console with full stack trace

**Error Handling Middleware**:
```javascript
// Centralized error handler
app.use((err, req, res, next) => {
  console.error('Error:', err);
  
  if (err.type === 'validation') {
    return res.status(400).json({ error: 'Validation failed', details: err.message });
  }
  
  if (err.type === 'not_found') {
    return res.status(404).json({ error: 'Todo not found', details: err.message });
  }
  
  // Default to 500 for unexpected errors
  res.status(500).json({ error: 'Internal server error', details: err.message });
});
```

### Frontend Error Handling Strategy

**Network Errors**:
- Display user-friendly message: "Unable to connect to server. Please check your connection."
- Maintain current UI state (don't clear todos)
- Provide retry option for failed operations

**Timeout Errors**:
- Set timeout of 10 seconds for all API requests
- Display message: "Request timed out. Please try again."
- Allow user to retry the operation

**API Error Responses**:
- Parse error response and display the details field to user
- For validation errors: Show inline error near the input field
- For server errors: Show general error message with option to retry

**Error State Management**:
```javascript
const [error, setError] = useState(null);

// Clear error after 5 seconds
useEffect(() => {
  if (error) {
    const timer = setTimeout(() => setError(null), 5000);
    return () => clearTimeout(timer);
  }
}, [error]);
```

### Database Retry Logic

For operations that may encounter database locks:

```javascript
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
        // Synchronous sleep (better-sqlite3 is synchronous)
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, delay);
        continue;
      }
      
      throw err;
    }
  }
  
  throw lastError;
}
```

## Testing Strategy

### Dual Testing Approach

This feature requires both unit tests and property-based tests to ensure comprehensive coverage:

**Unit Tests**: Focus on specific examples, edge cases, and integration points
- Specific API endpoint responses
- Error message formats
- Migration logic with specific localStorage states
- Static file serving
- CORS header presence

**Property-Based Tests**: Verify universal properties across all inputs
- CRUD round-trip properties with randomly generated todos
- Validation rules with randomly generated strings
- Ordering properties with random todo sequences
- Error handling with randomly generated invalid inputs

Both testing approaches are complementary and necessary. Unit tests catch concrete bugs in specific scenarios, while property tests verify general correctness across a wide range of inputs.

### Property-Based Testing Configuration

**Library**: Use `fast-check` for JavaScript/Node.js property-based testing

**Configuration**:
- Minimum 100 iterations per property test (due to randomization)
- Each property test must reference its design document property
- Tag format: `// Feature: todo-database-storage, Property N: [property text]`

**Example Property Test Structure**:
```javascript
const fc = require('fast-check');

// Feature: todo-database-storage, Property 1: Todo Creation Round-Trip
test('Property 1: Creating and retrieving a todo preserves all fields', () => {
  fc.assert(
    fc.property(
      fc.record({
        id: fc.uuid(),
        text: fc.string({ minLength: 1, maxLength: 120 }),
        done: fc.boolean()
      }),
      (todo) => {
        // Create todo via API
        const createResponse = createTodo(todo);
        expect(createResponse.status).toBe(201);
        
        // Retrieve todos via API
        const getResponse = getAllTodos();
        const retrieved = getResponse.todos.find(t => t.id === todo.id);
        
        // Verify all fields match
        expect(retrieved).toEqual(todo);
      }
    ),
    { numRuns: 100 }
  );
});
```

### Test Coverage Requirements

**Backend Tests**:
- Database initialization and schema creation
- All CRUD operations (create, read, update, delete)
- Bulk operations (clear-done, reset)
- Input validation for all fields
- Error handling for invalid inputs
- Error handling for non-existent resources
- Database retry logic
- HTTP status codes for all scenarios
- JSON response format validation

**Frontend Tests**:
- API client functions (fetch, create, update, delete)
- Migration logic with various localStorage states
- Error handling and user feedback
- Loading states during API calls
- Integration tests for user interactions

**Integration Tests**:
- End-to-end flows: create → retrieve → update → delete
- Migration flow: localStorage → API → database
- Error recovery scenarios
- Static file serving

### Testing Tools

- **Unit Testing**: Jest or Vitest
- **Property-Based Testing**: fast-check
- **API Testing**: supertest (for Express endpoint testing)
- **Database Testing**: In-memory SQLite database for isolation
- **Frontend Testing**: React Testing Library

### Test Database Strategy

Use a separate test database to avoid polluting development data:
- Create fresh database before each test suite
- Clean up database after each test
- Use in-memory database (`:memory:`) for faster tests
- For integration tests, use temporary file database

```javascript
// Test setup
beforeEach(() => {
  // Use in-memory database for tests
  db = initDatabase(':memory:');
});

afterEach(() => {
  // Close database connection
  db.close();
});
```
