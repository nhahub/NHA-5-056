# Graduation package — Tabibi Go V2 / DEPI 2026

The documentation rebuild is based on the **Task 13 release-candidate source**, not the rejected earlier Task 14 design. The source is preserved; the main README has been expanded and its prior bytes archived. English deliverables are accompanied by Arabic demo guidance.

| Deliverable | PDF | Editable / source |
| --- | --- | --- |
| Project documentation — 41 chapters | [PDF](Project_Documentation.pdf) | [DOCX](Project_Documentation.docx) · [Markdown](Project_Documentation.md) |
| Project proposal | [PDF](Project_Proposal.pdf) | [DOCX](Project_Proposal.docx) · [Markdown](Project_Proposal.md) |
| Final presentation — 27 slides | [PDF](Final_Presentation.pdf) | [PPTX with speaker notes](Final_Presentation.pptx) |
| Architecture atlas — 15 diagrams | [PDF](Architecture_Atlas.pdf) | [DOT, SVG and PNG](architecture/) |
| Technical reference | [PDF](Technical_Reference.pdf) | [CSV registers](reference/) |
| Schema field reference | [PDF](Schema_Field_Reference.pdf) | [Markdown](reference/Schema_Field_Reference.md) |
| User and technical manual | [PDF](User_and_Technical_Manual.pdf) | [DOCX](User_and_Technical_Manual.docx) · [Markdown](User_and_Technical_Manual.md) |
| Test plan and results | [PDF](Test_Plan_and_Results.pdf) | [DOCX](Test_Plan_and_Results.docx) · [CSV acceptance matrix](reference/Acceptance_Matrix.csv) |
| Updated original infographic | [PDF](Infographic.pdf) | [3840px-wide PNG](11_Project_Infographic.png) · [unchanged original WebP](assets/Original_Infographic.webp) |

## Reading guide

1. Proposal and presentation for the business and graduation story.
2. Project documentation and architecture atlas for functional rules and implementation boundaries.
3. Technical reference and schema dictionary for source-linked details. CSV rows and line numbers point to the preserved Task 13 baseline; not an automatically generated OpenAPI contract or actual Atlas schema.
4. Manual for isolated setup; test plan, acceptance matrix and [recorded evidence](Task13_Evidence.zip) for release gates. 826/16 is prior recorded evidence, not a live re-test.
5. [Demo script](DEMO_SCRIPT_AR.md), [submission checklist](SUBMISSION_CHECKLIST.md) and [quality report](Documentation_Quality_Report.md) for handoff.

## Reference files

`reference/` contains literal/resolved API routing, model inventory and field excerpts, frontend route patterns, explicit domain states, service functions, environment keys (values omitted), dependencies, error literals, operational endpoints, feature traceability, test inventory, acceptance scenarios and SHA-256 baseline file manifest. Original engineering documentation remains in the project's `docs/` tree.

The infographic retains the supplied original upper artwork and adds a matching V2 enhancements band. Canvas height was increased to avoid removing or compressing original sections. The original raster is included unchanged. The presentation uses supplied historical UI/illustrative photography, not newly captured live screenshots.

**Release boundary:** no full production build, cloud/live E2E or real model acceptance was performed in this documentation revision. Actual public media and private environment files stay with the owner. Team metadata and final institutional forms require owner confirmation.
