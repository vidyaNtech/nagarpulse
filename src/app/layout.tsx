import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/lib/languageStore";
import { SessionProvider } from "@/lib/session";
import { IssueProvider } from "@/lib/issueStore";
import { NotificationProvider } from "@/lib/notificationStore";
import NagaraPulseAssistant from "@/components/NagaraPulseAssistant";

export const metadata: Metadata = {
  title: "NagarPulse — Transparent Ward Governance & Civic Action Portal",
  description: "Smart municipal governance platform for citizens, field officers, and higher authorities.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <LanguageProvider>
          <SessionProvider>
            <NotificationProvider>
              <IssueProvider>
                {children}
                <NagaraPulseAssistant />
              </IssueProvider>
            </NotificationProvider>
          </SessionProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
