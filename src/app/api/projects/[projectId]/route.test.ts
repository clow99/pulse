import { expect, it, vi } from 'vitest';
import { DELETE } from './route';

const tx = vi.hoisted(() => ({
  agentToken: { updateMany: vi.fn() }, project: { delete: vi.fn() },
}));
vi.mock('@/lib/prisma', () => ({ prisma: { $transaction: (fn: (client: typeof tx) => unknown) => fn(tx) } }));
vi.mock('@/lib/auth', () => ({ auth: async () => ({ user: { id: 'owner' } }) }));
vi.mock('@/lib/project-access', () => ({ verifyProjectAccess: async () => true }));

it('retires only project-bound agent permissions before their project reference disappears', async () => {
  const params = Promise.resolve({ projectId: 'project-one' });
  const result = await DELETE(new Request('http://local.test/'), { params });
  expect(result.ok).toBe(true);
  expect(tx.agentToken.updateMany).toHaveBeenCalledWith({
    where: { projectId: 'project-one' }, data: { revokedAt: expect.any(Date), scopes: [] },
  });
  expect(tx.agentToken.updateMany.mock.invocationCallOrder[0]).toBeLessThan(tx.project.delete.mock.invocationCallOrder[0]);
});
