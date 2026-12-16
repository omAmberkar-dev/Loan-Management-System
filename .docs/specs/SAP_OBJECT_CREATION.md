# SAP Object Creation

How agents create SAP objects for the Loans Management System (LMS): where they go, which transport records them, and in what order. Read this before creating or changing any object in SAP. For DDIC objects, also read `.docs/specs/DDIC_SPEC.md`.

## 1. Package and transport

| Item | Value |
| --- | --- |
| Package | `ZFS_LMSW` |
| Transport | `DS4K907711` |

- Every SAP object of this project goes into package `ZFS_LMSW` and is recorded on transport `DS4K907711`: data elements, domains, structures, tables, number range objects, lock objects, message classes, CDS views, behaviour definitions, classes, service definitions and service bindings.
- The product owner creates and owns the package and the transport. Agents do not create, release, delete or reassign packages or transports, and do not put objects on any other transport. If the package or the transport is missing or locked, stop and ask.
- If the product owner names a different transport for a task, use that one for the task and update this file only when they say the change is permanent.

## 2. When an agent may create objects

- Creating anything in SAP is out of scope under the "Out of scope" section of `AGENTS.md`. The product owner lifts that rule for a task by asking for the objects explicitly. The lift covers that task only.
- Create only what the agreed design says. Items listed in section 10 of `.docs/specs/DDIC_SPEC.md` ("Not decided yet") are not created.
- Never change or delete an object that this project did not create, or one outside `ZFS_LMSW`.

## 3. Order

Create bottom-up and activate each layer before the next, because an object will not activate while something it references is inactive.

1. Domains.
2. Data elements (`ZFS_LMSW_DE####`).
3. Structures (`ZFS_LMSW_ST###`).
4. Transparent tables (`ZFS_LMSW_T###`).
5. Number range objects, lock objects, message class.
6. CDS views, behaviour definitions and classes.
7. Service definitions and service bindings (OData).

## 4. Steps for each object

1. Check the name is free and follows the naming in `.docs/specs/DDIC_SPEC.md`.
2. Create it in `ZFS_LMSW` on `DS4K907711`.
3. Set its definition (type, label, fields), save, and activate.
4. Read it back after activation and compare it with the agreed design.
5. Report what was created, anything that failed to activate, and anything skipped.

## 5. Changelog

- 2026-12-16: First version. Package `ZFS_LMSW`, transport `DS4K907711`, creation order and steps.
