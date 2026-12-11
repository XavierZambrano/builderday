import type { ReactNode } from "react";

export const metadata = {
  title: "Wizard Duel",
  description: "A wizard combat game powered by Supabase and Claude",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
