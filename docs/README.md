# Tabibi Go — documentation index

Start with the [root README](../README.md) for the overview, setup and evidence. This folder holds everything behind it.

## Engineering guides

| Guide | What it covers |
| --- | --- |
| [Architecture](ARCHITECTURE.md) | The four apps, the AI service, trust boundaries and integration contracts |
| [Shared database](DATABASE_ARCHITECTURE.md) | One database for both APIs, record families, integrity rules |
| [Development setup](DEVELOPMENT_SETUP.md) | Installing, configuring, running and verifying locally |

## Graduation package — [`graduation/`](graduation/README.md)

| Deliverable | Files |
| --- | --- |
| Project documentation (41 chapters) | [PDF](graduation/Project_Documentation.pdf) · [DOCX](graduation/Project_Documentation.docx) · [Markdown](graduation/Project_Documentation.md) |
| Proposal | [PDF](graduation/Project_Proposal.pdf) · [DOCX](graduation/Project_Proposal.docx) · [Markdown](graduation/Project_Proposal.md) |
| Final presentation (27 slides) | [PDF](graduation/Final_Presentation.pdf) · [PPTX](graduation/Final_Presentation.pptx) |
| Architecture atlas (15 views) | [PDF](graduation/Architecture_Atlas.pdf) · [DOT/SVG/PNG](graduation/architecture/) |
| Technical and schema reference | [Technical reference](graduation/Technical_Reference.pdf) · [Schema fields](graduation/Schema_Field_Reference.pdf) · [CSV registers](graduation/reference/) |
| User and technical manual | [PDF](graduation/User_and_Technical_Manual.pdf) · [Markdown](graduation/User_and_Technical_Manual.md) |
| Test plan and results | [PDF](graduation/Test_Plan_and_Results.pdf) · [Acceptance matrix](graduation/reference/Acceptance_Matrix.csv) |
| Infographic | [AI version (PNG)](graduation/assets/Tabibi_Go_Infographic_AI.png) · [Original](graduation/11_Project_Infographic.png) · [PDF](graduation/Infographic.pdf) |
| Handoff | [Arabic demo script](graduation/DEMO_SCRIPT_AR.md) · [Submission checklist](graduation/SUBMISSION_CHECKLIST.md) · [Quality report](graduation/Documentation_Quality_Report.md) |

## Feature and engineering notes

| Folder | Contents |
| --- | --- |
| [`verification/`](verification/) | AI identity and document verification: [setup and photo checks](verification/AI-Setup-and-Photo-Checks.md), [audit and fixes](verification/AI-IDENTITY-VERIFICATION-AUDIT-AND-FIXES.md), same-device camera, document intelligence, acceptance runbooks and checkpoints |
| [`visits/`](visits/) | [QR visit workflow](visits/QR-Visit-Workflow.md): start code, live timer, end, review flags |
| [`community/`](community/) | [Setup](community/SETUP.md), [hardening](community/HARDENING-REPORT.md), [validation](community/VALIDATION.md) |
| [`maintenance/`](maintenance/) | Staff authorization and delegation |
| [`acceptance/`](acceptance/) | Release gates, build/dependency checks and the [Feature 13 baseline](acceptance/feature-13-baseline/FINAL_ACCEPTANCE_REPORT.md) |
| [`audit/`](audit/) | Asset and source audits |
| [`fixes/`](fixes/) | Fix checkpoints |
| Operations | [Security deployment](SECURITY-DEPLOYMENT-10.3.md) · [Operational health](OPERATIONAL-HEALTH-11.2.md) · [Distributed rate limit](ADMIN-DISTRIBUTED-RATE-LIMIT-11.3.md) · [Upload protection](UPLOAD-PROTECTION-11.4.md) · [Multi-replica](MULTI-REPLICA-11.5.md) |

## App-level docs

Each app also documents itself: [`apps/client/api`](../apps/client/api/README.md) (plus [assistant](../apps/client/api/src/assistant/README.md)), [`apps/admin/api`](../apps/admin/api/README.md), [`apps/client/web`](../apps/client/web/README.md), [`apps/admin/web`](../apps/admin/web/README.md).

## History — [`history/`](history/)

Feature implementation reports (Features 04–12, payments, schedule, session, branding, localization), their evidence, handoff notes, and the earlier READMEs: [V1 README](history/v1-readme/README_V1.md) with its [images](history/v1-readme/readme-assets/) and [inventories](history/v1-readme/readme-reference/), and the [V2 README before the merge](history/README_V2_before_merge.md).

> History files describe older layouts and older test totals. Read them for context; don't reapply their patches or add their numbers to current results.
