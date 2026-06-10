import cds from '@sap/cds';
import { join } from 'node:path';
import slugify from 'slugify';
import { buildConfigFromModel } from './lib/model-to-imposter.js';
import type { EndpointRow } from './lib/model-to-imposter.js';
import { toImposterYaml, loadSpec } from './lib/imposter-yaml.js';
import { openapiToImposter } from './lib/openapi-to-imposter.js';
import { writeServiceConfig, writeServiceConfigYaml, regenerateConfigDir, type ServiceConfigInput } from './lib/config-writer.js';
import { lineDiff } from './lib/line-diff.js';
import { verifyDataPlane, verifyOdataRoute } from './lib/deploy-verify.js';
import { getEngine } from './lib/engine-controller.js';
import { importEdmx as edmxToCsn, entitiesOf } from './lib/edmx.js';
import type { CsnLike } from './lib/edmx.js';
import { getOdataRegistry } from './lib/odata-mount.js';
import { detectSpecKind } from './lib/detect.js';
import { errorBody, errorContentType, errorMatchRule } from './lib/error-templates.js';
import { parseWsdl, wsdlToOpenApi } from './lib/wsdl-to-openapi.js';
import { buildSoapConfig } from './lib/wsdl-to-imposter.js';

const { SELECT, INSERT, UPDATE } = cds.ql;

/** Root of the Imposter config-dir; DB is the source of truth, this is derived. */
const CONFIG_ROOT = process.env.IMPOSTER_CONFIG_DIR ?? join(cds.root, '.imposter-config');

/** A public mock slug for a service, derived deterministically from its name. */
function serviceSlug(name: string): string {
  return slugify(name, { lower: true, strict: true });
}

/** Extract the bound entity key (last path segment) from a request. */
function keyOf(req: cds.Request): string {
  const last = req.params[req.params.length - 1];
  if (typeof last === 'string') return last;
  const obj = last as Record<string, unknown> | undefined;
  return String(obj?.ID ?? '');
}

interface ServiceRow {
  ID: string;
  name: string;
  basePath?: string | null;
  apiKey?: string | null;
  status?: string | null;
  statusCriticality?: number;
  protocol?: string | null;
  wsdl?: string | null;
  csn?: string | null;
}

/** Build the Imposter config for a service, branching REST vs SOAP. */
function buildServiceConfig(
  slug: string,
  service: ServiceRow,
  endpoints: EndpointRow[],
): { config: ReturnType<typeof buildConfigFromModel>['config'] | ReturnType<typeof buildSoapConfig>['config']; files: ReturnType<typeof buildConfigFromModel>['files'] } {
  if (service.protocol === 'soap' && service.wsdl) {
    // Serve SOAP under the canonical `/m/<slug>` (not the WSDL's own binding
    // path), honour the edited Response rows per operation, and carry the API
    // key — same contract as REST. (Vague 2.3)
    return buildSoapConfig(slug, service.wsdl, {
      path: `/m/${slug}`,
      endpoints,
      apiKey: service.apiKey,
    });
  }
  return buildConfigFromModel(`/m/${slug}`, endpoints, { apiKey: service.apiKey });
}

/** The union config type produced by buildServiceConfig (REST or SOAP). */
type BuiltConfig = ReturnType<typeof buildServiceConfig>['config'];

/** One service whose config was regenerated at boot, retained so it can be
 *  re-verified against the engine once it is live. */
export interface DeployedConfig {
  ID: string;
  slug: string;
  config: BuiltConfig;
  basePath?: string | null;
}

/**
 * Probe target (path + method) for a built config, used to check the data-plane
 * actually serves it. Probes the FIRST resource with ITS OWN method (a POST-only
 * route answers 405 to a GET and would be wrongly judged dead).
 */
function probeTarget(
  config: BuiltConfig,
  slug: string,
  fallbackBasePath?: string | null,
): { path: string; method: string; expectedStatus?: number } {
  const resources =
    (config as { resources?: { path?: string; method?: string; response?: { statusCode?: number } }[] }).resources ?? [];
  const isSoap = (config as { plugin?: string }).plugin === 'soap';
  // REST carries `basePath`; the SOAP config carries the equivalent root `path`
  // (both now `/m/<slug>`), so the data-plane probe hits the canonical path.
  const c = config as { basePath?: string; path?: string };
  const basePath = c.basePath ?? c.path ?? fallbackBasePath ?? `/m/${slug}`;
  const first = resources[0];
  return {
    path: basePath + (first?.path ?? ''),
    method: isSoap ? 'POST' : first?.method ?? 'GET',
    // The endpoint's own modelled status: a mock that deliberately returns a 5xx
    // (chaos / error mock) is still LIVE when it serves exactly that status.
    expectedStatus: first?.response?.statusCode,
  };
}

/** Map a service status to its UI criticality (1 red / 2 yellow / 3 green). */
function statusCriticalityOf(status: string | null | undefined): number {
  return status === 'live' ? 3 : status === 'error' ? 1 : 2;
}

interface ResponseData {
  statusCode?: number | null;
  contentType?: string | null;
  body?: string | null;
  isTemplate?: boolean | null;
  delayMs?: number | null;
  fail?: string | null;
  matchRule?: string | null;
  priority?: number | null;
}

interface EndpointData {
  ID: string;
  operationId?: string | null;
  method?: string | null;
  path: string;
  summary?: string | null;
}

interface ResponseRow {
  ID: string;
  statusCode?: number | null;
  contentType?: string | null;
  isTemplate?: boolean | null;
}

