# Refresh Apifox API Schemas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refresh every storefront-facing API schema document from the current Apifox online OpenAPI pages while excluding all CMS endpoints.

**Architecture:** Treat `docs/API-LLM.md` as the authoritative endpoint manifest. Fetch each storefront endpoint page, extract its OpenAPI YAML, and mechanically render stable grouped Markdown containing method, exact path, auth/header/query/body definitions, response schemas, and source links. Validate coverage against the manifest rather than relying on the previous endpoint counts.

**Tech Stack:** PowerShell, Firecrawl CLI, Node.js, Markdown, OpenAPI 3.0 YAML

**Spec:** `docs/API-LLM.md`

## Global Constraints

- Include only entries before the first `CMS >` item in `docs/API-LLM.md`.
- Preserve backend path casing and misspellings verbatim.
- Document complete request and response schemas exposed by Apifox, including referenced component fields.
- Add newly published storefront endpoints and remove endpoints no longer present in the online manifest.
- Update `docs/api-schemas/README.md`; do not modify the root `README.md`.
- Do not live-execute mutating, authenticated, or payment endpoints.
- Do not commit changes unless the user requests a commit.

---

### Task 1: Build and fetch the authoritative storefront manifest

**Files:**
- Read: `docs/API-LLM.md`
- Create temporarily: system temporary-directory scrape files

**Interfaces:**
- Consumes: Markdown list items in `docs/API-LLM.md`
- Produces: exactly one fetched OpenAPI page per storefront endpoint, keyed by Apifox API ID

- [x] **Step 1: Parse the storefront entries**

Extract group, endpoint title, URL, and API ID from list items before the first `CMS >` entry.

- [x] **Step 2: Fetch every endpoint page**

Run Firecrawl scrape in bounded batches and save the raw Markdown pages under a unique temporary directory.

- [x] **Step 3: Validate fetch completeness**

Confirm every manifest API ID has one non-empty page containing `## OpenAPI Specification` and a fenced YAML document.

### Task 2: Generate grouped schema documents

**Files:**
- Modify: `docs/api-schemas/auth.md`
- Modify: `docs/api-schemas/member.md`
- Modify: `docs/api-schemas/home-category.md`
- Modify: `docs/api-schemas/product.md`
- Modify: `docs/api-schemas/search-cart.md`
- Modify: `docs/api-schemas/checkout.md`
- Modify: `docs/api-schemas/order.md`
- Modify: `docs/api-schemas/payment.md`
- Modify: `docs/api-schemas/blog-promotion.md`
- Modify: `docs/api-schemas/campaign.md`
- Modify: `docs/api-schemas/common-misc.md`

**Interfaces:**
- Consumes: fetched OpenAPI Markdown keyed by API ID
- Produces: 11 deterministic grouped Markdown documents

- [x] **Step 1: Parse OpenAPI metadata and operations**

For each page, capture the operation method/path, parameters, request body, response status/content schemas, component schemas, status, and source URL.

- [x] **Step 2: Render the request contract**

Render exact query/header/cookie parameters and recursively expanded JSON request-body fields with type, requiredness, enums, defaults, examples, titles, and descriptions when supplied.

- [x] **Step 3: Render the response contract**

Render each documented response status and recursively expanded response field tree. Explicitly label empty or undocumented schemas rather than inventing fields.

- [x] **Step 4: Replace grouped documents**

Write endpoint sections in manifest order and include the original Apifox URL for every endpoint.

### Task 3: Refresh the schema index

**Files:**
- Modify: `docs/api-schemas/README.md`

**Interfaces:**
- Consumes: generated grouped documents and endpoint manifest
- Produces: accurate file/group/count table and reliability guidance

- [x] **Step 1: Recalculate endpoint counts**

Count rendered endpoint sections per file and total them; the total must equal the storefront manifest count.

- [x] **Step 2: Update provenance and caveats**

Record the `llms.txt` source URL, refresh date `2026-09-02`, CMS exclusion, online-schema authority, and the distinction between documented OpenAPI contracts and older live observations.

### Task 4: Verify the generated documentation

**Files:**
- Verify: `docs/api-schemas/*.md`

**Interfaces:**
- Consumes: manifest plus generated documents
- Produces: a zero-error coverage and structure report

- [x] **Step 1: Verify endpoint coverage**

Compare API IDs and source URLs in the 11 grouped files against the 105 storefront manifest entries; fail on missing, duplicate, stale, or CMS entries.

- [x] **Step 2: Verify document structure**

Confirm each endpoint has method/path, request, responses, status, and Apifox source sections; confirm all Markdown fences are balanced.

- [x] **Step 3: Verify repository scope**

Run `git diff --check` for the schema directory and confirm the root `README.md` was not changed by this task.
