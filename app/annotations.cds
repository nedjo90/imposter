using { AdminService } from '../srv/admin-service';

//
// ─── Projects ────────────────────────────────────────────────────────────────
//
annotate AdminService.Projects with @(
  UI: {
    HeaderInfo: {
      $Type         : 'UI.HeaderInfoType',
      TypeName      : '{i18n>Project}',
      TypeNamePlural: '{i18n>Projects}',
      Title         : { Value: name },
      Description   : { Value: slug }
    },
    // U04 — health as a coloured DataPoint (ObjectStatus in the line).
    DataPoint #Health: {
      Value      : healthText,
      Criticality: healthCriticality,
      Title      : '{i18n>Health}'
    },
    // U17 — KPI tiles in the Project Object Page header.
    DataPoint #ServiceCount:  { Value: serviceCount,  Title: '{i18n>Services}' },
    DataPoint #EndpointCount: { Value: endpointCount, Title: '{i18n>Endpoints}' },
    HeaderFacets: [
      { $Type: 'UI.ReferenceFacet', ID: 'hfHealth',    Target: '@UI.DataPoint#Health' },
      { $Type: 'UI.ReferenceFacet', ID: 'hfServices',  Target: '@UI.DataPoint#ServiceCount' },
      { $Type: 'UI.ReferenceFacet', ID: 'hfEndpoints', Target: '@UI.DataPoint#EndpointCount' }
    ],
    SelectionFields: [ name, slug, modifiedAt ],
    // U02/U08 — most-recently-changed first by default.
    PresentationVariant: {
      SortOrder      : [ { Property: modifiedAt, Descending: true } ],
      Visualizations : [ '@UI.LineItem' ]
    },
    LineItem: [
      { Value: name,          Label: '{i18n>Name}' },
      { Value: slug,          Label: '{i18n>Slug}' },
      { Value: serviceCount,  Label: '{i18n>Services}' },   // U04 scope
      { Value: endpointCount, Label: '{i18n>Endpoints}' },  // U04 scope
      { $Type: 'UI.DataFieldForAnnotation', Target: '@UI.DataPoint#Health', Label: '{i18n>Health}' },
      { Value: modifiedAt,    Label: '{i18n>Modified}' }     // U02 recency
    ],
    Facets: [
      { $Type: 'UI.ReferenceFacet', ID: 'General',  Label: '{i18n>General}',  Target: '@UI.FieldGroup#General' },
      { $Type: 'UI.ReferenceFacet', ID: 'Services', Label: '{i18n>Services}', Target: 'services/@UI.LineItem' }
    ],
    FieldGroup #General: {
      Data: [
        { Value: name },
        { Value: slug },
        { Value: description }
      ]
    }
  }
) {
  name @title: '{i18n>Name}';
  slug @title: '{i18n>Slug}';
  description @title: '{i18n>Description}'  @UI.MultiLineText;
};

// U04 — display-only scope counts + health (populated in srv after READ).
extend projection AdminService.Projects with {
  virtual null as serviceCount      : Integer @title: '{i18n>Services}'  @Core.Computed,
  virtual null as endpointCount     : Integer @title: '{i18n>Endpoints}' @Core.Computed,
  virtual null as healthCriticality : Integer @Core.Computed,
  virtual null as healthText        : String  @title: '{i18n>Health}'    @Core.Computed,
  // U04 lot L — status mix for the Harvey-Ball micro-chart.
  virtual null as live  : Integer @Core.Computed,
  virtual null as draft : Integer @Core.Computed,
  virtual null as error : Integer @Core.Computed,
  virtual null as total : Integer @Core.Computed,
  // U18 — protocol mix for the donut micro-chart.
  virtual null as restCount  : Integer @Core.Computed,
  virtual null as soapCount   : Integer @Core.Computed,
  virtual null as odataCount  : Integer @Core.Computed
}