export default class AdminService extends cds.ApplicationService {
  override async init(): Promise<void> {
    const { Projects, Services, Endpoints, Responses, ConfigVersions } = this.entities;

    // Derive a shareable, UNIQUE slug from the name when none was supplied.
    // uniqueSlug disambiguates collisions (slug, slug-2, …) so two same-named
    // projects don't trip the @assert.unique constraint with a raw 500.
    this.before('CREATE', Projects, async (req) => {
      const data = req.data as { slug?: string; name?: string };
      if (!data.slug && data.name) {
        data.slug = await this.uniqueSlug(slugify(data.name, { lower: true, strict: true }));
      }
    });

    // Vague 2.1 — give each new Response a deterministic matching priority so
    // ordering (and thus which candidate is served first) is stable. When the
    // caller doesn't pin a priority, append it after the endpoint's existing
    // responses (sequential), so the first one created is tried first.
    this.before('CREATE', Responses, async (req) => {
      const data = req.data as { priority?: number | null; endpoint_ID?: string };
      if (data.priority != null || !data.endpoint_ID) return;
      const siblings = (await SELECT.from(Responses)
        .where({ endpoint_ID: data.endpoint_ID })
        .columns('priority')) as Array<{ priority?: number | null }>;
      const max = siblings.reduce((m, s) => Math.max(m, s.priority ?? 0), -1);
      data.priority = max + 1;
    });

    // Invalidation: when an OData service is removed, dispose its mock store and
    // unmount the /od/<slug> route so a deleted model is never served stale.
    this.before('DELETE', Services, async (req) => {
      const ID = keyOf(req);
      const svc = (await SELECT.one.from(Services, ID).columns('name', 'protocol')) as ServiceRow | null;
      if (svc?.protocol === 'odata') await getOdataRegistry().unmount(serviceSlug(svc.name));
    });

    this.on('generateConfig', Services, (req) => this.onGenerateConfig(req));
    this.on('deploy', Services, (req) => this.onDeploy(req));
    this.on('applySpec', Services, (req) => this.onApplySpec(req));
    this.on('applyWsdl', Services, (req) => this.onApplyWsdl(req));
    // Piece 07 §3 — ConfigVersions are no longer write-only: read back a stored
    // revision (download), compare two revisions (diff), and re-apply a past one
    // (restore + redeploy, recording a new revision).
    this.on('downloadConfig', Services, (req) => this.onDownloadConfig(req));
    this.on('restoreConfig', Services, (req) => this.onRestoreConfig(req));
    this.on('diffConfig', Services, (req) => this.onDiffConfig(req));
    this.on('fork', Projects, (req) => this.onFork(req));
    this.on('importOpenApi', (req) => this.onImportOpenApi(req));
    this.on('importEdmx', (req) => this.onImportEdmx(req));
    this.on('importWsdl', (req) => this.onImportWsdl(req));
    this.on('convertWsdlToOpenApi', (req) => this.onConvertWsdlToOpenApi(req));
    this.on('importSpec', (req) => this.onImportSpec(req));

    // U28 — contextual actions on Responses.
    this.on('duplicate', Responses, (req) => this.onDuplicate(req));
    this.on('addErrorVariant', Responses, (req) => this.onAddErrorVariant(req));
    this.on('toggleTemplate', Responses, (req) => this.onToggleTemplate(req));
    this.on('moveUp', Responses, (req) => this.onMove(req, -1));
    this.on('moveDown', Responses, (req) => this.onMove(req, +1));

    // U04/U05 — scope counts + criticality, computed after read (display-only).
    this.after('READ', Projects, (rows) => this.afterReadProjects(rows));
    this.after('READ', Services, (rows) => this.afterReadServices(rows));
    this.after('READ', Responses, (rows) => this.afterReadResponses(rows));
    this.after('READ', Endpoints, (rows) => this.afterReadEndpoints(rows));

    void Endpoints;
    void ConfigVersions;
    return super.init();
  }

  /** U31 — response count per endpoint (display-only). */
  private async afterReadEndpoints(rows: unknown): Promise<void> {
    const { Responses } = this.entities;
    const list = Array.isArray(rows) ? rows : [rows];
    for (const row of list) {
      const e = row as { ID?: string; responseCount?: number };
      if (!e?.ID) continue;
      e.responseCount = ((await SELECT.from(Responses).where({ endpoint_ID: e.ID }).columns('ID')) as unknown[]).length;
    }
  }

  /** U05/U22 — response status + chaos criticality (display-only). */
  private afterReadResponses(rows: unknown): void {
    const list = Array.isArray(rows) ? rows : [rows];
    for (const row of list) {
      const r = row as {
        statusCode?: number; fail?: string | null; delayMs?: number;
        statusCriticality?: number; delayCriticality?: number;
      };
      if (!r || typeof r !== 'object') continue;
      const code = r.statusCode ?? 200;
      r.statusCriticality = code >= 500 ? 1 : code >= 400 ? 2 : 3;
      r.delayCriticality = r.fail != null ? 1 : (r.delayMs ?? 0) >= 3000 ? 2 : 3;
    }
  }

  // ─── U28: Responses actions ────────────────────────────────────────────────

  /** Next matching priority after the endpoint's existing responses (append). */
  private async nextPriority(endpointID: string | undefined): Promise<number> {
    if (!endpointID) return 0;
    const { Responses } = this.entities;
    const siblings = (await SELECT.from(Responses)
      .where({ endpoint_ID: endpointID })
      .columns('priority')) as Array<{ priority?: number | null }>;
    return siblings.reduce((m, s) => Math.max(m, s.priority ?? 0), -1) + 1;
  }

  private async onDuplicate(req: cds.Request): Promise<ResponseRow | undefined> {
    const { Responses } = this.entities;
    const ID = keyOf(req);
    const src = (await SELECT.one.from(Responses, ID)) as (ResponseData & { endpoint_ID?: string }) | null;
    if (!src) return req.reject(404, `Response ${ID} not found`);
    const newID = cds.utils.uuid();
    await INSERT.into(Responses).entries({
      ID: newID,
      endpoint_ID: src.endpoint_ID,
      statusCode: src.statusCode,
      contentType: src.contentType,
      body: src.body,
      isTemplate: src.isTemplate,
      delayMs: src.delayMs,
      matchRule: src.matchRule,
      priority: await this.nextPriority(src.endpoint_ID),
    });
    return (await SELECT.one.from(Responses, newID)) as ResponseRow;
  }

