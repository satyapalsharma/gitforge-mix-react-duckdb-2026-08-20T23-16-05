export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserProfile extends User {
  preferences: UserPreferences;
}

export interface UserPreferences {
  theme: "light" | "dark" | "system";
  editorFontSize: number;
  autoSave: boolean;
}

export interface AuthSession {
  user: User;
  token: string;
  expiresAt: Date;
}
