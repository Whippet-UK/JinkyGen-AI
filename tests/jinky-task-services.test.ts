import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { registerJinkyTaskServices } from '../server/services/jinky-task-services.ts';
import { registerCreativeCapability } from '../server/services/jinky-capability-registry.ts';
import { registerJinkyTaskExecutor } from '../server/services/jinky-task-execution.ts';

test('local task API requires a one-use ticket and fails closed when the plan capability is unregistered', async () => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const address = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    (req as any).isLoopback = address === '127.0.0.1' || address === '::1';
    next();
  });
  registerJinkyTaskServices(app, { isLocalRequest: req => Boolean((req as any).isLoopback) });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
  const base = `http://127.0.0.1:${address.port}`;
  try {
    const prepared = await fetch(`${base}/api/jinky/tasks/prepare`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: {
        schemaVersion: 1, summary: 'Generate a reviewed still.',
        nodes: [{ id: 'image-generation', capabilityId: 'image-studio', operation: 'generate', purpose: 'Generate one PNG.', outputFormats: ['png'], inputs: { prompt: 'A lighthouse' } }],
      } }),
    });
    assert.equal(prepared.status, 201);
    const ticket = await prepared.json() as any;
    assert.equal(ticket.preview.plan.nodes[0].inputs.prompt, 'A lighthouse');

    const execution = await fetch(`${base}/api/jinky/tasks/approve`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: ticket.approvalId, approved: true, approvedNodeIds: [] }),
    });
    assert.equal(execution.status, 503);
    const executionPayload = await execution.json() as any;
    assert.equal(executionPayload.code, 'capability-unavailable');

    const replay = await fetch(`${base}/api/jinky/tasks/approve`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: ticket.approvalId, approved: true }),
    });
    assert.equal(replay.status, 404);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});


