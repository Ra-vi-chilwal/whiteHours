import type { Source } from "../../lib/types";

type RubricSpec = { point: string; keys: string[] };

export type BankEntry = {
  topic: string;
  company: string;
  text: string;
  rubric: RubricSpec[];
  followup: { text: string; rubric: RubricSpec[] };
  source: Omit<Source, "n">;
  /** Used by the mock /ask endpoint. Citations refer to `source` as [1] and `extra` as [2]. */
  ask: { keywords: string[]; answer: string; extra: Omit<Source, "n"> };
};

export const TOPICS = ["Rate limiting", "Caching", "Message storage", "Geo-sharding", "Idempotency"] as const;

export const BANK: BankEntry[] = [
  {
    topic: "Rate limiting",
    company: "Stripe",
    text: "Stripe lets each API key make 100 requests per second. Design the limiter.",
    rubric: [
      { point: "Picks an algorithm and says why (token bucket, sliding window)", keys: ["token bucket", "sliding", "window", "leaky", "bucket"] },
      { point: "Says where the limiter runs (gateway, middleware or service)", keys: ["gateway", "middleware", "edge", "proxy", "load balancer"] },
      { point: "Shares counts across API servers", keys: ["redis", "shared", "central", "distributed", "memcache"] },
      { point: "Defines behaviour at the limit (429, Retry-After)", keys: ["429", "retry-after", "retry after", "reject", "backoff"] },
      { point: "Separates limits by traffic type (reads, writes, critical)", keys: ["priority", "critical", "load shed", "shedding", "per endpoint", "tier"] },
    ],
    followup: {
      text: "Your Redis node goes down for 30 seconds. What does the limiter do, and who notices?",
      rubric: [
        { point: "Chooses fail open or fail closed and justifies it", keys: ["fail open", "fail closed", "fail-open", "allow"] },
        { point: "Falls back to a local, per-node limit", keys: ["local", "in-memory", "per node", "per-node"] },
        { point: "Alerts and measures the blast radius", keys: ["alert", "metric", "page", "monitor", "dashboard"] },
      ],
    },
    source: {
      company: "Stripe",
      title: "Scaling your API with rate limiters",
      url: "https://stripe.com/blog/rate-limiters",
      published: "2017-03-30",
      excerpt:
        "We use the token bucket algorithm to do rate limiting. Each user has a bucket of tokens; each request removes a token. We implement this with Redis.",
    },
    ask: {
      keywords: ["rate limit", "limiter", "429", "token bucket", "stripe"],
      answer:
        "Stripe runs four limiters in front of its API. The main one is a request rate limiter built on a token bucket, kept in Redis so every API server sees the same count [1]. A second limiter caps concurrent requests, which protects expensive endpoints from a burst of slow calls [1]. Two load shedders sit behind them: one keeps a share of capacity for critical requests such as charges, and one sheds non-critical traffic when workers are saturated [1]. When a limit is hit the API returns 429 and clients are expected to back off; their idempotency keys make the retry safe [2].",
      extra: {
        company: "Stripe",
        title: "Designing robust and predictable APIs with idempotency",
        url: "https://stripe.com/blog/idempotency",
        published: "2017-02-22",
        excerpt: "Clients should retry with exponential backoff and an idempotency key so that a retried request never creates a second charge.",
      },
    },
  },
  {
    topic: "Caching",
    company: "Netflix",
    text: "Netflix builds a personalised home page for 230M members. Design the cache in front of the personalisation service.",
    rubric: [
      { point: "Puts a replicated cache in each region", keys: ["region", "replica", "replicated", "multi-region"] },
      { point: "Picks a write strategy (write-through, write-behind, TTL)", keys: ["write-through", "write through", "ttl", "invalidate", "write-behind"] },
      { point: "Sizes the working set with a number", keys: ["gb", "tb", "million", "per second", "qps", "rps"] },
      { point: "Handles hot keys", keys: ["hot key", "hot keys", "hotkey", "local cache", "near cache"] },
      { point: "Plans for a cold cache after failover", keys: ["cold", "warm", "warming", "thundering", "stampede"] },
    ],
    followup: {
      text: "A region comes back after failover with an empty cache. How do you avoid a thundering herd on the service?",
      rubric: [
        { point: "Warms the cache before taking traffic", keys: ["warm", "pre-warm", "prewarm", "copy"] },
        { point: "Coalesces duplicate misses", keys: ["coalesce", "single flight", "singleflight", "lock", "dedupe"] },
        { point: "Shifts traffic back gradually", keys: ["gradual", "percent", "ramp", "slowly"] },
      ],
    },
    source: {
      company: "Netflix",
      title: "Caching for a global Netflix",
      url: "https://netflixtechblog.com/caching-for-a-global-netflix-7bcc457012f1",
      published: "2016-03-01",
      excerpt:
        "EVCache replicates data across regions so that a member can be served from any region. When we fail over, the cache in the target region is already warm.",
    },
    ask: {
      keywords: ["cache", "caching", "evcache", "netflix", "memcached"],
      answer:
        "Netflix fronts most member-facing services with EVCache, a memcached-based cache replicated to every AWS region it runs in [1]. Writes go to the local region and are copied to the others asynchronously, so a failover lands on a cache that is already warm [1]. For data that changes rarely, services also keep a small in-process cache to absorb hot keys before they reach the cluster [2].",
      extra: {
        company: "Netflix",
        title: "Ephemeral volatile caching in the cloud",
        url: "https://netflixtechblog.com/ephemeral-volatile-caching-in-the-cloud-8eba7b124589",
        published: "2013-01-10",
        excerpt: "Applications are expected to tolerate cache misses; EVCache is a performance layer, not a source of truth.",
      },
    },
  },
  {
    topic: "Message storage",
    company: "Discord",
    text: "Discord stores trillions of messages. Design storage so reading a busy channel stays under 50 ms.",
    rubric: [
      { point: "Partitions by channel and a time bucket", keys: ["bucket", "channel_id", "channel id", "partition"] },
      { point: "Uses a time-sortable id (Snowflake)", keys: ["snowflake", "time-sortable", "sortable", "ulid"] },
      { point: "Names the hot-partition problem", keys: ["hot partition", "hot channel", "hotspot", "hot spot"] },
      { point: "Coalesces concurrent reads", keys: ["coalesce", "request coalescing", "dedupe", "data service"] },
      { point: "Explains compaction or tombstone cost", keys: ["compaction", "tombstone", "gc", "garbage"] },
    ],
    followup: {
      text: "A server with 2M members pins a message. Where does that read traffic land, and what protects it?",
      rubric: [
        { point: "Identifies the single hot partition", keys: ["one partition", "single partition", "hot partition", "same node"] },
        { point: "Coalesces identical reads", keys: ["coalesce", "dedupe", "single flight"] },
        { point: "Caches the pinned message", keys: ["cache", "cdn", "memory"] },
      ],
    },
    source: {
      company: "Discord",
      title: "How Discord stores trillions of messages",
      url: "https://discord.com/blog/how-discord-stores-trillions-of-messages",
      published: "2023-03-06",
      excerpt:
        "Our messages table is partitioned by channel_id and a static time window called a bucket. When a large server sends an announcement, every user reads the same partition.",
    },
    ask: {
      keywords: ["discord", "message", "messages", "trillion", "scylla", "cassandra"],
      answer:
        "Discord keeps messages in ScyllaDB, partitioned by channel_id plus a 10-day bucket, with Snowflake ids that sort by time [1]. Reads for a busy channel go through Rust data services that coalesce identical requests, so a burst of users opening the same channel becomes one database query [1]. The move from Cassandra was driven by hot partitions and garbage-collection pauses, which made p99 latency unpredictable [1][2].",
      extra: {
        company: "Discord",
        title: "How Discord stores billions of messages",
        url: "https://discord.com/blog/how-discord-stores-billions-of-messages",
        published: "2017-01-13",
        excerpt: "We chose Cassandra for its linear scalability, and partition messages by channel and bucket to keep partitions under 100 MB.",
      },
    },
  },
  {
    topic: "Geo-sharding",
    company: "Uber",
    text: "Uber has 2 seconds to find drivers near a rider. Design the index that finds them.",
    rubric: [
      { point: "Chooses a spatial index (H3, geohash, S2)", keys: ["h3", "geohash", "s2", "hexagon", "quadtree"] },
      { point: "Shards by cell, not by user", keys: ["shard", "by cell", "cell id", "ringpop", "consistent hash"] },
      { point: "States the location update rate", keys: ["every 4", "seconds", "per second", "updates", "ping"] },
      { point: "Searches neighbouring cells (k-ring)", keys: ["k-ring", "kring", "neighbour", "neighbor", "ring"] },
      { point: "Handles dense cells like airports", keys: ["airport", "dense", "hot cell", "split", "resolution"] },
    ],
    followup: {
      text: "Airport cells get 40x the traffic of their neighbours. What breaks first?",
      rubric: [
        { point: "Spots the overloaded shard", keys: ["shard", "node", "hot"] },
        { point: "Splits to a finer resolution", keys: ["resolution", "finer", "split", "smaller cells"] },
        { point: "Uses a queue for airport pickups", keys: ["queue", "fifo", "lot"] },
      ],
    },
    source: {
      company: "Uber",
      title: "H3: Uber's hexagonal hierarchical spatial index",
      url: "https://www.uber.com/blog/h3/",
      published: "2018-06-27",
      excerpt:
        "Hexagons have only one distance between a hexagon centrepoint and its neighbours, which simplifies analysis and smoothing over gradients.",
    },
    ask: {
      keywords: ["uber", "geo", "h3", "driver", "location", "nearby", "spatial"],
      answer:
        "Uber indexes the world with H3, a grid of hexagons at 16 resolutions; hexagons keep the distance to every neighbour equal, which makes \"nearby\" a simple ring query [1]. Driver locations arrive every few seconds and are sharded by cell across a Ringpop cluster, so a lookup touches only the shards that own the rider's cell and its k-ring [2].",
      extra: {
        company: "Uber",
        title: "How Uber scaled its real-time market platform",
        url: "https://www.uber.com/blog/ringpop-open-source-nodejs-library/",
        published: "2015-10-15",
        excerpt: "Ringpop gives each node ownership of part of the key space using consistent hashing, so supply is looked up by geographic cell.",
      },
    },
  },
  {
    topic: "Idempotency",
    company: "Stripe",
    text: "A client's charge request times out. Design the API so that retrying it can never charge the card twice.",
    rubric: [
      { point: "Introduces a client-supplied idempotency key", keys: ["idempotency key", "idempotency-key", "request id", "key"] },
      { point: "Stores the key with the response", keys: ["store", "table", "persist", "saved response", "cache the response"] },
      { point: "Handles a retry that arrives mid-flight", keys: ["lock", "in progress", "in-flight", "409", "concurrent"] },
      { point: "Sets an expiry for keys", keys: ["24 hours", "expire", "ttl", "expiry"] },
      { point: "Asks clients to back off with jitter", keys: ["backoff", "jitter", "exponential"] },
    ],
    followup: {
      text: "The charge succeeded at the card network, but your server crashed before saving the result. What happens on retry?",
      rubric: [
        { point: "Records progress in atomic phases", keys: ["phase", "recovery point", "atomic", "transaction"] },
        { point: "Reconciles with the network", keys: ["reconcile", "query the network", "lookup", "check status"] },
        { point: "Never re-sends without checking first", keys: ["never", "check first", "before retrying"] },
      ],
    },
    source: {
      company: "Stripe",
      title: "Designing robust and predictable APIs with idempotency",
      url: "https://stripe.com/blog/idempotency",
      published: "2017-02-22",
      excerpt:
        "An idempotency key is a unique value generated by the client which the server uses to recognise subsequent retries of the same request.",
    },
    ask: {
      keywords: ["idempotency", "idempotent", "retry", "retries", "double charge", "exactly once"],
      answer:
        "Stripe makes retries safe with idempotency keys: the client sends a unique key with each mutating request, and the server stores the key with the first response and replays it for any retry [1]. Requests that fail partway are split into atomic phases with recovery points, so a retry resumes from the last completed phase instead of starting over [2].",
      extra: {
        company: "Stripe",
        title: "Implementing Stripe-like idempotency keys in Postgres",
        url: "https://brandur.org/idempotency-keys",
        published: "2017-10-27",
        excerpt: "Each idempotency key tracks a recovery point, so a request that failed halfway can be resumed safely.",
      },
    },
  },
];

export const bankFor = (topic: string) => BANK.find((b) => b.topic === topic) ?? BANK[0];
