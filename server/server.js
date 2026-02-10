const express = require('express');
const cors = require('cors');
const path = require('path');
const todosRouter = require('./routes/todos');
const { errorHandler } = require('./routes/todos');

// Initialize Express app
const app = express();

// Middleware
app.use(express.json()); // JSON body parser
app.use(cors()); // CORS for development

// API Routes
app.use(todosRouter);

// Serve static files from root directory
app.use(express.static(path.join(__dirname, '..')));

// Centralized error handling middleware
// This must be defined after all routes
app.use(errorHandler);

// Configure port from environment variable (default: 3000)
const PORT = process.env.PORT || 3000;

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});

module.exports = app;