test('approval stream emits real preflight, node progress and completed task output', async () => {
  const unregisterCapability = registerCreativeCapability({
    id: 'stream-test', purpose: 'SSE integration test', operations: ['run'], outputs: ['result'],
    accepts: ['text'], dependencies: [], execution: 'in-process', resource: 'low',
    resourceDemand: { canRunSequentially: true }, availability: 'implemented',
    permission: 'project-write', notes: 'Test-only capability.',
  });
  const unregisterExecutor = registerJinkyTaskExecutor('stream-test', 'run', async (_node, context) => {
    context.onProgress('Test executor reached its work stage.');
    return { message: 'streamed-result' };
  });
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const address = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    (req as any).isLoopback = address === '127.0.0.1' || address === '::1';
    next();
  });
  registerJinkyTaskServices(app, { isLocalRequest: req => Boolean((req as any).isLoopback) });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
  const base = `http://127.0.0.1:${address.port}`;
  try {
    const prepared = await fetch(`${base}/api/jinky/tasks/prepare`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: {
        schemaVersion: 1, summary: 'Stream one approved test node.',
        nodes: [{ id: 'stream-node', capabilityId: 'stream-test', operation: 'run', purpose: 'Emit test progress.', outputFormats: ['result'] }],
      } }),
    });
    assert.equal(prepared.status, 201);
    const ticket = await prepared.json() as any;

    const response = await fetch(`${base}/api/jinky/tasks/approve/stream`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: ticket.approvalId, approved: true }),
    });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') || '', /text\/event-stream/);
    const events = await response.text();
    assert.match(events, /event: progress/);
    assert.match(events, /Checking capability availability/);
    assert.match(events, /Test executor reached its work stage/);
    assert.match(events, /event: complete/);
    assert.match(events, /streamed-result/);
    const completeBlock = events.split(/\r?\n\r?\n/).find(block => block.startsWith('event: complete'));
    const completeData = completeBlock?.split(/\r?\n/).find(line => line.startsWith('data:'))?.slice(5).trim();
    assert.ok(completeData);
    const completedPayload = JSON.parse(completeData);
    assert.equal(typeof completedPayload.jobId, 'string');

    const historyResponse = await fetch(`${base}/api/jinky/tasks/jobs/${completedPayload.jobId}`);
    assert.equal(historyResponse.status, 200);
    const historyPayload = await historyResponse.json() as any;
    assert.equal(historyPayload.job.status, 'completed');
    assert.ok(historyPayload.job.events.some((event: any) => event.stage === 'preflight'));
    assert.ok(historyPayload.job.events.some((event: any) => event.stage === 'running'));
    assert.doesNotMatch(JSON.stringify(historyPayload.job), /data:image|base64/i);

    const resumeResponse = await fetch(`${base}/api/jinky/tasks/jobs/${completedPayload.jobId}/resume-plan`);
    assert.equal(resumeResponse.status, 200);
    assert.match(resumeResponse.headers.get('cache-control') || '', /no-store/);
    const resumePayload = await resumeResponse.json() as any;
    assert.equal(resumePayload.resumePlan.jobId, completedPayload.jobId);
    assert.equal(resumePayload.resumePlan.jobStatus, 'completed');
    assert.equal(resumePayload.resumePlan.resumable, false);
    assert.equal(resumePayload.resumePlan.autoExecutes, false);
    assert.equal(resumePayload.resumePlan.requiresFreshApproval, true);
    assert.equal(resumePayload.resumePlan.outputsRetained, true);
    assert.deepEqual(resumePayload.resumePlan.skippableVerifiedNodeIds, ['stream-node']);
    assert.deepEqual(resumePayload.resumePlan.nodes.map((node: any) => node.state), ['completed']);

    const compareSelf = await fetch(`${base}/api/jinky/tasks/jobs/${completedPayload.jobId}/compare/${completedPayload.jobId}`);
    assert.equal(compareSelf.status, 200);
    assert.match(compareSelf.headers.get('cache-control') || '', /no-store/);
    const comparePayload = await compareSelf.json() as any;
    assert.equal(comparePayload.comparison.statusChange, 'completed -> completed');
    assert.equal(comparePayload.comparison.sameNodeOrder, true);
    assert.equal(comparePayload.comparison.nodes[0].changed, false);

    const compareMissing = await fetch(`${base}/api/jinky/tasks/jobs/${completedPayload.jobId}/compare/not-a-real-job`);
    assert.equal(compareMissing.status, 404);

    const missingResume = await fetch(`${base}/api/jinky/tasks/jobs/not-a-real-job/resume-plan`);
    assert.equal(missingResume.status, 404);

    const historyList = await fetch(`${base}/api/jinky/tasks/jobs?limit=5`);
    assert.equal(historyList.status, 200);
    const listedJobs = (await historyList.json() as any).jobs;
    assert.ok(listedJobs.some((item: any) => item.id === completedPayload.jobId));
  } finally {
    unregisterExecutor();
    unregisterCapability();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});


