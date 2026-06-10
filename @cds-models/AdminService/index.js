// This is an automatically generated file. Please do not change its contents manually!
const { createEntityProxy } = require('./../_')
// service
const AdminService = { name: 'AdminService' }
module.exports = AdminService
module.exports.AdminService = AdminService
// Projects
module.exports.Project = createEntityProxy(['AdminService', 'Projects'], { target: { is_singular: true } })
module.exports.Projects = createEntityProxy(['AdminService', 'Projects'], { target: { is_singular: false }})
// Services
module.exports.Service = createEntityProxy(['AdminService', 'Services'], { target: { is_singular: true } })
module.exports.Services = createEntityProxy(['AdminService', 'Services'], { target: { is_singular: false }})
// Endpoints
module.exports.Endpoint = createEntityProxy(['AdminService', 'Endpoints'], { target: { is_singular: true } })
module.exports.Endpoints = createEntityProxy(['AdminService', 'Endpoints'], { target: { is_singular: false }})
// Responses
module.exports.Respons = createEntityProxy(['AdminService', 'Responses'], { target: { is_singular: true } })
module.exports.Responses = createEntityProxy(['AdminService', 'Responses'], { target: { is_singular: false }})
// ConfigVersions
module.exports.ConfigVersion = createEntityProxy(['AdminService', 'ConfigVersions'], { target: { is_singular: true } })
module.exports.ConfigVersions = createEntityProxy(['AdminService', 'ConfigVersions'], { target: { is_singular: false }})
// ImportResult
module.exports.ImportResult = createEntityProxy(['AdminService', 'ImportResult'], { target: { is_singular: true } })
module.exports.__Array_ImportResult_ = createEntityProxy(['AdminService', 'ImportResult'], { target: { is_singular: false }})
// events
// actions
module.exports.importOpenApi = 'importOpenApi'
module.exports.importEdmx = 'importEdmx'
module.exports.importSpec = 'importSpec'
// enums
