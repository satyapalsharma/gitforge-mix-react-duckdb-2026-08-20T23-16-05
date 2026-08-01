import { Navigate, useParams } from "react-router-dom";
import { SignupForm } from "../components/Auth/SignupForm";
import { LoginForm } from "../components/Auth/LoginForm";
import { ForgotPasswordForm } from "../components/Auth/ForgotPasswordForm";
import { ResetPasswordForm } from "../components/Auth/ResetPasswordForm";
import "../styles/auth.css";

export function AuthPage() {
  const { mode } = useParams<{ mode: string }>();

  switch (mode) {
    case "signup":
      return <SignupForm />;
    case "login":
      return <LoginForm />;
    case "forgot":
      return <ForgotPasswordForm />;
    case "reset":
      return <ResetPasswordForm />;
    default:
      return <Navigate to="/auth/login" replace />;
  }
}
