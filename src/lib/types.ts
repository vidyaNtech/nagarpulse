export type Role = "citizen" | "subordinate" | "authority";
export type AuthMode = "login" | "register";
export type Language = "en" | "kn" | "hi";

export interface RoleContent {
  badge: string;
  badgeColor: string;
  headline: string;
  subline: string;
  ticker?: string;
  icon: string;
}
