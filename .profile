# Cloud Foundry runs this at container launch (after staging), so it does NOT
# affect the buildpack's `npm install`. Register the tsx loader so cds-serve can
# load the TypeScript custom server (srv/server.ts) and service impls.
export NODE_OPTIONS="--import tsx"

# Embedded Imposter data-plane: when the bundled JRE 21 + jar are present in the
# droplet (staged by deploy.sh into .imposter-runtime/), point the control-plane
# at them so it runs the mock engine IN-PROCESS — one container, one filesystem,
# identical to local. With these set and IMPOSTER_URL unset, srv/server.ts starts
# and supervises Imposter on localhost. ($PWD here is the app home, /home/vcap/app.)
RT="$PWD/.imposter-runtime"
if [ -x "$RT/jre/bin/java" ] && [ -f "$RT/imposter.jar" ]; then
  export IMPOSTER_JAVA="$RT/jre/bin/java"
  export IMPOSTER_JAR="$RT/imposter.jar"
fi
