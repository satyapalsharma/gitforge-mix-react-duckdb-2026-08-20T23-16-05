import { useState, useEffect, useCallback } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ProfileProvider } from './context/ProfileContext';
import { QueryHistorySidebar } from './components/QueryHistorySidebar';
import { api } from './api/client';
import { QueryResultTable } from './components/QueryResultTable';

// Mock types for demonstration
interface QueryResult {
  columns: string[];
  rows: any[];
  rowCount: number;
  executionTime?: number;
}

function NotebookView({ notebookId }: { notebookId: string }) {
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<QueryResult | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const executeQuery = useCallback(async (queryText: string) => {
    if (!queryText.trim()) return;
    
    setIsExecuting(true);
    setError(null);
    setResult(null);
    
    try {
      const response = await api.executeQuery(notebookId, queryText);
      setResult(response.result);
      
      // Log query to history
      await api.saveQueryHistory(
        notebookId,
        queryText,
        response.result ? `result_${Date.now()}` : undefined
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Query execution failed');
      // Still log failed queries
      try {
        await api.saveQueryHistory(notebookId, queryText);
      } catch (logError) {
        console.error('Failed to log query:', logError);
      }
    } finally {
      setIsExecuting(false);
    }
  }, [notebookId]);

  const handleReRunQuery = useCallback((queryText: string) => {
    setQuery(queryText);
    executeQuery(queryText);
  }, [executeQuery]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    await executeQuery(query);
  }, [query, executeQuery]);

  return (
    <div style={{ display: 'flex', height: '100vh' }}>
      {/* Main content area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '20px' }}>
        <h1>Notebook</h1>
        
        {/* Query input */}
        <form onSubmit={handleSubmit} style={{ marginBottom: '20px' }}>
          <textarea
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter SQL query..."
            style={{
              width: '100%',
              minHeight: '100px',
              padding: '12px',
              fontFamily: 'monospace',
              fontSize: '14px',
              border: '1px solid #d1d5db',
              borderRadius: '6px',
              resize: 'vertical',
            }}
          />
          <button
            type="submit"
            disabled={isExecuting || !query.trim()}
            style={{
              marginTop: '8px',
              padding: '8px 16px',
              backgroundColor: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: isExecuting ? 'not-allowed' : 'pointer',
              opacity: isExecuting ? 0.6 : 1,
            }}
          >
            {isExecuting ? 'Executing...' : 'Run Query'}
          </button>
        </form>

        {/* Error display */}
        {error && (
          <div
            style={{
              padding: '12px',
              backgroundColor: '#fee2e2',
              border: '1px solid #fecaca',
              borderRadius: '6px',
              color: '#dc2626',
              marginBottom: '20px',
            }}
          >
            {error}
          </div>
        )}

        {/* Results */}
        {result && (
          <div style={{ flex: 1, overflow: 'auto' }}>
            <QueryResultTable result={result} />
          </div>
        )}
      </div>

      {/* History sidebar */}
      <div
        style={{
          width: '300px',
          borderLeft: '1px solid #e5e7eb',
          padding: '16px',
          overflowY: 'auto',
          backgroundColor: '#f9fafb',
        }}
      >
        <QueryHistorySidebar notebookId={notebookId} onReRunQuery={handleReRunQuery} />
      </div>
    </div>
  );
}

function App() {
  return (
    <ProfileProvider>
      <Router>
        <Routes>
          <Route path="/notebook/:notebookId" element={<NotebookViewWrapper />} />
          <Route path="*" element={<Navigate to="/notebook/default" replace />} />
        </Routes>
      </Router>
    </ProfileProvider>
  );
}

function NotebookViewWrapper() {
  // In a real app, this would use useParams to get notebookId
  // For now, we'll use a default or get it from the URL
  const [notebookId, setNotebookId] = useState('default');
  
  useEffect(() => {
    // Extract notebookId from URL path
    const path = window.location.pathname;
    const match = path.match(/\/notebook\/([^\/]+)/);
    if (match) {
      setNotebookId(match[1]);
    }
  }, []);
  
  return <NotebookView notebookId={notebookId} />;
}

export default App;
