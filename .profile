# Cloud Foundry runs this at container launch (after staging), so it does NOT
# affect the buildpack's `npm install`. Register the tsx loader so cds-serve can
# load the TypeScript custom server (srv/server.ts) and service impls.
export NODE_OPTIONS="--import tsx"
