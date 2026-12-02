import { AdminShell } from "@/components/AdminShell";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AdminShell role="admin">{children}</AdminShell>;
}
