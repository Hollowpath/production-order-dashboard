# Third-party notices

This records a licence review of the dependencies and what it means for notices. It is not legal advice.

**Conclusion: no third-party notice file is required for this repository as published.** The repository publishes source code only. It contains no vendored third-party source, fonts, icons, images, or binaries. `npm run build` generates `client/dist/` and `server/dist/` on a local machine, and `npm install` creates `node_modules/`, but all three are untracked and the repository does not publish or distribute them. The dashboard's own code is under the [MIT licence](../LICENSE).

Dependencies are declared in `client/package.json`, `server/package.json`, and the root `package.json`, and are installed by npm from `package-lock.json`. Each is covered by its own licence.

## What was checked

On 18 December 2026, at commit `746970e`, a script read the `license` field of every entry in `package-lock.json` (falling back to the installed `package.json`) and listed the licence files shipped in each installed package. No dedicated licence tool, such as `license-checker`, was run, and no package source was audited for undeclared code.

| Licence       | Packages (third-party, 360 in the lockfile) | Of which not marked development-only |
| ------------- | ------------------------------------------: | -----------------------------------: |
| MIT           |                                         298 |                                   92 |
| Apache-2.0    |                                          20 |                                    1 |
| ISC           |                                          16 |                                    5 |
| BSD-2-Clause  |                                           8 |                                    1 |
| BSD-3-Clause  |                                           3 |                                    2 |
| MPL-2.0       |                                          12 |                                    0 |
| BlueOak-1.0.0 |                                           2 |                                    0 |
| 0BSD          |                                           1 |                                    0 |

Every entry declared a licence. The four lockfile entries with no licence field are this repository's own workspace packages, which are `private` and unpublished. `npm audit` also reported 0 vulnerabilities that day; that is a point-in-time result, not a promise.

## Findings

- **Runtime packages are permissive.** The packages that run in the browser or the API are MIT (Vue 3 and `@vue/*`, Pinia, Express and its dependency tree, `better-sqlite3`, Zod), with a few ISC, BSD-2-Clause, and BSD-3-Clause helpers (`qs`, `entities`, `source-map-js`, and similar).
- **SQLite.** `better-sqlite3` compiles and ships the SQLite amalgamation in its native binary. SQLite is in the public domain and needs no notice; `better-sqlite3` itself is MIT.
- **Apache-2.0: TypeScript.** The one Apache-2.0 package not marked development-only is `typescript`. It is a build tool declared as a root development dependency; it is not bundled into the client or the API. The other Apache-2.0 entries are development tooling.
- **MPL-2.0: `lightningcss`.** The 12 MPL-2.0 packages are `lightningcss` and its per-platform binaries, which Vite uses at build time. They are development-only build tools, and this repository does not redistribute them. MPL-2.0 is a file-level copyleft licence, and per Mozilla's [MPL 2.0 FAQ](https://www.mozilla.org/en-US/MPL/2.0/FAQ/) its obligations arise from distributing the software outside your organization, not from using it, and not only from modifying it. Distributing unmodified MPL-covered software, or executables built from it, can still require telling recipients where the source is available (Section 3.2(a)) and not restricting their rights under the MPL. Modifications to MPL-covered files must be made available under the MPL, and files that contain no MPL code are not covered. Running a build locally, which is all this repository does, creates no obligation.
- **BlueOak-1.0.0.** `minimatch` and `@isaacs/nonrecursive-glob-match`, development-only and permissive.
- **No copyleft runtime dependency** (GPL, LGPL, or AGPL) and no licence-restricted font or asset. The client uses a system font stack and no external CDN.

## When a notice would be required

MIT, ISC, BSD, and Apache-2.0 require the copyright and licence notice to travel with copies of the software. That does not apply to a source repository that links to its dependencies by name, but it would apply if someone distributed an artifact that bundles them:

- **A built client** (`client/dist/`) bundles Vue 3, `@vue/*` runtime packages, and Pinia, all MIT. The Vite build does not keep their licence comments (checked: `client/dist/assets/*.js` has no licence banner), so a distributed bundle would need an accompanying notice file.
- **A packaged server** (for example a container image or an archive that includes `node_modules/`) would carry Express, its dependencies, `better-sqlite3`, and Zod, and would need their notices.

`npm run build` produces the client bundle and compiles the API to `server/dist/` locally, but the repository publishes neither, builds no container image or archive, and development has ended. If either is ever distributed, generate the notice from the lockfile for exactly the packages in that artifact, as the portfolio's serverless project does in its `THIRD_PARTY_NOTICES.txt`, rather than reusing this page.

## Limits

- The licence data is what the packages declare; it was not independently verified against each project.
- Optional per-platform binaries that were not installed on this Windows machine (for example the Linux `lightningcss` builds) were counted from the lockfile and have no installed licence file to inspect.
- A later `npm install` can resolve different versions. Re-run the review if the lockfile changes.
