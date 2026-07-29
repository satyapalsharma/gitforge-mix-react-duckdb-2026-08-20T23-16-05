import { Routes, Route, Navigate } from 'react-router-dom';
import NotebooksPage from './pages/NotebooksPage';

function App() {
  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Navigate to="/notebooks" replace />} />
        <Route path="/notebooks" element={<NotebooksPage />} />
        <Route path="/notebooks/:id" element={<NotebooksPage />} />
        <Route path="*" element={<Navigate to="/notebooks" replace />} />
      </Routes>
    </div>
  );
}

export default App;
