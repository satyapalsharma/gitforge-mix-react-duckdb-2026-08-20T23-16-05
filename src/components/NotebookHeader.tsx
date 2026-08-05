import { useProfile } from "@/hooks/useProfile";
import type { Notebook } from "@/types/notebook";

interface NotebookHeaderProps {
  notebook: Notebook;
}

export function NotebookHeader({ notebook }: NotebookHeaderProps) {
  const { profile, isLoading } = useProfile();

  const ownerName = profile?.displayName || profile?.name || "Unknown User";
  const ownerAvatar = profile?.avatar;

  return (
    <div
      style={
        {
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "16px 0",
          borderBottom: "1px solid #e5e7eb",
          marginBottom: "16px",
        }
      }
    >
      <div>
        <h1 style={{ margin: "0 0 4px 0", fontSize: "24px", fontWeight: "700" }}>{notebook.title}</h1>
        {notebook.description && (
          <p style={{ margin: "0 0 8px 0", fontSize: "14px", color: "#6b7280" }}>
            {notebook.description}
          </p>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", color: "#6b7280" }}>
          {isLoading ? (
            <span>Loading owner...</span>
          ) : (
            <>
              {ownerAvatar ? (
                <img
                  src={ownerAvatar}
                  alt={ownerName}
                  style={{ width: "20px", height: "20px", borderRadius: "50%", objectFit: "cover" }}
                />
              ) : (
                <div
                  style={
                    {
                      width: "20px",
                      height: "20px",
                      borderRadius: "50%",
                      backgroundColor: "#3b82f6",
                      color: "white",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "10px",
                      fontWeight: "bold",
                    }
                  }
                >
                  {ownerName.charAt(0).toUpperCase()}
                </div>
              )}
              <span>by {ownerName}</span>
            </>
          )}
        </div>
      </div>

      <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
        <span
          style={
            {
              padding: "4px 12px",
              borderRadius: "9999px",
              fontSize: "12px",
              fontWeight: "500",
              textTransform: "capitalize",
              backgroundColor: notebook.visibility === "public" ? "#d1fae5" : notebook.visibility === "team" ? "#dbeafe" : "#f3f4f6",
              color: notebook.visibility === "public" ? "#065f46" : notebook.visibility === "team" ? "#1e40af" : "#374151",
            }
          }
        >
          {notebook.visibility}
        </span>
      </div>
    </div>
  );
}
