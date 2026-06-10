// This is an automatically generated file. Please do not change its contents manually!
const { createEntityProxy } = require('./../../_')
// Projects
module.exports.Project = createEntityProxy(['imposter.lab', 'Projects'], { target: { is_singular: true } })
module.exports.Projects = createEntityProxy(['imposter.lab', 'Projects'], { target: { is_singular: false }})
// Services
module.exports.Service = createEntityProxy(['imposter.lab', 'Services'], { target: { is_singular: true } })
module.exports.Services = createEntityProxy(['imposter.lab', 'Services'], { target: { is_singular: false }})
// Endpoints
module.exports.Endpoint = createEntityProxy(['imposter.lab', 'Endpoints'], { target: { is_singular: true } })
module.exports.Endpoints = createEntityProxy(['imposter.lab', 'Endpoints'], { target: { is_singular: false }})
// Responses
module.exports.Respons = createEntityProxy(['imposter.lab', 'Responses'], { target: { is_singular: true } })
module.exports.Responses = createEntityProxy(['imposter.lab', 'Responses'], { target: { is_singular: false }})
// ConfigVersions
module.exports.ConfigVersion = createEntityProxy(['imposter.lab', 'ConfigVersions'], { target: { is_singular: true } })
module.exports.ConfigVersions = createEntityProxy(['imposter.lab', 'ConfigVersions'], { target: { is_singular: false }})
// events
// actions
// enums
module.exports.FailMode ??= { EmptyResponse: "EmptyResponse", CloseConnection: "CloseConnection" }
module.exports.Protocol ??= { rest: "rest", soap: "soap", odata: "odata" }
module.exports.SourceKind ??= { openapi: "openapi", wsdl: "wsdl", edmx: "edmx", scratch: "scratch" }
module.exports.Status ??= { draft: "draft", live: "live", error: "error" }
module.exports.HttpMethod ??= { GET: "GET", POST: "POST", PUT: "PUT", DELETE: "DELETE", PATCH: "PATCH", HEAD: "HEAD", OPTIONS: "OPTIONS" }