//
// ─── Services ────────────────────────────────────────────────────────────────
//
annotate AdminService.Services with @(
  UI: {
    HeaderInfo: {
      $Type         : 'UI.HeaderInfoType',
      TypeName      : '{i18n>Service}',
      TypeNamePlural: '{i18n>Services}',
      Title         : { Value: name },
      Description   : { Value: protocol }
    },
    SelectionFields: [ name, protocol, status, source, modifiedAt ],
    // U02/U08 — most-recently-changed first by default.
    PresentationVariant: {
      SortOrder      : [ { Property: modifiedAt, Descending: true } ],
      Visualizations : [ '@UI.LineItem' ]
    },
    // U37 — is the service ready to deploy?
    DataPoint #Deployable: { Value: deployableText, Criticality: deployableCriticality, Title: '{i18n>Deployable}' },
    // U19 — status + deployability as header KPIs on the Service Object Page.
    DataPoint #Status: { Value: status, Criticality: statusCriticality, Title: '{i18n>Status}' },
    // U36 — coverage as a header progress indicator.
    DataPoint #Coverage: { Value: coverage, Title: '{i18n>Coverage}', Visualization: #Progress, TargetValue: 100 },
    HeaderFacets: [
      { $Type: 'UI.ReferenceFacet', ID: 'hfStatus',     Target: '@UI.DataPoint#Status' },
      { $Type: 'UI.ReferenceFacet', ID: 'hfDeployable', Target: '@UI.DataPoint#Deployable' },
      { $Type: 'UI.ReferenceFacet', ID: 'hfCoverage',   Target: '@UI.DataPoint#Coverage' }
    ],
    LineItem: [
      { Value: name,          Label: '{i18n>Name}' },
      { Value: protocol,      Label: '{i18n>Protocol}' },
      { Value: basePath,      Label: '{i18n>BasePath}' },
      { Value: status,        Label: '{i18n>Status}', Criticality: statusCriticality },
      { Value: endpointCount, Label: '{i18n>Endpoints}' },       // U04
      { Value: currentRevision, Label: '{i18n>Revision}' },      // U04
      { $Type: 'UI.DataFieldForAnnotation', Target: '@UI.DataPoint#Coverage',   Label: '{i18n>Coverage}' },   // U35/U36
      { $Type: 'UI.DataFieldForAnnotation', Target: '@UI.DataPoint#Deployable', Label: '{i18n>Deployable}' }, // U37
      { Value: modifiedAt,    Label: '{i18n>Modified}' },         // U02
      // Lifecycle actions as STANDARD FE bound actions — FE wires them natively
      // and reliably (single set, no custom handler). The duplicate set used to
      // come from the custom MassLifecycleHandler toolbar actions in the manifest,
      // which were removed because they did not reliably resolve the selection.
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.generateConfig', Label: '{i18n>GenerateConfig}' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.deploy',         Label: '{i18n>Deploy}' }
    ],
    // U03 quick-view SelectionVariants (#Draft/#Live/#Error) removed with the
    // unreachable ServicesList List Report (review 3.6); they were referenced
    // only by that target's quickVariantSelection. The Overview wave's "all
    // services" cards use the independent OVP-prefixed variants.
    Facets: [
      { $Type: 'UI.ReferenceFacet', ID: 'General',   Label: '{i18n>General}',        Target: '@UI.FieldGroup#General' },
      { $Type: 'UI.ReferenceFacet', ID: 'Endpoints', Label: '{i18n>Endpoints}',      Target: 'endpoints/@UI.LineItem' },
      { $Type: 'UI.ReferenceFacet', ID: 'Versions',  Label: '{i18n>ConfigVersions}', Target: 'versions/@UI.LineItem' } // U34
    ],
    FieldGroup #General: {
      Data: [
        { Value: name },
        { Value: protocol },
        { Value: source },
        { Value: sourceUri },
        { Value: basePath },
        { Value: status },
        { Value: apiKey }   // U16 — the per-service API key, editable
      ]
    }
  }
) {
  name     @title: '{i18n>Name}';
  protocol @title: '{i18n>Protocol}' @Common.ValueListWithFixedValues;  // U01
  source   @title: '{i18n>Source}'   @Common.ValueListWithFixedValues;  // U01
  sourceUri @title: '{i18n>SourceURI}';
  basePath @title: '{i18n>BasePath}';
  status   @title: '{i18n>Status}'   @Common.ValueListWithFixedValues;  // U01
  apiKey   @title: '{i18n>APIKey}';                                     // U16
  csn      @readonly;                                            // U16 — derived, not hand-edited
  // U14 — show the parent project's name, never its UUID.
  project  @Common.Text: project.name  @Common.TextArrangement: #TextOnly;
};

