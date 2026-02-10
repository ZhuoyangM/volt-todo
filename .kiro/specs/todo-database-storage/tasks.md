# Implementation Plan: Todo Database Storage

## Overview

This implementation plan breaks down the database storage feature into discrete coding tasks. The approach follows an incremental strategy: backend first (database + API), then frontend integration, then migration logic, and finally testing and polish. Each task builds on previous work to ensure continuous integration without orphaned code.

## Tasks

- [x] 1. Set up project structure and dependencies
  - Create `server/` directory for backend code
  - Create `data/` directory for SQLite database
  - Create `package.json` with dependencies: express, better-sqlite3, cors
  - Add dev dependencies: nodemon for development
  - Create npm scripts: `start` (run server), `dev` (run with nodemon)
  - _Requirements: 10.6_

- [x] 2. Implement database module
  - [x] 2.1 Create database initialization and schema
    - Create `server/db.js` file
    - Implement `initDatabase()` function that creates/opens SQLite database
    - Define SQL schema for todos table with id (TEXT PRIMARY KEY), text (TEXT NOT NULL, max 120 chars), done (INTEGER NOT NULL, 0 or 1)
    - Add CHECK constraints for text length and done values
    - Export database instance
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_
  
  - [x] 2.2 Write property test for database initialization
    - **Property: Database table creation**
    - Test that database and table are created successfully on first run
    - **Validates: Requirements 1.5**
  
  - [x] 2.3 Implement database CRUD operations
    - Implement `getAllTodos()` - returns all todos ordered by rowid DESC (newest first)
    - Implement `createTodo(id, text, done)` - inserts new todo and returns it
    - Implement `getTodoById(id)` - returns single todo or null
    - Implement `updateTodo(id, text, done)` - updates todo and returns updated version or null
    - Implement `deleteTodo(id)` - deletes todo, returns true if deleted, false if not found
    - Implement `clearCompletedTodos()` - deletes all todos where done=1, returns count
    - Implement `resetAllTodos()` - deletes all todos, returns count
    - _Requirements: 3.1, 4.1, 5.1, 6.1, 6.4, 6.5_
  
  - [x] 2.4 Write property tests for CRUD operations
    - **Property 1: Todo Creation Round-Trip**
    - **Validates: Requirements 3.1, 1.1**
    - **Property 2: Todo Update Round-Trip**
    - **Validates: Requirements 5.1, 1.1**
    - **Property 3: Todo Deletion Removes Item**
    - **Validates: Requirements 6.1**
    - **Property 6: Boolean Done Field Round-Trip**
    - **Validates: Requirements 1.4**
    - **Property 10: Retrieval Ordering**
    - **Validates: Requirements 4.4, 4.1**
  
  - [x] 2.5 Add database retry logic for locked database
    - Implement `executeWithRetry(operation, maxRetries=3)` wrapper function
    - Catch SQLITE_BUSY errors and retry with exponential backoff (10ms, 20ms, 40ms)
    - Throw error after max retries exceeded
    - _Requirements: 9.5_
  
  - [x] 2.6 Write property test for retry logic
    - **Property 17: Database Retry on Lock**
    - **Validates: Requirements 9.5**

