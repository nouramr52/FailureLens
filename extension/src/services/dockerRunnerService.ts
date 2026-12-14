import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import { exec, spawn } from 'child_process';
import { createHash } from 'crypto';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface TestPackage {
  dir: string;
  hasTestScript: boolean;
  includes: string[];
}

function isDiscoveredTestFile(name: string): { runner: 'pytest' | 'npm' } | null {
  const lower = name.toLowerCase();
  if ((lower.startsWith('test_') && lower.endsWith('.py')) || lower.endsWith('_test.py')) {
    return { runner: 'pytest' };
  }
  if (/\.(test|spec)\.(ts|tsx|js|jsx)$/.test(lower)) {
    return { runner: 'npm' };
  }
  return null;
}

function discoverWorkspaceTests(workspace: string): { file: string; runner: 'pytest' | 'npm' }[] {
  const skip = new Set([
    '.git', 'node_modules', 'out', 'dist', '__pycache__', '.vscode',
    '.failurelens', 'graphify-out', 'build', '.venv', 'venv', 'env',
    'coverage', '.pytest_cache', '.next', 'target'
  ]);
  const tests: { file: string; runner: 'pytest' | 'npm' }[] = [];
  const walk = (dir: string) => {
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith('.') || skip.has(entry.name)) {
        continue;
      }
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      const kind = isDiscoveredTestFile(entry.name);
      if (!kind) {
        continue;
      }
      tests.push({
        file: path.relative(workspace, full).replace(/\\/g, '/'),
        runner: kind.runner
      });
    }
  };
  walk(workspace);
  return tests;
}

function listTestPackages(workspace: string): TestPackage[] {
  const packages: TestPackage[] = [];
  const skip = new Set(['node_modules', '.git', 'dist', 'out', 'coverage', '.failurelens']);
  const walk = (dir: string) => {
    let entries: fs.Dirent[] = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    const pkgPath = path.join(dir, 'package.json');
    if (fs.existsSync(pkgPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { scripts?: { test?: string } };
        packages.push({
          dir,
          hasTestScript: typeof pkg.scripts?.test === 'string' && pkg.scripts.test.trim().length > 0,
          includes: readVitestIncludes(dir)
        });
      } catch {
        // Unreadable package.json is not a test package.
      }
    }
    for (const entry of entries) {
      if (!entry.isDirectory() || skip.has(entry.name) || entry.name.startsWith('.')) {
        continue;
      }
      walk(path.join(dir, entry.name));
    }
  };
  walk(workspace);
  return packages;
}

function readVitestIncludes(packageDir: string): string[] {
  const candidates = ['vitest.config.js', 'vitest.config.ts', 'vitest.config.mjs', 'vite.config.js', 'vite.config.ts'];
  for (const name of candidates) {
    const configPath = path.join(packageDir, name);
    if (!fs.existsSync(configPath)) {
      continue;
    }
    const text = fs.readFileSync(configPath, 'utf8');
    const match = text.match(/include\s*:\s*\[([\s\S]*?)\]/);
    if (!match) {
      continue;
    }
    return [...match[1].matchAll(/['"]([^'"]+)['"]/g)].map((item) => item[1]);
  }
  return [];
}

function globMatch(pattern: string, relPath: string): boolean {
  const source = pattern
    .replace(/\\/g, '/')
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '::DS::')
    .replace(/\*/g, '[^/]*')
    .replace(/::DS::/g, '.*');
  return new RegExp(`^${source}$`).test(relPath.replace(/\\/g, '/'));
}

function stripAnsi(line: string): string {
  return line
    .replace(/\u001b\[[0-9;]*m/g, '')
    .replace(/\u001b\][^\u0007]*(?:\u0007|\u001b\\)/g, '')
    .trim();
}

function shortenStatus(line: string, max = 84): string {
  const one = line.replace(/\s+/g, ' ').trim();
  if (one.length <= max) {
    return one;
  }
  return `${one.slice(0, max - 1)}…`;
}

function isNoiseLine(line: string): boolean {
  return line.length === 0 || /^[=\-_*·.\s]+$/.test(line);
}

function collectedCount(line: string): number | null {
  const match = line.match(/\bcollected\s+(\d+)\s+items?\b/i);
  return match ? Number(match[1]) : null;
}

