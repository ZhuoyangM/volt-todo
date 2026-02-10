# Requirements Document

## Introduction

This document specifies the requirements for adding persistent database storage to the Volt Todo application. The current implementation uses browser localStorage for data persistence, which limits data to a single browser and device. This feature will introduce a Node.js/Express backend with SQLite database to provide server-side persistence while maintaining the existing user experience.

## Glossary

- **Todo_App**: The client-side React application that provides the user interface
- **Backend_Server**: The Node.js/Express server that handles API requests and database operations
- **Database**: The SQLite database that stores todo items persistently
- **Todo_Item**: A task object containing id, text, and done status
- **API_Endpoint**: A REST API route that handles specific CRUD operations
- **Migration**: The process of transferring existing localStorage data to the database

## Requirements

### Requirement 1: Database Schema and Storage

**User Story:** As a developer, I want a well-defined database schema for storing todos, so that data is stored consistently and reliably.

#### Acceptance Criteria

1. THE Database SHALL store todo items with id, text, and done fields
2. THE Database SHALL use TEXT type for id field as primary key
3. THE Database SHALL use TEXT type for text field with maximum length of 120 characters
4. THE Database SHALL use INTEGER type for done field (0 for false, 1 for true)
5. THE Database SHALL create the todos table automatically on first startup if it does not exist

### Requirement 2: Backend API Server

**User Story:** As a developer, I want a REST API server, so that the frontend can perform CRUD operations on todos.

#### Acceptance Criteria

1. THE Backend_Server SHALL expose a GET endpoint at /api/todos that returns all todo items
2. THE Backend_Server SHALL expose a POST endpoint at /api/todos that creates a new todo item
3. THE Backend_Server SHALL expose a PUT endpoint at /api/todos/:id that updates an existing todo item
4. THE Backend_Server SHALL expose a DELETE endpoint at /api/todos/:id that deletes a specific todo item
5. THE Backend_Server SHALL expose a DELETE endpoint at /api/todos/clear-done that removes all completed todos
6. THE Backend_Server SHALL expose a DELETE endpoint at /api/todos/reset that removes all todos
7. WHEN any API endpoint is called, THE Backend_Server SHALL return appropriate HTTP status codes (200, 201, 404, 500)
8. WHEN any API endpoint is called, THE Backend_Server SHALL return JSON formatted responses

### Requirement 3: Create Todo Operation

**User Story:** As a user, I want to add new todos that persist on the server, so that my tasks are saved reliably.

#### Acceptance Criteria

1. WHEN a POST request is sent to /api/todos with valid todo data, THE Backend_Server SHALL insert the todo into the Database
2. WHEN a todo is successfully created, THE Backend_Server SHALL return the created todo with HTTP status 201
3. WHEN a POST request contains invalid data (missing text or empty text), THE Backend_Server SHALL return HTTP status 400 with an error message
4. THE Backend_Server SHALL validate that text field is not empty and does not exceed 120 characters

### Requirement 4: Read Todo Operations

**User Story:** As a user, I want to retrieve my todos from the server, so that I can see my tasks across sessions and devices.

#### Acceptance Criteria

1. WHEN a GET request is sent to /api/todos, THE Backend_Server SHALL query all todos from the Database
2. WHEN todos are retrieved successfully, THE Backend_Server SHALL return an array of todo items with HTTP status 200
3. WHEN the Database is empty, THE Backend_Server SHALL return an empty array with HTTP status 200
4. THE Backend_Server SHALL return todos in the order they were created (newest first)

### Requirement 5: Update Todo Operation

**User Story:** As a user, I want to toggle todo completion status on the server, so that my progress is saved.

#### Acceptance Criteria

1. WHEN a PUT request is sent to /api/todos/:id with updated todo data, THE Backend_Server SHALL update the corresponding todo in the Database
2. WHEN a todo is successfully updated, THE Backend_Server SHALL return the updated todo with HTTP status 200
3. WHEN a PUT request references a non-existent todo id, THE Backend_Server SHALL return HTTP status 404 with an error message
4. THE Backend_Server SHALL validate that the done field is a boolean value