- [x] 3. Implement Express server and API routes
  - [x] 3.1 Create Express server setup
    - Create `server/server.js` file
    - Initialize Express app
    - Add JSON body parser middleware
    - Add CORS middleware for development
    - Add static file serving for frontend files (serve from root directory)
    - Configure port from environment variable (default: 3000)
    - Start server and log listening message
    - _Requirements: 10.1, 10.2, 10.4, 10.5_
  
  - [x] 3.2 Implement GET /api/todos endpoint
    - Create `server/routes/todos.js` file
    - Implement route handler that calls `getAllTodos()`
    - Return `{ todos: [...] }` with status 200
    - Handle database errors and return status 500
    - _Requirements: 2.1, 4.1, 4.2, 4.3_
  
  - [x] 3.3 Implement POST /api/todos endpoint
    - Implement route handler that validates request body
    - Check text is present, non-empty after trim, and ≤120 chars
    - Check id is present
    - Check done is boolean
    - Call `createTodo(id, text, done)`
    - Return `{ todo: {...} }` with status 201
    - Return status 400 for validation errors with error details
    - Handle database errors and return status 500
    - _Requirements: 2.2, 3.1, 3.2, 3.3, 3.4_
  
  - [x] 3.4 Implement PUT /api/todos/:id endpoint
    - Implement route handler that validates request body
    - Check text is present, non-empty after trim, and ≤120 chars
    - Check done is boolean
    - Call `updateTodo(id, text, done)`
    - Return `{ todo: {...} }` with status 200 if found
    - Return status 404 if todo not found
    - Return status 400 for validation errors
    - Handle database errors and return status 500
    - _Requirements: 2.3, 5.1, 5.2, 5.3, 5.4_
  
  - [x] 3.5 Implement DELETE /api/todos/:id endpoint
    - Implement route handler that calls `deleteTodo(id)`
    - Return `{ message: "Todo deleted" }` with status 200 if found
    - Return status 404 if todo not found
    - Handle database errors and return status 500
    - _Requirements: 2.4, 6.1, 6.2, 6.3_
  
  - [x] 3.6 Implement DELETE /api/todos/clear-done endpoint
    - Implement route handler that calls `clearCompletedTodos()`
    - Return `{ message: "Cleared N completed todos", count: N }` with status 200
    - Handle database errors and return status 500
    - _Requirements: 2.5, 6.4_
  
  - [x] 3.7 Implement DELETE /api/todos/reset endpoint
    - Implement route handler that calls `resetAllTodos()`
    - Return `{ message: "All todos deleted" }` with status 200
    - Handle database errors and return status 500
    - _Requirements: 2.6, 6.5_
  
  - [x] 3.8 Add centralized error handling middleware
    - Implement error handler middleware that catches all errors
    - Log errors to console with stack trace
    - Return appropriate status codes and error messages
    - Format: `{ error: "error type", details: "description" }`
    - _Requirements: 9.1, 9.4_
  
  - [x] 3.9 Write property tests for API endpoints
    - **Property 4: Text Length Validation**
    - **Validates: Requirements 1.3, 3.4**
    - **Property 5: Empty Text Rejection**
    - **Validates: Requirements 3.3, 3.4**
    - **Property 7: Duplicate ID Rejection**
    - **Validates: Requirements 1.2**
    - **Property 8: Clear Completed Selective Deletion**
    - **Validates: Requirements 6.4**
    - **Property 9: Reset Deletes All Todos**
    - **Validates: Requirements 6.5**
    - **Property 11: Non-Existent ID Returns 404**
    - **Validates: Requirements 5.3, 6.3**
    - **Property 12: Successful Operations Return Correct Status Codes**
    - **Validates: Requirements 2.7, 3.2, 4.2, 5.2, 6.2**
    - **Property 13: All Responses Are Valid JSON**
    - **Validates: Requirements 2.8**
    - **Property 14: Database Error Returns 500**
    - **Validates: Requirements 9.1**