  private async onAddErrorVariant(req: cds.Request): Promise<ResponseRow | undefined> {
    const { Responses } = this.entities;
    const ID = keyOf(req);
    const { statusCode } = req.data as { statusCode?: number };
    const code = Number(statusCode) || 500;
    const src = (await SELECT.one.from(Responses, ID)) as (ResponseData & { endpoint_ID?: string }) | null;
    if (!src) return req.reject(404, `Response ${ID} not found`);
    const newID = cds.utils.uuid();
    await INSERT.into(Responses).entries({
      ID: newID,
      endpoint_ID: src.endpoint_ID,
      statusCode: code,
      contentType: errorContentType(src.contentType),
      body: errorBody(code, src.contentType),
      isTemplate: false,
      delayMs: 0,
      matchRule: errorMatchRule(code),
      priority: await this.nextPriority(src.endpoint_ID),
    });
    return (await SELECT.one.from(Responses, newID)) as ResponseRow;
  }

  /** U30 — shift a response's matching priority (lower = matched first). */
  private async onMove(req: cds.Request, delta: number): Promise<ResponseRow | undefined> {
    const { Responses } = this.entities;
    const ID = keyOf(req);
    const src = (await SELECT.one.from(Responses, ID).columns('priority')) as { priority?: number } | null;
    if (!src) return req.reject(404, `Response ${ID} not found`);
    await UPDATE.entity(Responses, ID).with({ priority: (src.priority ?? 0) + delta });
    return (await SELECT.one.from(Responses, ID)) as ResponseRow;
  }

  private async onToggleTemplate(req: cds.Request): Promise<ResponseRow | undefined> {
    const { Responses } = this.entities;
    const ID = keyOf(req);
    const src = (await SELECT.one.from(Responses, ID).columns('isTemplate')) as { isTemplate?: boolean } | null;
    if (!src) return req.reject(404, `Response ${ID} not found`);
    await UPDATE.entity(Responses, ID).with({ isTemplate: !src.isTemplate });
    return (await SELECT.one.from(Responses, ID)) as ResponseRow;
  }

  // ─── U04: display-only scope counts + health ────────────────────────────────
  private async afterReadProjects(rows: unknown): Promise<void> {
    const { Services, Endpoints } = this.entities;
    const list = Array.isArray(rows) ? rows : [rows];
    for (const row of list) {
      const p = row as {
        ID?: string; serviceCount?: number; endpointCount?: number;
        healthCriticality?: number; healthText?: string;
        live?: number; draft?: number; error?: number; total?: number;
        restCount?: number; soapCount?: number; odataCount?: number;
      };
      if (!p?.ID) continue;
      const svcs = (await SELECT.from(Services).where({ project_ID: p.ID }).columns('ID', 'status', 'protocol')) as Array<{ ID: string; status?: string; protocol?: string }>;
      p.restCount = svcs.filter((s) => s.protocol === 'rest').length;
      p.soapCount = svcs.filter((s) => s.protocol === 'soap').length;
      p.odataCount = svcs.filter((s) => s.protocol === 'odata').length;
      p.serviceCount = svcs.length;
      const svcIds = svcs.map((s) => s.ID);
      p.endpointCount = svcIds.length
        ? ((await SELECT.from(Endpoints).where({ service_ID: { in: svcIds } }).columns('ID')) as unknown[]).length
        : 0;
      const live = svcs.filter((s) => s.status === 'live').length;
      const errored = svcs.filter((s) => s.status === 'error').length;
      p.healthCriticality = errored > 0 ? 1 : svcs.length > 0 && live === svcs.length ? 3 : 2;
      p.healthText = `${live}/${svcs.length} live`;
      // U04 lot L — status mix for the micro-chart.
      p.live = live;
      p.error = errored;
      p.draft = svcs.length - live - errored;
      p.total = svcs.length;
    }
  }

  private async afterReadServices(rows: unknown): Promise<void> {
    const { Services, Endpoints, Responses, ConfigVersions } = this.entities;
    const list = Array.isArray(rows) ? rows : [rows];
    for (const row of list) {
      const s = row as {
        ID?: string; status?: string; statusCriticality?: number;
        endpointCount?: number; responseCount?: number; currentRevision?: number;
        deployable?: boolean; deployableText?: string; deployableCriticality?: number;
        protocol?: string; spec?: string; wsdl?: string; edmx?: string;
        editorSource?: string; editorLanguage?: string; previewSpec?: string;
      };
      if (!s?.ID) continue;
      s.statusCriticality = statusCriticalityOf(s.status);
      const eps = (await SELECT.from(Endpoints).where({ service_ID: s.ID }).columns('ID')) as Array<{ ID: string }>;
      s.endpointCount = eps.length;
      const epIds = eps.map((e) => e.ID);
      s.responseCount = epIds.length
        ? ((await SELECT.from(Responses).where({ endpoint_ID: { in: epIds } }).columns('ID')) as unknown[]).length
        : 0;
      const last = (await SELECT.one.from(ConfigVersions).where({ service_ID: s.ID }).orderBy('revision desc').columns('revision')) as { revision?: number } | null;
      s.currentRevision = last?.revision ?? 0;
      // U37/U20 — a service is deployable once it has at least one endpoint.
      s.deployable = (s.endpointCount ?? 0) > 0;
      s.deployableText = s.deployable ? 'Ready to deploy' : 'Add endpoints first';
      s.deployableCriticality = s.deployable ? 3 : 2;
      // U36 — coverage: rough % of endpoints that carry a response.
      const epc = s.endpointCount ?? 0;
      const rsp = s.responseCount ?? 0;
      (s as { coverage?: number }).coverage = epc > 0 ? Math.min(100, Math.round((rsp / epc) * 100)) : 0;

      // Vague 3.4 — protocol-aware editor source/language. The CodeEditor binds
      // {editorSource}/{editorLanguage} directly (replacing the old wireProtocol
      // formatter hack), so SOAP edits the WSDL and OData the EDMX, in XML.
      // The protocol/spec/wsdl/edmx columns may not have been $select-ed by the
      // client (e.g. a row fetched only for {editorSource}), so read them when missing.
      let { protocol, spec, wsdl, edmx } = s;
      if (protocol === undefined || spec === undefined || wsdl === undefined || edmx === undefined) {
        const src = (await SELECT.one.from(Services).where({ ID: s.ID }).columns('protocol', 'spec', 'wsdl', 'edmx')) as
          | { protocol?: string; spec?: string; wsdl?: string; edmx?: string }
          | null;
        protocol ??= src?.protocol;
        spec ??= src?.spec;
        wsdl ??= src?.wsdl;
        edmx ??= src?.edmx;
      }
      if (protocol === 'soap') {
        s.editorSource = wsdl ?? '';
        s.editorLanguage = 'xml';
        // Swagger preview: convert the WSDL → OpenAPI server-side (pure). Replaces
        // the old client-side debounced conversion driven by the formatter hack.
        s.previewSpec = wsdl ? this.safeWsdlToOpenApi(wsdl) : '';
      } else if (protocol === 'odata') {
        s.editorSource = edmx ?? '';
        s.editorLanguage = 'xml';
        s.previewSpec = ''; // no Swagger for EDMX
      } else {
        s.editorSource = spec ?? '';
        s.editorLanguage = 'json';
        s.previewSpec = spec ?? '';
      }
    }
  }