test('connected-route catalogue reports exact registered executors instead of capability suggestions', async () => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const address = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    (req as any).isLoopback = address === '127.0.0.1' || address === '::1';
    next();
  });
  registerJinkyTaskServices(app, { isLocalRequest: req => Boolean((req as any).isLoopback) });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/jinky/tasks/catalogue`);
    assert.equal(response.status, 200);
    const catalogue = await response.json() as any;
    assert.equal(typeof catalogue.registeredExecutorCount, 'number');
    assert.ok(catalogue.registeredExecutorCount > 0);
    assert.match(response.headers.get('cache-control') || '', /no-store/);
    const capability = (capabilityId: string) => {
      const found = catalogue.capabilities.find((item: any) => item.id === capabilityId);
      assert.ok(found, `missing capability ${capabilityId}`);
      assert.ok(['available', 'unavailable', 'unknown'].includes(found.health), `invalid health state for ${capabilityId}`);
      return found;
    };
    const operation = (capabilityId: string, operationId: string) => {
      const found = capability(capabilityId).operations.find((item: any) => item.id === operationId);
      assert.ok(found, `missing operation ${capabilityId}:${operationId}`);
      return found.executorRegistered;
    };
    assert.equal(operation('image-studio', 'generate'), true);
    assert.equal(operation('image-studio', 'inpaint'), true);
    assert.equal(operation('music-studio', 'generate-local'), true);
    assert.equal(operation('gif-story', 'animation'), true);
    assert.equal(operation('gif-story-control', 'cancel-export'), true);
    assert.equal(operation('website-builder', 'web-app'), true);
    assert.equal(operation('game-builder', 'game'), true);
    assert.equal(operation('project-workspace-read', 'list'), true);
    assert.equal(operation('project-workspace-read', 'read'), true);
    assert.equal(operation('project-workspace-write', 'create'), true);
    assert.equal(operation('project-workspace-write', 'update'), true);
    assert.ok(['available', 'unavailable'].includes(capability('image-studio').health), 'Image Studio has an authoritative live health probe');
    assert.equal(capability('website-builder').health, 'unknown', 'Website Builder has no health probe and must not be assumed healthy');
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('prepare-resume creates a fresh continuation ticket skipping completed steps and records lineage', async () => {
  let failSecond = true;
  const executed: string[] = [];
  const unregisterCapability = registerCreativeCapability({
    id: 'resume-e2e-test', purpose: 'Resume E2E test', operations: ['step-one', 'step-two'], outputs: ['result'],
    accepts: ['text'], dependencies: [], execution: 'in-process', resource: 'low',
    resourceDemand: { canRunSequentially: true }, availability: 'implemented',
    permission: 'project-write', notes: 'Test-only capability.',
  });
  const unregisterOne = registerJinkyTaskExecutor('resume-e2e-test', 'step-one', async () => {
    executed.push('step-one');
    return { message: 'one-done' };
  });
  const unregisterTwo = registerJinkyTaskExecutor('resume-e2e-test', 'step-two', async () => {
    executed.push('step-two');
    if (failSecond) throw new Error('Simulated transient failure');
    return { message: 'two-done' };
  });
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const address = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    (req as any).isLoopback = address === '127.0.0.1' || address === '::1';
    next();
  });
  registerJinkyTaskServices(app, { isLocalRequest: req => Boolean((req as any).isLoopback) });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
  const base = `http://127.0.0.1:${address.port}`;
  try {
    const prep1 = await fetch(`${base}/api/jinky/tasks/prepare`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plan: {
          schemaVersion: 1,
          summary: 'Resume E2E pipeline',
          nodes: [
            { id: 'first', capabilityId: 'resume-e2e-test', operation: 'step-one', purpose: 'First step.', outputFormats: ['result'] },
            { id: 'second', capabilityId: 'resume-e2e-test', operation: 'step-two', purpose: 'Second step.', dependsOn: ['first'], outputFormats: ['result'] },
          ],
        },
      }),
    });
    assert.equal(prep1.status, 201);
    const ticket1 = await prep1.json() as any;

    const run1 = await fetch(`${base}/api/jinky/tasks/approve`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: ticket1.approvalId, approved: true }),
    });
    assert.equal(run1.status, 502);
    const run1Payload = await run1.json() as any;
    const parentJobId = run1Payload.jobId;
    assert.ok(parentJobId);
    assert.deepEqual(executed, ['step-one', 'step-two']);

    // Wait briefly for async node output persistence from fire-and-forget callback
    await new Promise(resolve => setTimeout(resolve, 40));

    failSecond = false;
    const prepResume = await fetch(`${base}/api/jinky/tasks/jobs/${parentJobId}/prepare-resume`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(prepResume.status, 201);
    const resumeTicket = await prepResume.json() as any;
    assert.equal(resumeTicket.continuation.parentJobId, parentJobId);
    assert.deepEqual(resumeTicket.continuation.skippedNodeIds, ['first']);
    assert.deepEqual(resumeTicket.continuation.rerunNodeIds, ['second']);
    assert.equal(resumeTicket.continuation.requiresFreshApproval, true);
    assert.equal(resumeTicket.continuation.autoExecutes, false);

    const run2 = await fetch(`${base}/api/jinky/tasks/approve`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: resumeTicket.approvalId, approved: true }),
    });
    assert.equal(run2.status, 200);
    const run2Payload = await run2.json() as any;
    assert.deepEqual(executed, ['step-one', 'step-two', 'step-two']);

    const childJobRes = await fetch(`${base}/api/jinky/tasks/jobs/${run2Payload.jobId}`);
    const childJob = (await childJobRes.json() as any).job;
    assert.equal(childJob.parentJobId, parentJobId);
    assert.deepEqual(childJob.skippedNodeIds, ['first']);
    assert.equal(childJob.status, 'completed');
  } finally {
    unregisterTwo();
    unregisterOne();
    unregisterCapability();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});

