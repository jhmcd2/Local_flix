# Silkwave Common API — Technical Reference & Operations Guide

**Compatibility Module — v2.4.1.4**
**Classification: UNCLASSIFIED**

---

## 1. Overview

This module provides a legacy compatibility layer for the Silkwave messaging and file-transfer infrastructure, targeting compatibility with version 2.4.1.4. All public classes in this module are annotated `@Deprecated` and are retained solely to support existing consumers that have not yet migrated to current APIs.

The module is organized into three functional areas:

- **Client connectivity** — `MockConnection`
- **HTTP session management** — `HttpRequestMonitor`
- **Message processing** — `AppGeoEnvelopeProcessor`

---

## 2. Package Structure

| Package | Purpose |
|---------|---------|
| `gov.ic.silkwave.common.client` | Connection interface and mock implementations |
| `gov.ic.silkwave.common.files` | HTTP client lifecycle management |
| `gov.ic.silkwave.common.messages.processors` | Envelope-based message processing pipeline |

---

## 3. Dependencies

| Library | Version | Role |
|---------|---------|------|
| ActiveMQ Client | 5.18.3 | JMS transport layer for Silkwave messaging |
| Eclipse Jetty Client | 9.4.50.v20221201 | HTTP/HTTPS request execution |
| Eclipse Jetty Server | 9.4.50.v20221201 | Embedded HTTP server support |
| Gson | 2.10.1 | JSON serialization |
| Guava | 31.1-jre | Collections and utility extensions |
| Jakarta XML Bind API | 2.3.2 | JAXB XML binding contracts |
| Log4j 2 / SLF4J | 2.22.1 / 2.0.9 | Structured logging |
| Woodstox Core | 4.0.8 | StAX XML streaming parser |

---

## 4. MockConnection

### 4.1 Purpose

`MockConnection` is an in-memory implementation of `ConnectionInterface` used exclusively in test environments. It captures outbound messages and registered resources so that unit tests can assert on them without requiring a live Silkwave hub.

### 4.2 Static Registry

Every `MockConnection` instance registers itself in a static `Map<String, MockConnection>` keyed by its auto-generated `netId` (UUID). This registry powers the static injection helpers:

| Method | Behavior |
|--------|---------|
| `injectMessage(SILKWAVE)` | Routes the message to each `MockConnection` whose `netId` appears in the message's destination list |
| `injectAll(SILKWAVE)` | Broadcasts the message to every registered `MockConnection` |

### 4.3 Connection Lifecycle

- `connect()` — sets the `IRealTimeMessageHandler` and flips the `connected` flag to `true`
- `disconnect()` — clears the `connected` flag
- `reinitializeConnection()` — sets the `calledReinitialize` flag (testable via `didReinitializeGetCalled()`)

### 4.4 Message & Resource Tracking

All calls to `send(Envelope)` are appended to an internal `List<Envelope>`. Registered resources are stored as `ResourceRequest` objects. The following query helpers are provided for test assertions:

| Helper Method | Returns `true` if… |
|---------------|-------------------|
| `isRegisteredResource(resource, domain, type)` | A matching `ResourceRequest` exists |
| `doesNetworkStatusRequestExist(net, schedule)` | The given net/schedule pair was requested |
| `isThereASentMessageWithCorrelationID(id)` | Any sent envelope carries that correlation ID |
| `isThereASentMessageToDestination(dest)` | Any sent envelope targets that destination |

### 4.5 Stub Returns

Methods that have no meaningful in-memory implementation return safe defaults:

- `getHubMinimumSecurity()`, `resolveResourceName()`, `getSessionToken()`, `getHubId()` — return `null`
- `ping()` — always returns `false`
- `authorizationTest()` — always returns `false`
- `getResponse()` — always returns `null`

---

## 5. HttpRequestMonitor

### 5.1 Purpose

`HttpRequestMonitor` manages a pool of Eclipse Jetty `HttpClient` instances, one per `host:port` pair. It tracks in-flight requests per client and periodically cleans up clients that are idle and marked for deletion.

### 5.2 Client Pooling

Clients are stored in a `ConcurrentHashMap<String, HttpClient>` keyed by `"host:port"`. `getHttpClient(URI)` returns the existing client for a given endpoint or is expected to create a new one.

> ⚠ **Known Issue:** Due to a compilation error with the abstract `SslContextFactory` API in Jetty 9.4.x, the client creation branch is entirely commented out. `getHttpClient()` returns `null` for any uncached endpoint, making this class non-functional for new connections. See Section 7 for details.

### 5.3 Request Lifecycle

| Method | Effect |
|--------|--------|
| `addRequest(client, req)` | Associates a Jetty `Request` with its `HttpClient` in `requestMap` |
| `removeRequest(client, req)` | Removes the request; an empty set signals the client is idle |
| `removeHttpClient(uri, client)` | Removes the client from the pool and queues it for cleanup |

### 5.4 Cleanup Scheduler

A single-threaded `ScheduledExecutorService` runs a `CleanupTask` at an interval controlled by the property `http.request.monitor.rate` (default: `60` seconds). The task iterates the deletion queue and calls `stop()` and `destroy()` on any client whose request set is empty.

---

## 6. AppGeoEnvelopeProcessor

### 6.1 Purpose

`AppGeoEnvelopeProcessor` extends `EnvelopeProcessor` and normalizes incoming `MsgData` into an `EnvelopeMsgData` before handing it to downstream processing steps in the pipeline.

### 6.2 Processing Flow

1. If the incoming `MsgData` is already an `EnvelopeMsgData`, it is used directly.
2. Otherwise, the processor attempts to construct an `EnvelopeMsgData` from the raw `MsgData`.
3. On construction failure, a failure result is returned with `success=false` and `cont=false`, halting the pipeline.
4. On success, `envData.getEnvelope()` is called and the `EnvelopeMsgData` is returned.

> ⚠ **Known Issue:** The envelope retrieved by `getEnvelope()` is not further acted upon. This processor appears to be an incomplete stub and downstream logic may be missing.

### 6.3 Failure Handling

When `MsgData` conversion fails, the processor sets the following on the returned `MsgData`:

- `failureReason` → `"Could not parse message data"`
- `success` → `false`
- `cont` → `false` — signals to the pipeline framework that processing must stop

---

## 7. Known Issues & Limitations

| Component | Severity | Description |
|-----------|----------|-------------|
| `HttpRequestMonitor` | **High** | SSL/TLS client creation is commented out. `getHttpClient()` returns `null` for all new endpoints, rendering outbound HTTPS calls broken. |
| `AppGeoEnvelopeProcessor` | **Medium** | No logic acts on the retrieved envelope. Downstream processing may be incomplete. |
| All classes | **Low** | All classes are `@Deprecated`. No new development should target this module. |
| `MockConnection` | **Low** | The static `CONNECTIONS` registry is never purged. Long-running test suites may accumulate stale entries. |

---

## 8. Migration Notes

Consumers of this compatibility module should plan migration to current Silkwave APIs. The following mapping applies:

| Legacy Class (this module) | Recommended Replacement |
|----------------------------|------------------------|
| `MockConnection` | Current `ConnectionInterface` mock provided by the test-support module |
| `HttpRequestMonitor` | Jetty `HttpClient` managed directly or via the current file-transfer service |
| `AppGeoEnvelopeProcessor` | Current `EnvelopeProcessor` implementations in the messaging module |
