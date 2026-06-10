// This is an automatically generated file. Please do not change its contents manually!
import * as _ from './..';
import * as __ from './../_';
import * as _imposter_lab from './../imposter/lab';

/**
* Control-plane service: manage mock projects, services, endpoints and the
* generated Imposter configuration. Restricted to authenticated users
* (mocked auth in dev, XSUAA in production).
*/
export default class {
  /**
  * Import an OpenAPI (3.x / Swagger 2.0) document: create a project + service
  * and populate its endpoints and responses from the spec. The "drop a spec,
  * get a mock" entry point.
  */
  declare static readonly importOpenApi: typeof importOpenApi;
  /**
  * Import an OData EDMX document: create a project + OData service, convert the
  * EDMX → CSN at ingestion and persist the CSN (source for the generic
  * provider). `imported` carries the number of entities found.
  */
  declare static readonly importEdmx: typeof importEdmx;
  /**
  * "Drop anything" entry point: sniff the content (OpenAPI/Swagger vs OData
  * EDMX) and import accordingly.
  */
  declare static readonly importSpec: typeof importSpec;
}

// entity 'Project'
export function _ProjectAspect<TBase extends new (...args: any[]) => object>(Base: TBase) {
  return class Project extends Base {
    declare ID?: __.Key<string>
    declare createdAt?: __.CdsTimestamp | null
    /** Canonical user ID */
    declare createdBy?: _.User | null
    declare modifiedAt?: __.CdsTimestamp | null
    /** Canonical user ID */
    declare modifiedBy?: _.User | null
    declare slug?: string | null
    declare name?: string | null
    declare description?: string | null
    declare services?: __.Composition.of.many<Services>
    static readonly kind: 'entity' | 'type' | 'aspect' = 'entity';
    declare static readonly keys: __.KeysOf<Project>;
    declare static readonly elements: __.ElementsOf<Project>;
    declare static readonly actions: {
      fork:  {
        // positional
        (targetSlug: string | null): Project
        // named
        ({targetSlug}: {targetSlug?: string | null}): Project
        // metadata (do not use)
        __parameters: {targetSlug?: string | null}, __returns: Project, __self: Project
        kind: 'action'
      }
    };
  };
}
/** A mock project groups several mocked services under one shareable slug. */
export class Project extends _ProjectAspect(__.Entity) {}
Object.defineProperty(Project, 'name', { value: 'AdminService.Projects' })
Object.defineProperty(Project, 'is_singular', { value: true })
/** A mock project groups several mocked services under one shareable slug. */
export class Projects extends Array<Project> {$count?: number}
Object.defineProperty(Projects, 'name', { value: 'AdminService.Projects' })

// entity 'Service'
export function _ServiceAspect<TBase extends new (...args: any[]) => object>(Base: TBase) {
  return class Service extends Base {
    declare ID?: __.Key<string>
    declare createdAt?: __.CdsTimestamp | null
    /** Canonical user ID */
    declare createdBy?: _.User | null
    declare modifiedAt?: __.CdsTimestamp | null
    /** Canonical user ID */
    declare modifiedBy?: _.User | null
    declare project?: __.Association.to<Project> | null
    declare project_ID?: string | null
    declare name?: string | null
    declare protocol?: _imposter_lab.Protocol | null
    declare source?: _imposter_lab.SourceKind | null
    declare sourceUri?: string | null
    declare basePath?: string | null
    declare status?: _imposter_lab.Status | null
    declare apiKey?: string | null
    declare spec?: string | null
    declare edmx?: string | null
    declare csn?: string | null
    declare endpoints?: __.Composition.of.many<Endpoints>
    declare versions?: __.Composition.of.many<ConfigVersions>
    declare statusCriticality?: number | null
    static readonly kind: 'entity' | 'type' | 'aspect' = 'entity';
    declare static readonly keys: __.KeysOf<Service>;
    declare static readonly elements: __.ElementsOf<Service>;
    declare static readonly actions: {
      generateConfig:  {
        // positional
        /** (Re)generate the canonical Imposter config from the current model. */
(): Service
        // named
        /** (Re)generate the canonical Imposter config from the current model. */
({}: globalThis.Record<never, never>): Service
        // metadata (do not use)
        __parameters: globalThis.Record<never, never>, __returns: Service, __self: Service
        kind: 'action'
      }
      deploy:  {
        // positional
        /** Apply the generated config to the running engine (writes config-dir). */
(): Service
        // named
        /** Apply the generated config to the running engine (writes config-dir). */
({}: globalThis.Record<never, never>): Service
        // metadata (do not use)
        __parameters: globalThis.Record<never, never>, __returns: Service, __self: Service
        kind: 'action'
      }
      applySpec:  {
        // positional
        /** Re-apply an edited OpenAPI spec: persist it and re-derive endpoints/responses. */
(spec: string | null): Service
        // named
        /** Re-apply an edited OpenAPI spec: persist it and re-derive endpoints/responses. */
({spec}: {spec?: string | null}): Service
        // metadata (do not use)
        __parameters: {spec?: string | null}, __returns: Service, __self: Service
        kind: 'action'
      }
    };
  };
}
/** A mocked service (one API), backed by a protocol engine. */
export class Service extends _ServiceAspect(__.Entity) {}
Object.defineProperty(Service, 'name', { value: 'AdminService.Services' })
Object.defineProperty(Service, 'is_singular', { value: true })
/** A mocked service (one API), backed by a protocol engine. */
export class Services extends Array<Service> {$count?: number}
Object.defineProperty(Services, 'name', { value: 'AdminService.Services' })