function isTestResultLine(line: string): boolean {
  return (
    /\s(PASSED|FAILED|ERROR|SKIPPED|XFAIL|XPASS)\b/.test(line) ||
    /^[✓✔✕×✖]\s+\S/.test(line) ||
    /^(PASS|FAIL)\s+\S/.test(line)
  );
}

function mentionsFile(line: string, file: string): boolean {
  const text = line.replace(/\\/g, '/');
  const norm = file.replace(/\\/g, '/');
  if (text.includes(norm)) {
    return true;
  }
  const base = norm.split('/').pop();
  return Boolean(base && text.includes(base));
}

function commandLabel(kind: string, files: string[]): string {
  const names = files.map((file) => file.replace(/\\/g, '/').split('/').pop() || file);
  if (names.length <= 2) {
    return `${kind} · ${names.join(', ')}`;
  }
  return `${kind} · ${names[0]} +${names.length - 1} more`;
}

function packageForTest(workspace: string, file: string, packages: TestPackage[]): TestPackage | null {
  const absolute = path.resolve(workspace, file);
  const ancestors = packages
    .filter((pkg) => absolute === pkg.dir || absolute.startsWith(pkg.dir + path.sep))
    .filter((pkg) => pkg.hasTestScript)
    .sort((a, b) => b.dir.length - a.dir.length);
  if (ancestors.length > 0) {
    return ancestors[0];
  }
  for (const pkg of packages) {
    if (!pkg.hasTestScript) {
      continue;
    }
    const rel = path.relative(pkg.dir, absolute).replace(/\\/g, '/');
    if (pkg.includes.some((pattern) => globMatch(pattern, rel))) {
      return pkg;
    }
  }
  return null;
}

export interface DockerExecutionResult {
  success: boolean;
  exitCode: number;
  output: string;
  durationMs: number;
  runnerMissing?: boolean;
  /** True when no test executed at all (no workspace, no tests, no runner). Never save it as evidence. */
  notRun?: boolean;
  cancelled?: boolean;
  files?: string[];
  /** Where the tests actually ran. 'host' means not isolated. */
  environment?: 'container' | 'host';
}

export interface RunContext {
  hypothesisId?: string;
  kind?: string;
}

/** Installs a package's node_modules into its volume; cwd is the package dir inside node-runner. */
const NODE_INSTALL_SCRIPT =
  'if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund --no-package-lock; fi';

const USER_COMPOSE_FILES = ['compose.yaml', 'compose.yml', 'docker-compose.yaml', 'docker-compose.yml'];

function sha1(text: string | Buffer): string {
  return createHash('sha1').update(text).digest('hex');
}

function posixTarget(workspace: string, dir: string): string {
  const rel = path.relative(workspace, dir).replace(/\\/g, '/');
  return rel ? `/workspace/${rel}` : '/workspace';
}

// Image and volume names include the repo path, so two repos never share installed dependencies.
function pythonImage(workspace: string): string {
  return `failurelens-runner-${sha1(workspace.toLowerCase()).slice(0, 10)}:latest`;
}

function nodeModulesVolume(workspace: string, dir: string): string {
  const rel = path.relative(workspace, dir).replace(/\\/g, '/') || '.';
  return `failurelens_nm_${sha1(`${workspace.toLowerCase()}|${rel}`).slice(0, 12)}`;
}

function readOptional(file: string): string {
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
}

/** 'none': the repo has no tests we can run; 'unavailable': Docker is not running. */
export type DepsStatus = 'ready' | 'stale' | 'missing' | 'installing' | 'none' | 'unavailable';

export interface DepsReport {
  status: DepsStatus;
  items: { name: string; status: 'ready' | 'stale' | 'missing' }[];
}

interface DepsPlan {
  python: boolean;
  nodePackages: string[];
}

/**
 * Writes the FailureLens runner stack under .failurelens/. JSON is valid YAML, and absolute
 * paths keep it correct when layered after the repo's own compose file (whose dir becomes the project dir).
 */
