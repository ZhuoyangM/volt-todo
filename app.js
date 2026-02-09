const { useEffect, useMemo, useRef, useState } = React;

const STORAGE_KEY = "volt_todo_v1";

const DEFAULT_TODOS = [
  { id: crypto.randomUUID(), text: "Ship the weekly update", done: false },
  { id: crypto.randomUUID(), text: "Refill coffee beans", done: true },
  { id: crypto.randomUUID(), text: "Sketch next sprint goals", done: false },
];

function App() {
  const [todos, setTodos] = useState([]);
  const [filter, setFilter] = useState("all");
  const [input, setInput] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      setTodos(DEFAULT_TODOS);
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        setTodos(parsed);
      } else {
        setTodos(DEFAULT_TODOS);
      }
    } catch (err) {
      setTodos(DEFAULT_TODOS);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  }, [todos]);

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

  const addTodo = (event) => {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;

    const next = {
      id: crypto.randomUUID(),
      text: trimmed,
      done: false,
    };
    setTodos((prev) => [next, ...prev]);
    setInput("");
    inputRef.current?.focus();
  };

  const toggleTodo = (id) => {
    setTodos((prev) =>
      prev.map((todo) =>
        todo.id === id ? { ...todo, done: !todo.done } : todo
      )
    );
  };

  const removeTodo = (id) => {
    setTodos((prev) => prev.filter((todo) => todo.id !== id));
  };

  const clearDone = () => {
    setTodos((prev) => prev.filter((todo) => !todo.done));
  };

  const resetAll = () => {
    setTodos([]);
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

      <main className="card" role="main">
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
      </main>
    </div>
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(<App />);