test('POST /api/jinky/tasks/propose-dag returns dependency-ordered stages enriched with health and executor readiness', async () => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const address = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    (req as any).isLoopback = address === '127.0.0.1' || address === '::1';
    next();
  });
  registerJinkyTaskServices(app, { isLocalRequest: req => Boolean((req as any).isLoopback) });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
  const base = `http://127.0.0.1:${address.port}`;
  try {
    const bad = await fetch(`${base}/api/jinky/tasks/propose-dag`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: '   ' }),
    });
    assert.equal(bad.status, 400);

    const res = await fetch(`${base}/api/jinky/tasks/propose-dag`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Check Image Studio status and then generate an image of a lighthouse' }),
    });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control') || '', /no-store/);
    const payload = await res.json() as any;
    assert.equal(payload.ok, true);
    assert.equal(payload.autoExecutes, false);
    assert.equal(payload.nodeReadiness.length, 2);
    assert.equal(payload.nodeReadiness[0].nodeId, 'image-status');
    assert.equal(payload.nodeReadiness[1].nodeId, 'image-gen');
    assert.deepEqual(payload.nodeReadiness[1].dependsOn, ['image-status']);
    assert.ok(['available', 'unavailable', 'unknown'].includes(payload.nodeReadiness[0].health));
    assert.ok(['available', 'unavailable'].includes(payload.nodeReadiness[1].health));
    assert.equal(payload.nodeReadiness[0].executorRegistered, true);
    assert.equal(payload.nodeReadiness[1].executorRegistered, true);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});




