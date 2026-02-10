const express = require('express');
const { getAllTodos, createTodo, updateTodo, deleteTodo, clearCompletedTodos, resetAllTodos } = require('../db');

const router = express.Router();

/**
 * Custom error classes for different error types
 */
class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.type = 'validation';
    this.name = 'ValidationError';
  }
}

class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.type = 'not_found';
    this.name = 'NotFoundError';
  }
}

class DatabaseError extends Error {
  constructor(message) {
    super(message);
    this.type = 'database';
    this.name = 'DatabaseError';
  }
}

/**
 * Centralized error handling middleware
 * Catches all errors and returns appropriate responses
 */
function errorHandler(err, req, res, next) {
  // Log error to console with stack trace
  console.error('Error:', err);
  console.error('Stack trace:', err.stack);
  
  // Handle validation errors
  if (err.type === 'validation' || err instanceof ValidationError) {
    return res.status(400).json({ 
      error: 'Validation failed', 
      details: err.message 
    });
  }
  
  // Handle not found errors
  if (err.type === 'not_found' || err instanceof NotFoundError) {
    return res.status(404).json({ 
      error: 'Todo not found', 
      details: err.message 
    });
  }
  
  // Handle database errors
  if (err.type === 'database' || err instanceof DatabaseError) {
    return res.status(500).json({ 
      error: 'Database error', 
      details: err.message 
    });
  }
  
  // Default to 500 for unexpected errors
  res.status(500).json({ 
    error: 'Internal server error', 
    details: err.message 
  });
}

/**
 * GET /api/todos
 * Retrieve all todos from the database
 * 
 * Response:
 * - 200: { todos: [...] }
 * - 500: { error: "Database error", details: "..." }
 */
router.get('/api/todos', (req, res, next) => {
  try {
    const todos = getAllTodos();
    res.status(200).json({ todos });
  } catch (err) {
    next(new DatabaseError(err.message));
  }
});

/**
 * POST /api/todos
 * Create a new todo
 * 
 * Request Body:
 * - id: string (required)
 * - text: string (required, non-empty after trim, ≤120 chars)
 * - done: boolean (required)
 * 
 * Response:
 * - 201: { todo: {...} }
 * - 400: { error: "Validation failed", details: "..." }
 * - 500: { error: "Database error", details: "..." }
 */
router.post('/api/todos', (req, res, next) => {
  try {
    const { id, text, done } = req.body;
    
    // Validate id is present
    if (!id) {
      throw new ValidationError('id is required');
    }
    
    // Validate text is present
    if (text === undefined || text === null) {
      throw new ValidationError('text is required');
    }
    
    // Validate text is non-empty after trim
    const trimmedText = text.trim();
    if (trimmedText.length === 0) {
      throw new ValidationError('text cannot be empty or whitespace only');
    }
    
    // Validate text length ≤120 chars
    if (trimmedText.length > 120) {
      throw new ValidationError('text cannot exceed 120 characters');
    }
    
    // Validate done is boolean
    if (typeof done !== 'boolean') {
      throw new ValidationError('done must be a boolean');
    }
    
    // Create the todo
    const todo = createTodo(id, trimmedText, done);
    
    res.status(201).json({ todo });
  } catch (err) {
    if (err instanceof ValidationError) {
      next(err);
    } else {
      next(new DatabaseError(err.message));
    }
  }
});

/**
 * PUT /api/todos/:id
 * Update an existing todo
 * 
 * Request Body:
 * - text: string (required, non-empty after trim, ≤120 chars)
 * - done: boolean (required)
 * 
 * Response:
 * - 200: { todo: {...} }
 * - 400: { error: "Validation failed", details: "..." }
 * - 404: { error: "Todo not found", details: "..." }
 * - 500: { error: "Database error", details: "..." }
 */
router.put('/api/todos/:id', (req, res, next) => {
  try {
    const { id } = req.params;
    const { text, done } = req.body;
    
    // Validate text is present
    if (text === undefined || text === null) {
      throw new ValidationError('text is required');
    }
    
    // Validate text is non-empty after trim
    const trimmedText = text.trim();
    if (trimmedText.length === 0) {
      throw new ValidationError('text cannot be empty or whitespace only');
    }
    
    // Validate text length ≤120 chars
    if (trimmedText.length > 120) {
      throw new ValidationError('text cannot exceed 120 characters');
    }
    
    // Validate done is boolean
    if (typeof done !== 'boolean') {
      throw new ValidationError('done must be a boolean');
    }
    
    // Update the todo
    const todo = updateTodo(id, trimmedText, done);
    
    // Check if todo was found
    if (!todo) {
      throw new NotFoundError(`No todo with id: ${id}`);
    }
    
    res.status(200).json({ todo });
  } catch (err) {
    if (err instanceof ValidationError || err instanceof NotFoundError) {
      next(err);
    } else {
      next(new DatabaseError(err.message));
    }
  }
});

/**
 * DELETE /api/todos/clear-done
 * Delete all completed todos
 * 
 * Response:
 * - 200: { message: "Cleared N completed todos", count: N }
 * - 500: { error: "Database error", details: "..." }
 */
router.delete('/api/todos/clear-done', (req, res, next) => {
  try {
    // Delete all completed todos
    const count = clearCompletedTodos();
    
    res.status(200).json({ 
      message: `Cleared ${count} completed todos`,
      count 
    });
  } catch (err) {
    next(new DatabaseError(err.message));
  }
});

/**
 * DELETE /api/todos/reset
 * Delete all todos
 * 
 * Response:
 * - 200: { message: "All todos deleted" }
 * - 500: { error: "Database error", details: "..." }
 */
router.delete('/api/todos/reset', (req, res, next) => {
  try {
    // Delete all todos
    resetAllTodos();
    
    res.status(200).json({ 
      message: 'All todos deleted'
    });
  } catch (err) {
    next(new DatabaseError(err.message));
  }
});

/**
 * DELETE /api/todos/:id
 * Delete a specific todo
 * 
 * Response:
 * - 200: { message: "Todo deleted" }
 * - 404: { error: "Todo not found", details: "..." }
 * - 500: { error: "Database error", details: "..." }
 */
router.delete('/api/todos/:id', (req, res, next) => {
  try {
    const { id } = req.params;
    
    // Delete the todo
    const deleted = deleteTodo(id);
    
    // Check if todo was found and deleted
    if (!deleted) {
      throw new NotFoundError(`No todo with id: ${id}`);
    }
    
    res.status(200).json({ message: 'Todo deleted' });
  } catch (err) {
    if (err instanceof NotFoundError) {
      next(err);
    } else {
      next(new DatabaseError(err.message));
    }
  }
});

module.exports = router;
module.exports.errorHandler = errorHandler;