// Criticality (1 red / 2 yellow / 3 green) + scope counts — populated in srv
// after READ. NOTE: a `virtual (case…) as x` projection compiles but is never
// evaluated at runtime (the `virtual` keyword means app-managed), so these are
// declared display-only and filled by the after('READ') handler.
extend projection AdminService.Services with {
  virtual null as statusCriticality : Integer @Core.Computed,
  virtual null as endpointCount     : Integer @title: '{i18n>Endpoints}' @Core.Computed,
  virtual null as responseCount     : Integer @title: '{i18n>Responses}' @Core.Computed,
  virtual null as currentRevision   : Integer @title: '{i18n>Revision}'  @Core.Computed,
  // U37/U20 — deployability (populated after READ).
  virtual null as deployable            : Boolean @Core.Computed,
  virtual null as deployableText        : String  @title: '{i18n>Deployable}' @Core.Computed,
  virtual null as deployableCriticality : Integer @Core.Computed,
  virtual null as coverage              : Integer @title: '{i18n>Coverage}' @Core.Computed,  // U36
  // Vague 3.4 — protocol-aware editor source: the CodeEditor binds {editorSource}
  // (= spec | wsdl | edmx) and {editorLanguage} (= json | xml) directly, instead of
  // the old core:require formatter hack. Populated in the after('READ') handler.
  virtual null as editorSource          : LargeString @Core.Computed,
  virtual null as editorLanguage        : String      @Core.Computed,
  // Swagger preview source for the ApiExplorer: REST = spec; SOAP = WSDL→OpenAPI
  // (converted server-side at READ); OData = '' (no Swagger for EDMX).
  virtual null as previewSpec           : LargeString @Core.Computed
}

//
// ─── Endpoints ───────────────────────────────────────────────────────────────
//
annotate AdminService.Endpoints with @(
  UI: {
    // U21 — header so the Endpoint Object Page reads "GET /orders".
    HeaderInfo: {
      $Type         : 'UI.HeaderInfoType',
      TypeName      : '{i18n>Endpoint}',
      TypeNamePlural: '{i18n>Endpoints}',
      Title         : { Value: path },
      Description   : { Value: method }
    },
    // U31 — response count as a header KPI.
    DataPoint #Responses: { Value: responseCount, Title: '{i18n>Responses}' },
    HeaderFacets: [ { $Type: 'UI.ReferenceFacet', ID: 'hfEpResponses', Target: '@UI.DataPoint#Responses' } ],
    LineItem: [
      { Value: method,        Label: '{i18n>Method}' },
      { Value: path,          Label: '{i18n>Path}' },
      { Value: operationId,   Label: '{i18n>Operation}' },
      { Value: responseCount, Label: '{i18n>Responses}' }, // U31
      { Value: summary,       Label: '{i18n>Summary}' }
    ],
    Facets: [
      { $Type: 'UI.ReferenceFacet', ID: 'General',   Label: '{i18n>General}',   Target: '@UI.FieldGroup#General' },
      { $Type: 'UI.ReferenceFacet', ID: 'Responses', Label: '{i18n>Responses}', Target: 'responses/@UI.LineItem' }
    ],
    FieldGroup #General: {
      Data: [
        { Value: method },
        { Value: path },
        { Value: operationId },
        { Value: summary }
      ]
    }
  }
) {
  method      @title: '{i18n>Method}' @Common.ValueListWithFixedValues;  // U01
  path        @title: '{i18n>Path}';
  operationId @title: '{i18n>Operation}';
  summary     @title: '{i18n>Summary}';
};