  /** WSDL → OpenAPI for the Swagger preview, never throwing (returns a stub on failure). */
  private safeWsdlToOpenApi(wsdl: string): string {
    try {
      return JSON.stringify(wsdlToOpenApi(wsdl));
    } catch {
      return JSON.stringify({ openapi: '3.0.0', info: { title: 'Invalid WSDL', version: '1.0.0' }, paths: {} });
    }
  }

  /**
   * Read a service's endpoints with ALL of their responses, as plain rows.
   *
   * Vague 2.1: responses are ordered by `priority` ascending (lower = tried
   * first, matching `onMove`) and carry `matchRule`/`isTemplate`/`priority`, so
   * the generator can emit one Imposter resource per response with the right
   * matcher and evaluation order. The transform additionally floats the
   * unconditional fallback last; ordering here makes ties deterministic.
   */
  private async readEndpoints(serviceID: string): Promise<EndpointRow[]> {
    const { Endpoints, Responses } = this.entities;
    const eps = (await SELECT.from(Endpoints)
      .where({ service_ID: serviceID })
      .columns('ID', 'operationId', 'method', 'path')) as EndpointData[];

    const result: EndpointRow[] = [];
    for (const ep of eps) {
      const responses = (await SELECT.from(Responses)
        .where({ endpoint_ID: ep.ID })
        .orderBy('priority asc')
        .columns(
          'statusCode',
          'contentType',
          'body',
          'delayMs',
          'fail',
          'isTemplate',
          'matchRule',
          'priority',
        )) as ResponseData[];
      result.push({ operationId: ep.operationId, method: ep.method, path: ep.path, responses });
    }
    return result;
  }

  /** (Re)generate the canonical Imposter config and snapshot it as a version. */
  private async onGenerateConfig(req: cds.Request): Promise<ServiceRow | undefined> {
    const { Services, ConfigVersions } = this.entities;
    const ID = keyOf(req);
    const service = (await SELECT.one.from(Services, ID)) as ServiceRow | null;
    if (!service) return req.reject(404, `Service ${ID} not found`);

    const endpoints = await this.readEndpoints(ID);
    const slug = serviceSlug(service.name);
    const { config } = buildServiceConfig(slug, service, endpoints);
    const yaml = toImposterYaml(config);

    const last = (await SELECT.one
      .from(ConfigVersions)
      .where({ service_ID: ID })
      .orderBy('revision desc')
      .columns('revision')) as { revision: number } | null;
    const revision = (last?.revision ?? 0) + 1;

    await INSERT.into(ConfigVersions).entries({
      service_ID: ID,
      revision,
      configYaml: yaml,
      note: `generated (${endpoints.length} endpoints)`,
    });

    const out = (await SELECT.one.from(Services, ID)) as ServiceRow;
    if (out) out.statusCriticality = statusCriticalityOf(out.status);
    return out;
  }

  /** Highest existing revision for a service (0 if none yet). */
  private async maxRevision(serviceID: string): Promise<number> {
    const { ConfigVersions } = this.entities;
    const last = (await SELECT.one
      .from(ConfigVersions)
      .where({ service_ID: serviceID })
      .orderBy('revision desc')
      .columns('revision')) as { revision?: number } | null;
    return last?.revision ?? 0;
  }

  /** Load one revision's stored snapshot for a service, or null if it doesn't exist. */
  private async loadVersion(
    serviceID: string,
    revision: number,
  ): Promise<{ revision: number; configYaml?: string | null } | null> {
    const { ConfigVersions } = this.entities;
    return (await SELECT.one
      .from(ConfigVersions)
      .where({ service_ID: serviceID, revision })
      .columns('revision', 'configYaml')) as { revision: number; configYaml?: string | null } | null;
  }

  // ─── Piece 07 §3: ConfigVersions — download / restore / diff ─────────────────

  /**
   * Download: return the stored Imposter YAML for a given revision so the UI can
   * offer it as a file download. Pure read — ConfigVersions stay write-restricted.
   */
  private async onDownloadConfig(req: cds.Request): Promise<string | undefined> {
    const ID = keyOf(req);
    const { revision } = req.data as { revision?: number };
    if (revision == null) return req.reject(400, '"revision" is required');
    const version = await this.loadVersion(ID, Number(revision));
    if (!version) return req.reject(404, `Service ${ID} has no config revision ${revision}`);
    return version.configYaml ?? '';
  }

  /**
   * Diff: return a textual line diff between two stored revisions of a service.
   * Self-contained line diff (no dependency); identical content yields an empty
   * string. Pure read.
   */
  private async onDiffConfig(req: cds.Request): Promise<string | undefined> {
    const ID = keyOf(req);
    const { revisionA, revisionB } = req.data as { revisionA?: number; revisionB?: number };
    if (revisionA == null || revisionB == null) {
      return req.reject(400, 'Both "revisionA" and "revisionB" are required');
    }
    const a = await this.loadVersion(ID, Number(revisionA));
    if (!a) return req.reject(404, `Service ${ID} has no config revision ${revisionA}`);
    const b = await this.loadVersion(ID, Number(revisionB));
    if (!b) return req.reject(404, `Service ${ID} has no config revision ${revisionB}`);
    return lineDiff(a.configYaml ?? '', b.configYaml ?? '');
  }

