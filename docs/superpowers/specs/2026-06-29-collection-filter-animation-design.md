# Collection Filter Animation Design

## Goal

Add smooth expand/collapse motion to every filter section in `CollectionFilters.vue`, including the Price section and all spec/color facets in both desktop sidebar and mobile slideover usage.

## Confirmed Requirements

- Use the minimal in-component approach.
- Animate section content when opening and closing.
- Animate the plus/minus icon with fade and rotation.
- Preserve the existing filter state, emitted events, ARIA expanded state, and component API.
- Do not introduce a new dependency or replace the component with `UCollapsible`.

## Design

`CollectionFilters.vue` keeps the existing `openSectionIds`, `toggleSection`, and `isSectionOpen` state model. Each collapsible content body is wrapped in a Vue `<Transition>` using a shared `filter-collapse` transition name. The rendered body is controlled by `v-if` so Vue can run enter and leave transitions.

The collapse animation uses CSS grid row interpolation from `0fr` to `1fr` plus opacity. The outer transition wrapper clips overflow, and an inner body preserves existing padding. This creates a down/up reveal without needing JavaScript height measurement.

The icon is placed in a fixed-size wrapper and switched with `<Transition name="filter-icon" mode="out-in">`. Each plus/minus icon receives a stable key. CSS fades and rotates icons on enter/leave while the fixed wrapper prevents layout shift.

## Verification

- Add a component unit test for the transition wrappers and icon animation structure.
- Run the targeted component test in RED before implementation.
- Run `pnpm test` after implementation.
- Run `pnpm build:dev` as the build-level quality gate.