// U31 — response count per endpoint (populated after READ).
extend projection AdminService.Endpoints with {
  virtual null as responseCount : Integer @title: '{i18n>Responses}' @Core.Computed
}

//
// ─── Responses ───────────────────────────────────────────────────────────────
//
annotate AdminService.Responses with @(
  UI: {
    // U21 — Response Object Page header "200 · application/json".
    HeaderInfo: {
      $Type         : 'UI.HeaderInfoType',
      TypeName      : '{i18n>Response}',
      TypeNamePlural: '{i18n>Responses}',
      Title         : { Value: statusCode },
      Description   : { Value: contentType }
    },
    LineItem: [
      { Value: statusCode,  Label: '{i18n>Status}', Criticality: statusCriticality }, // U05/U28
      { Value: contentType, Label: '{i18n>ContentType}' },
      { Value: delayMs,     Label: '{i18n>DelayMs}', Criticality: delayCriticality }, // U15
      { Value: isTemplate,  Label: '{i18n>Template}' },
      // U28/U30 — contextual authoring actions.
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.duplicate',       Label: '{i18n>Duplicate}' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.addErrorVariant', Label: '{i18n>AddErrorVariant}' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.toggleTemplate',  Label: '{i18n>ToggleTemplate}' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.moveUp',          Label: '{i18n>MoveUp}' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.moveDown',        Label: '{i18n>MoveDown}' }
    ],
    Identification: [
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.duplicate',       Label: '{i18n>Duplicate}' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.addErrorVariant', Label: '{i18n>AddErrorVariant}' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.toggleTemplate',  Label: '{i18n>ToggleTemplate}' }
    ],
    // U30/U26/U27 — responses ordered by matching priority then status code.
    PresentationVariant: {
      SortOrder      : [ { Property: priority, Descending: false }, { Property: statusCode, Descending: false } ],
      Visualizations : [ '@UI.LineItem' ]
    },
    // U22 — four semantic sections: Identity / Body / Matching / Chaos.
    Facets: [
      { $Type: 'UI.ReferenceFacet', ID: 'Identity', Label: '{i18n>Identity}', Target: '@UI.FieldGroup#Identity' },
      { $Type: 'UI.ReferenceFacet', ID: 'Body',     Label: '{i18n>Body}',     Target: '@UI.FieldGroup#Body' },
      { $Type: 'UI.ReferenceFacet', ID: 'Matching', Label: '{i18n>Matching}', Target: '@UI.FieldGroup#Matching' },
      { $Type: 'UI.ReferenceFacet', ID: 'Chaos',    Label: '{i18n>Chaos}',    Target: '@UI.FieldGroup#Chaos' }
    ],
    FieldGroup #Identity: { Data: [ { Value: statusCode }, { Value: contentType }, { Value: isTemplate } ] },
    FieldGroup #Body:     { Data: [ { Value: body } ] },
    FieldGroup #Matching: { Data: [ { Value: matchRule } ] },
    FieldGroup #Chaos: {
      Data: [
        { $Type: 'UI.DataFieldForAnnotation', Target: '@UI.DataPoint#Delay', Label: '{i18n>Latency}' },
        { Value: delayMs },
        { Value: fail }
      ]
    },
    DataPoint #Delay: { Value: delayMs, Title: '{i18n>LatencyMs}', Criticality: delayCriticality }
  }
) {
  statusCode  @title: '{i18n>StatusCode}';
  contentType @title: '{i18n>ContentType}';
  body        @title: '{i18n>Body}'  @UI.MultiLineText;
  isTemplate  @title: '{i18n>Template}';
  delayMs     @title: '{i18n>DelayMs}';
  fail        @title: '{i18n>FailureMode}' @Common.ValueListWithFixedValues;  // U01
  priority    @title: '{i18n>Priority}';                                      // U30
  matchRule   @title: '{i18n>MatchRule}'  @UI.MultiLineText;  // U22 — expose matchRule
};

