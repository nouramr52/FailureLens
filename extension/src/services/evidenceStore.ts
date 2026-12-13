import * as path from 'path';
import * as fs from 'fs';
import * as crypto from 'crypto';
import { execSync } from 'child_process';

/** One validated outcome. Append-only: past results are never rewritten. */
export interface EvidenceRecord {
  ts: string;
  headSha: string;
  failureCategory: string;
  component: string;
  changedComponent?: string;
  /** sha1 of the component files' content when the result was measured. */
  contentHash: string;
  testFiles: string[];
  outcome: 'CONFIRMED' | 'REJECTED';
  source: 'test' | 'manual';
  environment?: 'container' | 'host';
  passPercent?: number;
  /** Raw test output, relative to the workspace. */
  logRef?: string;
}

/** Valid: same code as when measured. Stale: the code changed since. It never sets a hypothesis status. */
export type Applicability = 'Valid' | 'Stale';

export interface PriorEvidence {
  record: EvidenceRecord;
  applicability: Applicability;
}

export interface EvidenceKey {
  failureCategory?: string;
  affectedComponent: string;
  changedComponent?: string;
}

export class EvidenceStore {
  private readonly dir: string;
  private readonly file: string;

  constructor(private readonly root: string) {
    this.dir = path.join(root, '.failurelens');
    this.file = path.join(this.dir, 'kb.jsonl');
  }

  /** Hashes the components and the tests that measured them: editing either makes a result Stale. */
  public contentHash(key: EvidenceKey, testFiles: string[] = []): string {
    const hash = crypto.createHash('sha1');
    for (const rel of [key.affectedComponent, key.changedComponent, ...testFiles].filter(Boolean) as string[]) {
      try {
        hash.update(fs.readFileSync(path.join(this.root, rel)));
      } catch {
        hash.update(`missing:${rel}`);
      }
    }
    return hash.digest('hex');
  }

  public headSha(): string {
    try {
      return execSync('git rev-parse HEAD', { cwd: this.root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    } catch {
      return 'unknown';
    }
  }

  /** Saves the raw run output once and returns its workspace-relative path. */
  public saveLog(output: string): string {
    const logs = path.join(this.dir, 'logs');
    fs.mkdirSync(logs, { recursive: true });
    const name = `${new Date().toISOString().replace(/[:.]/g, '-')}.log`;
    fs.writeFileSync(path.join(logs, name), output, 'utf8');
    return `.failurelens/logs/${name}`;
  }

  public append(key: EvidenceKey, fields: Omit<EvidenceRecord, 'ts' | 'headSha' | 'failureCategory' | 'component' | 'changedComponent' | 'contentHash'>): EvidenceRecord {
    const record: EvidenceRecord = {
      ts: new Date().toISOString(),
      headSha: this.headSha(),
      failureCategory: key.failureCategory || 'UNKNOWN',
      component: key.affectedComponent,
      changedComponent: key.changedComponent,
      contentHash: this.contentHash(key, fields.testFiles),
      ...fields
    };
    fs.mkdirSync(this.dir, { recursive: true });
    fs.appendFileSync(this.file, JSON.stringify(record) + '\n', 'utf8');
    return record;
  }

  // shortcut: reads the whole file per call; fine for thousands of lines, index it if the KB grows large.
  public all(): EvidenceRecord[] {
    let text = '';
    try {
      text = fs.readFileSync(this.file, 'utf8');
    } catch {
      return [];
    }
    const records: EvidenceRecord[] = [];
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) {
        continue;
      }
      try {
        records.push(JSON.parse(line));
      } catch {
        // A torn last line from a crash is skipped, not fatal.
      }
    }
    return records;
  }

  /** Latest prior result for the same failure category on the same components. */
  public priorFor(key: EvidenceKey): PriorEvidence | null {
    const category = key.failureCategory || 'UNKNOWN';
    const matches = this.all().filter(
      (r) => r.failureCategory === category && r.component === key.affectedComponent && (r.changedComponent || '') === (key.changedComponent || '')
    );
    const record = matches[matches.length - 1];
    if (!record) {
      return null;
    }
    return { record, applicability: record.contentHash === this.contentHash(key, record.testFiles) ? 'Valid' : 'Stale' };
  }
}

export function describePrior(prior: PriorEvidence | null): string | undefined {
  if (!prior) {
    return undefined;
  }
  const r = prior.record;
  const where = r.source === 'manual' ? 'manually' : `in ${r.environment || 'host'}`;
  return `Prior: ${r.outcome} ${where} on ${r.ts.slice(0, 10)} (${prior.applicability})`;
}
