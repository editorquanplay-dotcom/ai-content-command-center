"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") || "");
    const contact = String(formData.get("contact") || "");
    const password = String(formData.get("password") || "");
    const confirmPassword = String(formData.get("confirmPassword") || "");

    if (password !== confirmPassword) {
      setLoading(false);
      setError("Mật khẩu nhập lại không khớp");
      return;
    }

    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ name, contact, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      setLoading(false);
      setError(data?.error || "Không thể đăng ký tài khoản");
      return;
    }

    const loginResult = await signIn("credentials", {
      identifier: contact,
      password,
      redirect: false,
    });

    setLoading(false);

    if (loginResult?.error) {
      router.push("/login");
      return;
    }

    router.push("/dashboard");
    router.refresh();
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="card w-full max-w-md p-8 space-y-6">
        <div>
          <p className="text-sm text-slate-500">AI Content Command Center</p>
          <h1 className="text-2xl font-bold mt-2">Đăng ký tài khoản</h1>
          <p className="text-sm text-slate-600 mt-2">
            Tạo tài khoản bằng email hoặc số điện thoại và mật khẩu riêng.
          </p>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="text-sm font-medium">Họ tên</label>
            <input
              name="name"
              type="text"
              placeholder="Nhập họ tên"
              className="mt-1 w-full rounded-lg border px-3 py-2 outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="text-sm font-medium">Email hoặc số điện thoại</label>
            <input
              name="contact"
              type="text"
              required
              placeholder="email@example.com hoặc 0900000000"
              className="mt-1 w-full rounded-lg border px-3 py-2 outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="text-sm font-medium">Mật khẩu</label>
            <input
              name="password"
              type="password"
              required
              minLength={8}
              placeholder="Tối thiểu 8 ký tự"
              className="mt-1 w-full rounded-lg border px-3 py-2 outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="text-sm font-medium">Nhập lại mật khẩu</label>
            <input
              name="confirmPassword"
              type="password"
              required
              minLength={8}
              placeholder="Nhập lại mật khẩu"
              className="mt-1 w-full rounded-lg border px-3 py-2 outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          {error ? (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-slate-900 px-4 py-2 text-white disabled:opacity-60"
          >
            {loading ? "Đang tạo tài khoản..." : "Đăng ký"}
          </button>
        </form>

        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-500">hoặc</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            onClick={() => signIn("google", { callbackUrl: "/dashboard" })}
            className="w-full rounded-lg border px-4 py-2 text-sm"
          >
            Đăng ký bằng Google
          </button>

          <button
            onClick={() => signIn("facebook", { callbackUrl: "/dashboard" })}
            className="w-full rounded-lg border px-4 py-2 text-sm"
          >
            Đăng ký bằng Facebook
          </button>
        </div>

        <p className="text-center text-sm text-slate-600">
          Đã có tài khoản?{" "}
          <Link href="/login" className="font-medium text-slate-900 underline">
            Đăng nhập
          </Link>
        </p>
      </div>
    </main>
  );
}