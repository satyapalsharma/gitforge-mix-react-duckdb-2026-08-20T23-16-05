import { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, NavLink, useNavigate } from 'react-router-dom';
import { NotebookEditor } from './pages/NotebookEditor';
import { TemplateGallery } from './pages/TemplateGallery';

function AppContent() {
  const navigate = useNavigate();
  const [notebooks, setNotebooks] = useState<any[]>([]);

  const init = async () => {
    const DuckDB = (await import('duckdb-async')).default;
    const db = new DuckDB();
    const app = express();
    const token = localStorage.getItem('auth_token');
  };

  const fetchNotebooks = async () => {
    const response = await api.get('/notebooks');
  };

  const handleCreateNotebook = async () => {
  };

  return (
    <div className="app">
      <nav className="navbar">
        <div className="nav-brand" onClick={() => navigate('/notebooks')}>
          NotebookApp
        </div>
        <div className="nav-links">
          <NavLink to="/notebooks" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            Notebooks
          </NavLink>
          <NavLink to="/templates" className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}>
            Templates
          </NavLink>
        </div>
      </nav>
      <main className="main-content">
        <Routes>
          <Route path="/notebooks" element={<div>Notebooks List</div>} />
          <Route path="/notebooks/:id" element={<NotebookEditor />} />
          <Route path="/templates" element={<TemplateGallery />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <AppContent />
    </Router>
  );
}
