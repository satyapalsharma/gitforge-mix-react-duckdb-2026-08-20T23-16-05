import { useState, type FormEvent, useEffect } from "react";
import { authClient } from "../../lib/auth-client";
import { useNavigate, useSearchParams } from "react-router-dom";
import "./auth.css";

export function ResetPasswordForm() {
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  useEffect(() => {
    if (!token) {
      setError("Missing or invalid reset token.");
    }
  }, [token]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) {
      setError("Missing or invalid reset token.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await authClient.resetPassword({ newPassword, token });
      navigate("/auth/login");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h2>Reset Password</h2>
      {error && <div className="auth-error">{error}</div>}
      <input
        type="password"
        placeholder="New Password"
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
        required
        minLength={8}
        disabled={loading}
      />
      <button type="submit" disabled={loading || !token} className="auth-button">
        {loading ? <span className="spinner" aria-hidden="true" /> : "Reset Password"}
      </button>
      <p className="auth-link">
        <a href="/auth/login">Back to login</a>
      </p>
    </form>
  );
}