  /**
   * Restore: re-apply a past revision's snapshot as the active config and
   * redeploy, then record the restored content as a NEW revision (note
   * "restored from rN") so history stays append-only and auditable.
   *
   * The stored snapshot is written verbatim to the config-dir (via
   * writeServiceConfigYaml); the response-body files referenced by the snapshot
   * are regenerated from the current model so no `file:` reference dangles. The
   * redeploy reuses the deploy concurrency guard + reconcile logic (deploying →
   * verify → live|error) so a failed reload never wedges the service in
   * `deploying`.
   */
  private async onRestoreConfig(req: cds.Request): Promise<ServiceRow | undefined> {
    const { Services, ConfigVersions } = this.entities;
    const ID = keyOf(req);
    const { revision } = req.data as { revision?: number };
    if (revision == null) return req.reject(400, '"revision" is required');

    const service = (await SELECT.one.from(Services, ID)) as ServiceRow | null;
    if (!service) return req.reject(404, `Service ${ID} not found`);

    const version = await this.loadVersion(ID, Number(revision));
    if (!version) return req.reject(404, `Service ${ID} has no config revision ${revision}`);
    const yaml = version.configYaml ?? '';

    // Concurrency guard, identical to deploy(): never race a config-dir write.
    if (service.status === 'deploying') {
      return req.reject(409, `Service ${ID} is already deploying — wait for it to finish`);
    }

    // Append the restored content as a new revision FIRST so history records the
    // restore even if the redeploy fails (append-only, auditable).
    const newRevision = (await this.maxRevision(ID)) + 1;
    await INSERT.into(ConfigVersions).entries({
      service_ID: ID,
      revision: newRevision,
      configYaml: yaml,
      note: `restored from r${revision}`,
    });

    await UPDATE.entity(Services, ID).with({ status: 'deploying' });
    try {
      const slug = serviceSlug(service.name);
      // Regenerate the current model's response files so the snapshot's `file:`
      // references resolve, then write the stored YAML verbatim as the config.
      const endpoints = await this.readEndpoints(ID);
      const { config, files } = buildServiceConfig(slug, service, endpoints);
      await writeServiceConfigYaml(CONFIG_ROOT, slug, yaml, files);
      await getEngine()?.reload();
      // Verify against the restored config's probe target (parsed back from YAML
      // so we probe exactly what was restored, not the current model's config).
      const restored = (loadSpec(yaml) as unknown as BuiltConfig) ?? config;
      const verdict = await this.verifyAndMark(ID, slug, restored, service.basePath);
      if (!verdict.ok) req.info(`Restored config written, but the mock is not live: ${verdict.reason}`);
    } catch (err) {
      await UPDATE.entity(Services, ID).with({ status: 'error' });
      throw err;
    }

    const out = (await SELECT.one.from(Services, ID)) as ServiceRow;
    if (out) out.statusCriticality = statusCriticalityOf(out.status);
    return out;
  }

  /**
   * Deploy: write the config dir, then mark the service `live` ONLY if the
   * data-plane (IMPOSTER_URL) actually serves it. Writing the config does not
   * make a mock live — the separate Imposter engine has to pick it up — so we
   * go `deploying` → verify → `live` | `error` instead of optimistically
   * claiming `live`. Honest status, no front-end "cheat".
   */
  private async onDeploy(req: cds.Request): Promise<ServiceRow | undefined> {
    const { Services } = this.entities;
    const ID = keyOf(req);
    const service = (await SELECT.one.from(Services, ID)) as ServiceRow | null;
    if (!service) return req.reject(404, `Service ${ID} not found`);

    // 0. Concurrency guard: a deploy already in flight for this service has the
    //    status pinned to `deploying`. A second, overlapping deploy would race
    //    on the config-dir / status, so reject it cleanly (409) rather than
    //    racing. Sequential re-deploys (status live|error|draft) still proceed;
    //    a `deploying` orphan from a crash is handled by reconcileDeployed at boot.
    if (service.status === 'deploying') {
      return req.reject(409, `Service ${ID} is already deploying — wait for it to finish`);
    }

    // 1. In-progress: persist before doing the work, so a concurrent read (or a
    //    crash mid-deploy) sees `deploying`, never a premature `live`.
    await UPDATE.entity(Services, ID).with({ status: 'deploying' });

    try {
      const slug = serviceSlug(service.name);

      // 1a. OData mocks are served by THIS CAP process (Imposter has no OData
      //     plugin), not the Imposter data-plane: (re)build the in-memory store
      //     from the persisted CSN, mount it under /od/<slug>, and verify the
      //     local route really answers before claiming `live`. (Vague 2.2)
      if (service.protocol === 'odata') {
        const verdict = await this.deployOdata(ID, slug, service.csn);
        if (!verdict.ok) {
          req.info(`OData model mounted, but the route is not live: ${verdict.reason}`);
        }
      } else {
        const endpoints = await this.readEndpoints(ID);
        const { config, files } = buildServiceConfig(slug, service, endpoints);
        await writeServiceConfig(CONFIG_ROOT, { slug, config, files });

        // 1b. If we own an embedded engine, restart it so it loads the new config
        //     (Imposter has no hot-reload). A separate/external data-plane is the
        //     operator's responsibility.
        await getEngine()?.reload();

        // 2. Verify the data-plane really serves the mock before claiming `live`,
        //    then persist live|error (logic shared with the boot-time reconcile path).
        const verdict = await this.verifyAndMark(ID, slug, config, service.basePath);
        if (!verdict.ok) {
          req.info(`Config written, but the mock is not live: ${verdict.reason}`);
        }
      }
    } catch (err) {
      // A failure mid-deploy must not leave the service wedged in `deploying`
      // (which would block every future deploy via the guard above). Mark it
      // `error` so the operator can retry; reconcileDeployed also recovers it.
      await UPDATE.entity(Services, ID).with({ status: 'error' });
      throw err;
    }

    const out = (await SELECT.one.from(Services, ID)) as ServiceRow;
    if (out) out.statusCriticality = statusCriticalityOf(out.status);
    return out;
  }

