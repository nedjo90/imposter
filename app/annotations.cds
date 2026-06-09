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
    SelectionFields: [ name, slug ],
    LineItem: [
      { Value: name,        Label: 'Name' },
      { Value: slug,        Label: 'Slug' },
      { Value: description, Label: 'Description' }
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
    SelectionFields: [ name, protocol, status ],
    LineItem: [
      { Value: name,     Label: 'Name' },
      { Value: protocol, Label: 'Protocol' },
      { Value: basePath, Label: 'Base path' },
      { Value: status,   Label: 'Status', Criticality: statusCriticality },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.generateConfig', Label: 'Generate config' },
      { $Type: 'UI.DataFieldForAction', Action: 'AdminService.deploy',         Label: 'Deploy' }
    ],
    Facets: [
      { $Type: 'UI.ReferenceFacet', ID: 'General',   Label: 'General',   Target: '@UI.FieldGroup#General' },
      { $Type: 'UI.ReferenceFacet', ID: 'Endpoints', Label: 'Endpoints', Target: 'endpoints/@UI.LineItem' }
    ],
    FieldGroup #General: {
      Data: [
        { Value: name },
        { Value: protocol },
        { Value: source },
        { Value: sourceUri },
        { Value: basePath },
        { Value: status }
      ]
    }
  }
) {
  name     @title: 'Name';
  protocol @title: 'Protocol';
  source   @title: 'Source';
  sourceUri @title: 'Source URI';
  basePath @title: 'Base path';
  status   @title: 'Status';
};

// Virtual criticality used to colour the status column (1 red, 2 yellow, 3 green).
extend projection AdminService.Services with {
  virtual (
    case status
      when 'live'  then 3
      when 'error' then 1
      else 2
    end
  ) as statusCriticality : Integer
}

//
// ─── Endpoints ───────────────────────────────────────────────────────────────
//
annotate AdminService.Endpoints with @(
  UI: {
    LineItem: [
      { Value: method,      Label: 'Method' },
      { Value: path,        Label: 'Path' },
      { Value: operationId, Label: 'Operation' },
      { Value: summary,     Label: 'Summary' }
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
  method      @title: 'Method';
  path        @title: 'Path';
  operationId @title: 'Operation';
  summary     @title: 'Summary';
};

//
// ─── Responses ───────────────────────────────────────────────────────────────
//
annotate AdminService.Responses with @(
  UI: {
    LineItem: [
      { Value: statusCode,  Label: 'Status' },
      { Value: contentType, Label: 'Content-Type' },
      { Value: delayMs,     Label: 'Delay (ms)' },
      { Value: isTemplate,  Label: 'Template' }
    ],
    FieldGroup #General: {
      Data: [
        { Value: statusCode },
        { Value: contentType },
        { Value: delayMs },
        { Value: fail },
        { Value: isTemplate },
        { Value: body }
      ]
    }
  }
) {
  statusCode  @title: 'Status code';
  contentType @title: 'Content-Type';
  body        @title: 'Body'  @UI.MultiLineText;
  isTemplate  @title: 'Template';
  delayMs     @title: 'Delay (ms)';
  fail        @title: 'Failure mode';
};

//
// ─── Services: actions on the Object Page header ─────────────────────────────
//
annotate AdminService.Services with @(
  UI.Identification: [
    { $Type: 'UI.DataFieldForAction', Action: 'AdminService.generateConfig', Label: 'Generate config' },
    { $Type: 'UI.DataFieldForAction', Action: 'AdminService.deploy',         Label: 'Deploy' }
  ]
);
