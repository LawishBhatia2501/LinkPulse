# Security

Report suspected vulnerabilities privately to the project maintainer using a private GitHub security advisory when available. If unavailable, ask for a private contact channel without disclosing details. Include the affected revision and minimal synthetic reproduction. Never include real tokens, passwords or visitor information.

For an abusive destination, use **Help → Report abuse** on the affected deployment. Operators should review the MongoDB collection `abusereports`, investigate safely and disable verified abusive links through a controlled administrative process. Add repeat offenders to `BLOCKED_DOMAINS`. Reports do not trigger automatic takedown.

## Operator checklist

- Require HTTPS. Set the canonical public origin, a unique high-entropy secret, and the correct verified proxy hop count. Reject untrusted forwarding headers at the edge.
- Deploy MongoDB and Redis on private networks with separate credentials, TLS, backups, access restrictions and recovery testing. Do not publish database ports.
- Keep SMTP credentials in a secret manager. Rotate exposed credentials immediately. Changing the JWT secret invalidates sessions, reset tokens and API keys, and breaks continuity of visitor estimates.
- Use outbound network controls in addition to application-level DNS and address checks. Disable the check endpoint at the gateway if private infrastructure could be reached over globally routable addresses.
- Bound abuse at the edge. Built-in limits are in memory per process. Add a shared limiter before scaling out. Set retention policies, minimize access logs and redact reset URL query strings.
- Review privacy requirements, database terms and third-party notices before exposing analytics publicly. This application uses GeoLite data created by MaxMind, available from https://www.maxmind.com.

HTTP(S) validation, private literal IP checks and domain blocks cannot identify all phishing sites, malware, open redirects, lookalike domains or future DNS changes. A working HEAD response does not make a destination trustworthy. Never use LinkPulse as a safety verdict.