// entity 'Endpoint'
export function _EndpointAspect<TBase extends new (...args: any[]) => object>(Base: TBase) {
  return class Endpoint extends Base {
    declare ID?: __.Key<string>
    declare service?: __.Association.to<Service> | null
    declare service_ID?: string | null
    declare path?: string | null
    declare method?: _imposter_lab.HttpMethod | null
    declare operationId?: string | null
    declare summary?: string | null
    declare responses?: __.Composition.of.many<Responses>
    static readonly kind: 'entity' | 'type' | 'aspect' = 'entity';
    declare static readonly keys: __.KeysOf<Endpoint>;
    declare static readonly elements: __.ElementsOf<Endpoint>;
    declare static readonly actions: globalThis.Record<never, never>;
  };
}
/** One operation (path + method) of a service. */
export class Endpoint extends _EndpointAspect(__.Entity) {}
Object.defineProperty(Endpoint, 'name', { value: 'AdminService.Endpoints' })
Object.defineProperty(Endpoint, 'is_singular', { value: true })
/** One operation (path + method) of a service. */
export class Endpoints extends Array<Endpoint> {$count?: number}
Object.defineProperty(Endpoints, 'name', { value: 'AdminService.Endpoints' })

// entity 'Respons'
export function _ResponsAspect<TBase extends new (...args: any[]) => object>(Base: TBase) {
  return class Respons extends Base {
    declare ID?: __.Key<string>
    declare endpoint?: __.Association.to<Endpoint> | null
    declare endpoint_ID?: string | null
    declare statusCode?: number | null
    declare contentType?: string | null
    declare body?: string | null
    declare isTemplate?: boolean | null
    declare delayMs?: number | null
    declare fail?: _imposter_lab.FailMode | null
    declare matchRule?: string | null
    static readonly kind: 'entity' | 'type' | 'aspect' = 'entity';
    declare static readonly keys: __.KeysOf<Respons>;
    declare static readonly elements: __.ElementsOf<Respons>;
    declare static readonly actions: globalThis.Record<never, never>;
  };
}
/** A canned response for an endpoint, optionally matched and templated. */
export class Respons extends _ResponsAspect(__.Entity) {}
Object.defineProperty(Respons, 'name', { value: 'AdminService.Responses' })
Object.defineProperty(Respons, 'is_singular', { value: true })
/** A canned response for an endpoint, optionally matched and templated. */
export class Responses extends Array<Respons> {$count?: number}
Object.defineProperty(Responses, 'name', { value: 'AdminService.Responses' })

// entity 'ConfigVersion'
export function _ConfigVersionAspect<TBase extends new (...args: any[]) => object>(Base: TBase) {
  return class ConfigVersion extends Base {
    declare ID?: __.Key<string>
    declare createdAt?: __.CdsTimestamp | null
    /** Canonical user ID */
    declare createdBy?: _.User | null
    declare modifiedAt?: __.CdsTimestamp | null
    /** Canonical user ID */
    declare modifiedBy?: _.User | null
    declare service?: __.Association.to<Service> | null
    declare service_ID?: string | null
    declare revision?: number | null
    declare configYaml?: string | null
    declare note?: string | null
    static readonly kind: 'entity' | 'type' | 'aspect' = 'entity';
    declare static readonly keys: __.KeysOf<ConfigVersion>;
    declare static readonly elements: __.ElementsOf<ConfigVersion>;
    declare static readonly actions: globalThis.Record<never, never>;
  };
}
/** Immutable snapshot of the generated Imposter config for a service. */
export class ConfigVersion extends _ConfigVersionAspect(__.Entity) {}
Object.defineProperty(ConfigVersion, 'name', { value: 'AdminService.ConfigVersions' })
Object.defineProperty(ConfigVersion, 'is_singular', { value: true })
/** Immutable snapshot of the generated Imposter config for a service. */
export class ConfigVersions extends Array<ConfigVersion> {$count?: number}
Object.defineProperty(ConfigVersions, 'name', { value: 'AdminService.ConfigVersions' })

