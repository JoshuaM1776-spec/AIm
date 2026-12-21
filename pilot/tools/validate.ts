// Runs the release checks: node --experimental-strip-types tools/validate.ts
import { validateRelease } from "../engine/validate.ts";
import { RELEASE } from "../content/release.ts";

const { errors, warnings } = validateRelease(RELEASE);
for (const w of warnings) console.log(`warning: ${w}`);
for (const e of errors) console.log(`ERROR: ${e}`);
const unverified = RELEASE.sources.filter(s => !s.verified).length;
console.log(`\n${RELEASE.id}: ${RELEASE.scenes.length} scenes, ${RELEASE.items.length} items, ${RELEASE.branches.length} branches, ${RELEASE.rubrics.length} rubrics, ${RELEASE.cases.length} cases`);
console.log(`status ${RELEASE.status}${RELEASE.preview ? " (preview)" : ""}; ${unverified} of ${RELEASE.sources.length} sources unverified`);
console.log(errors.length ? `${errors.length} error(s)` : "no errors");
process.exit(errors.length ? 1 : 0);