// U05/U22/U28 — response criticalities (populated in srv after READ; see note
// on Services above — computed `virtual (case…)` projections are not evaluated).
extend projection AdminService.Responses with {
  virtual null as statusCriticality : Integer @Core.Computed,
  virtual null as delayCriticality  : Integer @Core.Computed
}

//
// ─── ConfigVersions — U12: an immutable audit snapshot ───────────────────────
//
annotate AdminService.ConfigVersions with @(
  UI: {
    // U34 — visible revision history on the Service Object Page.
    LineItem: [
      { Value: revision,  Label: '{i18n>Revision}' },
      { Value: note,      Label: '{i18n>Note}' },
      { Value: createdAt, Label: '{i18n>Created}' }
    ]
  },
  Capabilities: {
    InsertRestrictions: { Insertable: false },
    UpdateRestrictions: { Updatable: false },
    DeleteRestrictions: { Deletable: false }
  }
) {
  revision @title: '{i18n>Revision}';
  note     @title: '{i18n>Note}';
};

//
// ─── Services: actions on the Object Page header ─────────────────────────────
//
annotate AdminService.Services with @(
  UI.Identification: [
    { $Type: 'UI.DataFieldForAction', Action: 'AdminService.generateConfig', Label: '{i18n>GenerateConfig}' },
    { $Type: 'UI.DataFieldForAction', Action: 'AdminService.deploy',         Label: '{i18n>Deploy}' },
    // Piece 07 §3 — act on the config history (revision passed via the action's
    // parameter dialog). Download a revision's YAML, restore a past revision
    // (redeploys + records a new revision), diff two revisions.
    { $Type: 'UI.DataFieldForAction', Action: 'AdminService.downloadConfig', Label: '{i18n>DownloadConfig}' },
    { $Type: 'UI.DataFieldForAction', Action: 'AdminService.restoreConfig',  Label: '{i18n>RestoreRevision}' },
    { $Type: 'UI.DataFieldForAction', Action: 'AdminService.diffConfig',     Label: '{i18n>DiffRevisions}' }
  ]
);

// U07 — QuickView popovers (hover/click a Service or Project for a summary card).
annotate AdminService.Services with @(
  UI.QuickViewFacets: [ { $Type: 'UI.ReferenceFacet', ID: 'svcQV', Target: '@UI.FieldGroup#QuickView' } ],
  UI.FieldGroup #QuickView: { Data: [ { Value: name }, { Value: protocol }, { Value: status }, { Value: basePath } ] }
);
annotate AdminService.Projects with @(
  UI.QuickViewFacets: [ { $Type: 'UI.ReferenceFacet', ID: 'projQV', Target: '@UI.FieldGroup#QuickView' } ],
  UI.FieldGroup #QuickView: { Data: [ { Value: name }, { Value: slug }, { Value: healthText } ] }
);

// U25 — after deploy/generateConfig, re-fetch status + its (after-READ) criticality
// so the row's colour flips live, without a manual refresh.
annotate AdminService.Services with actions {
  deploy @(
    Core.OperationAvailable : deployable,  // U20 — disabled until deployable
    Common.SideEffects #onDeploy : { TargetProperties : [ '_it/status', '_it/statusCriticality' ] }
  );
  generateConfig @(
    Core.OperationAvailable : deployable,  // U20
    Common.SideEffects #onGen : { TargetProperties : [ '_it/status', '_it/statusCriticality', '_it/currentRevision' ] }
  );
  // Piece 07 §3 — restore re-applies a past revision, redeploys and appends a new
  // revision, so refresh status + currentRevision (and re-read the versions list).
  restoreConfig @(
    Common.SideEffects #onRestore : { TargetProperties : [ '_it/status', '_it/statusCriticality', '_it/currentRevision' ], TargetEntities : [ '_it/versions' ] }
  );
};
