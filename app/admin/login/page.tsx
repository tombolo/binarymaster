import { AdminLoginForm } from "@/components/admin/AdminLoginForm";

export default function AdminLoginPage() {
  return (
    <main className="admin-login-page">
      <section className="admin-login-card">
        <p className="admin-login-eyebrow">Restricted</p>
        <h1>Admin sign in</h1>
        <p className="admin-login-sub">
          Dashboard access is separate from trading accounts. Use the admin username and password
          only.
        </p>
        <AdminLoginForm />
      </section>
    </main>
  );
}
