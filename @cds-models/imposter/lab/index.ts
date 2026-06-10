// This is an automatically generated file. Please do not change its contents manually!
import * as _ from './../..';
import * as __ from './../../_';

// enum
export const FailMode = {
  EmptyResponse: "EmptyResponse",
  CloseConnection: "CloseConnection",
} as const;
export type FailMode = "EmptyResponse" | "CloseConnection"

// enum
export const Protocol = {
  rest: "rest",
  soap: "soap",
  odata: "odata",
} as const;
export type Protocol = "rest" | "soap" | "odata"

// enum
export const SourceKind = {
  openapi: "openapi",
  wsdl: "wsdl",
  edmx: "edmx",
  scratch: "scratch",
} as const;
export type SourceKind = "openapi" | "wsdl" | "edmx" | "scratch"

// enum
export const Status = {
  draft: "draft",
  live: "live",
  error: "error",
} as const;
export type Status = "draft" | "live" | "error"

// enum
export const HttpMethod = {
  GET: "GET",
  POST: "POST",
  PUT: "PUT",
  DELETE: "DELETE",
  PATCH: "PATCH",
  HEAD: "HEAD",
  OPTIONS: "OPTIONS",
} as const;
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | "HEAD" | "OPTIONS"

// entity 'Project'
export function _ProjectAspect<TBase extends new (...args: any[]) => object>(Base: TBase) {
  return class Project extends _._cuidAspect(_._managedAspect(Base)) {
    declare slug?: string | null
    declare name?: string | null
    declare description?: string | null
    declare services?: __.Composition.of.many<Services>
    static override readonly kind: 'entity' | 'type' | 'aspect' = 'entity';
    declare static readonly keys: __.KeysOf<Project> & typeof _.cuid.keys;
    declare static readonly elements: __.ElementsOf<Project>;
    declare static readonly actions: typeof _.managed.actions & typeof _.cuid.actions & globalThis.Record<never, never>;
  };
}
/** A mock project groups several mocked services under one shareable slug. */
export class Project extends _ProjectAspect(__.Entity) {}
Object.defineProperty(Project, 'name', { value: 'imposter.lab.Projects' })
Object.defineProperty(Project, 'is_singular', { value: true })
/** A mock project groups several mocked services under one shareable slug. */
export class Projects extends Array<Project> {$count?: number}
Object.defineProperty(Projects, 'name', { value: 'imposter.lab.Projects' })

// entity 'Service'
export function _ServiceAspect<TBase extends new (...args: any[]) => object>(Base: TBase) {
  return class Service extends _._cuidAspect(_._managedAspect(Base)) {
    declare project?: __.Association.to<Project> | null
    declare project_ID?: string | null
    declare name?: string | null
    declare protocol?: Protocol | null
    declare source?: SourceKind | null
    declare sourceUri?: string | null
    declare basePath?: string | null
    declare status?: Status | null
    declare apiKey?: string | null
    declare spec?: string | null
    declare edmx?: string | null
    declare csn?: string | null
    declare endpoints?: __.Composition.of.many<Endpoints>
    declare versions?: __.Composition.of.many<ConfigVersions>
    static override readonly kind: 'entity' | 'type' | 'aspect' = 'entity';
    declare static readonly keys: __.KeysOf<Service> & typeof _.cuid.keys;
    declare static readonly elements: __.ElementsOf<Service>;
    declare static readonly actions: typeof _.managed.actions & typeof _.cuid.actions & globalThis.Record<never, never>;
  };
}
/** A mocked service (one API), backed by a protocol engine. */
export class Service extends _ServiceAspect(__.Entity) {}
Object.defineProperty(Service, 'name', { value: 'imposter.lab.Services' })
Object.defineProperty(Service, 'is_singular', { value: true })
/** A mocked service (one API), backed by a protocol engine. */
export class Services extends Array<Service> {$count?: number}
Object.defineProperty(Services, 'name', { value: 'imposter.lab.Services' })