### Requirement 6: Delete Todo Operations

**User Story:** As a user, I want to delete todos from the server, so that I can remove tasks I no longer need.

#### Acceptance Criteria

1. WHEN a DELETE request is sent to /api/todos/:id, THE Backend_Server SHALL remove the corresponding todo from the Database
2. WHEN a todo is successfully deleted, THE Backend_Server SHALL return HTTP status 200
3. WHEN a DELETE request references a non-existent todo id, THE Backend_Server SHALL return HTTP status 404 with an error message
4. WHEN a DELETE request is sent to /api/todos/clear-done, THE Backend_Server SHALL remove all todos where done equals true
5. WHEN a DELETE request is sent to /api/todos/reset, THE Backend_Server SHALL remove all todos from the Database

### Requirement 7: Frontend API Integration

**User Story:** As a user, I want the app to work seamlessly with the backend, so that I don't notice any difference in functionality.

#### Acceptance Criteria

1. WHEN the Todo_App loads, THE Todo_App SHALL fetch todos from GET /api/todos instead of reading from localStorage
2. WHEN a user adds a todo, THE Todo_App SHALL send a POST request to /api/todos instead of updating localStorage
3. WHEN a user toggles a todo, THE Todo_App SHALL send a PUT request to /api/todos/:id instead of updating localStorage
4. WHEN a user deletes a todo, THE Todo_App SHALL send a DELETE request to /api/todos/:id instead of updating localStorage
5. WHEN a user clicks "Clear done", THE Todo_App SHALL send a DELETE request to /api/todos/clear-done instead of filtering localStorage
6. WHEN a user clicks "Reset list", THE Todo_App SHALL send a DELETE request to /api/todos/reset instead of clearing localStorage
7. WHEN any API request fails, THE Todo_App SHALL display an error message to the user
8. WHEN any API request is in progress, THE Todo_App SHALL maintain responsive UI without blocking user interactions

### Requirement 8: Data Migration

**User Story:** As an existing user, I want my localStorage todos automatically migrated to the database, so that I don't lose my existing tasks.

#### Acceptance Criteria

1. WHEN the Todo_App loads and localStorage contains todos under key "volt_todo_v1", THE Todo_App SHALL check if the Database is empty
2. IF the Database is empty and localStorage contains todos, THE Todo_App SHALL send a POST request for each localStorage todo to migrate them
3. WHEN migration is complete, THE Todo_App SHALL remove the "volt_todo_v1" key from localStorage
4. WHEN migration fails for any todo, THE Todo_App SHALL log the error but continue migrating remaining todos
5. THE Todo_App SHALL only attempt migration once on first load after the backend is available

### Requirement 9: Error Handling and Resilience

**User Story:** As a user, I want the app to handle errors gracefully, so that I understand what went wrong and can continue using the app.

#### Acceptance Criteria

1. WHEN the Backend_Server encounters a database error, THE Backend_Server SHALL return HTTP status 500 with a descriptive error message
2. WHEN the Todo_App cannot reach the Backend_Server, THE Todo_App SHALL display a user-friendly error message
3. WHEN an API request times out, THE Todo_App SHALL display a timeout error message
4. THE Backend_Server SHALL log all errors to the console for debugging purposes
5. WHEN the Database file is locked or inaccessible, THE Backend_Server SHALL retry the operation up to 3 times before returning an error

### Requirement 10: Development and Deployment Setup

**User Story:** As a developer, I want clear setup instructions and configuration, so that I can run and deploy the application easily.

#### Acceptance Criteria

1. THE Backend_Server SHALL use environment variables for configuration (port, database path)
2. THE Backend_Server SHALL default to port 3000 if no port is specified
3. THE Backend_Server SHALL store the SQLite database file in a configurable location (default: ./data/todos.db)
4. THE Backend_Server SHALL serve the static frontend files from the root directory
5. THE Backend_Server SHALL enable CORS for development purposes
6. THE project SHALL include a package.json with all required dependencies
7. THE project SHALL include a README with setup and run instructions
