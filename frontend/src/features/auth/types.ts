export interface ManagerUser {
  id: number;
  username: string;
  displayName: string;
  telegramChatId: number | null;
  telegramLinked: boolean;
}

export interface AuthStatus {
  authenticated: boolean;
  authConfigured: boolean;
  backendUnavailable?: boolean;
  user: ManagerUser | null;
  botUsername: string | null;
  botLink: string | null;
  publicUrl: string | null;
}

export interface TelegramLinkInfo {
  token: string;
  commandText: string;
  deepLink: string | null;
  expiresInSeconds: number;
}

export type AuthViewState =
  | { kind: "loading" }
  | { kind: "unauthenticated"; status: AuthStatus }
  | { kind: "authenticated"; status: AuthStatus; user: ManagerUser };
