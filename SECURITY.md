# Security policy

Production Order Dashboard is a local demonstration with synthetic data only. It is not a supported production service, nothing is deployed or hosted, and there is no service-level or support commitment. Development has ended. Responsible reports are still welcome.

## Supported version

Only the current `main` branch is considered. There are no other maintained versions, and no releases.

## Reporting a vulnerability

Please report suspected vulnerabilities privately:

1. If the repository's **Security** tab shows **Report a vulnerability**, use it. That channel is private to the maintainer. (Whether it is enabled is a repository setting that the owner controls.)
2. If that option is not available, open a minimal public issue that only asks for a private contact channel. Do not include vulnerability details, proof-of-concept code, credentials, or any personal data in the issue.

Please do not describe a vulnerability in a public issue, pull request, or discussion before it has been addressed.

A useful report names the affected component, how to reproduce the problem, and its likely impact. Do not access, modify, or retain data that is not yours, and do not run denial-of-service or automated high-volume tests against anyone else's deployment of this code.

## Out of scope

- **No authentication or authorization.** The API has no login, roles, or access control by design. It binds to `127.0.0.1` only and is meant to run on one machine for one person. Exposing it on a network, or putting real data in it, is outside what this repository supports.
- **Other known limitations** listed in [docs/engineering-readiness.md](docs/engineering-readiness.md), including the absence of rate limiting, HTTPS, audit logging, and a hosting configuration.
- **Dependency advisories** already assessed in [docs/engineering-readiness.md](docs/engineering-readiness.md#dependency-review).

## What to expect

This is a personal, secondary project, so responses are made on a best-effort basis with no guaranteed timeline. Valid reports are fixed on `main` where practical, or recorded as a known limitation if the project's scope makes a fix inappropriate.
