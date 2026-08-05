export interface User {
  id: string;
  email: string;
  name: string;
  displayName: string;
  avatar: string;
  bio: string;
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