  /**
   * Probe the data-plane for a built config and persist live|error. Shared by
   * deploy() and the boot-time reconcile so the "is it really serving?" rule
   * lives in exactly one place.
   */
  private async verifyAndMark(
    ID: string,
    slug: string,
    config: BuiltConfig,
    fallbackBasePath?: string | null,
  ): Promise<{ ok: boolean; reason?: string }> {
    const { path, method, expectedStatus } = probeTarget(config, slug, fallbackBasePath);
    const verdict = await verifyDataPlane(process.env.IMPOSTER_URL, path, { method, expectedStatus });
    await UPDATE.entity(this.entities.Services, ID).with({ status: verdict.ok ? 'live' : 'error' });
    return verdict;
  }

  /** The address of this CAP app's HTTP server, for in-process OData probing. */
  private serverAddress(): { address(): { port: number } | string | null } | undefined {
    return (cds as unknown as { app?: { server?: { address(): { port: number } | string | null } } }).app?.server;
  }

  /**
   * (Re)mount the generic OData provider for a service from its persisted CSN,
   * then prove the local /od/<slug> route really answers before persisting
   * live|error. Shared by deploy() and the boot-time mount, so "is it really
   * serving?" lives in one place — the OData analogue of verifyAndMark. A model
   * change disposes the old store and remounts (no stale model is served).
   */
  private async deployOdata(
    ID: string,
    slug: string,
    csnJson?: string | null,
  ): Promise<{ ok: boolean; reason?: string }> {
    const registry = getOdataRegistry();
    if (!csnJson) {
      await registry.unmount(slug);
      await UPDATE.entity(this.entities.Services, ID).with({ status: 'error' });
      return { ok: false, reason: 'service has no persisted CSN (re-import the EDMX)' };
    }
    let verdict: { ok: boolean; reason?: string };
    try {
      const csn = JSON.parse(csnJson) as CsnLike;
      await registry.mount(slug, csn);
      verdict = await verifyOdataRoute(this.serverAddress(), slug, registry.has(slug));
    } catch (err) {
      await registry.unmount(slug);
      verdict = { ok: false, reason: `OData mount failed: ${(err as Error).message}` };
    }
    await UPDATE.entity(this.entities.Services, ID).with({ status: verdict.ok ? 'live' : 'error' });
    return verdict;
  }

  /**
   * Boot-time OData mount: for every non-draft OData service, rebuild its mock
   * store from the persisted CSN (the source of truth) and mount it under
   * /od/<slug>, then re-verify so a restart on an ephemeral filesystem restores
   * every OData mock honestly. The OData analogue of regenerateAllConfigs +
   * reconcileDeployed (OData never goes through Imposter, so it is separate).
   */
  async mountOdataServices(): Promise<void> {
    const { Services } = this.entities;
    const services = (await SELECT.from(Services)
      .where({ protocol: 'odata', status: { in: ['live', 'deploying', 'error'] } })
      .columns('ID', 'name', 'csn')) as ServiceRow[];
    for (const service of services) {
      const slug = serviceSlug(service.name);
      try {
        const verdict = await this.deployOdata(service.ID, slug, service.csn);
        if (!verdict.ok) cds.log('odata-mock').warn(`OData service '${slug}' not live at boot: ${verdict.reason}`);
      } catch (err) {
        cds.log('odata-mock').error(`failed to mount OData service '${slug}' (${service.ID})`, err);
      }
    }
  }

  /**
   * Boot-time rebuild: regenerate the Imposter config-dir for every non-draft
   * service straight from the DB (the source of truth), so a restart on an
   * ephemeral filesystem (CF/Docker) restores every deployed mock. Returns the
   * per-service configs so the caller can re-verify them once the engine is up.
   *
   * Service slugs derive from the (non-unique) service name, so two same-named
   * services would collide on one config dir; collisions are disambiguated
   * (`slug-2`, …) and logged so one mock never silently overwrites another.
   */
  async regenerateAllConfigs(): Promise<DeployedConfig[]> {
    const { Services } = this.entities;
    const services = (await SELECT.from(Services).where({
      status: { in: ['live', 'deploying', 'error'] },
    })) as ServiceRow[];

    const inputs: ServiceConfigInput[] = [];
    const deployed: DeployedConfig[] = [];
    const usedSlugs = new Set<string>();
    for (const service of services) {
      let slug = serviceSlug(service.name);
      if (usedSlugs.has(slug)) {
        let n = 2;
        while (usedSlugs.has(`${slug}-${n}`)) n += 1;
        cds.log('engine').warn(`duplicate service slug '${slug}' → '${slug}-${n}' (rename '${service.name}' to disambiguate)`);
        slug = `${slug}-${n}`;
      }
      usedSlugs.add(slug);
      try {
        const endpoints = await this.readEndpoints(service.ID);
        const { config, files } = buildServiceConfig(slug, service, endpoints);
        inputs.push({ slug, config, files });
        deployed.push({ ID: service.ID, slug, config, basePath: service.basePath });
      } catch (err) {
        cds.log('engine').error(`failed to build config for service '${service.name}' (${service.ID})`, err);
      }
    }

    const { written, failed } = await regenerateConfigDir(CONFIG_ROOT, inputs);
    if (failed.length) cds.log('engine').warn(`config regeneration: ${failed.length} service(s) failed to write`, failed);
    cds.log('engine').info(`config regenerated from DB for ${written.length} service(s)`);
    const writtenSet = new Set(written);
    return deployed.filter((d) => writtenSet.has(d.slug));
  }

  /**
   * Re-verify boot-regenerated services against the now-live engine and persist
   * live|error. This also resolves any service left stuck in `deploying` by a
   * crash mid-deploy (it gets a fresh verdict instead of staying orphaned).
   */
  async reconcileDeployed(deployed: DeployedConfig[]): Promise<void> {
    for (const d of deployed) {
      const verdict = await this.verifyAndMark(d.ID, d.slug, d.config, d.basePath);
      if (!verdict.ok) cds.log('engine').warn(`service '${d.slug}' not live after boot: ${verdict.reason}`);
    }
  }

