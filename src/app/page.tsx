import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <div className="card max-w-3xl w-full p-8 space-y-6">
        <div>
          <p className="text-sm text-slate-500">AI Content Workspace</p>

          <h1 className="text-3xl font-bold mt-2">
            Phan mem tao content AI + lich dang + n8n
          </h1>

          <p className="text-slate-600 mt-3">
            Tao noi dung, quan ly lich dang, dong bo Google Sheet va dang da nen
            tang thong qua n8n.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            className="px-5 py-2.5 bg-slate-900 text-white rounded-lg font-medium"
            href="/login"
          >
            Dang nhap
          </Link>

          <Link
            className="px-5 py-2.5 border border-slate-300 rounded-lg font-medium bg-white hover:bg-slate-50"
            href="/register"
          >
            Dang ky
          </Link>
        </div>
      </div>
    </main>
  );
}