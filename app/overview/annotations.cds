using { AdminService } from '../../srv/admin-service';

// ─── OVP annotations — Control Room (U54/U55) ────────────────────────────────
// All qualifiers use the prefix "OVP" to avoid any collision with the shared
// qualifiers already defined in app/annotations.cds (Draft, Live, Error,
// PresentationVariant without qualifier, LineItem without qualifier, etc.)

//
// ─── Services — card 1: Drafts to deploy ─────────────────────────────────────
//
annotate AdminService.Services with @(

  // Filter: status eq 'draft'
  UI.SelectionVariant #OVPDraft: {
    Text: 'Drafts to deploy',
    SelectOptions: [
      {
        $Type       : 'UI.SelectOptionType',
        PropertyName: status,
        Ranges      : [ { Sign: #I, Option: #EQ, Low: 'draft' } ]
      }
    ]
  },

  // Sort: modifiedAt desc
  UI.PresentationVariant #OVPDraft: {
    SortOrder     : [ { Property: modifiedAt, Descending: true } ],
    Visualizations: [ '@UI.LineItem#OVPDraft' ]
  },

  // Columns shown in the list card
  UI.LineItem #OVPDraft: [
    { Value: name,       Label: 'Name'     },
    { Value: basePath,   Label: 'Base path'},
    { Value: status,     Label: 'Status', Criticality: statusCriticality },
    { Value: modifiedAt, Label: 'Modified' }
  ],

  // ─── card 2: Errors to fix ───────────────────────────────────────────────
  UI.SelectionVariant #OVPError: {
    Text: 'Errors to fix',
    SelectOptions: [
      {
        $Type       : 'UI.SelectOptionType',
        PropertyName: status,
        Ranges      : [ { Sign: #I, Option: #EQ, Low: 'error' } ]
      }
    ]
  },

  UI.PresentationVariant #OVPError: {
    SortOrder     : [ { Property: modifiedAt, Descending: true } ],
    Visualizations: [ '@UI.LineItem#OVPError' ]
  },

  UI.LineItem #OVPError: [
    { Value: name,       Label: 'Name'     },
    { Value: basePath,   Label: 'Base path'},
    { Value: status,     Label: 'Status', Criticality: statusCriticality },
    { Value: modifiedAt, Label: 'Modified' }
  ]

);

//
// ─── Projects — card 3: Recent projects ──────────────────────────────────────
//
annotate AdminService.Projects with @(

  UI.PresentationVariant #OVPProject: {
    SortOrder     : [ { Property: modifiedAt, Descending: true } ],
    Visualizations: [ '@UI.LineItem#OVPProject' ]
  },

  UI.LineItem #OVPProject: [
    { Value: name,          Label: 'Name'      },
    { Value: slug,          Label: 'Slug'      },
    { Value: serviceCount,  Label: 'Services'  },
    { Value: endpointCount, Label: 'Endpoints' },
    { Value: modifiedAt,    Label: 'Modified'  }
  ]

);

//
// ─── ConfigVersions — card 4: Latest config versions ─────────────────────────
//
annotate AdminService.ConfigVersions with @(

  UI.PresentationVariant #OVPVersion: {
    SortOrder     : [ { Property: createdAt, Descending: true } ],
    Visualizations: [ '@UI.LineItem#OVPVersion' ]
  },

  UI.LineItem #OVPVersion: [
    { Value: revision,  Label: 'Revision' },
    { Value: note,      Label: 'Note'     },
    { Value: createdAt, Label: 'Created'  }
  ]

);
