namespace imposter.lab;

using { cuid, managed } from '@sap/cds/common';

/** A mock project groups several mocked services under one shareable slug. */
@assert.unique: { slug: [ slug ] }  // runtime uniqueness check (element-level @assert.unique is a no-op)
entity Projects : cuid, managed {
  slug        : String(60);  // derived from name when omitted (see handler); unique (see above)
  name        : String(120) @mandatory;
  description : String(1000);
  services    : Composition of many Services on services.project = $self;
}

/** A mocked service (one API), backed by a protocol engine. */
entity Services : cuid, managed {
  project   : Association to Projects @mandatory;
  name      : String(120) @mandatory;
  protocol  : Protocol   default #rest;
  source    : SourceKind default #scratch;
  sourceUri : String(1000);
  basePath  : String(120);
  status    : Status default #draft;
  apiKey    : String(200); // when set, the mock is gated behind this API key
  spec      : LargeString;  // REST services: the original OpenAPI/Swagger document
  wsdl      : LargeString;  // SOAP services: the original WSDL (source of truth)
  edmx      : LargeString;  // OData services: the uploaded EDMX (source of truth)
  csn       : LargeString;  // OData services: converted CSN, persisted at ingestion
  endpoints : Composition of many Endpoints      on endpoints.service = $self;
  versions  : Composition of many ConfigVersions on versions.service  = $self;
}

/** One operation (path + method) of a service. */
entity Endpoints : cuid {
  service     : Association to Services @mandatory;
  path        : String(400) @mandatory;
  method      : HttpMethod default #GET;
  operationId : String(120);
  summary     : String(400);
  responses   : Composition of many Responses on responses.endpoint = $self;
}

/** A canned response for an endpoint, optionally matched and templated. */
entity Responses : cuid {
  endpoint    : Association to Endpoints @mandatory;
  statusCode  : Integer default 200;
  contentType : String(120) default 'application/json';
  body        : LargeString;
  isTemplate  : Boolean default false;
  delayMs     : Integer default 0;
  fail        : FailMode;     // chaos: failure simulation
  matchRule   : LargeString;  // JSON rule: path/query/header/body matchers
  priority    : Integer default 0;  // matching order (lower = tried first)
}

type FailMode : String enum { EmptyResponse; CloseConnection; }

/** Immutable snapshot of the generated Imposter config for a service. */
entity ConfigVersions : cuid, managed {
  service    : Association to Services @mandatory;
  revision   : Integer @mandatory;
  configYaml : LargeString;
  note       : String(400);
}

type Protocol   : String enum { rest; soap; odata };
type SourceKind : String enum { openapi; wsdl; edmx; scratch };
type Status     : String enum { draft; deploying; live; error };  // deploying = in-progress, set during deploy until the data-plane confirms
type HttpMethod : String enum { GET; POST; PUT; DELETE; PATCH; HEAD; OPTIONS };