test('DAG planner passes autonomous route hints to the local model and validates its returned plan', async () => {
  const unregisterCapability = registerCreativeCapability({
    id: 'planner-hint-test', purpose: 'Local planner hint integration test', operations: ['run'], outputs: ['result'],
    accepts: ['text'], dependencies: [], execution: 'in-process', resource: 'low',
    resourceDemand: { canRunSequentially: true }, availability: 'implemented',
    permission: 'read', notes: 'Test-only local planner capability.',
  });
  const unregisterExecutor = registerJinkyTaskExecutor('planner-hint-test', 'run', async () => ({ message: 'planned' }));
  let receivedHints: any = null;
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const address = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    (req as any).isLoopback = address === '127.0.0.1' || address === '::1';
    next();
  });
  registerJinkyTaskServices(app, {
    isLocalRequest: req => Boolean((req as any).isLoopback),
    planWithLocalModel: async (_prompt, catalogue, hints) => {
      receivedHints = hints;
      assert.ok(catalogue.some(item => item.id === 'planner-hint-test' && item.operations.includes('run')));
      return JSON.stringify({
        schemaVersion: 1,
        summary: 'Run the requested registered operation.',
        nodes: [{ id: 'run-step', capabilityId: 'planner-hint-test', operation: 'run', purpose: 'Execute the approved test operation.', outputFormats: ['result'], inputs: {} }],
      });
    },
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/jinky/tasks/propose-dag`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Inspect the current workspace.',
        jobMode: 'auto-orchestrate',
        preferredCapabilityId: 'planner-hint-test',
        preferredOperation: 'run',
        projectId: '123e4567-e89b-42d3-a456-426614174000',
        knowledgeContext: 'Retrieved project evidence: onboarding checklist and deployment notes.',
      }),
    });
    assert.equal(response.status, 200);
    const payload = await response.json() as any;
    assert.equal(payload.plannerSource, 'local-model');
    assert.equal(payload.nodeReadiness[0].capabilityId, 'planner-hint-test');
    assert.deepEqual(receivedHints, {
      jobMode: 'auto-orchestrate',
      preferredCapabilityId: 'planner-hint-test',
      preferredOperation: 'run',
      projectId: '123e4567-e89b-42d3-a456-426614174000',
      knowledgeContext: 'Retrieved project evidence: onboarding checklist and deployment notes.',
    });
  } finally {
    unregisterExecutor();
    unregisterCapability();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});


test('approved task returns local-model output review based on recorded node evidence', async () => {
  const unregisterCapability = registerCreativeCapability({
    id: 'review-evidence-test', purpose: 'Output review integration test', operations: ['run'], outputs: ['result'],
    accepts: ['text'], dependencies: [], execution: 'in-process', resource: 'low',
    resourceDemand: { canRunSequentially: true }, availability: 'implemented',
    permission: 'project-write', notes: 'Test-only output review capability.',
  });
  const unregisterExecutor = registerJinkyTaskExecutor('review-evidence-test', 'run', async () => ({ message: 'completed output' }));
  let reviewedNodeIds: string[] = [];
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const address = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    (req as any).isLoopback = address === '127.0.0.1' || address === '::1';
    next();
  });
  registerJinkyTaskServices(app, {
    isLocalRequest: req => Boolean((req as any).isLoopback),
    reviewWithLocalModel: async (plan, outputs) => {
      assert.equal(plan.summary, 'Review this task output.');
      reviewedNodeIds = outputs.map(item => item.nodeId);
      return { status: 'reviewed', summary: 'The planned node has a matching recorded output.', checks: ['Node identity matches the plan.'] };
    },
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
  const base = `http://127.0.0.1:${address.port}`;
  try {
    const prepared = await fetch(`${base}/api/jinky/tasks/prepare`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: {
        schemaVersion: 1,
        summary: 'Review this task output.',
        nodes: [{ id: 'review-node', capabilityId: 'review-evidence-test', operation: 'run', purpose: 'Produce a result for review.', outputFormats: ['result'] }],
      } }),
    });
    assert.equal(prepared.status, 201);
    const ticket = await prepared.json() as any;
    const executed = await fetch(`${base}/api/jinky/tasks/approve`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: ticket.approvalId, approved: true }),
    });
    assert.equal(executed.status, 200);
    const payload = await executed.json() as any;
    assert.deepEqual(reviewedNodeIds, ['review-node']);
    assert.equal(payload.verification.status, 'reviewed');
    assert.equal(payload.verification.summary, 'The planned node has a matching recorded output.');
    assert.deepEqual(payload.verification.checks, ['Node identity matches the plan.']);
  } finally {
    unregisterExecutor();
    unregisterCapability();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});


