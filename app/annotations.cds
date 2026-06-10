using { AdminService } from '../srv/admin-service';

//
// ─── Projects ────────────────────────────────────────────────────────────────
//
annotate AdminService.Projects with @(
  UI: {
    HeaderInfo: {
      $Type         : 'UI.HeaderInfoType',
      TypeName      : 'Project',
      TypeNamePlural: 'Projects',
      Title         : { Value: name },
      Description   : { Value: slug }
    },
    // U04 — health as a coloured DataPoint (ObjectStatus in the line).
    DataPoint #Health: {
      Value      : healthText,
      Criticality: healthCriticality,
      Title      : 'Health'
    },
    // U17 — KPI tiles in the Project Object Page header.
    DataPoint #ServiceCount:  { Value: serviceCount,  Title: 'Services' },
    DataPoint #EndpointCount: { Value: endpointCount, Title: 'Endpoints' },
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
      { Value: name,          Label: 'Name' },
      { Value: slug,          Label: 'Slug' },
      { Value: serviceCount,  Label: 'Services' },   // U04 scope
      { Value: endpointCount, Label: 'Endpoints' },  // U04 scope
      { $Type: 'UI.DataFieldForAnnotation', Target: '@UI.DataPoint#Health', Label: 'Health' },
      { Value: modifiedAt,    Label: 'Modified' }     // U02 recency
    ],
    Facets: [
      { $Type: 'UI.ReferenceFacet', ID: 'General',  Label: 'General',  Target: '@UI.FieldGroup#General' },
      { $Type: 'UI.ReferenceFacet', ID: 'Services', Label: 'Services', Target: 'services/@UI.LineItem' }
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
  name @title: 'Name';
  slug @title: 'Slug';
  description @title: 'Description'  @UI.MultiLineText;
};

