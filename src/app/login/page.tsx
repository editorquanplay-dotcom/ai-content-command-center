"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { signIn } from "next-auth/react";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const identifier = String(formData.get("identifier") || "");
    const password = String(formData.get("password") || "");

    const result = await signIn("credentials", {
      identifier,
      password,
      redirect: false,
    });

    setLoading(false);

    if (result?.error) {
      setError("Thông tin đăng nhập không đúng");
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
          <h1 className="text-2xl font-bold mt-2">Đăng nhập</h1>
          <p className="text-sm text-slate-600 mt-2">
            Đăng nhập để quản lý nội dung, lịch đăng, AI Agent và CRM.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="text-sm font-medium">Email hoặc số điện thoại</label>
            <input
              name="identifier"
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
              placeholder="Nhập mật khẩu"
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
            {loading ? "Đang đăng nhập..." : "Đăng nhập"}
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
            Đăng nhập bằng Google
          </button>

          <button
            onClick={() => signIn("facebook", { callbackUrl: "/dashboard" })}
            className="w-full rounded-lg border px-4 py-2 text-sm"
          >
            Đăng nhập bằng Facebook
          </button>
        </div>

        <p className="text-center text-sm text-slate-600">
          Chưa có tài khoản?{" "}
          <Link href="/register" className="font-medium text-slate-900 underline">
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </main>
  );
}