import type { Department } from '../types/domain';

export const DEPARTMENTS: Department[] = [
  {
    id: 'finance',
    name: 'Finance AI Agents',
    shortName: 'Finance',
    tagline: 'Cash-flow intelligence, ledger automation, and risk forecasting',
    description:
      'Analyze transactions, forecast cash flow, detect anomalies, optimize budgets, and prepare structured tax compliance briefs.',
    accentColor: 'blue',
    leadMetricLabel: 'Demo Net Margin',
    leadMetricValue: '24.8%',
    datasetCategories: ['Transactions', 'Revenue', 'Expenses', 'Invoices', 'Budgets'],
    oversightNotice:
      'Consequential financial transfers, tax filings, and budget reallocations require human approval.',
  },
  {
    id: 'hr',
    name: 'HR AI Agents',
    shortName: 'HR',
    tagline: 'Talent intelligence, onboarding workflows, and retention signals',
    description:
      'Support candidate screening, employee onboarding, sentiment analysis, burnout prediction, and learning recommendations.',
    accentColor: 'violet',
    leadMetricLabel: 'Demo Retention Rate',
    leadMetricValue: '94.2%',
    datasetCategories: ['Employees', 'Attendance', 'Recruitment', 'Salary', 'Performance'],
    oversightNotice:
      'Sensitive employment, hiring, and performance decisions enforce mandatory human oversight and fairness checks.',
  },
  {
    id: 'procurement',
    name: 'Procurement AI Agents',
    shortName: 'Procurement',
    tagline: 'Supplier risk, contract intelligence, and spend optimization',
    description:
      'Evaluate suppliers, automate purchase order drafts, monitor SLA compliance, and forecast procurement demand.',
    accentColor: 'cyan',
    leadMetricLabel: 'Demo Spend Savings',
    leadMetricValue: '11.4%',
    datasetCategories: ['Suppliers', 'Invoices', 'Contracts', 'Purchase Orders', 'Inventory'],
  },
  {
    id: 'sales',
    name: 'Sales AI Agents',
    shortName: 'Sales',
    tagline: 'Pipeline velocity, lead scoring, and proposal automation',
    description:
      'Prioritize leads, forecast quarterly revenue, draft structured proposals, and guide follow-up cadences.',
    accentColor: 'emerald',
    leadMetricLabel: 'Demo Pipeline Conv.',
    leadMetricValue: '31.5%',
    datasetCategories: ['Leads', 'Customer Records', 'Orders', 'CRM', 'Sales History'],
  },
  {
    id: 'marketing',
    name: 'Marketing AI Agents',
    shortName: 'Marketing',
    tagline: 'Campaign ROI, segmentation, SEO, and creative operations',
    description:
      'Optimize ad spend, segment ecommerce audiences, monitor brand sentiment, and generate campaign briefs.',
    accentColor: 'violet',
    leadMetricLabel: 'Demo Blended ROAS',
    leadMetricValue: '4.3x',
    datasetCategories: ['Campaigns', 'Clicks', 'Impressions', 'Conversions', 'Ad Spend'],
  },
  {
    id: 'it-support',
    name: 'IT Support AI Agents',
    shortName: 'IT Support',
    tagline: 'Incident triage, threat detection, and cloud cost governance',
    description:
      'Prioritize support tickets, detect security anomalies, review code quality, and identify cloud cost waste.',
    accentColor: 'cyan',
    leadMetricLabel: 'Demo MTTR',
    leadMetricValue: '18 mins',
    datasetCategories: ['Tickets', 'Logs', 'Incidents', 'Assets', 'Cloud Usage'],
  },
  {
    id: 'customer-service',
    name: 'Customer Service AI Agents',
    shortName: 'Customer Service',
    tagline: 'Multilingual resolution, feedback triage, and retention care',
    description:
      'Resolve customer inquiries, analyze review sentiment, design loyalty tiers, and escalate complex complaints.',
    accentColor: 'blue',
    leadMetricLabel: 'Demo CSAT Score',
    leadMetricValue: '4.7 / 5.0',
    datasetCategories: ['Complaints', 'Reviews', 'Feedback', 'Conversations'],
  },
  {
    id: 'operations',
    name: 'Operations AI Agents',
    shortName: 'Operations',
    tagline: 'Inventory balance, warehouse throughput, and logistics planning',
    description:
      'Forecast equipment maintenance, optimize supply chains, balance warehouse stock, and streamline fulfillment.',
    accentColor: 'amber',
    leadMetricLabel: 'Demo On-Time Fulfill',
    leadMetricValue: '96.8%',
    datasetCategories: ['Inventory', 'Warehouses', 'Maintenance', 'Delivery Records'],
  },
  {
    id: 'legal-compliance',
    name: 'Legal & Compliance AI Agents',
    shortName: 'Legal & Compliance',
    tagline: 'Contract clause extraction, privacy checks, and policy drafting',
    description:
      'Review commercial contracts, track regulatory obligations, draft internal policies, and audit privacy posture.',
    accentColor: 'rose',
    leadMetricLabel: 'Demo Policy Coverage',
    leadMetricValue: '91%',
    datasetCategories: ['Contracts', 'Policies', 'Regulatory Documents'],
    oversightNotice:
      'Legal outputs are AI-generated assistance only and require qualified legal professional review before execution.',
  },
  {
    id: 'general-business',
    name: 'General Business AI Agents',
    shortName: 'General Business',
    tagline: 'Executive synthesis, KPI tracking, and cross-functional strategy',
    description:
      'Consolidate cross-departmental findings, summarize executive meetings, track KPIs, and model growth strategy.',
    accentColor: 'cyan',
    leadMetricLabel: 'Demo Growth Index',
    leadMetricValue: '+22.4%',
    datasetCategories: ['Company KPIs', 'Executive Reports', 'Financial Performance'],
  },
];

export const DEPARTMENT_MAP = Object.fromEntries(
  DEPARTMENTS.map((d) => [d.id, d]),
) as Record<Department['id'], Department>;
