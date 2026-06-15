"use client";

import { useState } from "react";

const defaultSteps = [
  "Nhập Master Content",
  "Chọn kênh đăng",
  "AI tạo ý tưởng",
  "AI viết caption",
  "Tạo brief media",
  "Chờ duyệt",
  "Lên lịch",
  "n8n publish",
];

export default function WorkflowBuilderPage() {
  const [steps, setSteps] = useState(defaultSteps);
  const [newStep, setNewStep] = useState("");

  function addStep() {
    if (!newStep.trim()) return;
    setSteps([...steps, newStep.trim()]);
    setNewStep("");
  }

  function removeStep(index: number) {
    setSteps(steps.filter((_, i) => i !== index));
  }

  return (
    <main className="px-3 py-4">
      <div className="space-y-6">
        <div>
          <p className="text-sm text-slate-500">Bản demo định hướng</p>
          <h1 className="text-2xl font-bold">Workflow kéo thả xây dựng luồng</h1>
          <p className="text-slate-500 mt-1">
            Bản demo hiện mô phỏng pipeline. Bản nâng cấp có thể dùng React Flow để kéo thả node và map sang n8n workflow.
          </p>
        </div>

        <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
          <div className="card p-5">
            <div className="flex flex-wrap items-center gap-3">
              {steps.map((step, index) => (
                <div key={`${step}-${index}`} className="flex items-center gap-3">
                  <div className="rounded-2xl border bg-white px-4 py-3 shadow-sm min-w-40">
                    <div className="text-xs text-slate-400">STEP {index + 1}</div>
                    <div className="font-semibold text-sm">{step}</div>
                    <button onClick={() => removeStep(index)} className="mt-2 text-xs text-red-600">Xóa</button>
                  </div>
                  {index < steps.length - 1 ? <div className="text-slate-400">→</div> : null}
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div className="card p-5 space-y-3">
              <h3 className="font-semibold">Thêm bước</h3>
              <input value={newStep} onChange={(e) => setNewStep(e.target.value)} className="w-full rounded-lg border px-3 py-2" placeholder="VD: Tạo 3 biến thể hook" />
              <button onClick={addStep} className="w-full rounded-lg bg-slate-950 px-4 py-2 text-white">Thêm node</button>
            </div>

            <div className="card p-5 text-sm text-slate-600">
              <h3 className="font-semibold text-slate-900">Hướng nâng cấp</h3>
              <ul className="mt-3 list-disc pl-5 space-y-2">
                <li>Dùng React Flow để kéo thả node thật.</li>
                <li>Lưu workflow vào database theo JSON.</li>
                <li>Map từng node sang webhook/sub-workflow n8n.</li>
                <li>Cho người dùng chọn workflow khi tạo content.</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