export function writeComposeStack(
  workspace: string,
  ctx: RunContext = {},
  nodePackages: string[] = [],
  nodeImage = 'node:lts'
): { files: string[]; userCompose: string | null } {
  const root = workspace.replace(/\\/g, '/');
  const runnerDir = path.join(workspace, '.failurelens', 'runner');
  fs.mkdirSync(runnerDir, { recursive: true });
  const req = path.join(workspace, 'requirements.txt');
  fs.writeFileSync(path.join(runnerDir, 'requirements.txt'), fs.existsSync(req) ? fs.readFileSync(req) : '');
  fs.writeFileSync(
    path.join(runnerDir, 'Dockerfile'),
    'FROM python:3.12-slim\nCOPY requirements.txt /tmp/requirements.txt\n' +
      'RUN pip install --no-cache-dir pytest -r /tmp/requirements.txt\nWORKDIR /workspace\n'
  );

  const userName = USER_COMPOSE_FILES.find((name) => fs.existsSync(path.join(workspace, name)));
  const userCompose = userName ? path.join(workspace, userName) : null;
  const runner: Record<string, unknown> = {
    build: { context: runnerDir.replace(/\\/g, '/') },
    image: pythonImage(workspace),
    profiles: ['failurelens'],
    working_dir: '/workspace',
    environment: { PYTHONPATH: '/workspace', PYTHONDONTWRITEBYTECODE: '1', PYTHONUNBUFFERED: '1' },
    volumes: [{ type: 'bind', source: root, target: '/workspace', read_only: true }]
  };
  if (!userCompose) {
    // No dependency services to reach, so cut the network entirely.
    runner.network_mode = 'none';
  }
  if (ctx.kind === 'RESOURCE_CONTENTION') {
    // The one hypothesis we can really stress locally: starve the process of CPU and memory.
    runner.cpus = 0.5;
    runner.mem_limit = '256m';
  }
  // Node tests get Linux node_modules in a named volume per package (Windows host modules won't load).
  // Unlike the Python runner it keeps the network: npm ci must reach the registry.
  const volumes: Record<string, object> = {};
  const nodeMounts: object[] = [{ type: 'bind', source: root, target: '/workspace', read_only: true }];
  for (const dir of nodePackages) {
    const name = nodeModulesVolume(workspace, dir);
    volumes[name] = { name };
    // Docker cannot create a mountpoint inside the read-only repo mount, so it must already exist.
    fs.mkdirSync(path.join(dir, 'node_modules'), { recursive: true });
    nodeMounts.push({ type: 'volume', source: name, target: posixTarget(workspace, dir) + '/node_modules' });
  }
  const nodeRunner: Record<string, unknown> = {
    image: nodeImage,
    profiles: ['failurelens'],
    working_dir: '/workspace',
    // The mounted repo belongs to another uid; let git-based test flags (jest --changedSince) read it.
    environment: { CI: 'true', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'safe.directory', GIT_CONFIG_VALUE_0: '*' },
    volumes: nodeMounts
  };
  if (ctx.kind === 'RESOURCE_CONTENTION') {
    nodeRunner.cpus = 0.5;
    nodeRunner.mem_limit = '512m';
  }
  const ours = path.join(workspace, '.failurelens', 'compose.failurelens.yml');
  fs.writeFileSync(ours, JSON.stringify({ services: { runner, 'node-runner': nodeRunner }, volumes }, null, 2));
  return { files: userCompose ? [userCompose, ours] : [ours], userCompose };
}

export interface TestRunProgress {
  message: string;
  increment?: number;
}

export class DockerRunnerService {
  private outputChannel: vscode.OutputChannel;
  private isDockerAvailable: boolean = false;
  private depsReport: DepsReport = { status: 'none', items: [] };
  private nodeImageName: string | null = null;
  private depsQueue: Promise<void> = Promise.resolve();
  private onDepsChangedEmitter = new vscode.EventEmitter<DepsReport>();
  public readonly onDepsChanged = this.onDepsChangedEmitter.event;
  private onStatusChangedEmitter = new vscode.EventEmitter<boolean>();
  public readonly onStatusChanged = this.onStatusChangedEmitter.event;

  constructor() {
    this.outputChannel = vscode.window.createOutputChannel('FailureLens: Docker Runner');
    this.checkDockerAvailability();
  }

  public async checkDockerAvailability(): Promise<boolean> {
    try {
      await execAsync('docker info');
      await execAsync('docker compose version');
      this.isDockerAvailable = true;
    } catch {
      this.isDockerAvailable = false;
    }
    this.onStatusChangedEmitter.fire(this.isDockerAvailable);
    return this.isDockerAvailable;
  }

