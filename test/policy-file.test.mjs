import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

import { parse as parseShell } from 'shell-quote';

import { withOpenCode } from './open-code-client.mjs';

const shield = { darwin: 'seatbelt', linux: 'container' }[process.platform];

async function waitFor(probe) {
  const signal = AbortSignal.timeout(10_000);
  while (!(await probe(signal))) await delay(50, undefined, { signal });
}

test(
  'OpenCode passes a merged policy file to Landstrip and removes it after exit',
  { skip: !shield && 'Requires the Unix OpenCode harness and a native shield' },
  async (t) => {
    const sandbox = {
      filesystem: {
        allowRead: ['docs'],
        allowWrite: ['dist'],
        denyWriteAlways: ['archive', 'incoming'],
      },
      network: {
        allowNetwork: false,
        allowedDomains: ['example.org'],
        deniedDomains: ['blocked.example.org'],
      },
      linux: { limits: { timeoutMs: 30_000, graceMs: 1000 } },
      apple: {
        limits: { timeoutMs: 30_000, graceMs: 1000 },
        allowPty: true,
        allowMachLookup: ['com.example.project'],
      },
      windows: {
        limits: { memory: '2G', cpu: 0.5, pids: 64, timeoutMs: 30_000 },
        allowLoopback: true,
      },
    };
    await withOpenCode(t, { sandbox }, async ({ client, location, cwd }) => {
      const configDir = join(dirname(cwd), 'config', 'opencode');
      await mkdir(configDir, { recursive: true });
      await writeFile(
        join(configDir, 'sandbox.json'),
        JSON.stringify({
          filesystem: { denyWriteAlways: ['history', 'archive'] },
          linux: { limits: { timeoutMs: 60_000, graceMs: 500 } },
          network: { allowNetwork: true, allowLocalBinding: true },
          apple: {
            limits: { timeoutMs: 60_000, graceMs: 500 },
            allowPty: false,
            allowTrustd: true,
            allowMachLookup: ['com.example.user'],
          },
          windows: { appContainerMode: 'standard', allowLoopback: false },
        }),
      );

      const marker = join(cwd, 'policy-inspected');
      const { data: job } = await client.shell.create(
        {
          location,
          cwd,
          command: 'until [ -f policy-inspected ]; do sleep 0.05; done; printf done',
          timeout: 10_000,
        },
        { signal: AbortSignal.timeout(15_000) },
      );
      const ref = { location, id: job.id };
      let path;
      try {
        const args = parseShell(job.command);
        const run = args.indexOf('run');
        assert.ok(run > 0, job.command);
        const binary = args[run - 1];
        assert.equal(basename(binary), 'landstrip');
        assert.equal(args[args.indexOf('--policy-root') + 1], cwd);
        const policyArg = args.indexOf('-p');
        assert.ok(policyArg > run, job.command);
        path = args[policyArg + 1];
        assert.equal(dirname(dirname(path)), join(dirname(cwd), 'tmp'));
        assert.equal(basename(path), 'policy.json');

        const text = await readFile(path, 'utf8');
        assert.ok(text.endsWith('\n'));
        const policy = JSON.parse(text);
        const { filesystem, network, apple, windows } = policy;
        assert.ok(!('limits' in policy));
        const host = process.platform === 'darwin' ? apple : policy.linux;
        assert.deepEqual(host.limits, { timeoutMs: 10_000, graceMs: 500 });
        assert.deepEqual(filesystem.denyWriteAlways, ['history', 'archive', 'incoming']);
        assert.ok(filesystem.allowRead.includes('docs'));
        assert.ok(filesystem.allowWrite.includes('dist'));
        assert.equal(network.allowNetwork, false);
        assert.equal(network.allowLocalBinding, true);
        assert.equal(network.allowAllUnixSockets, false);
        assert.ok(!('allowedDomains' in network));
        assert.ok(!('deniedDomains' in network));
        assert.ok(
          Number.isInteger(network.httpProxyPort) &&
            network.httpProxyPort > 0 &&
            network.httpProxyPort <= 65535,
          'Expected an assigned HTTP proxy port',
        );
        assert.equal(apple.allowPty, true);
        assert.equal(apple.allowTrustd, true);
        assert.equal(apple.allowAppleEvents, false);
        assert.deepEqual(apple.allowMachLookup, ['com.example.user', 'com.example.project']);
        assert.equal(windows.appContainerMode, 'standard');
        assert.equal(windows.allowLoopback, true);

        execFileSync(binary, ['check', '--shield', shield, '--policy-root', cwd, '-p', path], {
          cwd,
          timeout: 5_000,
        });
      } finally {
        await writeFile(marker, '');
      }

      await waitFor(async (signal) => {
        const { data } = await client.shell.get(ref, { signal });
        if (data.status === 'running') return false;
        assert.equal(data.status, 'exited');
        assert.equal(data.exit, 0);
        return true;
      });
      const { data } = await client.shell.output(ref, { signal: AbortSignal.timeout(5_000) });
      assert.equal(data.output, 'done');
      const directory = dirname(path);
      await waitFor(async () => !(await readdir(dirname(directory))).includes(basename(directory)));
    });
  },
);
