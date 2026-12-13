import React from 'react';
import type { Department, ImplementationStatus } from '../../types/domain';

export const StatusBadge: React.FC<{ status: ImplementationStatus }> = ({ status }) => {
  const styles: Record<ImplementationStatus, string> = {
    Live: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    Demo: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
    'In Development': 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    'Integration Required': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  };

  const dotColors: Record<ImplementationStatus, string> = {
    Live: 'bg-emerald-400',
    Demo: 'bg-cyan-400',
    'In Development': 'bg-violet-400',
    'Integration Required': 'bg-amber-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${styles[status]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dotColors[status]}`} />
      {status}
    </span>
  );
};

export const DepartmentBadge: React.FC<{
  department: Pick<Department, 'shortName' | 'accentColor'>;
}> = ({ department }) => {
  const accents: Record<Department['accentColor'], string> = {
    blue: 'bg-blue-500/15 text-blue-300 border-blue-500/25',
    violet: 'bg-violet-500/15 text-violet-300 border-violet-500/25',
    cyan: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/25',
    emerald: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25',
    amber: 'bg-amber-500/15 text-amber-300 border-amber-500/25',
    rose: 'bg-rose-500/15 text-rose-300 border-rose-500/25',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${accents[department.accentColor]}`}
    >
      {department.shortName}
    </span>
  );
};

export const RiskBadge: React.FC<{ level: 'High' | 'Medium' | 'Low' }> = ({ level }) => {
  const map = {
    High: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    Medium: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    Low: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${map[level]}`}>
      {level} Risk
    </span>
  );
};