// entity 'Endpoint'
export function _EndpointAspect<TBase extends new (...args: any[]) => object>(Base: TBase) {
  return class Endpoint extends _._cuidAspect(Base) {
    declare service?: __.Association.to<Service> | null
    declare service_ID?: string | null
    declare path?: string | null
    declare method?: HttpMethod | null
    declare operationId?: string | null
    declare summary?: string | null
    declare responses?: __.Composition.of.many<Responses>
    static override readonly kind: 'entity' | 'type' | 'aspect' = 'entity';
    declare static readonly keys: __.KeysOf<Endpoint> & typeof _.cuid.keys;
    declare static readonly elements: __.ElementsOf<Endpoint>;
    declare static readonly actions: typeof _.cuid.actions & globalThis.Record<never, never>;
  };
}
/** One operation (path + method) of a service. */
export class Endpoint extends _EndpointAspect(__.Entity) {}
Object.defineProperty(Endpoint, 'name', { value: 'imposter.lab.Endpoints' })
Object.defineProperty(Endpoint, 'is_singular', { value: true })
/** One operation (path + method) of a service. */
export class Endpoints extends Array<Endpoint> {$count?: number}
Object.defineProperty(Endpoints, 'name', { value: 'imposter.lab.Endpoints' })

// entity 'Respons'
export function _ResponsAspect<TBase extends new (...args: any[]) => object>(Base: TBase) {
  return class Respons extends _._cuidAspect(Base) {
    declare endpoint?: __.Association.to<Endpoint> | null
    declare endpoint_ID?: string | null
    declare statusCode?: number | null
    declare contentType?: string | null
    declare body?: string | null
    declare isTemplate?: boolean | null
    declare delayMs?: number | null
    declare fail?: FailMode | null
    declare matchRule?: string | null
    static override readonly kind: 'entity' | 'type' | 'aspect' = 'entity';
    declare static readonly keys: __.KeysOf<Respons> & typeof _.cuid.keys;
    declare static readonly elements: __.ElementsOf<Respons>;
    declare static readonly actions: typeof _.cuid.actions & globalThis.Record<never, never>;
  };
}
/** A canned response for an endpoint, optionally matched and templated. */
export class Respons extends _ResponsAspect(__.Entity) {}
Object.defineProperty(Respons, 'name', { value: 'imposter.lab.Responses' })
Object.defineProperty(Respons, 'is_singular', { value: true })
/** A canned response for an endpoint, optionally matched and templated. */
export class Responses extends Array<Respons> {$count?: number}
Object.defineProperty(Responses, 'name', { value: 'imposter.lab.Responses' })

// entity 'ConfigVersion'
export function _ConfigVersionAspect<TBase extends new (...args: any[]) => object>(Base: TBase) {
  return class ConfigVersion extends _._cuidAspect(_._managedAspect(Base)) {
    declare service?: __.Association.to<Service> | null
    declare service_ID?: string | null
    declare revision?: number | null
    declare configYaml?: string | null
    declare note?: string | null
    static override readonly kind: 'entity' | 'type' | 'aspect' = 'entity';
    declare static readonly keys: __.KeysOf<ConfigVersion> & typeof _.cuid.keys;
    declare static readonly elements: __.ElementsOf<ConfigVersion>;
    declare static readonly actions: typeof _.managed.actions & typeof _.cuid.actions & globalThis.Record<never, never>;
  };
}
/** Immutable snapshot of the generated Imposter config for a service. */
export class ConfigVersion extends _ConfigVersionAspect(__.Entity) {}
Object.defineProperty(ConfigVersion, 'name', { value: 'imposter.lab.ConfigVersions' })
Object.defineProperty(ConfigVersion, 'is_singular', { value: true })
/** Immutable snapshot of the generated Imposter config for a service. */
export class ConfigVersions extends Array<ConfigVersion> {$count?: number}
Object.defineProperty(ConfigVersions, 'name', { value: 'imposter.lab.ConfigVersions' })
