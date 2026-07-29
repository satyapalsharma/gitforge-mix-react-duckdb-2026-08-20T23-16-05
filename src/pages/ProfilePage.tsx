import { useEffect, useState } from "react";
import { useAuthStore } from "@/stores/auth.store";
import { STORAGE_KEYS } from "@/lib/constants";
import { env } from "@/config/env";

interface UsageStats {
  totalNotebooks: number;
  totalQueries: number;
  estimatedStorageBytes: number;
}

export default function ProfilePage() {
  const user = useAuthStore((state) => state.user);
  const [stats, setStats] = useState<UsageStats | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchStats() {
      setIsLoading(true);
      setError(null);

      try {
        const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
        if (!token) {
          throw new Error("No authentication token found");
        }

        const response = await fetch(`${env.VITE_API_URL}/api/stats`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error(`Failed to fetch stats: ${response.statusText}`);
        }

        const data: UsageStats = await response.json();
        if (!cancelled) {
          setStats(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load stats");
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    fetchStats();

    return () => {
      cancelled = true;
    };
  }, []);

  const formatStorage = (bytes: number): string => {
    const kb = bytes / 1024;
    return kb.toFixed(2);
  };

  return (
    <div className="profile-page">
      <div className="profile-header">
        <h1>Profile</h1>
        {user && <p className="profile-email">{user.email}</p>}
      </div>

      <section className="stats-section">
        <h2>Usage Statistics</h2>

        {isLoading && <p className="stats-loading">Loading stats...</p>}

        {error && <p className="stats-error">{error}</p>}

        {stats && !isLoading && (
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-label">Total Notebooks</span>
              <span className="stat-value">{stats.totalNotebooks}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Total Queries</span>
              <span className="stat-value">{stats.totalQueries}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Estimated Storage</span>
              <span className="stat-value">{formatStorage(stats.estimatedStorageBytes)} KB</span>
            </div>
          </div>
        )}
      </section>

      <style jsx>{`
        .profile-page {
          max-width: 800px;
          margin: 0 auto;
          padding: 2rem;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        }
        .profile-header {
          margin-bottom: 2rem;
        }
        .profile-header h1 {
          font-size: 1.75rem;
          margin: 0 0 0.5rem 0;
          color: #1a1a2e;
        }
        .profile-email {
          margin: 0;
          color: #666;
          font-size: 0.95rem;
        }
        .stats-section {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          padding: 1.5rem;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);
        }
        .stats-section h2 {
          margin: 0 0 1rem 0;
          font-size: 1.25rem;
          color: #1a1a2e;
        }
        .stats-loading,
        .stats-error {
          color: #666;
          font-size: 0.95rem;
        }
        .stats-error {
          color: #e53e3e;
        }
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 1rem;
        }
        .stat-card {
          background: #f7fafc;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
          padding: 1rem;
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
        }
        .stat-label {
          font-size: 0.85rem;
          color: #718096;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .stat-value {
          font-size: 1.5rem;
          font-weight: 600;
          color: #1a1a2e;
        }
      `}</style>
    </div>
  );
}
