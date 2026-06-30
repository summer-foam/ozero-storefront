# Search Placeholder

Phase 1 search now has a complete placeholder path so `/search` does not 404.

## Routes

- `/search` renders a search landing page with a keyword input and empty state.
- `/search/[keyword]` renders the keyword result placeholder and keeps the same input available for a new query.

## Header Modal

`components/search/SearchModal.vue` is mounted from the default layout and controlled by `stores/ui.ts`.
Header search actions call `ui.openSearch()`. The modal submits through `utils/search.ts`, which normalizes
empty terms to `/search` and non-empty terms to `/search/{keyword}`.

## Backend Handoff

The result page intentionally does not call the backend yet. The replacement point is marked with
`TODO(backend)` in `app/pages/search/[keyword].vue`; wire it to `/api/Search/GetSearchDataSource` through the
existing `services/api` and `services/adapters` layers when live search results are implemented.