- [x] 4. Checkpoint - Backend complete, test all API endpoints
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Update frontend to use API instead of localStorage
  - [x] 5.1 Create API client module in frontend
    - Add API client functions to `app.js`:
      - `fetchTodos()` - GET /api/todos
      - `createTodoAPI(todo)` - POST /api/todos
      - `updateTodoAPI(id, updates)` - PUT /api/todos/:id
      - `deleteTodoAPI(id)` - DELETE /api/todos/:id
      - `clearCompletedAPI()` - DELETE /api/todos/clear-done
      - `resetAllAPI()` - DELETE /api/todos/reset
    - All functions use fetch API with proper error handling
    - Set 10 second timeout for all requests
    - Parse JSON responses and handle errors
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_
  
  - [x] 5.2 Update App component to fetch todos on mount
    - Replace localStorage read in useEffect with `fetchTodos()` API call
    - Add loading state while fetching
    - Add error state for failed fetches
    - Display error message if fetch fails
    - Remove DEFAULT_TODOS fallback (backend will handle empty state)
    - _Requirements: 7.1, 7.7_
  
  - [x] 5.3 Update addTodo to use API
    - Replace setTodos with call to `createTodoAPI()`
    - Update local state after successful API response
    - Handle errors and display error message
    - Keep input clearing and focus behavior
    - _Requirements: 7.2, 7.7_
  
  - [x] 5.4 Update toggleTodo to use API
    - Replace setTodos with call to `updateTodoAPI()`
    - Update local state after successful API response
    - Handle errors and display error message
    - _Requirements: 7.3, 7.7_
  
  - [x] 5.5 Update removeTodo to use API
    - Replace setTodos with call to `deleteTodoAPI()`
    - Update local state after successful API response
    - Handle errors and display error message
    - _Requirements: 7.4, 7.7_
  
  - [x] 5.6 Update clearDone to use API
    - Replace setTodos with call to `clearCompletedAPI()`
    - Refresh todos from API after successful response
    - Handle errors and display error message
    - _Requirements: 7.5, 7.7_
  
  - [x] 5.7 Update resetAll to use API
    - Replace setTodos with call to `resetAllAPI()`
    - Set local state to empty array after successful response
    - Handle errors and display error message
    - _Requirements: 7.6, 7.7_
  
  - [x] 5.8 Add error display UI component
    - Add error state to App component
    - Display error message banner when error exists
    - Auto-dismiss error after 5 seconds
    - Style error message to match existing design
    - _Requirements: 7.7, 9.2, 9.3_
  
  - [x] 5.9 Remove localStorage write effect
    - Remove the useEffect that writes to localStorage on todos change
    - Remove STORAGE_KEY constant (no longer needed)
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

- [x] 6. Implement localStorage to database migration
  - [x] 6.1 Add migration logic on app load
    - Check if localStorage contains "volt_todo_v1" key on mount
    - If present, fetch current todos from API to check if database is empty
    - If database is empty and localStorage has todos, trigger migration
    - _Requirements: 8.1_
  
  - [x] 6.2 Implement migration function
    - Parse todos from localStorage
    - For each todo, call `createTodoAPI()` to migrate it
    - Continue migration even if individual todos fail (log errors)
    - After all todos processed, remove "volt_todo_v1" from localStorage
    - Set flag to prevent re-running migration
    - _Requirements: 8.2, 8.3, 8.4, 8.5_
  
  - [x] 6.3 Write property tests for migration
    - **Property 15: Migration Preserves All Todos**
    - **Validates: Requirements 8.2**
    - **Property 16: Migration Continues on Individual Failures**
    - **Validates: Requirements 8.4**

- [x] 7. Update HTML to load backend server
  - [x] 7.1 Update index.html script paths
    - Ensure script paths work when served from Express static middleware
    - Update any hardcoded paths to be relative
    - _Requirements: 10.4_

- [x] 8. Update documentation
  - [x] 8.1 Update README.md
    - Add backend setup instructions
    - Add npm install command
    - Add npm start command to run server
    - Document environment variables (PORT, DB_PATH)
    - Update "Run" section to explain server must be running
    - Update "Data Storage" section to explain database storage
    - Add "Development" section with npm run dev command
    - _Requirements: 10.7_

- [x] 9. Final checkpoint - Integration testing
  - Ensure all tests pass, ask the user if questions arise.
  - Test complete user flow: start server → open app → add todo → toggle → delete
  - Test migration: add todos to localStorage → restart → verify migration
  - Test error scenarios: stop server → verify error messages

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Backend is built first to provide API for frontend integration
- Migration is implemented last to ensure both backend and frontend are working
- Property tests validate universal correctness properties across random inputs
- Integration tests at checkpoints ensure incremental validation
