import { useState } from 'react';

export function App() {
  const [count, setCount] = useState(0);

  return (
    <div className="app-container">
      <header className="app-header">
        <h1 className="app-title">Outline Workflows</h1>
        <p className="app-subtitle">A modern workflow management system</p>
      </header>

      <main className="app-main">
        <section className="card">
          <h2>Welcome</h2>
          <p>
            This is your starting point. Build something amazing with Bun, React, and Hono.
          </p>
        </section>

        <section className="card interactive">
          <h2>Quick Start</h2>
          <p>Get started by editing <code>public/components/App.tsx</code></p>
          
          <div className="counter-demo">
            <p className="counter-value">Count: {count}</p>
            <div className="button-group">
              <button 
                className="button button-primary" 
                onClick={() => setCount(count + 1)}
              >
                Increment
              </button>
              <button 
                className="button button-secondary" 
                onClick={() => setCount(0)}
              >
                Reset
              </button>
            </div>
          </div>
        </section>

        <section className="card">
          <h2>Features</h2>
          <ul className="feature-list">
            <li>⚡️ Lightning-fast with Bun</li>
            <li>⚛️ React with TypeScript</li>
            <li>🔥 Hot module reloading</li>
            <li>🎨 Modern CSS styling</li>
            <li>🚀 Ready for production</li>
          </ul>
        </section>

        <section className="card resources">
          <h2>Resources</h2>
          <div className="resource-links">
            <a 
              href="https://bun.sh" 
              target="_blank" 
              rel="noopener noreferrer"
              className="resource-link"
            >
              Bun Docs →
            </a>
            <a 
              href="https://react.dev" 
              target="_blank" 
              rel="noopener noreferrer"
              className="resource-link"
            >
              React Docs →
            </a>
            <a 
              href="https://hono.dev" 
              target="_blank" 
              rel="noopener noreferrer"
              className="resource-link"
            >
              Hono Docs →
            </a>
          </div>
        </section>
      </main>

      <footer className="app-footer">
        <p>Built with Bun + React + Hono</p>
      </footer>
    </div>
  );
}