test('local-model DAG planning is cancelled when the requesting client disconnects', async () => {
  let plannerAborted = false;
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const address = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    (req as any).isLoopback = address === '127.0.0.1' || address === '::1';
    next();
  });
  registerJinkyTaskServices(app, {
    isLocalRequest: req => Boolean((req as any).isLoopback),
    planWithLocalModel: async (_prompt, _catalogue, _hints, signal) => await new Promise<string>((_resolve, reject) => {
      if (!signal) throw new Error('Planner did not receive a cancellation signal.');
      const abort = () => { plannerAborted = true; reject(new DOMException('Aborted', 'AbortError')); };
      if (signal.aborted) abort();
      else signal.addEventListener('abort', abort, { once: true });
    }),
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
  const controller = new AbortController();
  const request = fetch(`http://127.0.0.1:${address.port}/api/jinky/tasks/propose-dag`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: 'Plan a multi-stage creative task.' }),
    signal: controller.signal,
  }).catch(() => undefined);
  try {
    await new Promise(resolve => setTimeout(resolve, 30));
    controller.abort();
    await request;
    await new Promise(resolve => setTimeout(resolve, 30));
    assert.equal(plannerAborted, true);
  } finally {
    controller.abort();
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});


test('managed project workspace writes are exposed as approval-gated registered task operations', async () => {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const address = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    (req as any).isLoopback = address === '127.0.0.1' || address === '::1';
    next();
  });
  registerJinkyTaskServices(app, { isLocalRequest: req => Boolean((req as any).isLoopback) });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/jinky/tasks/prepare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: '123e4567-e89b-42d3-a456-426614174000',
        plan: {
          schemaVersion: 1,
          summary: 'Create a project workspace note.',
          nodes: [{
            id: 'create-note',
            capabilityId: 'project-workspace-write',
            operation: 'create',
            purpose: 'Create the user-requested note in the active managed project.',
            outputFormats: ['workspace-change'],
            inputs: {
              projectId: '123e4567-e89b-42d3-a456-426614174000',
              tool: 'workspace.create',
              input: { path: 'notes/brief.md', content: '# Project brief\n' },
            },
          }],
        },
      }),
    });
    assert.equal(response.status, 201);
    const payload = await response.json() as any;
    assert.deepEqual(payload.preview.approvalsRequired.map((item: any) => item.nodeId), ['create-note']);
    assert.equal(payload.preview.approvalsRequired[0].permission, 'project-write');
    assert.equal(payload.preview.plan.nodes[0].inputs.tool, 'workspace.create');

    const invalidUpdate = await fetch(`http://127.0.0.1:${address.port}/api/jinky/tasks/prepare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: '123e4567-e89b-42d3-a456-426614174000',
        plan: {
          schemaVersion: 1,
          summary: 'Update a workspace file without a current checksum.',
          nodes: [{
            id: 'update-file',
            capabilityId: 'project-workspace-write',
            operation: 'update',
            purpose: 'Update a file.',
            outputFormats: ['workspace-change'],
            inputs: {
              projectId: '123e4567-e89b-42d3-a456-426614174000',
              tool: 'workspace.update',
              input: { path: 'notes/brief.md', content: '# Changed' },
            },
          }],
        },
      }),
    });
    assert.equal(invalidUpdate.status, 400);
    const invalidPayload = await invalidUpdate.json() as any;
    assert.match(invalidPayload.errors.join(' '), /SHA-256/);

    const crossProject = await fetch(`http://127.0.0.1:${address.port}/api/jinky/tasks/prepare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectId: '123e4567-e89b-42d3-a456-426614174000',
        plan: {
          schemaVersion: 1,
          summary: 'Attempt to target a different project.',
          nodes: [{
            id: 'list-other-project',
            capabilityId: 'project-workspace-read',
            operation: 'list',
            purpose: 'List the workspace.',
            outputFormats: ['workspace-index'],
            inputs: {
              projectId: '123e4567-e89b-42d3-a456-426614174001',
              tool: 'workspace.list',
              input: {},
            },
          }],
        },
      }),
    });
    assert.equal(crossProject.status, 400);
    const crossProjectPayload = await crossProject.json() as any;
    assert.match(crossProjectPayload.errors.join(' '), /different project/);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});


