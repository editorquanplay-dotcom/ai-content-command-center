"use client";

type Props = {
  onClick?: () => void;
};

export default function FloatingAiButton({ onClick }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Mở Chat AI"
      className="fixed bottom-6 right-6 z-50 flex h-16 w-16 items-center justify-center rounded-full border-4 border-slate-200 bg-[#020b2b] text-2xl font-bold text-white shadow-xl transition hover:scale-[1.03]"
    >
      AI
    </button>
  );
}
