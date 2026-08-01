import { useState, type FormEvent } from "react";
import { authClient } from "../../lib/auth-client";
import { useNavigate } from "react-router-dom";
import "./auth.css";

export function SignupForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await authClient.signUp.email({ email, password });
      navigate("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <h2>Sign Up</h2>
      {error && <div className="auth-error">{error}</div>}
      <input
        type="email"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        disabled={loading}
      />
      <input
        type="password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        minLength={8}
        disabled={loading}
      />
      <button type="submit" disabled={loading} className="auth-button">
        {loading ? <span className="spinner" aria-hidden="true" /> : "Sign Up"}
      </button>
      <p className="auth-link">
        Already have an account? <a href="/auth/login">Log in</a>
      </p>
    </form>
  );
}
