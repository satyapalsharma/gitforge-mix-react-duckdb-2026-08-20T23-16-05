import { useProfile } from "@/hooks/useProfile";
import type { Notebook } from "@/types/notebook";

interface NotebookCardProps {
  notebook: Notebook;
  onClick?: (notebook: Notebook) => void;
}

export function NotebookCard({ notebook, onClick }: NotebookCardProps) {
  const { profile, isLoading } = useProfile();

  const ownerName = profile?.displayName || profile?.name || "Unknown User";
  const ownerAvatar = profile?.avatar;

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(date));
  };

  return (
    <div
      className="notebook-card"
      onClick={() => onClick?.(notebook)}
      style={{
        border: "1px solid #e5e7eb",
        borderRadius: "8px",
        padding: "16px",
        cursor: "pointer",
        transition: "box-shadow 0.2s",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
        {ownerAvatar ? (
          <img
            src={ownerAvatar}
            alt={ownerName}
            style={{ width: "32px", height: "32px", borderRadius: "50%", objectFit: "cover" }}
          />
        ) : (
          <div
            style={
              {
                width: "32px",
                height: "32px",
                borderRadius: "50%",
                backgroundColor: "#3b82f6",
                color: "white",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "14px",
                fontWeight: "bold",
              }
            }
          >
            {ownerName.charAt(0).toUpperCase()}
          </div>
        )}
        <div>
          <div style={{ fontWeight: "600", fontSize: "14px" }}>{ownerName}</div>
          <div style={{ fontSize: "12px", color: "#6b7280" }}>
            {isLoading ? "Loading..." : `Owner`}
          </div>
        </div>
      </div>

      <h3 style={{ margin: "0 0 8px 0", fontSize: "16px", fontWeight: "600" }}>{notebook.title}</h3>
      {notebook.description && (
        <p style={{ margin: "0 0 12px 0", fontSize: "14px", color: "#4b5563" }}>
          {notebook.description}
        </p>
      )}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", color: "#9ca3af" }}>
        <span style={{ textTransform: "capitalize" }}>{notebook.visibility}</span>
        <span>{formatDate(notebook.updatedAt)}</span>
      </div>
    </div>
  );
}
