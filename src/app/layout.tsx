import type { Metadata } from "next";
import "./globals.css";
import { SessionProvider } from "@/lib/session";
import { IssueProvider } from "@/lib/issueStore";
import { NotificationProvider } from "@/lib/notificationStore";

export const metadata: Metadata = {
  title: "NagarPulse — Transparent Ward Governance & Civic Action Portal",
  description: "Smart municipal governance platform for citizens, field officers, and higher authorities.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SessionProvider>
          <NotificationProvider>
            <IssueProvider>
              {children}
            </IssueProvider>
          </NotificationProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
