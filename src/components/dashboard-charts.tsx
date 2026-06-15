"use client";

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function StatusPieChart({ data }: { data: { name: string; value: number }[] }) {
  return (
    <div className="card p-5 h-80">
      <h3 className="font-semibold mb-4">Tỷ lệ trạng thái nội dung</h3>
      <ResponsiveContainer width="100%" height="85%">
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="name" outerRadius={90} label>
            {data.map((_, i) => <Cell key={i} />)}
          </Pie>
          <Tooltip />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ContentBarChart({ data }: { data: { day: string; count: number }[] }) {
  return (
    <div className="card p-5 h-80">
      <h3 className="font-semibold mb-4">Nội dung tạo theo ngày</h3>
      <ResponsiveContainer width="100%" height="85%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="day" />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Bar dataKey="count" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
