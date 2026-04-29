# Language Model Usage Statement

An OpenAI language model was used only to review and improve the written NoSQL assignment. The database choice, migration, MongoDB operations, query results, screenshots, and evidence were completed independently before this review.

## 1. Name and version of model

- Tool: OpenAI ChatGPT / Codex-style assistant
- Model family: GPT-5 family
- Exact backend version: not exposed in the local interface
- Purpose of use: documentation review, academic wording support, requirement checking, and comparison-structure refinement

## 2. What was your prompt?

The interaction was iterative. The following representative prompts summarize the type of assistance requested:

- "Review the NoSQL assignment requirements and identify any missing documentation elements based on the implemented MongoDB work."
- "Revise the migration and query-execution description so that MongoDB Compass is presented as the main working environment, while Python is described only as the Oracle export and MongoDB import bridge."
- "Strengthen the Oracle and MongoDB comparison by using concrete implementation evidence, including Oracle constraints, partitioning, clustered storage, PL/SQL objects, execution-plan evidence, MongoDB collections, indexes, document filters, and aggregation pipelines."
- "Improve the wording so the report reads as academic database documentation rather than a technical checklist."
- "Prepare a language-model usage disclosure that clearly separates editorial assistance from database implementation and empirical evidence."

## 3. How did you use the output in your work? What was your aim with this output?

The model output was used as an editorial and verification aid. The aim was to improve clarity, structure, and alignment with the assignment requirements while preserving the technical results produced through the database tools.

The assistance was used to:

- refine the explanation of the Oracle-to-MongoDB migration workflow
- clarify that MongoDB Compass was the main environment for inspecting collections, creating indexes, applying document operations, and building aggregation pipelines
- improve the academic structure and tone of the report
- make the Oracle-versus-MongoDB comparison more specific and evidence-based
- organize the appendix, figure placeholders, and disclosure statement

The model was not used to generate the dataset, execute database commands, create MongoDB collections, produce screenshots, calculate query results, or supply empirical performance evidence.

## 4. How did you validate the output?

All model-assisted wording was manually checked against the implemented artefacts before inclusion. Validation was based on:

- the assignment instructions
- the Oracle export script
- the MongoDB import script
- MongoDB Compass verification of the imported database and collections
- the MongoDB query definitions
- saved export, import, and query-output logs
- generated figures and screenshot placeholders
- the earlier Oracle implementation used as the relational comparison baseline

No technical claim, row count, query result, comparison point, or performance statement was accepted solely from the model output. Unsupported or overly general wording was revised or removed.