  /** Re-apply an edited OpenAPI spec: persist it and re-derive endpoints/responses. */
  private async onApplySpec(req: cds.Request): Promise<ServiceRow | undefined> {
    const { Services } = this.entities;
    const ID = keyOf(req);
    const { spec } = req.data as { spec?: string };
    if (!spec) return req.reject(400, '"spec" is required');

    const service = (await SELECT.one.from(Services, ID)) as ServiceRow | null;
    if (!service) return req.reject(404, `Service ${ID} not found`);

    let parsed: ReturnType<typeof loadSpec> | null;
    try {
      parsed = loadSpec(spec);
    } catch {
      parsed = null;
    }
    if (!parsed || !parsed.paths) return req.reject(400, 'The spec has no OpenAPI paths');

    const slug = serviceSlug(service.name);
    const result = openapiToImposter(parsed, { basePath: `/m/${slug}` });
    const endpoints = result.endpoints.map((ep) => ({
      operationId: ep.operationId,
      method: ep.method,
      path: ep.path,
      summary: ep.summary,
      responses: [{ statusCode: ep.statusCode, contentType: ep.contentType, body: ep.body }],
    }));

    // Deep update replaces the composition: deletes old endpoints/responses, inserts new.
    await UPDATE.entity(Services, ID).with({ spec, source: 'openapi', endpoints });
    const out = (await SELECT.one.from(Services, ID)) as ServiceRow;
    if (out) out.statusCriticality = statusCriticalityOf(out.status);
    return out;
  }

  /** Re-apply an edited WSDL: persist it and re-derive endpoints from operations. */
  private async onApplyWsdl(req: cds.Request): Promise<ServiceRow | undefined> {
    const { Services } = this.entities;
    const ID = keyOf(req);
    const { wsdl } = req.data as { wsdl?: string };
    if (!wsdl) return req.reject(400, '"wsdl" is required');
    const service = (await SELECT.one.from(Services, ID)) as ServiceRow | null;
    if (!service) return req.reject(404, `Service ${ID} not found`);

    const info = parseWsdl(wsdl);
    if (info.operations.length === 0) return req.reject(400, 'The WSDL has no SOAP operations');
    const ct = info.soapVersion === '1.2' ? 'application/soap+xml' : 'text/xml';
    const endpoints = info.operations.map((op) => ({
      operationId: op.name,
      method: 'POST',
      path: info.path,
      summary: `SOAP operation ${op.name}`,
      responses: [
        { statusCode: 200, contentType: ct, body: '', matchRule: JSON.stringify({ operation: op.name, soapAction: op.soapAction ?? null }) },
      ],
    }));

    await UPDATE.entity(Services, ID).with({ wsdl, source: 'wsdl', basePath: info.path, endpoints });
    const out = (await SELECT.one.from(Services, ID)) as ServiceRow;
    if (out) out.statusCriticality = statusCriticalityOf(out.status);
    return out;
  }

  /** Deep-copy a project (with services → endpoints → responses) under a new slug. */
  private async onFork(req: cds.Request): Promise<{ ID: string } | undefined> {
    const { Projects, Services, Endpoints, Responses } = this.entities;
    const ID = keyOf(req);
    const { targetSlug } = req.data as { targetSlug?: string };
    if (!targetSlug) return req.reject(400, 'targetSlug is required');

    const project = (await SELECT.one.from(Projects, ID).columns('name', 'description')) as
      | { name: string; description?: string | null }
      | null;
    if (!project) return req.reject(404, `Project ${ID} not found`);

    const services = (await SELECT.from(Services)
      .where({ project_ID: ID })
      .columns('ID', 'name', 'protocol', 'source', 'sourceUri', 'basePath')) as Array<
      ServiceRow & { protocol?: string; source?: string; sourceUri?: string | null }
    >;

    const servicesCopy = [];
    for (const svc of services) {
      const endpoints = (await SELECT.from(Endpoints)
        .where({ service_ID: svc.ID })
        .columns('ID', 'operationId', 'method', 'path', 'summary')) as EndpointData[];

      const endpointsCopy = [];
      for (const ep of endpoints) {
        const responses = (await SELECT.from(Responses)
          .where({ endpoint_ID: ep.ID })
          .columns(
            'statusCode',
            'contentType',
            'body',
            'isTemplate',
            'delayMs',
            'matchRule',
          )) as ResponseData[];
        endpointsCopy.push({
          operationId: ep.operationId,
          method: ep.method,
          path: ep.path,
          summary: ep.summary,
          responses: responses.map((r) => ({ ...r })),
        });
      }

      servicesCopy.push({
        name: svc.name,
        protocol: svc.protocol,
        source: svc.source,
        sourceUri: svc.sourceUri,
        basePath: svc.basePath,
        status: 'draft',
        endpoints: endpointsCopy,
      });
    }

    await INSERT.into(Projects).entries({
      slug: targetSlug,
      name: `${project.name} (fork)`,
      description: project.description,
      services: servicesCopy,
    });

    const created = (await SELECT.one
      .from(Projects)
      .where({ slug: targetSlug })
      .columns('ID')) as { ID: string } | null;
    return created ?? undefined;
  }

  /**
   * Import an OpenAPI document: create a Project + Service and populate its
   * Endpoints/Responses from the spec, reusing the (tested) spec transform.
   */
  private async onImportOpenApi(req: cds.Request): Promise<ImportResult | undefined> {
    const { Projects, Services } = this.entities;
    const { name, spec } = req.data as { name?: string; spec?: string };
    if (!name || !spec) return req.reject(400, 'Both "name" and "spec" are required');

    let parsed: ReturnType<typeof loadSpec>;
    try {
      parsed = loadSpec(spec);
    } catch {
      return req.reject(400, 'The spec is not valid JSON or YAML');
    }
    if (!parsed || typeof parsed !== 'object' || !parsed.paths) {
      return req.reject(400, 'The document has no OpenAPI paths');
    }

    const slug = await this.uniqueSlug(slugify(name, { lower: true, strict: true }));
    const result = openapiToImposter(parsed, { basePath: `/m/${slug}` });

    const endpoints = result.endpoints.map((ep) => ({
      operationId: ep.operationId,
      method: ep.method,
      path: ep.path,
      summary: ep.summary,
      responses: [
        { statusCode: ep.statusCode, contentType: ep.contentType, body: ep.body },
      ],
    }));

    await INSERT.into(Projects).entries({
      slug,
      name,
      description: `Imported from OpenAPI — ${result.report.imported} operation(s)`,
      services: [
        {
          name,
          protocol: 'rest',
          source: 'openapi',
          basePath: `/${slug}`,
          status: 'draft',
          spec,
          endpoints,
        },
      ],
    });

    const project = (await SELECT.one
      .from(Projects)
      .where({ slug })
      .columns('ID')) as { ID: string } | null;
    const service = (await SELECT.one
      .from(Services)
      .where({ project_ID: project?.ID })
      .columns('ID')) as { ID: string } | null;

    return {
      projectId: project?.ID ?? '',
      serviceId: service?.ID ?? '',
      imported: result.report.imported,
      skipped: result.report.skipped.length,
    };
  }

