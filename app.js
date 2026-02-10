const { useEffect, useMemo, useRef, useState } = React;

// API Client Functions
const API_TIMEOUT = 10000; // 10 seconds

/**
 * Helper function to make fetch requests with timeout
 */
async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT);
  
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error('Request timed out. Please try again.');
    }
    throw error;
  }
}

/**
 * Fetch all todos from the server
 * @returns {Promise<Array>} Array of todo objects
 */
async function fetchTodos() {
  try {
    const response = await fetchWithTimeout('/api/todos');
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.details || errorData.error || 'Failed to fetch todos');
    }
    
    const data = await response.json();
    return data.todos || [];
  } catch (error) {
    if (error.message.includes('fetch')) {
      throw new Error('Unable to connect to server. Please check your connection.');
    }
    throw error;
  }
}

/**
 * Create a new todo on the server
 * @param {Object} todo - Todo object with id, text, and done properties
 * @returns {Promise<Object>} Created todo object
 */
async function createTodoAPI(todo) {
  try {
    const response = await fetchWithTimeout('/api/todos', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(todo),
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.details || errorData.error || 'Failed to create todo');
    }
    
    const data = await response.json();
    return data.todo;
  } catch (error) {
    if (error.message.includes('fetch')) {
      throw new Error('Unable to connect to server. Please check your connection.');
    }
    throw error;
  }
}

/**
 * Update an existing todo on the server
 * @param {string} id - Todo ID
 * @param {Object} updates - Object with text and/or done properties to update
 * @returns {Promise<Object>} Updated todo object
 */