// entity 'ImportResult'
export function _ImportResultAspect<TBase extends new (...args: any[]) => object>(Base: TBase) {
  return class ImportResult extends Base {
    declare projectId?: string | null
    declare serviceId?: string | null
    declare imported?: number | null
    declare skipped?: number | null
    static readonly kind: 'entity' | 'type' | 'aspect' = 'type';
    declare static readonly keys: __.KeysOf<ImportResult>;
    declare static readonly elements: __.ElementsOf<ImportResult>;
    declare static readonly actions: globalThis.Record<never, never>;
  };
}
/** Result of importing an OpenAPI document. */
export class ImportResult extends _ImportResultAspect(__.Entity) {}
Object.defineProperty(ImportResult, 'name', { value: 'AdminService.ImportResult' })
Object.defineProperty(ImportResult, 'is_singular', { value: true })

/**
* Import an OpenAPI (3.x / Swagger 2.0) document: create a project + service
* and populate its endpoints and responses from the spec. The "drop a spec,
* get a mock" entry point.
*/
export declare const importOpenApi:  {
  // positional
  /**
* Import an OpenAPI (3.x / Swagger 2.0) document: create a project + service
* and populate its endpoints and responses from the spec. The "drop a spec,
* get a mock" entry point.
*/
(name: string | null, spec: string | null): globalThis.Promise<ImportResult | null> | ImportResult | null
  // named
  /**
* Import an OpenAPI (3.x / Swagger 2.0) document: create a project + service
* and populate its endpoints and responses from the spec. The "drop a spec,
* get a mock" entry point.
*/
({name, spec}: {name?: string | null, spec?: string | null}): globalThis.Promise<ImportResult | null> | ImportResult | null
  // metadata (do not use)
  __parameters: {name?: string | null, spec?: string | null}, __returns: globalThis.Promise<ImportResult | null> | ImportResult | null, __self: never
  kind: 'action'
}
/**
* Import an OData EDMX document: create a project + OData service, convert the
* EDMX → CSN at ingestion and persist the CSN (source for the generic
* provider). `imported` carries the number of entities found.
*/
export declare const importEdmx:  {
  // positional
  /**
* Import an OData EDMX document: create a project + OData service, convert the
* EDMX → CSN at ingestion and persist the CSN (source for the generic
* provider). `imported` carries the number of entities found.
*/
(name: string | null, edmx: string | null): globalThis.Promise<ImportResult | null> | ImportResult | null
  // named
  /**
* Import an OData EDMX document: create a project + OData service, convert the
* EDMX → CSN at ingestion and persist the CSN (source for the generic
* provider). `imported` carries the number of entities found.
*/
({name, edmx}: {name?: string | null, edmx?: string | null}): globalThis.Promise<ImportResult | null> | ImportResult | null
  // metadata (do not use)
  __parameters: {name?: string | null, edmx?: string | null}, __returns: globalThis.Promise<ImportResult | null> | ImportResult | null, __self: never
  kind: 'action'
}
/**
* "Drop anything" entry point: sniff the content (OpenAPI/Swagger vs OData
* EDMX) and import accordingly.
*/
export declare const importSpec:  {
  // positional
  /**
* "Drop anything" entry point: sniff the content (OpenAPI/Swagger vs OData
* EDMX) and import accordingly.
*/
(name: string | null, content: string | null): globalThis.Promise<ImportResult | null> | ImportResult | null
  // named
  /**
* "Drop anything" entry point: sniff the content (OpenAPI/Swagger vs OData
* EDMX) and import accordingly.
*/
({name, content}: {name?: string | null, content?: string | null}): globalThis.Promise<ImportResult | null> | ImportResult | null
  // metadata (do not use)
  __parameters: {name?: string | null, content?: string | null}, __returns: globalThis.Promise<ImportResult | null> | ImportResult | null, __self: never
  kind: 'action'
}