test('local task DAG resolves declared dependency outputs for approved MCP calls', async () => {
  const tools = [
    {
      serverId: 'docs-server',
      serverName: 'Local Docs',
      endpoint: 'http://127.0.0.1:8787/mcp',
      toolName: 'resolve_term',
      description: 'Resolve a short phrase into the canonical document search query.',
      inputSchemaSummary: '{term: string}',
      outputSchemaSummary: '{query: string}',
    },
    {
      serverId: 'docs-server',
      serverName: 'Local Docs',
      endpoint: 'http://127.0.0.1:8787/mcp',
      toolName: 'search_docs',
      description: 'Search the local document collection.',
      inputSchemaSummary: '{query: string}',
      outputSchemaSummary: '{matches: string[]}',
    },
  ];
  let calls = 0;
  let plannedCapabilityId = '';
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const address = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    (req as any).isLoopback = address === '127.0.0.1' || address === '::1';
    next();
  });
  registerJinkyTaskServices(app, {
    isLocalRequest: req => Boolean((req as any).isLoopback),
    listMcpTaskTools: () => tools,
    executeMcpTool: async (serverId, toolName, args, approved, _storageDir, _signal, expectedEndpoint) => {
      assert.equal(serverId, 'docs-server');
      assert.equal(expectedEndpoint, 'http://127.0.0.1:8787/mcp');
      assert.equal(approved, true);
      calls += 1;
      if (toolName === 'resolve_term') {
        assert.deepEqual(args, { term: 'onboarding' });
        return { serverId, tool: toolName, result: { query: 'onboarding guide' } };
      }
      assert.equal(toolName, 'search_docs');
      assert.deepEqual(args, { query: 'onboarding guide' });
      return { serverId, tool: toolName, result: { matches: ['onboarding.md'] } };
    },
    planWithLocalModel: async (_prompt, catalogue) => {
      const resolveCapability = catalogue.find(item => item.id.startsWith('mcp-tool-') && item.notes.includes('resolve_term'));
      const searchCapability = catalogue.find(item => item.id.startsWith('mcp-tool-') && item.notes.includes('search_docs'));
      assert.ok(resolveCapability && searchCapability, 'the local planner receives both allowlisted MCP capabilities');
      assert.match(resolveCapability.notes, /output schema=\{query: string\}/);
      assert.match(searchCapability.notes, /output schema=\{matches: string\[\]\}/);
      plannedCapabilityId = searchCapability.id;
      return JSON.stringify({
        schemaVersion: 1,
        summary: 'Resolve the document query, then search the local documentation.',
        nodes: [
          {
            id: 'resolve-term',
            capabilityId: resolveCapability.id,
            operation: 'call',
            purpose: 'Resolve the user's search phrase.',
            dependsOn: [],
            outputFormats: ['mcp-result'],
            inputs: { term: 'onboarding' },
          },
          {
            id: 'search-onboarding',
            capabilityId: searchCapability.id,
            operation: 'call',
            purpose: 'Search the local docs using the resolved query.',
            dependsOn: ['resolve-term'],
            outputFormats: ['mcp-result'],
            inputs: { query: { jinkyRef: { nodeId: 'resolve-term', path: 'result.query' } } },
          },
        ],
      });
    },
    reviewWithLocalModel: async () => ({
      status: 'reviewed',
      summary: 'The allowlisted document search returned a result.',
      checks: ['The MCP call returned a structured result.'],
    }),
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('MCP task integration server did not bind.');
  const base = `http://127.0.0.1:${address.port}`;
  try {
    const proposed = await fetch(base + '/api/jinky/tasks/propose-dag', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Resolve the onboarding phrase and search the local documents.', jobMode: 'auto-orchestrate' }),
    });
    assert.equal(proposed.status, 200);
    const proposal = await proposed.json() as any;
    assert.equal(proposal.plannerSource, 'local-model');
    assert.equal(proposal.preview.plan.nodes[1].capabilityId, plannedCapabilityId);
    assert.equal(proposal.preview.plan.nodes[1].inputs.query.jinkyRef.nodeId, 'resolve-term');
    assert.equal(proposal.nodeReadiness.every((node: any) => node.permission === 'external-write'), true);
    assert.equal(calls, 0);

    const undeclaredDependencyPlan = JSON.parse(JSON.stringify(proposal.preview.plan));
    undeclaredDependencyPlan.nodes[1].dependsOn = [];
    const rejectedReference = await fetch(base + '/api/jinky/tasks/prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: undeclaredDependencyPlan }),
    });
    assert.equal(rejectedReference.status, 400);
    const rejectedReferencePayload = await rejectedReference.json() as any;
    assert.match(rejectedReferencePayload.errors.join(' '), /declared direct dependencies/);
    assert.equal(calls, 0);

    const preparedResponse = await fetch(base + '/api/jinky/tasks/prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: proposal.preview.plan }),
    });
    assert.equal(preparedResponse.status, 201);
    const prepared = await preparedResponse.json() as any;
    assert.ok(prepared.preview.approvalsRequired.some((item: any) => item.permission === 'external-write'));
    assert.equal(calls, 0);

    const execution = await fetch(base + '/api/jinky/tasks/approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: prepared.approvalId, approved: true }),
    });
    assert.equal(execution.status, 200);
    const result = await execution.json() as any;
    assert.equal(result.ok, true);
    assert.equal(calls, 2);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});