  /** "Drop anything": detect the document kind and delegate to the right import. */
  private async onImportSpec(req: cds.Request): Promise<ImportResult | undefined> {
    const { name, content } = req.data as { name?: string; content?: string };
    if (!name || !content) return req.reject(400, 'Both "name" and "content" are required');

    const kind = detectSpecKind(content);
    if (kind === 'edmx') return this.send('importEdmx', { name, edmx: content }) as Promise<ImportResult>;
    if (kind === 'wsdl') return this.send('importWsdl', { name, wsdl: content }) as Promise<ImportResult>;
    if (kind === 'openapi') return this.send('importOpenApi', { name, spec: content }) as Promise<ImportResult>;
    return req.reject(400, 'Unrecognised document — expected OpenAPI/Swagger, OData EDMX or WSDL/SOAP');
  }

  /**
   * Import an OData EDMX: create a project + OData service, convert EDMX → CSN
   * at ingestion and persist it (the generic provider reads it at serve time).
   */
  private async onImportEdmx(req: cds.Request): Promise<ImportResult | undefined> {
    const { Projects, Services } = this.entities;
    const { name, edmx } = req.data as { name?: string; edmx?: string };
    if (!name || !edmx) return req.reject(400, 'Both "name" and "edmx" are required');

    const slug = await this.uniqueSlug(slugify(name, { lower: true, strict: true }));
    const csn: CsnLike | null = await edmxToCsn(edmx, slug.replace(/-/g, '_')).catch(() => null);
    if (!csn) return req.reject(400, 'EDMX conversion failed');

    const entities = entitiesOf(csn);
    if (entities.length === 0) return req.reject(400, 'The EDMX document has no entities');

    await INSERT.into(Projects).entries({
      slug,
      name,
      description: `Imported from EDMX — ${entities.length} entit${entities.length === 1 ? 'y' : 'ies'}`,
      services: [
        {
          name,
          protocol: 'odata',
          source: 'edmx',
          basePath: `/${slug}`,
          status: 'draft',
          edmx,
          csn: JSON.stringify(csn),
        },
      ],
    });

    const project = (await SELECT.one.from(Projects).where({ slug }).columns('ID')) as
      | { ID: string }
      | null;
    const service = (await SELECT.one
      .from(Services)
      .where({ project_ID: project?.ID })
      .columns('ID')) as { ID: string } | null;
    return {
      projectId: project?.ID ?? '',
      serviceId: service?.ID ?? '',
      imported: entities.length,
      skipped: 0,
    };
  }

  /**
   * Import a WSDL: create a project + SOAP service, store the WSDL and derive
   * one endpoint per operation (reusing the in-house, license-clean parser).
   */
  private async onImportWsdl(req: cds.Request): Promise<ImportResult | undefined> {
    const { Projects, Services } = this.entities;
    const { name, wsdl } = req.data as { name?: string; wsdl?: string };
    if (!name || !wsdl) return req.reject(400, 'Both "name" and "wsdl" are required');

    const info = parseWsdl(wsdl);
    if (info.operations.length === 0) return req.reject(400, 'The WSDL has no SOAP operations');

    const slug = await this.uniqueSlug(slugify(name, { lower: true, strict: true }));
    const ct = info.soapVersion === '1.2' ? 'application/soap+xml' : 'text/xml';
    const endpoints = info.operations.map((op) => ({
      operationId: op.name,
      method: 'POST',
      path: info.path,
      summary: `SOAP operation ${op.name}`,
      responses: [
        {
          statusCode: 200,
          contentType: ct,
          body: '',
          matchRule: JSON.stringify({ operation: op.name, soapAction: op.soapAction ?? null }),
        },
      ],
    }));

    await INSERT.into(Projects).entries({
      slug,
      name,
      description: `Imported from WSDL — ${info.operations.length} operation(s)`,
      services: [
        { name, protocol: 'soap', source: 'wsdl', basePath: info.path, status: 'draft', wsdl, endpoints },
      ],
    });

    const project = (await SELECT.one.from(Projects).where({ slug }).columns('ID')) as { ID: string } | null;
    const service = (await SELECT.one.from(Services).where({ project_ID: project?.ID }).columns('ID')) as { ID: string } | null;
    return {
      projectId: project?.ID ?? '',
      serviceId: service?.ID ?? '',
      imported: info.operations.length,
      skipped: 0,
    };
  }

  /** Convert a WSDL → OpenAPI (Swagger viewer); pure, used for the live preview. */
  private onConvertWsdlToOpenApi(req: cds.Request): string {
    const { wsdl } = req.data as { wsdl?: string };
    if (!wsdl) return '{}';
    return this.safeWsdlToOpenApi(wsdl);
  }

  /** Ensure the project slug is unique by appending -2, -3, … if needed. */
  private async uniqueSlug(base: string): Promise<string> {
    const { Projects } = this.entities;
    const root = base || 'imported';
    for (let n = 1; n < 1000; n += 1) {
      const candidate = n === 1 ? root : `${root}-${n}`;
      const existing = await SELECT.one.from(Projects).where({ slug: candidate }).columns('ID');
      if (!existing) return candidate;
    }
    return `${root}-${Math.floor(performance.now())}`;
  }
}

interface ImportResult {
  projectId: string;
  serviceId: string;
  imported: number;
  skipped: number;
}
