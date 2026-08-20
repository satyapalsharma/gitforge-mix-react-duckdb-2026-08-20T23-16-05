import { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useNavigate } from 'react-router-dom';
import './TemplateGallery.css';

interface Template {
  id: string;
  name: string;
  description: string;
  is_public: boolean;
  created_at: string;
}

export function TemplateGallery() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [instantiatingId, setInstantiatingId] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await api.get<Template[]>('/templates');
      setTemplates(response.data || []);
    } catch (err) {
      setError('Failed to load templates');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleInstantiate = async (templateId: string) => {
    try {
      setInstantiatingId(templateId);
      const response = await api.post<{ notebook_id: string }>(
        `/templates/${templateId}/instantiate`
      );
      if (response.data?.notebook_id) {
        navigate(`/notebooks/${response.data.notebook_id}`);
      }
    } catch (err) {
      console.error('Failed to instantiate template:', err);
      alert('Failed to create notebook from template');
    } finally {
      setInstantiatingId(null);
    }
  };

  if (loading) {
    return <div className="template-gallery">Loading templates...</div>;
  }

  if (error) {
    return (
      <div className="template-gallery">
        <p className="error">{error}</p>
        <button onClick={fetchTemplates} className="retry-btn">Retry</button>
      </div>
    );
  }

  return (
    <div className="template-gallery">
      <h1>Template Gallery</h1>
      {templates.length === 0 ? (
        <p className="no-templates">No public templates available yet.</p>
      ) : (
        <div className="template-grid">
          {templates.map((template) => (
            <div key={template.id} className="template-card">
              <h2 className="template-name">{template.name}</h2>
              <p className="template-description">{template.description || 'No description'}</p>
              <div className="template-meta">
                <span className={`visibility-badge ${template.is_public ? 'public' : 'private'}`}>
                  {template.is_public ? 'Public' : 'Private'}
                </span>
                <span className="template-date">
                  {new Date(template.created_at).toLocaleDateString()}
                </span>
              </div>
              <button
                className="instantiate-btn"
                onClick={() => handleInstantiate(template.id)}
                disabled={instantiatingId === template.id}
              >
                {instantiatingId === template.id ? 'Creating...' : 'Instantiate'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