async function updateTodoAPI(id, updates) {
  try {
    const response = await fetchWithTimeout(`/api/todos/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updates),
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.details || errorData.error || 'Failed to update todo');
    }
    
    const data = await response.json();
    return data.todo;
  } catch (error) {
    if (error.message.includes('fetch')) {
      throw new Error('Unable to connect to server. Please check your connection.');
    }
    throw error;
  }
}

/**
 * Delete a todo from the server
 * @param {string} id - Todo ID
 * @returns {Promise<void>}
 */
async function deleteTodoAPI(id) {
  try {
    const response = await fetchWithTimeout(`/api/todos/${id}`, {
      method: 'DELETE',
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.details || errorData.error || 'Failed to delete todo');
    }
  } catch (error) {
    if (error.message.includes('fetch')) {
      throw new Error('Unable to connect to server. Please check your connection.');
    }
    throw error;
  }
}

/**
 * Clear all completed todos from the server
 * @returns {Promise<void>}
 */
async function clearCompletedAPI() {
  try {
    const response = await fetchWithTimeout('/api/todos/clear-done', {
      method: 'DELETE',
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.details || errorData.error || 'Failed to clear completed todos');
    }
  } catch (error) {
    if (error.message.includes('fetch')) {
      throw new Error('Unable to connect to server. Please check your connection.');
    }
    throw error;
  }
}

/**
 * Reset all todos (delete all) from the server
 * @returns {Promise<void>}
 */
async function resetAllAPI() {
  try {
    const response = await fetchWithTimeout('/api/todos/reset', {
      method: 'DELETE',
    });
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.details || errorData.error || 'Failed to reset todos');
    }
  } catch (error) {
    if (error.message.includes('fetch')) {
      throw new Error('Unable to connect to server. Please check your connection.');
    }
    throw error;
  }
}

function App() {
  const [todos, setTodos] = useState([]);
  const [filter, setFilter] = useState("all");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    async function loadTodos() {
      try {
        setLoading(true);
        
        // Fetch current todos from API
        const fetchedTodos = await fetchTodos();
        
        // Check if localStorage contains todos under key "volt_todo_v1"
        const localStorageData = localStorage.getItem("volt_todo_v1");
        
        // If database is empty and localStorage has todos, trigger migration
        if (fetchedTodos.length === 0 && localStorageData) {
          try {
            const localTodos = JSON.parse(localStorageData);
            
            if (Array.isArray(localTodos) && localTodos.length > 0) {
              // Migrate each todo from localStorage to database
              for (const todo of localTodos) {
                try {
                  await createTodoAPI(todo);
                } catch (err) {
                  // Log error but continue migrating remaining todos
                  console.error(`Failed to migrate todo ${todo.id}:`, err);
                }
              }
              
              // After migration, remove "volt_todo_v1" from localStorage
              localStorage.removeItem("volt_todo_v1");
              
              // Refresh todos from API after migration
              const migratedTodos = await fetchTodos();
              setTodos(migratedTodos);
            } else {
              setTodos(fetchedTodos);
            }
          } catch (err) {
            // If parsing fails, just use fetched todos
            console.error('Failed to parse localStorage data:', err);
            setTodos(fetchedTodos);
          }
        } else {
          setTodos(fetchedTodos);
        }
        
        setError(null);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    
    loadTodos();
  }, []);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const filteredTodos = useMemo(() => {
    if (filter === "active") {
      return todos.filter((todo) => !todo.done);
    }
    if (filter === "done") {
      return todos.filter((todo) => todo.done);
    }
    return todos;
  }, [todos, filter]);

  const total = todos.length;
  const done = todos.filter((todo) => todo.done).length;
  const left = total - done;

  const addTodo = async (event) => {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;

    const next = {
      id: crypto.randomUUID(),
      text: trimmed,
      done: false,
    };
    
    try {
      const createdTodo = await createTodoAPI(next);
      setTodos((prev) => [createdTodo, ...prev]);
      setInput("");
      inputRef.current?.focus();
      setError(null);
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleTodo = async (id) => {
    // Find the todo to get its current state
    const todo = todos.find((t) => t.id === id);
    if (!todo) return;

    try {
      // Call API to update the todo with toggled done status
      const updatedTodo = await updateTodoAPI(id, {
        text: todo.text,
        done: !todo.done,
      });
      
      // Update local state after successful API response
      setTodos((prev) =>
        prev.map((t) => (t.id === id ? updatedTodo : t))
      );
      setError(null);
    } catch (err) {
      // Handle errors and display error message
      setError(err.message);
    }
  };

  const removeTodo = async (id) => {
    try {
      // Call API to delete the todo
      await deleteTodoAPI(id);
      
      // Update local state after successful API response
      setTodos((prev) => prev.filter((todo) => todo.id !== id));
      setError(null);
    } catch (err) {
      // Handle errors and display error message
      setError(err.message);
    }
  };

  const clearDone = async () => {
    try {
      // Call API to clear completed todos
      await clearCompletedAPI();
      
      // Refresh todos from API after successful response
      const fetchedTodos = await fetchTodos();
      setTodos(fetchedTodos);
      setError(null);
    } catch (err) {
      // Handle errors and display error message
      setError(err.message);
    }
  };

  const resetAll = async () => {
    try {
      // Call API to reset all todos
      await resetAllAPI();
      
      // Set local state to empty array after successful response
      setTodos([]);
      setError(null);
    } catch (err) {
      // Handle errors and display error message
      setError(err.message);
    }
  };

  return (
    <div className="page">
      <header className="hero">
        <div>
          <p className="eyebrow">One page. Zero fuss.</p>
          <h1>Volt Todo</h1>
          <p className="sub">A focused list for today and a little beyond.</p>
        </div>
        <div className="stats" aria-live="polite">
          <div className="stat">
            <span>{total}</span>
            <small>Total</small>
          </div>
          <div className="stat">
            <span>{done}</span>
            <small>Done</small>
          </div>
          <div className="stat">
            <span>{left}</span>
            <small>Left</small>
          </div>
        </div>
      </header>

      {error && (
        <div className="error-banner" role="alert">
          {error}
        </div>
      )}

      <main className="card" role="main">{loading ? (
          <div className="loading">Loading todos...</div>
        ) : (
          <>
        <form onSubmit={addTodo} autoComplete="off">
          <div className="input-wrap">
            <input
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              type="text"
              placeholder="Add a task. Keep it crisp."
              maxLength={120}
              required
              aria-label="Add a task"
            />
            <button type="submit" className="primary">
              Add
            </button>
          </div>
          <div className="controls">
            <div className="filters" role="tablist" aria-label="Filter tasks">
              {[
                { id: "all", label: "All" },
                { id: "active", label: "Active" },
                { id: "done", label: "Done" },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`filter ${filter === item.id ? "active" : ""}`}
                  data-filter={item.id}
                  role="tab"
                  aria-selected={filter === item.id}
                  onClick={() => setFilter(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="actions">
              <button type="button" onClick={clearDone} className="ghost">
                Clear done
              </button>
              <button type="button" onClick={resetAll} className="ghost danger">
                Reset list
              </button>
            </div>
          </div>
        </form>

        <section className="list" aria-live="polite" aria-label="Todo list">
          {filteredTodos.length === 0 ? (
            <p className="empty">Nothing here yet. Add something that matters.</p>
          ) : (
            <ul id="todo-list">
              {filteredTodos.map((todo) => (
                <li key={todo.id} className={todo.done ? "done" : ""}>
                  <button
                    type="button"
                    className="check"
                    aria-label={`Mark ${todo.text} as ${
                      todo.done ? "active" : "done"
                    }`}
                    onClick={() => toggleTodo(todo.id)}
                  />
                  <span className="text">{todo.text}</span>
                  <button
                    type="button"
                    className="icon"
                    aria-label={`Remove ${todo.text}`}
                    onClick={() => removeTodo(todo.id)}
                  >
                    X
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
          </>
        )}
      </main>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App />);
