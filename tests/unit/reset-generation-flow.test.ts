import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Integração do protocolo de gerações: sincronização, trava de reset, reconexão e geração
 * do servidor trabalhando juntas. O reset remoto em si fica em remote-reset-protocol.test.
 */
const values = new Map<string, string>();
const storage = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => {
    values.set(key, String(value));
  },
  removeItem: (key: string) => {
    values.delete(key);
  }
};

beforeEach(() => {
  vi.resetModules();
  values.clear();
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('navigator', {
    onLine: true,
    locks: {
      request: async (_name: string, _options: unknown, callback: (lock: unknown) => unknown) =>
        callback({ name: 'lock' })
    }
  });
  vi.stubGlobal('window', { setTimeout, clearTimeout, SPIDER_REMOTE_RESET_VERIFIED: false });
  vi.stubGlobal('crypto', { randomUUID: () => '00000000-0000-4000-8000-000000000001' });
});

type Row = { ord: number; status: string; updated_at: string };

function fakeServer(userId: string) {
  const server = { generation: 1, rows: new Map<number, Row>(), directWrites: 0, rpcWrites: 0 };
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: userId } }, error: null }) },
    rpc: async (name: string, args: any) => {
      if (name === 'spider_sync_state')
        return {
          data: { protocol: 4, generation: server.generation, count: server.rows.size },
          error: null
        };
      if (name === 'spider_sync_push') {
        if (args.p_generation !== server.generation)
          return { error: { message: 'SPIDER_STALE_GENERATION' } };
        server.rpcWrites++;
        for (const row of args.p_records) server.rows.set(row.ord, row);
        return {
          data: { protocol: 4, generation: server.generation, applied: args.p_records.length },
          error: null
        };
      }
      if (name === 'spider_sync_confirm_empty')
        return args.p_generation === server.generation && server.rows.size === 0
          ? { data: { generation: server.generation, count: 0 }, error: null }
          : { error: { message: 'SPIDER_CLOUD_NOT_EMPTY' } };
      return { error: { message: `RPC inesperada: ${name}` } };
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({
            range: async (start: number, end: number) => ({
              data: [...server.rows.values()].slice(start, end + 1),
              error: null
            })
          })
        })
      }),
      upsert: async () => {
        server.directWrites++;
        return { error: null };
      }
    })
  };
  return { server, client };
}

describe('gerações do servidor após um reset', () => {
  it('bloqueia a geração antiga e só volta a sincronizar com consentimento na nova', async () => {
    const userId = 'account-a';
    const { appState } = await import('../../src/state/app-state');
    const guard = await import('../../src/reset/reset-guard');
    const generations = await import('../../src/sync/server-generation');
    const reconnect = await import('../../src/reset/cloud-reconnect');
    const { progressStore } = await import('../../src/state/progress-store');
    const { createSyncEngine } = await import('../../src/sync/sync-engine');
    appState.currentUser = { id: userId };
    const { server, client } = fakeServer(userId);
    const sync = createSyncEngine({
      client: client as never,
      onStateChange: () => {},
      onLocalChanged: () => {},
      onToast: () => {}
    });
    const reconnectDeps = {
      client: client as never,
      userId,
      invalidate: sync.invalidate,
      waitForInFlight: sync.waitForInFlight,
      afterRestored: async () => {}
    };

    // Geração 1: escrita só pela RPC protegida, nunca por UPSERT direto.
    progressStore.set(1, 'Sim', { updatedAt: 1760000000000 });
    expect((await sync.syncLocalRecords([1])).ok).toBe(true);
    expect(server).toMatchObject({ directWrites: 0, rpcWrites: 1 });
    expect(server.rows.size).toBe(1);
    expect(generations.getKnownGeneration(userId)).toBe(1);

    // Outro dispositivo resetou a nuvem: o push da geração antiga é bloqueado.
    server.generation = 2;
    server.rows.clear();
    await sync.syncLocalRecords([1]);
    expect(server.rows.size).toBe(0);
    expect(guard.isSyncBlocked()).toBe(true);
    expect(guard.cloudDecision()).toBe('pending');

    // Leituras antigas não podem ser republicadas na geração nova.
    await expect(
      reconnect.authorizeEmptyCloud(reconnectDeps, {
        ...reconnect.previewCloud([]),
        protocolGeneration: 2
      })
    ).rejects.toThrow(/anterior ao reset remoto/);

    // Reset local voluntário: aparelho vazio pode começar com a nuvem vazia na geração 2.
    guard.beginLocalReset();
    guard.completeLocalReset();
    progressStore.restoreSnapshot({});
    values.delete(generations.SERVER_GENERATIONS_KEY);
    generations.refreshGenerationAfterLocalReset();
    await reconnect.authorizeEmptyCloud(reconnectDeps, {
      ...reconnect.previewCloud([]),
      protocolGeneration: 2
    });
    expect(guard.mayUseCloud(userId)).toBe(true);
    expect(generations.getKnownGeneration(userId)).toBe(2);

    progressStore.set(1, 'Sim', { updatedAt: 1760000000000 });
    expect((await sync.syncLocalRecords([1])).ok).toBe(true);
    expect(server.rows.size).toBe(1);
  });
});
