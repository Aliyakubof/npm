import type { AuthStatus, TelegramLinkInfo } from "./types";

interface RawManagerUser {
  id: number;
  username: string;
  display_name: string;
  telegram_chat_id: number | null;
  telegram_linked: boolean;
}

interface RawAuthStatus {
  authenticated: boolean;
  auth_configured: boolean;
  user: RawManagerUser | null;
  bot_username: string | null;
  bot_link: string | null;
  public_url: string | null;
}

interface RawTelegramLinkInfo {
  token: string;
  command_text: string;
  deep_link: string | null;
  expires_in_seconds: number;
}

function adaptAuthStatus(raw: RawAuthStatus): AuthStatus {
  return {
    authenticated: raw.authenticated,
    authConfigured: raw.auth_configured,
    user: raw.user
      ? {
          id: raw.user.id,
          username: raw.user.username,
          displayName: raw.user.display_name,
          telegramChatId: raw.user.telegram_chat_id,
          telegramLinked: raw.user.telegram_linked,
        }
      : null,
    botUsername: raw.bot_username,
    botLink: raw.bot_link,
    publicUrl: raw.public_url,
  };
}

async function extractErrorDetail(res: Response, fallback: string): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: string };
    if (typeof data.detail === "string" && data.detail.trim()) {
      return data.detail;
    }
  } catch {
    // Plain text fallback
  }
  if (res.status >= 500) {
    return "Serverga ulanib bo'lmadi";
  }
  return fallback;
}

export async function fetchAuthMe(): Promise<AuthStatus> {
  const res = await fetch("/api/auth/me", { credentials: "same-origin" });
  if (!res.ok) {
    throw new Error(`Sessiya tekshiruvida xatolik (${res.status})`);
  }
  return adaptAuthStatus((await res.json()) as RawAuthStatus);
}

export async function loginWithPassword(username: string, password: string): Promise<AuthStatus> {
  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      throw new Error(await extractErrorDetail(res, "Login yoki parol noto'g'ri."));
    }
    return adaptAuthStatus((await res.json()) as RawAuthStatus);
  } catch (err) {
    if (err instanceof TypeError) {
      throw new Error("Serverga ulanib bo'lmadi");
    }
    throw err;
  }
}

export async function loginWithTelegramCode(code: string): Promise<AuthStatus> {
  try {
    const res = await fetch("/api/auth/login-telegram", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    if (!res.ok) {
      throw new Error(await extractErrorDetail(res, "Kod noto'g'ri yoki muddati tugagan."));
    }
    return adaptAuthStatus((await res.json()) as RawAuthStatus);
  } catch (err) {
    if (err instanceof TypeError) {
      throw new Error("Serverga ulanib bo'lmadi");
    }
    throw err;
  }
}

export async function logoutManager(): Promise<AuthStatus> {
  const res = await fetch("/api/auth/logout", {
    method: "POST",
    credentials: "same-origin",
  });
  if (!res.ok) {
    throw new Error("Chiqishda xatolik yuz berdi.");
  }
  return adaptAuthStatus((await res.json()) as RawAuthStatus);
}

export async function requestTelegramLinkToken(): Promise<TelegramLinkInfo> {
  const res = await fetch("/api/auth/telegram-link", {
    method: "POST",
    credentials: "same-origin",
  });
  if (!res.ok) {
    throw new Error(await extractErrorDetail(res, "Bog'lash kodi yaratilmadi."));
  }
  const raw = (await res.json()) as RawTelegramLinkInfo;
  return {
    token: raw.token,
    commandText: raw.command_text,
    deepLink: raw.deep_link,
    expiresInSeconds: raw.expires_in_seconds,
  };
}

export async function unlinkTelegram(): Promise<AuthStatus> {
  const res = await fetch("/api/auth/telegram-link", {
    method: "DELETE",
    credentials: "same-origin",
  });
  if (!res.ok) {
    throw new Error(await extractErrorDetail(res, "Telegram bog'lanishi uzilmadi."));
  }
  return adaptAuthStatus((await res.json()) as RawAuthStatus);
}
