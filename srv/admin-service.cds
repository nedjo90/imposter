using { imposter.lab as db } from '../db/schema';

/**
 * Control-plane service: manage mock projects, services, endpoints and the
 * generated Imposter configuration. Restricted to authenticated users
 * (mocked auth in dev, XSUAA in production).
 */
// Draft is intentionally NOT enabled on this control-plane: Projects, Services,
// Endpoints and Responses are all exposed top-level (standalone Fiori Elements
// list/object pages) AND linked by compositions with bound actions on the
// children. CAP forbids draft roots whose compositions reach separately-exposed
// (hence implicitly draft-enabled) children, so we model a flat, directly
// editable aggregate. Draft can be reintroduced later by collapsing the tree
// into a single root accessed purely by navigation.
service AdminService @(path: '/admin', requires: 'authenticated-user') {

  entity Projects as projection on db.Projects actions {
    action fork(targetSlug : String) returns Projects;
  };

  entity Services as projection on db.Services actions {
    /** (Re)generate the canonical Imposter config from the current model. */
    action generateConfig() returns Services;
    /** Apply the generated config to the running engine (writes config-dir). */
    action deploy()         returns Services;
    /** Re-apply an edited OpenAPI spec: persist it and re-derive endpoints/responses. */
    action applySpec(spec : LargeString) returns Services;
    /** Re-apply an edited WSDL: persist it and re-derive endpoints from operations. */
    action applyWsdl(wsdl : LargeString) returns Services;
    /** Download the stored Imposter YAML of a past config revision (read-only; no side effects). */
    action downloadConfig(revision : Integer) returns LargeString;
    /** Restore a past config revision: re-materialise its YAML + redeploy, recording a new revision. */
    action restoreConfig(revision : Integer) returns Services;
    /** Textual line diff between two stored config revisions (read-only; no side effects). */
    action diffConfig(revisionA : Integer, revisionB : Integer) returns LargeString;
  };

  entity Endpoints      as projection on db.Endpoints;

  entity Responses as projection on db.Responses actions {
    /** Clone this response (body/matching/chaos) onto the same endpoint. */
    action duplicate() returns Responses;
    /** Add a sibling error response (RFC 7807 / SOAP Fault) for a fixed code. */
    action addErrorVariant(statusCode : Integer @Common.ValueListWithFixedValues) returns Responses;
    /** Flip the isTemplate flag. */
    action toggleTemplate() returns Responses;
    /** Move this response earlier in the matching order. */
    action moveUp()   returns Responses;
    /** Move this response later in the matching order. */
    action moveDown() returns Responses;
  };

  @readonly
  entity ConfigVersions as projection on db.ConfigVersions;

  /** Result of importing an OpenAPI document. */
  type ImportResult {
    projectId : UUID;
    serviceId : UUID;
    imported  : Integer;
    skipped   : Integer;
  }

  /**
   * Import an OpenAPI (3.x / Swagger 2.0) document: create a project + service
   * and populate its endpoints and responses from the spec. The "drop a spec,
   * get a mock" entry point.
   */
  action importOpenApi(name : String, spec : LargeString) returns ImportResult;

  /**
   * Import an OData EDMX document: create a project + OData service, convert the
   * EDMX → CSN at ingestion and persist the CSN (source for the generic
   * provider). `imported` carries the number of entities found.
   */
  action importEdmx(name : String, edmx : LargeString) returns ImportResult;

  /**
   * Import a WSDL (SOAP) document: create a project + SOAP service, store the
   * WSDL and derive one endpoint per operation. `imported` carries the operation
   * count.
   */
  action importWsdl(name : String, wsdl : LargeString) returns ImportResult;

  /**
   * Convert a WSDL to an OpenAPI document (for the Swagger viewer). Pure, no
   * side effects, but modelled as an action so the WSDL travels in the request
   * body (used for the live preview while editing the WSDL).
   */
  action convertWsdlToOpenApi(wsdl : LargeString) returns LargeString;

  /**
   * "Drop anything" entry point: sniff the content (OpenAPI/Swagger vs OData
   * EDMX vs WSDL/SOAP) and import accordingly.
   */
  action importSpec(name : String, content : LargeString) returns ImportResult;
}