// U04 — display-only scope counts + health (populated in srv after READ).
extend projection AdminService.Projects with {
  virtual null as serviceCount      : Integer @title: 'Services'  @Core.Computed,
  virtual null as endpointCount     : Integer @title: 'Endpoints' @Core.Computed,
  virtual null as healthCriticality : Integer @Core.Computed,
  virtual null as healthText        : String  @title: 'Health'    @Core.Computed,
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
      TypeName      : 'Service',
      TypeNamePlural: 'Services',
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
    DataPoint #Deployable: { Value: deployableText, Criticality: deployableCriticality, Title: 'Deployable' },
    // U19 — status + deployability as header KPIs on the Service Object Page.
    DataPoint #Status: { Value: status, Criticality: statusCriticality, Title: 'Status' },
    // U36 — coverage as a header progress indicator.
    DataPoint #Coverage: { Value: coverage, Title: 'Coverage', Visualization: #Progress, TargetValue: 100 },
    HeaderFacets: [
      { $Type: 'UI.ReferenceFacet', ID: 'hfStatus',     Target: '@UI.DataPoint#Status' },
      { $Type: 'UI.ReferenceFacet', ID: 'hfDeployable', Target: '@UI.DataPoint#Deployable' },
      { $Type: 'UI.ReferenceFacet', ID: 'hfCoverage',   Target: '@UI.DataPoint#Coverage' }
    ],
    LineItem: [
      { Value: name,          Label: 'Name' },
      { Value: protocol,      Label: 'Protocol' },
      { Value: basePath,      Label: 'Base path' },
      { Value: status,        Label: 'Status', Criticality: statusCriticality },
      { Value: endpointCount, Label: 'Endpoints' },       // U04
      { Value: currentRevision, Label: 'Revision' },      // U04
      { $Type: 'UI.DataFieldForAnnotation', Target: '@UI.DataPoint#Coverage',   Label: 'Coverage' },   // U35/U36
      { $Type: 'UI.DataFieldForAnnotation', Target: '@UI.DataPoint#Deployable', Label: 'Deployable' }, // U37
      { Value: modifiedAt,    Label: 'Modified' },         // U02
      // Lifecycle actions as STANDARD FE bound actions — FE wires them natively
      // and reliably (single set, no custom handler). The duplicate set used to
      // come from the custom MassLifecycleHandler toolbar actions in the manifest,
      // which were removed because they did not reliably resolve the selection.
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.generateConfig', Label: 'Generate config' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.deploy',         Label: 'Deploy' }
    ],
    // U03 — quick views by lifecycle (tabs with counts in the List Report).
    SelectionVariant #Draft: {
      Text: 'Draft',
      SelectOptions: [ { $Type: 'UI.SelectOptionType', PropertyName: status, Ranges: [ { Sign: #I, Option: #EQ, Low: 'draft' } ] } ]
    },
    SelectionVariant #Live: {
      Text: 'Live',
      SelectOptions: [ { $Type: 'UI.SelectOptionType', PropertyName: status, Ranges: [ { Sign: #I, Option: #EQ, Low: 'live' } ] } ]
    },
    SelectionVariant #Error: {
      Text: 'Erreur',
      SelectOptions: [ { $Type: 'UI.SelectOptionType', PropertyName: status, Ranges: [ { Sign: #I, Option: #EQ, Low: 'error' } ] } ]
    },
    Facets: [
      { $Type: 'UI.ReferenceFacet', ID: 'General',   Label: 'General',        Target: '@UI.FieldGroup#General' },
      { $Type: 'UI.ReferenceFacet', ID: 'Endpoints', Label: 'Endpoints',      Target: 'endpoints/@UI.LineItem' },
      { $Type: 'UI.ReferenceFacet', ID: 'Versions',  Label: 'Config versions', Target: 'versions/@UI.LineItem' } // U34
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
  name     @title: 'Name';
  protocol @title: 'Protocol' @Common.ValueListWithFixedValues;  // U01
  source   @title: 'Source'   @Common.ValueListWithFixedValues;  // U01
  sourceUri @title: 'Source URI';
  basePath @title: 'Base path';
  status   @title: 'Status'   @Common.ValueListWithFixedValues;  // U01
  apiKey   @title: 'API key';                                    // U16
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
  virtual null as endpointCount     : Integer @title: 'Endpoints' @Core.Computed,
  virtual null as responseCount     : Integer @title: 'Responses' @Core.Computed,
  virtual null as currentRevision   : Integer @title: 'Revision'  @Core.Computed,
  // U37/U20 — deployability (populated after READ).
  virtual null as deployable            : Boolean @Core.Computed,
  virtual null as deployableText        : String  @title: 'Deployable' @Core.Computed,
  virtual null as deployableCriticality : Integer @Core.Computed,
  virtual null as coverage              : Integer @title: 'Coverage' @Core.Computed,  // U36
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
      TypeName      : 'Endpoint',
      TypeNamePlural: 'Endpoints',
      Title         : { Value: path },
      Description   : { Value: method }
    },
    // U31 — response count as a header KPI.
    DataPoint #Responses: { Value: responseCount, Title: 'Responses' },
    HeaderFacets: [ { $Type: 'UI.ReferenceFacet', ID: 'hfEpResponses', Target: '@UI.DataPoint#Responses' } ],
    LineItem: [
      { Value: method,        Label: 'Method' },
      { Value: path,          Label: 'Path' },
      { Value: operationId,   Label: 'Operation' },
      { Value: responseCount, Label: 'Responses' }, // U31
      { Value: summary,       Label: 'Summary' }
    ],
    Facets: [
      { $Type: 'UI.ReferenceFacet', ID: 'General',   Label: 'General',   Target: '@UI.FieldGroup#General' },
      { $Type: 'UI.ReferenceFacet', ID: 'Responses', Label: 'Responses', Target: 'responses/@UI.LineItem' }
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
  method      @title: 'Method' @Common.ValueListWithFixedValues;  // U01
  path        @title: 'Path';
  operationId @title: 'Operation';
  summary     @title: 'Summary';
};

// U31 — response count per endpoint (populated after READ).
extend projection AdminService.Endpoints with {
  virtual null as responseCount : Integer @title: 'Responses' @Core.Computed
}

//
// ─── Responses ───────────────────────────────────────────────────────────────
//
annotate AdminService.Responses with @(
  UI: {
    // U21 — Response Object Page header "200 · application/json".
    HeaderInfo: {
      $Type         : 'UI.HeaderInfoType',
      TypeName      : 'Response',
      TypeNamePlural: 'Responses',
      Title         : { Value: statusCode },
      Description   : { Value: contentType }
    },
    LineItem: [
      { Value: statusCode,  Label: 'Status', Criticality: statusCriticality }, // U05/U28
      { Value: contentType, Label: 'Content-Type' },
      { Value: delayMs,     Label: 'Delay (ms)', Criticality: delayCriticality }, // U15
      { Value: isTemplate,  Label: 'Template' },
      // U28/U30 — contextual authoring actions.
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.duplicate',       Label: 'Duplicate' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.addErrorVariant', Label: 'Add error variant' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.toggleTemplate',  Label: 'Toggle template' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.moveUp',          Label: 'Move up' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.moveDown',        Label: 'Move down' }
    ],
    Identification: [
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.duplicate',       Label: 'Duplicate' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.addErrorVariant', Label: 'Add error variant' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.toggleTemplate',  Label: 'Toggle template' }
    ],
    // U30/U26/U27 — responses ordered by matching priority then status code.
    PresentationVariant: {
      SortOrder      : [ { Property: priority, Descending: false }, { Property: statusCode, Descending: false } ],
      Visualizations : [ '@UI.LineItem' ]
    },
    // U22 — four semantic sections: Identity / Body / Matching / Chaos.
    Facets: [
      { $Type: 'UI.ReferenceFacet', ID: 'Identity', Label: 'Identité', Target: '@UI.FieldGroup#Identity' },
      { $Type: 'UI.ReferenceFacet', ID: 'Body',     Label: 'Corps',    Target: '@UI.FieldGroup#Body' },
      { $Type: 'UI.ReferenceFacet', ID: 'Matching', Label: 'Matching', Target: '@UI.FieldGroup#Matching' },
      { $Type: 'UI.ReferenceFacet', ID: 'Chaos',    Label: 'Chaos',    Target: '@UI.FieldGroup#Chaos' }
    ],
    FieldGroup #Identity: { Data: [ { Value: statusCode }, { Value: contentType }, { Value: isTemplate } ] },
    FieldGroup #Body:     { Data: [ { Value: body } ] },
    FieldGroup #Matching: { Data: [ { Value: matchRule } ] },
    FieldGroup #Chaos: {
      Data: [
        { $Type: 'UI.DataFieldForAnnotation', Target: '@UI.DataPoint#Delay', Label: 'Latence' },
        { Value: delayMs },
        { Value: fail }
      ]
    },
    DataPoint #Delay: { Value: delayMs, Title: 'Latence (ms)', Criticality: delayCriticality }
  }
) {
  statusCode  @title: 'Status code';
  contentType @title: 'Content-Type';
  body        @title: 'Body'  @UI.MultiLineText;
  isTemplate  @title: 'Template';
  delayMs     @title: 'Delay (ms)';
  fail        @title: 'Failure mode' @Common.ValueListWithFixedValues;  // U01
  priority    @title: 'Priority';                                       // U30
  matchRule   @title: 'Match rule'  @UI.MultiLineText;  // U22 — expose matchRule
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
      { Value: revision,  Label: 'Revision' },
      { Value: note,      Label: 'Note' },
      { Value: createdAt, Label: 'Created' }
    ]
  },
  Capabilities: {
    InsertRestrictions: { Insertable: false },
    UpdateRestrictions: { Updatable: false },
    DeleteRestrictions: { Deletable: false }
  }
) {
  revision @title: 'Revision';
  note     @title: 'Note';
};

//
// ─── Services: actions on the Object Page header ─────────────────────────────
//
annotate AdminService.Services with @(
  UI.Identification: [
    { $Type: 'UI.DataFieldForAction', Action: 'AdminService.generateConfig', Label: 'Generate config' },
    { $Type: 'UI.DataFieldForAction', Action: 'AdminService.deploy',         Label: 'Deploy' },
    // Piece 07 §3 — act on the config history (revision passed via the action's
    // parameter dialog). Download a revision's YAML, restore a past revision
    // (redeploys + records a new revision), diff two revisions.
    { $Type: 'UI.DataFieldForAction', Action: 'AdminService.downloadConfig', Label: 'Download config…' },
    { $Type: 'UI.DataFieldForAction', Action: 'AdminService.restoreConfig',  Label: 'Restore revision…' },
    { $Type: 'UI.DataFieldForAction', Action: 'AdminService.diffConfig',     Label: 'Diff revisions…' }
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
