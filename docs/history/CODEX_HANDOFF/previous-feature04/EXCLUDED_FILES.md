# Excluded files and security review

## Latest source tree exclusions
- `evidence/web-runtime.log` — Large historical compiler/runtime dump (300,779 bytes); concise failure logs and report retained

Total excluded from the selected 803-file working tree: **1**. Both original uploads contained `.env` files (`api/.env`, `web/.env`); these two files had already been removed from the cumulative snapshot and were never copied here. They are not counted as new exclusions. Older duplicate ZIPs, separate working copies, design-reference images, and extraction folders are not part of the selected tree and are not copied. The older audit documents and feature patches are preserved as separate historical evidence.

Exclusion policy: no `.git`, actual `.env`, node_modules, build/caches, local uploads, database dumps, private key/certificate files or browser storage-state files. Retained the existing package-lock.json.backup because it is an existing dependency lock history file, not a build output.

The packaged `api/.env.example` replaces existing deployment identifiers and sender address with placeholders; all other retained latest-source files are copied byte-for-byte. The original tree is unchanged. Scanned for original environment secret values (without printing them), credentialed Mongo URLs, private keys, JWT-shaped values, GitHub and AWS token signatures. Reviewed matching example Mongo URLs as placeholders and fixture literals as test/demo values. No detected actual credential matches in the package. This is a targeted scan, not a guarantee against every unknown secret or sensitive datum. Historical logs and sanitized test examples are evidence, not real patient records.
