# Architecture and invariants

The browser communicates with its own origin. During development Vite proxies the API, redirect and Swagger paths. In a combined deployment Express serves the built SPA. React Router owns application screens. TanStack Query caches dashboard responses for 20 seconds, invalidates queries after mutations and requests fresh analytics every 30 seconds while the page is visible.

## Storage

| Collection                | Invariant or index                                                                            |
| ------------------------- | --------------------------------------------------------------------------------------------- |
| users                     | Unique normalized email, bcrypt hash and session version                                      |
| refreshtokens             | Unique keyed token digest, TTL on expiry                                                      |
| links                     | Unique case-sensitive code, owner plus creation time, owner plus expiry, campaign performance |
| clicks                    | Owner and timestamp, owner plus code and timestamp                                            |
| campaigns                 | Owner, name and tags                                                                          |
| apikeys                   | Unique keyed digest, owner, request count and last use                                        |
| activities, notifications | Owner and creation time                                                                       |
| abusereports              | Reported code, reason and timestamp for operator review                                       |

Link owners are optional for guest links. Public analytics are never exposed. A guest link increments a lifetime counter without storing visitor events. Campaign totals sum lifetime counters for current members. Reassignment changes campaign totals.

## Redirect consistency

1. Validate the code. Try the Redis key scoped to the MongoDB database and short code. On an unavailable cache, read MongoDB. The cache expires entries after 120 seconds. Password hashes are excluded from caching.
2. Recheck destination policy, expiry, enablement and password. Protected links require an interactive submission. HEAD checks never increment a counter.
3. Atomically match the database identity, version, quota, expiry and enabled flag before incrementing. Edits increment the version and invalidate Redis. Even if invalidation is lost, stale versions cannot authorize a redirect. Retry a failed match once from MongoDB.
4. Write an owned click event, then send a non-cacheable redirect or return the unlocked URL. Link deletion removes the associated event stream.

The increment and event insert are separate writes. A crash or insert failure between them can leave counters ahead of events. Multi-document account cleanup also assumes normal operation. For stronger guarantees use replica-set transactions or a transactional outbox and idempotent consumers.

## Analytics

Event time and date filters are UTC. Filter endpoints are inclusive. The preceding period uses the same duration. Weeks start Sunday and partial boundary buckets include only selected days. Grouped visitors are distinct per bucket. They must not be summed to infer the period-wide count. Lists show the top ten entries. Distribution and activity are computed in MongoDB with indexed range matches, grouping and facets. Large high-cardinality workloads should move to rollups.

A keyed SHA-256 digest of account ID, request IP and up to 400 user-agent characters approximates a visitor. Raw IPs and user-agent strings are not in the click schema. Shared browsers and NAT can undercount. Changing networks, rotating secrets or switching browsers can overcount. Automated previews may count as visits. Location comes from the local geoip-lite database and may be unknown, particularly in development. The referring hostname is stored without its URL path or query. Configure proxy trust carefully.

## Operational boundaries

- MongoDB is required for every counted redirect. Redis avoids the lookup on a hit, not the authorization write.
- SMTP is optional. A password reset token is single-use and valid for 30 minutes. Store SMTP credentials outside Git.
- Logs use Pino without request bodies, query strings or authorization headers. Configure infrastructure logs separately.
- Check [security guidance](../SECURITY.md) before deployment. GeoLite data is created by [MaxMind](https://www.maxmind.com). Review the database license and refresh data as appropriate.