  public isAvailable(): boolean {
    return this.isDockerAvailable;
  }

  public showLogs(): void {
    this.outputChannel.show(true);
  }

  private streamCommand(
    command: string,
    cwd: string,
    onLine: (line: string) => void,
    token?: vscode.CancellationToken,
    args?: string[]
  ): Promise<{ code: number | null; output: string; cancelled: boolean }> {
    return new Promise((resolve, reject) => {
      if (token?.isCancellationRequested) {
        resolve({ code: null, output: '', cancelled: true });
        return;
      }

      // With args we skip the shell, so paths with spaces need no quoting.
      const child = spawn(command, args ?? [], {
        cwd,
        shell: !args,
        windowsHide: true,
        env: {
          ...process.env,
          PYTHONUNBUFFERED: '1',
          FORCE_COLOR: '0'
        }
      });

      let output = '';
      let buffer = '';
      let cancelled = false;
      let settled = false;
      let subscription: vscode.Disposable | undefined;

      const flushBuffer = () => {
        if (!buffer) {
          return;
        }
        const leftover = buffer;
        buffer = '';
        output += leftover.endsWith('\n') ? leftover : `${leftover}\n`;
        onLine(leftover);
      };

      const finish = (code: number | null) => {
        if (settled) {
          return;
        }
        settled = true;
        subscription?.dispose();
        flushBuffer();
        resolve({ code, output, cancelled });
      };

      const push = (chunk: Buffer | string) => {
        buffer += chunk.toString();
        const parts = buffer.split(/\r\n|\n|\r/);
        buffer = parts.pop() ?? '';
        for (const part of parts) {
          output += `${part}\n`;
          onLine(part);
        }
      };

      child.stdout?.on('data', push);
      child.stderr?.on('data', push);

      const cancel = () => {
        if (cancelled || settled) {
          return;
        }
        cancelled = true;
        onLine('Run cancelled.');
        if (child.pid && process.platform === 'win32') {
          spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], { windowsHide: true });
        }
        child.kill();
      };

      subscription = token?.onCancellationRequested(cancel);
      child.on('error', (err) => {
        if (settled) {
          return;
        }
        settled = true;
        subscription?.dispose();
        if (cancelled) {
          resolve({ code: null, output, cancelled: true });
          return;
        }
        reject(err);
      });
      child.on('close', (code) => finish(code));
    });
  }

  /** Installs missing or outdated test dependencies and starts repo dependency services. */
  private async prepareContainer(
    workspace: string,
    ctx: RunContext,
    onLine: (line: string) => void,
    needPython: boolean,
    nodePackages: string[]
  ): Promise<string[] | null> {
    if (!(await this.checkDockerAvailability())) {
      return null;
    }
    const stack = writeComposeStack(workspace, ctx, nodePackages, await this.nodeImage());
    const fileArgs = stack.files.flatMap((file) => ['-f', file]);
    try {
      const failure = await this.ensureDeps(workspace, fileArgs, { python: needPython, nodePackages }, onLine);
      await this.refreshDeps();
      if (failure) {
        throw new Error(failure);
      }
      if (stack.userCompose) {
        onLine(`Starting dependency services from ${path.basename(stack.userCompose)} (left running)…`);
        const up = await this.streamCommand('docker', workspace, onLine, undefined, ['compose', ...fileArgs, 'up', '-d']);
        if (up.code !== 0) {
          throw new Error('dependency services failed to start');
        }
      }
    } catch (err) {
      onLine(`Container unavailable (${err instanceof Error ? err.message : err}); falling back to host run.`);
      return null;
    }
    return fileArgs;
  }

  public async runSelectedTests(
    tests: { file: string; runner: 'pytest' | 'npm' }[],
    onProgress?: (update: TestRunProgress) => void,
    token?: vscode.CancellationToken,
    ctx: RunContext = {}
  ): Promise<DockerExecutionResult> {
    this.outputChannel.show(true);
    const timestamp = new Date().toLocaleTimeString();
    const workspace = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const startTime = Date.now();
    let environment: 'container' | 'host' = 'host';
    const stopped = (output: string, exitCode = 1, extra: Partial<DockerExecutionResult> = {}): DockerExecutionResult => ({
      success: false,
      exitCode,
      output,
      durationMs: Date.now() - startTime,
      environment,
      ...extra
    });

    if (!workspace) {
      return stopped('No workspace is open.', 1, { notRun: true });
    }
    if (tests.length === 0) {
      return stopped('No covering test found.', 1, { notRun: true });
    }

    const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
    const packages = listTestPackages(workspace);
    const pytestFiles = tests.filter((test) => test.runner === 'pytest').map((test) => test.file);
    const npmByPackage = new Map<string, string[]>();
    const unassigned: string[] = [];
    for (const test of tests) {
      if (test.runner !== 'npm') {
        continue;
      }
      const owner = packageForTest(workspace, test.file, packages);
      if (!owner) {
        unassigned.push(test.file);
        continue;
      }
      const rel = path.relative(owner.dir, path.resolve(workspace, test.file)).replace(/\\/g, '/');
      const list = npmByPackage.get(owner.dir) || [];
      list.push(rel);
      npmByPackage.set(owner.dir, list);
    }

    const commands: { command: string; args?: string[]; cwd: string; label: string; files: string[]; container?: string }[] = [];
    const fileArgs =
      pytestFiles.length > 0 || npmByPackage.size > 0
        ? await this.prepareContainer(workspace, ctx, (line) => this.outputChannel.appendLine(line), pytestFiles.length > 0, [
            ...npmByPackage.keys()
          ])
        : null;
    if (pytestFiles.length > 0) {
      if (fileArgs) {
        const name = `failurelens-run-${Date.now()}`;
        commands.push({
          command: 'docker',
          args: [
            'compose', ...fileArgs, 'run', '--rm', '--name', name,
            '-e', `FAILURELENS_HYPOTHESIS_ID=${ctx.hypothesisId ?? ''}`,
            '-e', `FAILURELENS_HYPOTHESIS_KIND=${ctx.kind ?? ''}`,
            'runner', 'python', '-u', '-m', 'pytest', '-v', '--tb=short', '-p', 'no:cacheprovider',
            ...pytestFiles
          ],
          cwd: workspace,
          label: commandLabel('pytest [container]', pytestFiles),
          files: pytestFiles,
          container: name
        });
      } else {
        const quoted = pytestFiles.map((file) => `"${file}"`).join(' ');
        commands.push({
          command: `"${pythonCmd}" -u -m pytest -v --tb=short ${quoted}`,
          cwd: workspace,
          label: commandLabel('pytest [host]', pytestFiles),
          files: pytestFiles
        });
      }
    }
    for (const [cwd, files] of npmByPackage) {
      if (fileArgs) {
        const name = `failurelens-run-${Date.now()}-${commands.length}`;
        commands.push({
          command: 'docker',
          args: [
            'compose', ...fileArgs, 'run', '--rm', '--name', name, '-w', posixTarget(workspace, cwd),
            '-e', `FAILURELENS_HYPOTHESIS_ID=${ctx.hypothesisId ?? ''}`,
            '-e', `FAILURELENS_HYPOTHESIS_KIND=${ctx.kind ?? ''}`,
            'node-runner', 'npm', 'test', '--', ...files
          ],
          cwd: workspace,
          label: commandLabel('npm test [container]', files),
          files,
          container: name
        });
        continue;
      }
      const quoted = files.map((file) => `"${file}"`).join(' ');
      commands.push({
        command: `npm test -- ${quoted}`,
        cwd,
        label: commandLabel('npm test [host]', files),
        files
      });
    }
    // Every part must run in a container for the whole result to count as isolated.
    environment = commands.length > 0 && commands.every((item) => item.container) ? 'container' : 'host';

    const outputs: string[] = [];
    this.outputChannel.appendLine(`\n[${timestamp}] Running ${tests.length} selected test file(s)`);
    onProgress?.({ message: `Starting ${tests.length} test file(s)…` });
    if (unassigned.length > 0) {
      const note = `No package test script covers: ${unassigned.join(', ')}`;
      outputs.push(note);
      this.outputChannel.appendLine(`[${timestamp}] ${note}`);
      onProgress?.({ message: note });
    }
    if (commands.length === 0) {
      return stopped(outputs.join('\n') || 'No test script was found for the selected files.', 1, { runnerMissing: true, notRun: true });
    }

    const barTotal = Math.max(1, tests.length - unassigned.length);
    let ran = false;
    let finishedFiles = 0;
    for (const item of commands) {
      if (token?.isCancellationRequested) {
        return stopped(outputs.join('\n'), 1, { cancelled: true });
      }

      const share = item.files.length / barTotal;
      let steps = 0;
      let step = 0;
      let used = 0;
      let lastActivity = 0;
      let pending = '';
      const seenFiles = new Set<string>();
      let mode: 'unknown' | 'tests' | 'files' = 'unknown';

      const reportActivity = (message: string, force = false) => {
        const text = shortenStatus(message);
        if (!text) {
          return;
        }
        pending = text;
        const now = Date.now();
        if (!force && now - lastActivity < 120) {
          return;
        }
        lastActivity = now;
        pending = '';
        onProgress?.({ message: text });
      };

      const flushActivity = () => {
        if (!pending) {
          return;
        }
        onProgress?.({ message: pending });
        pending = '';
      };

      const reportAdvance = (message: string, fraction: number) => {
        used += fraction;
        lastActivity = Date.now();
        pending = '';
        const percent = fraction * 100;
        onProgress?.({
          message: shortenStatus(message),
          increment: percent > 0.05 ? percent : undefined
        });
      };

      const onLine = (raw: string) => {
        const line = stripAnsi(raw);
        if (!line) {
          return;
        }
        this.outputChannel.appendLine(line);
        if (isNoiseLine(line)) {
          return;
        }

        const found = collectedCount(line);
        if (found !== null && found > 0 && mode !== 'files') {
          mode = 'tests';
          steps = found;
          reportActivity(`Collected ${found} test${found === 1 ? '' : 's'} · ${item.label}`, true);
          return;
        }

        if (isTestResultLine(line)) {
          if (mode === 'tests' && steps > 0) {
            step += 1;
            const target = Math.min(1, step / steps) * share;
            const shown = Math.min(step, steps);
            reportAdvance(`${shown}/${steps} · ${line}`, Math.max(0, target - used));
            return;
          }
          const hit = item.files.find((file) => !seenFiles.has(file) && mentionsFile(line, file));
          if (hit) {
            mode = 'files';
            seenFiles.add(hit);
            finishedFiles += 1;
            const target = (seenFiles.size / item.files.length) * share;
            reportAdvance(`${finishedFiles}/${barTotal} files · ${line}`, Math.max(0, target - used));
            return;
          }
        }

        reportActivity(line);
      };

      this.outputChannel.appendLine(`[${timestamp}] ${item.command} ${(item.args || []).join(' ')}`);
      this.outputChannel.appendLine(`[${timestamp}] cwd: ${item.cwd}`);
      reportActivity(item.label, true);
      // Killing the compose CLI can leave the container running.
      const containerKill = item.container
        ? token?.onCancellationRequested(() => {
            spawn('docker', ['rm', '-f', item.container as string], { windowsHide: true });
          })
        : undefined;

      try {
        const result = await this.streamCommand(item.command, item.cwd, onLine, token, item.args);
        containerKill?.dispose();
        if (result.cancelled || token?.isCancellationRequested) {
          outputs.push(result.output.trim());
          return stopped(outputs.join('\n'), 1, { cancelled: true });
        }
        const combined = result.output.trim();
        outputs.push(combined);
        if (result.code !== 0) {
          flushActivity();
          const runnerMissing = !ran && /No module named pytest|not recognized as an internal or external command|Could not read package.json|ENOENT/i.test(combined);
          return stopped(runnerMissing ? combined : outputs.join('\n'), result.code ?? 1, {
            runnerMissing,
            notRun: runnerMissing
          });
        }
        ran = true;
        const unmatched = item.files.filter((file) => !seenFiles.has(file)).length;
        finishedFiles += unmatched;
        const remain = share - used;
        if (remain > 0.001) {
          onProgress?.({
            message: shortenStatus(`Finished ${item.label}`),
            increment: remain * 100
          });
        } else {
          flushActivity();
        }
      } catch (err: unknown) {
        containerKill?.dispose();
        const message = err instanceof Error ? err.message : String(err);
        this.outputChannel.appendLine(message);
        outputs.push(message);
        const runnerMissing = !ran && /No module named pytest|not recognized as an internal or external command|Could not read package.json|ENOENT/i.test(message);
        return stopped(runnerMissing ? message : outputs.join('\n'), 1, { runnerMissing, notRun: runnerMissing });
      }
    }

    return {
      success: unassigned.length === 0,
      exitCode: unassigned.length === 0 ? 0 : 1,
      output: outputs.join('\n'),
      durationMs: Date.now() - startTime,
      files: tests.map((test) => test.file),
      environment
    };
  }

  public getDepsReport(): DepsReport {
    return this.depsReport;
  }

  /** Same Node major as the host, where the repo's tests are known to load; lts only when node is missing there. */
  private async nodeImage(): Promise<string> {
    if (!this.nodeImageName) {
      const hostNode = await execAsync('node --version').then((r) => r.stdout.trim(), () => '');
      const major = /^v(\d+)\./.exec(hostNode)?.[1];
      this.nodeImageName = major ? `node:${major}` : 'node:lts';
    }
    return this.nodeImageName;
  }

  /** Which dependency sets the repo's tests need: the Python image, and one node_modules per npm test package. */
  private depsPlan(workspace: string): DepsPlan {
    const tests = discoverWorkspaceTests(workspace);
    const packages = listTestPackages(workspace);
    const nodePackages = new Set<string>();
    for (const test of tests) {
      const owner = test.runner === 'npm' ? packageForTest(workspace, test.file, packages) : null;
      if (owner) {
        nodePackages.add(owner.dir);
      }
    }
    return { python: tests.some((test) => test.runner === 'pytest'), nodePackages: [...nodePackages] };
  }

  /** Content keys: a dependency set is up to date while its key matches the one recorded at install. */
  private async desiredKeys(workspace: string, plan: DepsPlan): Promise<Map<string, string>> {
    const keys = new Map<string, string>();
    if (plan.python) {
      keys.set('python', sha1(readOptional(path.join(workspace, 'requirements.txt'))));
    }
    const image = await this.nodeImage();
    for (const dir of plan.nodePackages) {
      const lock = readOptional(path.join(dir, 'package-lock.json')) || readOptional(path.join(dir, 'package.json'));
      keys.set(`node:${path.relative(workspace, dir).replace(/\\/g, '/') || '.'}`, sha1(`${image}\n${lock}`));
    }
    return keys;
  }

  private statePath(workspace: string): string {
    return path.join(workspace, '.failurelens', 'deps-state.json');
  }

  private readState(workspace: string): Record<string, string> {
    try {
      return JSON.parse(fs.readFileSync(this.statePath(workspace), 'utf8'));
    } catch {
      return {};
    }
  }

  private recordInstalled(workspace: string, id: string, key: string): void {
    const state = this.readState(workspace);
    state[id] = key;
    fs.mkdirSync(path.dirname(this.statePath(workspace)), { recursive: true });
    fs.writeFileSync(this.statePath(workspace), JSON.stringify(state, null, 2));
  }

  /** The Docker object that holds a dependency set; deleted by hand means it must be installed again. */
  private async depsExist(workspace: string, id: string): Promise<boolean> {
    const target =
      id === 'python'
        ? `image inspect ${pythonImage(workspace)}`
        : `volume inspect ${nodeModulesVolume(workspace, path.resolve(workspace, id.slice('node:'.length)))}`;
    return execAsync(`docker ${target}`).then(() => true, () => false);
  }

  /** Re-checks whether the repo's test dependencies are installed and current, and tells listeners. */
  public async refreshDeps(): Promise<DepsReport> {
    const workspace = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const plan = workspace ? this.depsPlan(workspace) : { python: false, nodePackages: [] };
    let report: DepsReport = { status: 'none', items: [] };
    if (workspace && (plan.python || plan.nodePackages.length > 0)) {
      if (!(await this.checkDockerAvailability())) {
        report = { status: 'unavailable', items: [] };
      } else {
        const state = this.readState(workspace);
        const items: DepsReport['items'] = [];
        for (const [id, key] of await this.desiredKeys(workspace, plan)) {
          const exists = await this.depsExist(workspace, id);
          items.push({ name: id, status: !exists || !state[id] ? 'missing' : state[id] === key ? 'ready' : 'stale' });
        }
        const status = items.some((item) => item.status === 'missing')
          ? 'missing'
          : items.some((item) => item.status === 'stale')
            ? 'stale'
            : 'ready';
        report = { status, items };
      }
    }
    this.depsReport = report;
    this.onDepsChangedEmitter.fire(report);
    return report;
  }

  /** Installs every dependency set that is missing or outdated. Returns a failure message, or null. */
  private ensureDeps(workspace: string, fileArgs: string[], plan: DepsPlan, onLine: (line: string) => void): Promise<string | null> {
    // One install at a time: a later caller re-reads the state and skips what the first one installed.
    const run = this.depsQueue.then(() => this.installDeps(workspace, fileArgs, plan, onLine));
    this.depsQueue = run.then(() => undefined, () => undefined);
    return run;
  }

  private async installDeps(workspace: string, fileArgs: string[], plan: DepsPlan, onLine: (line: string) => void): Promise<string | null> {
    const state = this.readState(workspace);
    for (const [id, key] of await this.desiredKeys(workspace, plan)) {
      if (state[id] === key && (await this.depsExist(workspace, id))) {
        continue;
      }
      this.depsReport = { ...this.depsReport, status: 'installing' };
      this.onDepsChangedEmitter.fire(this.depsReport);
      let result;
      if (id === 'python') {
        onLine('Building the Python test image (pip install -r requirements.txt)…');
        result = await this.streamCommand('docker', workspace, onLine, undefined, ['compose', ...fileArgs, 'build', 'runner']);
      } else {
        const dir = path.resolve(workspace, id.slice('node:'.length));
        onLine(`Installing node_modules for ${id.slice('node:'.length)} in the container…`);
        result = await this.streamCommand('docker', workspace, onLine, undefined, [
          'compose', ...fileArgs, 'run', '--rm', '-w', posixTarget(workspace, dir), 'node-runner', 'sh', '-c', NODE_INSTALL_SCRIPT
        ]);
      }
      if (result.code !== 0) {
        return `installing ${id} test dependencies failed`;
      }
      this.recordInstalled(workspace, id, key);
    }
    return null;
  }

  /** Deletes this repo's installed test dependencies (image, node_modules volumes) and their recorded state. */
  public async resetDeps(): Promise<DepsReport> {
    const workspace = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (workspace) {
      await this.depsQueue;
      if (await this.checkDockerAvailability()) {
        const plan = this.depsPlan(workspace);
        const volumes = plan.nodePackages.map((dir) => nodeModulesVolume(workspace, dir));
        await execAsync(`docker image rm -f ${pythonImage(workspace)}`).catch(() => undefined);
        if (volumes.length > 0) {
          await execAsync(`docker volume rm -f ${volumes.join(' ')}`).catch(() => undefined);
        }
      }
      fs.rmSync(this.statePath(workspace), { force: true });
    }
    return this.refreshDeps();
  }

  /** Installs or updates the repo's test dependencies in Docker ahead of the first hypothesis run. */
  public async initializeDeps(): Promise<DepsReport> {
    const workspace = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (!workspace || !(await this.checkDockerAvailability())) {
      return this.refreshDeps();
    }
    const plan = this.depsPlan(workspace);
    const stack = writeComposeStack(workspace, {}, plan.nodePackages, await this.nodeImage());
    const onLine = (line: string) => this.outputChannel.appendLine(line);
    this.outputChannel.show(true);
    const failure = await this.ensureDeps(workspace, stack.files.flatMap((file) => ['-f', file]), plan, onLine);
    if (failure) {
      onLine(`FailureLens: ${failure}.`);
    }
    return this.refreshDeps();
  }

  public async runAllTests(
    onProgress?: (update: TestRunProgress) => void,
    token?: vscode.CancellationToken
  ): Promise<DockerExecutionResult> {
    const workspace = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    if (!workspace) {
      return { success: false, exitCode: 1, output: 'No workspace is open.', durationMs: 0, files: [], notRun: true };
    }
    const tests = discoverWorkspaceTests(workspace);
    if (tests.length === 0) {
      return { success: false, exitCode: 1, output: 'No test scripts found in the workspace.', durationMs: 0, files: [], notRun: true };
    }
    return this.runSelectedTests(tests, onProgress, token);
  }
}
