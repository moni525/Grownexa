import type { IAgentProvider } from './AgentProviderInterface';
import { MockAgentAdapter } from './MockAgentAdapter';
import { RemoteHttpAgentAdapter } from './RemoteHttpAgentAdapter';

export type AgentProviderMode = 'mock' | 'remote';

const mockProvider = new MockAgentAdapter();
const remoteProvider = new RemoteHttpAgentAdapter();

export function getAgentProvider(mode: AgentProviderMode): IAgentProvider {
  return mode === 'remote' ? remoteProvider : mockProvider;
}
