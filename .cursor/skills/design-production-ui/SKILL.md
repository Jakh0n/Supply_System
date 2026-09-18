---
name: design-production-ui
description: Designs and reviews production UI for Supply System with calm, content-first visual hierarchy. Use when creating or changing pages, dashboards, tables, forms, dialogs, navigation, responsive layouts, or other user-facing frontend components.
---

# Design Production UI

Create interfaces that feel intentionally designed for restaurant operations, not generated from a generic SaaS template.

## Workflow

1. Inspect the target page, its layout, adjacent pages, shared UI primitives, and responsive navigation.
2. Write a one-sentence design intent before implementation:
   - **Primary:** the one decision or task users must complete quickly.
   - **Recede:** supporting information that should remain available without competing.
3. Identify the user role, device context, real data states, and risky actions.
4. Reuse existing shadcn/ui and feature components before creating anything new.
5. Build the smallest hierarchy that makes the primary task obvious.
6. Verify loading, empty, error, success, permission, overflow, and narrow-screen states.
7. Run relevant lint/type/build checks and inspect the final diff for visual noise and duplication.

## Visual Direction

- Aim for calm, fast, trustworthy operational software.
- Let typography, alignment, density, and whitespace establish hierarchy.
- Use the current neutral palette and one existing accent. Semantic colors communicate real state only.
- Keep surfaces mostly flat. Reserve shadows for floating UI such as dialogs, menus, and sticky overlays.
- Group related controls through proximity before adding a border or card.
- Use readable sentence case and concise domain-specific copy.
- Make the main action unmistakable; visually lower secondary, tertiary, and destructive actions.
- Keep repeated rows and statistics visually consistent, but vary emphasis according to importance.

## Reject Generic AI Patterns

Do not produce:

- purple or blue decorative gradients;
- a grid of identical soft-shadow cards for every metric;
- excessive rounded containers nested inside other containers;
- icons attached to every heading, label, input, and number;
- oversized headings that consume operational screen space;
- decorative badges without state meaning;
- generic copy such as “Unlock insights” or “Manage everything”;
- hover transforms, fade-ins, or animation added only for polish;
- fake charts, invented metrics, demo records, or placeholder actions.

When the current code already contains one of these patterns, do not expand it. Improve it only within the requested scope.

## Operational Screens

### Dashboards

- Lead with the exception or decision requiring attention, not a wall of equal metrics.
- Limit top-level metrics to those that change an immediate action.
- Put trends and historical detail below current operational state.

### Tables and Lists

- Prioritize identity, quantity/status, date, and action columns according to the workflow.
- Align numeric values consistently and format units and KRW unambiguously.
- Keep row actions discoverable without making every row visually loud.
- On mobile, hide secondary details or use a purpose-built row/card; never rely on horizontal compression alone.

### Forms and Dialogs

- Ask only for information required at that step.
- Group fields by user intent, not database schema order.
- Keep labels visible; placeholders are examples, not replacements for labels.
- Explain validation beside the affected field and preserve entered values after failure.
- Confirm destructive or irreversible inventory and order operations with concrete consequences.

### Inventory

- Make current on-hand quantity and low/out-of-stock exceptions dominant.
- Clearly distinguish incoming, outgoing, adjustment, write-off, and transfer movements.
- Always show quantity with its unit and identify who performed a manual adjustment and why.
- Never represent a failed or insufficient-stock operation as a successful zero balance.

## Accessibility and Responsive Quality

- Start with the phone layout, then add density for wider screens.
- Keep interactive targets at least 44px where practical.
- Preserve visible focus, keyboard access, semantic labels, and adequate contrast.
- Do not communicate status by color alone; pair it with clear text.
- Ensure dialogs fit small viewports and long tables, names, translations, and currency values do not break layouts.

## Completion Gate

Before finishing, confirm:

- one visual focal point exists;
- privileged actions match the authenticated role;
- no unnecessary card, icon, gradient, shadow, or animation was added;
- all real data states are designed;
- mobile and desktop layouts are usable;
- existing components and tokens were reused;
- no placeholder logic, fake data, or silent failure remains.
