import React from 'react';
import { Link } from 'react-router-dom';
import { Globe, Monitor, Smartphone, TrendingUp } from 'lucide-react';
import { useGrownexa } from '../context/grownexaStore';
import { DemoModeBanner } from '../components/ui/StateFeedback';

export const WebsiteAnalyticsPage: React.FC = () => {
  const { websites } = useGrownexa();

  const demoPages = [
    { path: '/ (Homepage)', views: 4820, bounceRate: '34%', conversion: '4.6%' },
    { path: '/products', views: 3190, bounceRate: '28%', conversion: '6.2%' },
    { path: '/booking', views: 1410, bounceRate: '22%', conversion: '11.8%' },
    { path: '/pricing', views: 980, bounceRate: '41%', conversion: '3.9%' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            className="text-2xl font-bold text-white tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Website Analytics
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Performance, responsive device mix, and funnel conversion metrics for WebStudio sites.
          </p>
        </div>
        <Link
          to="/app/webstudio"
          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white"
        >
          <Globe className="h-3.5 w-3.5" />
          Open WebStudio
        </Link>
      </div>

      <DemoModeBanner
        title="Demo Web Telemetry"
        description="Traffic, bounce rate, and device split below are demonstration metrics until a WebStudio site is deployed to a verified domain with analytics tracking."
      />

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[
          { label: 'Saved WebStudio Sites', value: String(websites.length), icon: Globe },
          { label: 'Monthly Visitors (Demo)', value: '10,400', icon: TrendingUp },
          { label: 'Mobile Share (Demo)', value: '68%', icon: Smartphone },
          { label: 'Desktop Share (Demo)', value: '32%', icon: Monitor },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="glass-card rounded-2xl p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>{card.label}</span>
                <Icon className="h-4 w-4 text-cyan-400" />
              </div>
              <p className="mt-2 text-2xl font-bold text-white font-mono">{card.value}</p>
            </div>
          );
        })}
      </div>

      <div className="glass-card rounded-2xl p-5 overflow-x-auto">
        <h2 className="text-sm font-semibold text-white mb-4">Top Pages (Demo Benchmark)</h2>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400">
            <tr>
              <th className="py-2 pr-4">Route</th>
              <th className="py-2 pr-4">Views</th>
              <th className="py-2 pr-4">Bounce Rate</th>
              <th className="py-2">Conversion Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {demoPages.map((row) => (
              <tr key={row.path}>
                <td className="py-2.5 pr-4 font-mono text-white">{row.path}</td>
                <td className="py-2.5 pr-4 text-cyan-300 font-mono">{row.views.toLocaleString()}</td>
                <td className="py-2.5 pr-4 text-slate-300">{row.bounceRate}</td>
                <td className="py-2.5 text-emerald-300 font-semibold">{row.conversion}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
