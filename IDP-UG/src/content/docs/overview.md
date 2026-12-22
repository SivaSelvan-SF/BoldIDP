---
title: "Overview"
description: "Bold IDP (Intelligent Document Processing) reads business documents, extracts their data, checks it, and sends it to the systems that need it."
---

## What Bold IDP does

Invoices, ID cards, forms and other documents often arrive as PDF files or scans. Typing their data into another system takes time and causes mistakes. Bold IDP automates this. It reads each document, recognises its type, extracts the fields you need, and checks them against your rules. A person reviews the document only when something needs checking. The approved data is then delivered to your ERP, database, folder or API.

For example, a supplier emails an invoice to `invoices@yourcompany.com`. Bold IDP imports the PDF attachment and recognises it as an **Invoice**. It extracts the invoice number, dates, totals and line items. If every field is confident and valid, the document is approved automatically and its data is written to your finance database. If not, it waits in the **Review queue** for a reviewer.

## How a document moves through Bold IDP

Capture → OCR → Classification → Extraction → Validation → Review → Approval → Export

| Stage | What happens |
|---|---|
| **Capture** | A document arrives from a web upload, an email source, a watched folder, an SFTP source or an API call. |
| **OCR** | The text and its position on each page are read from PDF files and images. |
| **Classification** | Bold IDP matches the document to a **schema** (a document type, such as Invoice) using the schema's classification settings. |
| **Extraction** | The schema's fields and tables are filled from the document, each with a confidence score. |
| **Validation** | Values are checked against the schema's rules, such as required fields and formats. |
| **Review** | Documents with low confidence or failed checks go to the **Review queue**, where a reviewer corrects them side by side with the original. |
| **Approval** | A reviewer approves or rejects the document. Documents that pass every check can be approved automatically. |
| **Export** | Approved data is delivered to the configured destinations, and each delivery is tracked. |

**Note:** You can follow each document through these stages on its **Document viewer** page. The **Home** page shows how many documents are at each stage right now.

## Ways to bring documents in

| Source | Best for | Set up in |
|---|---|---|
| **Web upload** | Occasional documents, testing a schema | Documents › Upload |
| **Email sources** | Documents that arrive as attachments (Microsoft 365, Gmail, IMAP) | Integrations › Email sources |
| **Watched folders** | Scanners and copiers that save files to a folder on the server | Integrations › Watched folders |
| **SFTP sources** | Partners or systems that drop files on an SFTP server, including Azure Blob Storage | Integrations › SFTP sources |
| **API sources and the upload API** | Your own applications sending documents automatically | Integrations › API sources, and the API Integration Guide |

Bold IDP accepts **PDF, JPG and PNG** files. A web upload takes up to 20 files at a time, each up to 50 MB.

## Who uses Bold IDP

What each person sees in the menu depends on their roles. A person with several roles gets every section any of their roles allows.

| Role | Typical work |
|---|---|
| **Document Processor** | Uploads documents and follows their progress. |
| **Manual Review Operator** | Corrects and approves documents in the Review queue. |
| **Processing Supervisor** | Oversees review work and monitors processing. |
| **Schema Designer** | Defines document types (schemas), integrations and analytics. |
| **Tenant Administrator** | Manages users, roles, AI settings and every other area. |

See [Roles and permissions](./admin-guide/roles) for exactly what each role can do.

## How Bold IDP is built

Bold IDP has two parts that you host in your own environment:

- **Web client**: the screens people use in the browser. It is a set of static files served by any web server.
- **API server**: a .NET service that processes documents, runs the integrations in the background, and stores data and encrypted credentials.

Email, folder and SFTP sources are checked by the API server on a schedule, so imports continue when nobody has the browser open.

<!-- Architecture diagram: browser → web client → API server → storage, with sources on the left and destinations on the right (to be added) -->

## Where to go next

- [Quick Start](./quick-start): Process your first document from upload to export.
- [User Guide](./user-guide/upload-documents): Upload, review, approve and export documents, and set up sources.
- [Administrator Guide](./admin-guide/users): Users, roles, schemas, AI settings, providers, deployment and security.
- [API Integration Guide](./api/overview): Send documents from your applications with a client ID and secret.
