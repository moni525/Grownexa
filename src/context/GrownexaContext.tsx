import React, { useCallback, useEffect, useState } from 'react';
import {
  DEMO_APPROVALS,
  DEMO_DATASETS,
  DEMO_NOTIFICATIONS,
  DEMO_ORGANIZATION,
  DEMO_WORKFLOWS,
} from '../data/demoWorkspace';
import { getScriptDirection } from '../data/linguaCatalog';
import {
  apiService,
  type GatewayHealthPayload,
  getStoredToken,
  setStoredToken,
  type WorkspaceSnapshot,
} from '../services/apiClient';
import type { AgentProviderMode } from '../services/agentIntegration/agentRegistry';
import type {
  AgentExecutionResult,
  ApprovalItem,
  BrandKit,
  DatasetRecord,
  DepartmentId,
  NotificationItem,
  OrchestrationRun,
  OrganizationProfile,
  UserProfile,
  WebStudioProject,
  WorkflowDefinition,
} from '../types/domain';
import { GrownexaContext } from './grownexaStore';

interface AuthState {
  isAuthenticated: boolean;
  user: UserProfile | null;
}

const STORAGE_KEY = 'grownexa_foundation_state_v1';

const DEMO_USER: UserProfile = {
  id: 'usr-demo-founder',
  fullName: 'Aarav Mehta',
  email: 'founder@luminabotanicals.demo',
  role: 'Owner',
  jobTitle: 'Founder & CEO',
  avatarInitials: 'AM',
};

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const GrownexaProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [auth, setAuth] = useState<AuthState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { auth?: AuthState };
        if (parsed.auth) return parsed.auth;
      }
    } catch {
      // ignore storage errors
    }
    return { isAuthenticated: false, user: null };
  });

  const [organization, setOrganization] = useState<OrganizationProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { organization?: OrganizationProfile };
        if (parsed.organization) return parsed.organization;
      }
    } catch {
      // ignore
    }
    return DEMO_ORGANIZATION;
  });

  const [agentMode, setAgentMode] = useState<AgentProviderMode>('mock');
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [gatewayHealth, setGatewayHealth] = useState<GatewayHealthPayload | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [datasets, setDatasets] = useState<DatasetRecord[]>(DEMO_DATASETS);
  const [workflows, setWorkflows] = useState<WorkflowDefinition[]>(DEMO_WORKFLOWS);
  const [approvals, setApprovals] = useState<ApprovalItem[]>(DEMO_APPROVALS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(DEMO_NOTIFICATIONS);
  const [executionHistory, setExecutionHistory] = useState<AgentExecutionResult[]>([]);
  const [orchestrationHistory, setOrchestrationHistory] = useState<OrchestrationRun[]>([]);
  const [websites, setWebsites] = useState<WebStudioProject[]>([]);
  const [brands, setBrands] = useState<BrandKit[]>([]);
  const [disabledAgentIds, setDisabledAgentIds] = useState<string[]>([]);

  const applySnapshot = useCallback((snapshot: WorkspaceSnapshot) => {
    const resolvedOrg = snapshot.user?.preferredLanguageTag
      ? {
          ...snapshot.organization,
          languageTag: snapshot.user.preferredLanguageTag,
          languageName:
            snapshot.user.preferredLanguageName ?? snapshot.organization.languageName,
        }
      : snapshot.organization;
    if (snapshot.user) {
      setAuth((prev) => ({ ...prev, user: snapshot.user! }));
    }
    setOrganization(resolvedOrg);
    setDatasets(snapshot.datasets);
    setWorkflows(snapshot.workflows);
    setApprovals(snapshot.approvals);
    setExecutionHistory(snapshot.executions ?? []);
    setOrchestrationHistory(snapshot.orchestrations ?? []);
    setWebsites(snapshot.websites ?? []);
    setBrands(snapshot.brands ?? []);
    setDisabledAgentIds(snapshot.disabledAgentIds ?? []);
  }, []);

  useEffect(() => {
    document.documentElement.dir = getScriptDirection(organization.languageTag);
    document.documentElement.lang = organization.languageTag;
  }, [organization.languageTag]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ auth, organization }),
      );
    } catch {
      // ignore storage errors
    }
  }, [auth, organization]);

  const refreshGatewayHealth = useCallback(async () => {
    try {
      const gh = await apiService.getGatewayHealth();
      setGatewayHealth(gh);
      if (gh.remoteConfigured && gh.upstreamReachable) {
        setAgentMode('remote');
      }
    } catch {
      // backend offline
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiService
      .checkHealth()
      .then((h) => {
        if (active && h.ok) {
          setBackendOnline(true);
          if (h.agentGatewayReachable) {
            setAgentMode('remote');
          }
        }
      })
      .catch(() => {
        if (active) setBackendOnline(false);
      });

    apiService
      .getGatewayHealth()
      .then((gh) => {
        if (!active) return;
        setGatewayHealth(gh);
        if (gh.remoteConfigured && gh.upstreamReachable) {
          setAgentMode('remote');
        }
      })
      .catch(() => {
        // ignore
      });

    if (auth.isAuthenticated && getStoredToken()) {
      apiService
        .getWorkspace()
        .then((snapshot) => {
          if (!active) return;
          setBackendOnline(true);
          applySnapshot(snapshot);
        })
        .catch(() => {
          // token expired or backend offline
        });
    }
    return () => {
      active = false;
    };
  }, [applySnapshot, auth.isAuthenticated]);

  const handleBackendError = (err: unknown, contextLabel: string) => {
    if (backendOnline && err instanceof Error) {
      setSyncError(`${contextLabel}: ${err.message}`);
    }
  };

  const login = async (email: string, password: string) => {
    try {
      const res = await apiService.login(email, password);
      setStoredToken(res.token);
      setAuth({ isAuthenticated: true, user: res.user });
      applySnapshot(res);
      setBackendOnline(true);
      setSyncError(null);
    } catch (err) {
      if (
        err instanceof Error &&
        /Invalid email or password|Authentication|required/i.test(err.message)
      ) {
        throw err;
      }
      throw new Error(
        err instanceof Error
          ? err.message
          : 'Unable to connect to authentication server.',
      );
    }
  };

  const register = async (payload: {
    fullName: string;
    email: string;
    password: string;
    orgName: string;
  }) => {
    const res = await apiService.register(payload);
    setStoredToken(res.token);
    setAuth({ isAuthenticated: true, user: res.user });
    applySnapshot(res);
    setBackendOnline(true);
    setSyncError(null);
  };

  const enterDemoWorkspace = async () => {
    try {
      const res = await apiService.demoLogin();
      setStoredToken(res.token);
      setAuth({ isAuthenticated: true, user: res.user });
      applySnapshot(res);
      setBackendOnline(true);
      setSyncError(null);
    } catch {
      setStoredToken(null);
      setAuth({ isAuthenticated: true, user: DEMO_USER });
      setOrganization(DEMO_ORGANIZATION);
      setBackendOnline(false);
    }
  };

  const logout = async () => {
    try {
      if (getStoredToken()) {
        await apiService.logout();
      }
    } catch {
      // ignore offline revocation failure
    } finally {
      setStoredToken(null);
      setAuth({ isAuthenticated: false, user: null });
    }
  };

  const updateUserProfile = async (patch: Partial<UserProfile>) => {
    const nextFullName = patch.fullName ?? auth.user?.fullName ?? '';
    const nextJobTitle = patch.jobTitle ?? auth.user?.jobTitle ?? '';

    if (backendOnline || getStoredToken()) {
      const updatedFromServer = await apiService.updateProfile({
        fullName: nextFullName,
        jobTitle: nextJobTitle,
        preferredLanguageTag: patch.preferredLanguageTag,
        preferredLanguageName: patch.preferredLanguageName,
      });
      setAuth((prev) => ({ ...prev, user: updatedFromServer }));
      if (updatedFromServer.preferredLanguageTag) {
        setOrganization((prev) => ({
          ...prev,
          languageTag: updatedFromServer.preferredLanguageTag!,
          languageName: updatedFromServer.preferredLanguageName ?? prev.languageName,
        }));
      }
      return;
    }

    setAuth((prev) => {
      if (!prev.user) return prev;
      const updated = { ...prev.user, ...patch };
      if (patch.fullName) {
        updated.avatarInitials = makeInitials(patch.fullName);
      }
      return { ...prev, user: updated };
    });
  };

  const updateOrganization = async (patch: Partial<OrganizationProfile>) => {
    const nextOrg = { ...organization, ...patch };
    if (backendOnline || getStoredToken()) {
      const saved = await apiService.saveOrganization(nextOrg);
      setOrganization(saved);
      return;
    }
    setOrganization(nextOrg);
  };

  const updateLanguagePreference = async (languageTag: string, languageName: string) => {
    const prevOrg = organization;
    const prevUser = auth.user;
    setOrganization((prev) => ({ ...prev, languageTag, languageName }));
    setAuth((prev) =>
      prev.user
        ? {
            ...prev,
            user: {
              ...prev.user,
              preferredLanguageTag: languageTag,
              preferredLanguageName: languageName,
            },
          }
        : prev,
    );

    if (backendOnline || getStoredToken()) {
      try {
        const res = await apiService.updatePreferences({ languageTag, languageName });
        setAuth((prev) => ({ ...prev, user: res.user }));
        if (res.organization) {
          setOrganization(res.organization);
        }
      } catch (err) {
        setOrganization(prevOrg);
        setAuth((prev) => ({ ...prev, user: prevUser }));
        handleBackendError(err, 'Language preference');
        throw err;
      }
    }
  };

  const addDataset = async (dataset: DatasetRecord) => {
    const prevDatasets = datasets;
    const prevNotifications = notifications;
    setDatasets((prev) => [dataset, ...prev]);
    setNotifications((prev) => [
      {
        id: `notif-${Date.now().toString(36)}`,
        title: `Dataset Indexed: ${dataset.name}`,
        message: `${dataset.rowCount.toLocaleString()} rows • ${dataset.qualityScore}% quality score • Mapped to ${dataset.mappedDepartments.length} departments.`,
        timestamp: 'Just now',
        read: false,
        type: 'dataset',
        link: '/app/datasets',
      },
      ...prev,
    ]);
    try {
      await apiService.registerDataset(dataset);
    } catch (err) {
      setDatasets(prevDatasets);
      setNotifications(prevNotifications);
      handleBackendError(err, 'Dataset upload sync');
    }
  };

  const updateDataset = async (dataset: DatasetRecord) => {
    const prevDatasets = datasets;
    setDatasets((prev) =>
      prev.map((d) => (d.id === dataset.id ? dataset : d)),
    );
    try {
      await apiService.registerDataset(dataset);
    } catch (err) {
      setDatasets(prevDatasets);
      handleBackendError(err, 'Dataset update sync');
    }
  };

  const deleteDataset = async (id: string) => {
    const prevDatasets = datasets;
    setDatasets((prev) => prev.filter((d) => d.id !== id));
    try {
      await apiService.deleteDataset(id);
    } catch (err) {
      setDatasets(prevDatasets);
      handleBackendError(err, 'Dataset delete');
    }
  };

  const updateDatasetDepartments = async (
    id: string,
    departments: DepartmentId[],
  ) => {
    const prevDatasets = datasets;
    setDatasets((prev) =>
      prev.map((ds) =>
        ds.id === id
          ? {
              ...ds,
              mappedDepartments: departments,
              status: departments.length > 0 ? 'Ready' : 'Needs Mapping',
            }
          : ds,
      ),
    );
    try {
      await apiService.updateDatasetMapping(id, departments);
    } catch (err) {
      setDatasets(prevDatasets);
      handleBackendError(err, 'Dataset mapping');
    }
  };

  const toggleWorkflow = async (id: string) => {
    const target = workflows.find((w) => w.id === id);
    if (!target) return;
    const prevWorkflows = workflows;
    const nextActive = !target.isActive;
    setWorkflows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, isActive: nextActive } : w)),
    );
    try {
      await apiService.toggleWorkflow(id, nextActive);
    } catch (err) {
      setWorkflows(prevWorkflows);
      handleBackendError(err, 'Workflow toggle');
    }
  };

  const runWorkflow = async (id: string): Promise<WorkflowDefinition> => {
    const target = workflows.find((w) => w.id === id);
    if (!target) throw new Error('Workflow not found');

    const prevWorkflows = workflows;
    const hasApprovalNode = target.nodes.some((n) => n.type === 'approval');
    const updated: WorkflowDefinition = {
      ...target,
      lastRunAt: new Date().toISOString(),
      lastRunStatus: hasApprovalNode ? 'Pending Approval' : 'Success',
      nodes: target.nodes.map((node) => ({
        ...node,
        status: node.type === 'approval' ? 'waiting_approval' : 'completed',
      })),
    };

    setWorkflows((prev) => prev.map((w) => (w.id === id ? updated : w)));

    try {
      const synced = await apiService.runWorkflow(id);
      setWorkflows((prev) => prev.map((w) => (w.id === id ? synced : w)));
      return synced;
    } catch (err) {
      setWorkflows(prevWorkflows);
      handleBackendError(err, 'Workflow run');
      throw err;
    }
  };

  const createWorkflow = async (wf: WorkflowDefinition) => {
    const prevWorkflows = workflows;
    setWorkflows((prev) => [wf, ...prev]);
    try {
      await apiService.createWorkflow(wf);
    } catch (err) {
      setWorkflows(prevWorkflows);
      handleBackendError(err, 'Workflow creation');
    }
  };

  const createApproval = async (item: ApprovalItem) => {
    const prevApprovals = approvals;
    const prevNotifications = notifications;
    setApprovals((prev) => [item, ...prev]);
    setNotifications((prev) => [
      {
        id: `notif-${Date.now().toString(36)}`,
        title: `New Approval Requested`,
        message: item.title,
        timestamp: 'Just now',
        read: false,
        type: 'approval',
        link: '/app/approvals',
      },
      ...prev,
    ]);
    try {
      await apiService.createApproval(item);
    } catch (err) {
      setApprovals(prevApprovals);
      setNotifications(prevNotifications);
      handleBackendError(err, 'Approval queue sync');
    }
  };

  const decideApproval = async (
    id: string,
    status: 'approved' | 'rejected',
    note?: string,
  ) => {
    const prevApprovals = approvals;
    const prevNotifications = notifications;
    const decidedAt = new Date().toISOString();
    setApprovals((prev) =>
      prev.map((a) =>
        a.id === id
          ? { ...a, status, decisionNote: note, decidedAt }
          : a,
      ),
    );
    setNotifications((prev) => [
      {
        id: `notif-${Date.now().toString(36)}`,
        title: `Approval ${status === 'approved' ? 'Granted' : 'Rejected'}`,
        message: `Updated governance decision for item ${id}.`,
        timestamp: 'Just now',
        read: false,
        type: 'approval',
        link: '/app/approvals',
      },
      ...prev,
    ]);
    try {
      const updated = await apiService.decideApproval(id, status, note);
      setApprovals((prev) => prev.map((a) => (a.id === id ? updated : a)));
    } catch (err) {
      setApprovals(prevApprovals);
      setNotifications(prevNotifications);
      handleBackendError(err, 'Approval decision');
      throw err;
    }
  };

  const recordExecution = async (result: AgentExecutionResult) => {
    setExecutionHistory((prev) => [result, ...prev].slice(0, 50));
    try {
      await apiService.recordExecution(result);
    } catch (err) {
      handleBackendError(err, 'Execution history sync');
    }

    if (result.requiresApproval) {
      await createApproval({
        id: `apr-${Date.now().toString(36)}`,
        title: `Review ${result.agentName} Execution`,
        description: result.summary,
        departmentId: result.departmentId,
        agentId: result.agentId,
        agentName: result.agentName,
        requestedBy: 'Agent Workspace Execution',
        requestedAt: result.executedAt,
        riskLevel: 'Medium',
        category:
          result.departmentId === 'legal-compliance'
            ? 'Legal'
            : result.departmentId === 'hr'
              ? 'Employment'
              : 'Financial',
        impactSummary:
          result.approvalReason ?? 'Human-in-the-loop verification requested.',
        status: 'pending',
      });
    }
  };

  const recordOrchestration = async (run: OrchestrationRun) => {
    setOrchestrationHistory((prev) => [run, ...prev].slice(0, 25));
    try {
      await apiService.recordOrchestration(run);
    } catch (err) {
      handleBackendError(err, 'Orchestration sync');
    }
  };

  const saveWebsiteProject = async (site: WebStudioProject) => {
    setWebsites((prev) => [site, ...prev.filter((w) => w.id !== site.id)]);
    try {
      await apiService.saveWebsite(site);
    } catch (err) {
      handleBackendError(err, 'WebStudio project save');
    }
  };

  const publishWebsiteProject = async (site: WebStudioProject): Promise<WebStudioProject> => {
    await saveWebsiteProject(site);
    const published = await apiService.publishWebsite(site.id);
    setWebsites((prev) => [published, ...prev.filter((w) => w.id !== published.id)]);
    return published;
  };

  const saveBrandKit = async (brand: BrandKit) => {
    setBrands((prev) => [brand, ...prev.filter((b) => b.id !== brand.id)]);
    try {
      await apiService.saveBrand(brand);
    } catch (err) {
      handleBackendError(err, 'Brand kit save');
    }
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const resetDemoState = async () => {
    try {
      const fresh = await apiService.resetWorkspace();
      applySnapshot(fresh);
    } catch {
      setOrganization(DEMO_ORGANIZATION);
      setDatasets(DEMO_DATASETS);
      setWorkflows(DEMO_WORKFLOWS);
      setApprovals(DEMO_APPROVALS);
      setExecutionHistory([]);
      setOrchestrationHistory([]);
      setWebsites([]);
      setBrands([]);
    }
    setNotifications(DEMO_NOTIFICATIONS);
    setSyncError(null);
  };

  return (
    <GrownexaContext.Provider
      value={{
        user: auth.user,
        isAuthenticated: auth.isAuthenticated,
        organization,
        agentMode,
        backendOnline,
        gatewayHealth,
        refreshGatewayHealth,
        syncError,
        clearSyncError: () => setSyncError(null),
        datasets,
        workflows,
        approvals,
        notifications,
        executionHistory,
        orchestrationHistory,
        websites,
        brands,
        disabledAgentIds,
        setDisabledAgentIds,
        login,
        register,
        enterDemoWorkspace,
        logout,
        updateUserProfile,
        updateOrganization,
        updateLanguagePreference,
        setAgentMode,
        addDataset,
        updateDataset,
        deleteDataset,
        updateDatasetDepartments,
        toggleWorkflow,
        runWorkflow,
        createWorkflow,
        createApproval,
        decideApproval,
        recordExecution,
        recordOrchestration,
        saveWebsiteProject,
        publishWebsiteProject,
        saveBrandKit,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoState,
      }}
    >
      {children}
    </GrownexaContext.Provider>
  );
};
