import { useState, useEffect } from 'react';
import { api } from '../api/client';
import { useNavigate, useParams } from 'react-router-dom';
import './NotebookEditor.css';

interface NotebookData {
  id: string;
  title: string;
  content: string;
}

export function NotebookEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [notebook, setNotebook] = useState<NotebookData | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Save as template state
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templateDescription, setTemplateDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);

  useEffect(() => {
    if (id) {
      fetchNotebook();
    }
  }, [id]);

  const fetchNotebook = async () => {
    try {
      setLoading(true);
      const response = await api.get<NotebookData>(`/notebooks/${id}`);
      setNotebook(response.data);
      setTitle(response.data.title);
      setContent(response.data.content);
    } catch (err) {
      console.error('Failed to fetch notebook:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!id) return;
    try {
      setSaving(true);
      await api.put(`/notebooks/${id}`, { title, content });
      alert('Notebook saved!');
    } catch (err) {
      console.error('Failed to save notebook:', err);
      alert('Failed to save notebook');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAsTemplate = async () => {
    if (!templateName.trim()) {
      alert('Please enter a template name');
      return;
    }

    try {
      setSavingTemplate(true);
      await api.post('/templates', {
        name: templateName.trim(),
        description: templateDescription.trim(),
        is_public: isPublic,
        notebook_id: id,
      });
      setShowTemplateModal(false);
      setTemplateName('');
      setTemplateDescription('');
      setIsPublic(false);
      alert('Template saved successfully!');
    } catch (err) {
      console.error('Failed to save template:', err);
      alert('Failed to save template');
    } finally {
      setSavingTemplate(false);
    }
  };

  if (loading) {
    return <div className="notebook-editor">Loading notebook...</div>;
  }

  if (!notebook) {
    return (
      <div className="notebook-editor">
        <p>Notebook not found</p>
        <button onClick={() => navigate('/notebooks')}>Back to Notebooks</button>
      </div>
    );
  }

  return (
    <div className="notebook-editor">
      <div className="editor-header">
        <input
          type="text"
          className="editor-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Notebook title"
        />
        <div className="editor-actions">
          <button
            className="save-template-btn"
            onClick={() => setShowTemplateModal(true)}
          >
            Save as Template
          </button>
          <button
            className="save-btn"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </div>
      <textarea
        className="editor-content"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Start writing your notebook..."
      />

      {showTemplateModal && (
        <div className="modal-overlay" onClick={() => setShowTemplateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Save as Template</h2>
            <div className="form-group">
              <label htmlFor="template-name">Template Name</label>
              <input
                id="template-name"
                type="text"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="Enter template name"
                autoFocus
              />
            </div>
            <div className="form-group">
              <label htmlFor="template-description">Description</label>
              <textarea
                id="template-description"
                value={templateDescription}
                onChange={(e) => setTemplateDescription(e.target.value)}
                placeholder="Describe what this template is for"
                rows={3}
              />
            </div>
            <div className="form-group">
              <label className="toggle-label">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                />
                <span className="toggle-text">Make this template public</span>
              </label>
              <p className="toggle-hint">
                Public templates are visible to all users in the Template Gallery.
              </p>
            </div>
            <div className="modal-actions">
              <button
                className="cancel-btn"
                onClick={() => setShowTemplateModal(false)}
                disabled={savingTemplate}
              >
                Cancel
              </button>
              <button
                className="confirm-btn"
                onClick={handleSaveAsTemplate}
                disabled={savingTemplate}
              >
                {savingTemplate ? 'Saving...' : 'Save Template'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