test('productivity phrasing exposes matching calendar MCP tools to the local planner', async () => {
  const calendarTools = [{
    serverId: 'calendar-server',
    serverName: 'Google Calendar',
    endpoint: 'http://127.0.0.1:8787/mcp',
    toolName: 'create_event',
    description: 'Create a new calendar event and invite participants.',
    inputSchemaSummary: '{summary: string, start: string}',
    outputSchemaSummary: '{eventId: string, url: string}',
  }];
  const executeMcpTool = async () => { throw new Error('The proposal must not execute the MCP tool.'); };
  let selectedCapabilityId = '';
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const address = (req.socket.remoteAddress ?? '').replace(/^::ffff:/, '');
    (req as any).isLoopback = address === '127.0.0.1' || address === '::1';
    next();
  });
  registerJinkyTaskServices(app, {
    isLocalRequest: req => Boolean((req as any).isLoopback),
    listMcpTaskTools: () => calendarTools,
    executeMcpTool,
    planWithLocalModel: async (_prompt, catalogue) => {
      const calendarCapability = catalogue.find(item => item.id.startsWith('mcp-tool-') && item.notes.includes('create_event'));
      assert.ok(calendarCapability, 'meeting/schedule language must expose the calendar event capability');
      selectedCapabilityId = calendarCapability.id;
      return JSON.stringify({
        schemaVersion: 1,
        summary: 'Create the requested calendar meeting.',
        nodes: [{
          id: 'create-meeting',
          capabilityId: calendarCapability.id,
          operation: 'call',
          purpose: 'Create the project review meeting.',
          dependsOn: [],
          outputFormats: ['mcp-result'],
          inputs: { summary: 'Project review', start: '2027-01-08T10:00:00Z' },
        }],
      });
    },
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Calendar planner test server did not bind.');
  try {
    const response = await fetch(`http://127.0.0.1:${address.port}/api/jinky/tasks/propose-dag`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Schedule a meeting with the team for Friday.', jobMode: 'auto-orchestrate' }),
    });
    assert.equal(response.status, 200);
    const proposal = await response.json() as any;
    assert.equal(proposal.plannerSource, 'local-model');
    assert.equal(proposal.preview.plan.nodes[0].capabilityId, selectedCapabilityId);
    assert.equal(proposal.preview.plan.nodes[0].operation, 'call');
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    const cleanupApp = express();
    registerJinkyTaskServices(cleanupApp, {
      isLocalRequest: () => true,
      listMcpTaskTools: () => [],
      executeMcpTool,
    });
  }
});
