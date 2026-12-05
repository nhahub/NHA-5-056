# Source identification and integrity

Git branch/commit: BLOCKED; neither input ZIP contains `.git`. `git status --short --branch` and `git rev-parse HEAD` returned `fatal: not a git repository (or any of the parent directories): .git`.

| Snapshot | SHA-256 | Files |
|---|---|---:|
| `web.zip` | `3c864ce2ff6e777c2adc80466cad741a8ea5c046541b9d1fc7f0c1cd1cb0231e` | 451 |
| `tabibi-go-web-localization-fixed.zip` | `4e929cd04ac94d893280d3c235ced4e183c9e40ebcb840864ea2eeeb71e835c8` | 470 |
| `api.zip` | `71a43316fa42597662ce3c0350f9b76590ba36898ed35d1870f6aeb1cc42b5be` | 155 |

Original web → accepted audit input: 40 modified, 20 added, 1 removed. No new patch is based directly on the original web.zip; Feature 00 uses the exact previously audited localization-fixed ZIP.
Client API original archive vs extracted working copy: 155 archived files; 155 extracted files; exact byte-hash equality: **True**. Environment files were not edited or printed.
Frontend package-lock.json byte hash unchanged: **True**.

No `.env` was present in the previous frontend delivery; original `.env` remains in original archive, with values not copied to output. Use the same local environment file when applying the patch. No Admin sources, Git history, test credentials, or proven non-production MongoDB configuration supplied. No database started or mutated.
