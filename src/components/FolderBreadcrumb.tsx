import { useNavigate, useParams } from 'react-router-dom';

interface Folder {
  id: string;
  title: string;
  parentFolderId: string | null;
}

interface FolderBreadcrumbProps {
  folders: Folder[];
  currentFolderId: string | null;
}

function FolderBreadcrumb({ folders, currentFolderId }: FolderBreadcrumbProps) {
  const navigate = useNavigate();
  const { id: notebookId } = useParams();

  const rootClick = () => {
    if (notebookId) {
      navigate('/notebooks');
    } else {
      navigate('/notebooks');
    }
  };

  const buildPath = (folderId: string | null) => {
    if (folderId === null) return '/notebooks';
    return `/notebooks?folderId=${folderId}`;
  };

  const handleClick = (folderId: string | null) => {
    navigate(buildPath(folderId));
  };

  // Build breadcrumb trail from root to current folder
  const trail: Folder[] = [];
  if (currentFolderId) {
    const buildTrail = (folderId: string | null) => {
      if (!folderId) return;
      const folder = folders.find((f) => f.id === folderId);
      if (folder) {
        buildTrail(folder.parentFolderId);
        trail.push(folder);
      }
    };
    buildTrail(currentFolderId);
  }

  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      <span
        className="breadcrumb-item"
        onClick={rootClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && rootClick()}
      >
        Home
      </span>

      {trail.map((folder, index) => (
        <span key={folder.id} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
          <span className="breadcrumb-separator">/</span>
          {index === trail.length - 1 ? (
            <span className="breadcrumb-current">{folder.title}</span>
          ) : (
            <span
              className="breadcrumb-item"
              onClick={() => handleClick(folder.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && handleClick(folder.id)}
            >
              {folder.title}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}

export default FolderBreadcrumb;
