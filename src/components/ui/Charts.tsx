import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MonthlyPerformancePoint } from '../../data/demoWorkspace';
import type { ChartBreakdownPoint } from '../../types/domain';

export const RevenueProfitChart: React.FC<{
  data: MonthlyPerformancePoint[];
  height?: number;
}> = ({ data, height = 240 }) => {
  return (
    <div className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="gnRevGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#22D3EE" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gnProfGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 4" stroke="rgba(148,163,184,0.14)" />
          <XAxis
            dataKey="month"
            tick={{ fill: '#94A3B8', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`}
            tick={{ fill: '#64748B', fontSize: 10 }}
            axisLine={false}
            tickLine={false}
            width={48}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#0B1120',
              borderColor: '#1E293B',
              borderRadius: '12px',
              fontSize: '12px',
              color: '#F8FAFC',
            }}
            formatter={(val, name) => [
              `$${Number(val ?? 0).toLocaleString()}`,
              String(name).charAt(0).toUpperCase() + String(name).slice(1),
            ]}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="#22D3EE"
            strokeWidth={2.5}
            fill="url(#gnRevGrad)"
          />
          <Area
            type="monotone"
            dataKey="profit"
            stroke="#A78BFA"
            strokeWidth={2}
            fill="url(#gnProfGrad)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export const MiniSparkline: React.FC<{
  values: number[];
  color?: string;
}> = ({ values, color = '#22D3EE' }) => {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;
  const pts = values
    .map((v, i) => {
      const x = (i / Math.max(1, values.length - 1)) * 80;
      const y = 24 - ((v - min) / range) * 20;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 80 28" className="h-7 w-20 overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
};

export const BreakdownBarChart: React.FC<{
  title?: string;
  items: ChartBreakdownPoint[];
}> = ({ title, items }) => {
  if (items.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-3">
      {title && <p className="text-xs font-semibold text-white">{title}</p>}
      <div className="w-full h-52">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={items} margin={{ top: 6, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 4" stroke="rgba(148,163,184,0.12)" />
            <XAxis
              dataKey="label"
              tick={{ fill: '#94A3B8', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: '#64748B', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              width={48}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0B1120',
                borderColor: '#1E293B',
                borderRadius: '10px',
                fontSize: '11px',
                color: '#F8FAFC',
              }}
            />
            <Bar dataKey="value" fill="#22D3EE" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
