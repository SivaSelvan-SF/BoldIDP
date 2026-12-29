# Bold IDP
# API Mock Contract List
# Server-Side Sample Request and Response Payloads

Version: 1.0  
Status: Draft Baseline  
Repository: bold-idp  
Purpose: Define the server-side mock contract list for the client API surface so a sample backend repo can return compatible mock data.

---

# 1. Purpose

This document describes the request and response payloads expected by the Bold IDP client service layer.

A sample server implementation may use these contracts to return mock data without changing the client code.

---

# 2. Contract Rules

- All JSON APIs shall use the versioned prefix /api/v1.
- All request and response examples are sample payloads for a mock server implementation.
- The client may send additional headers such as Authorization, Accept, and Content-Type.
- The server may return extra metadata fields, but the core fields shown here should remain compatible with the client.
- Upload requests shall accept multipart/form-data.
- List endpoints may return either a raw array or an envelope object with an items property.
- The upload request shall include TenantId and UserId form values using mock client identity data when no real authenticated user exists.
- The mock client identity values shall be valid GUID strings so they satisfy server-side model binding for Guid fields.

---

# 3. Authentication Contracts

## 3.1 Login

### Request

POST /api/v1/auth/login

```json
{
  "email": "john@bold-idp.local",
  "password": "demo1234"
}
```

### Response

```json
{
  "user": {
    "userId": "4d2c9b6a-7c40-4e6f-98c2-1fd3f8fba102",
    "userName": "John",
    "email": "john@bold-idp.local",
    "role": "TenantAdmin",
    "tenantId": "demo",
    "tenantName": "Mock tenant"
  },
  "tenant": {
    "tenantId": "demo",
    "tenantName": "Mock tenant"
  }
}
```

## 3.2 Logout

### Request

POST /api/v1/auth/logout

```json
{}
```

### Response

```json
{
  "success": true,
  "message": "Signed out successfully."
}
```

## 3.3 Session Restore

### Request

GET /api/v1/auth/session

```json
{}
```

### Response

```json
{
  "user": {
    "userId": "1",
    "userName": "John",
    "email": "john@bold-idp.local",
    "role": "TenantAdmin",
    "tenantId": "demo",
    "tenantName": "Mock tenant"
  },
  "tenant": {
    "tenantId": "demo",
    "tenantName": "Mock tenant"
  }
}
```

## 3.4 Forgot Password

### Request

POST /api/v1/auth/forgot-password

```json
{
  "email": "john@bold-idp.local"
}
```

### Response

```json
{
  "message": "If the account exists, reset instructions were sent.",
  "deliveryChannel": "email"
}
```

## 3.5 Reset Password

### Request

POST /api/v1/auth/reset-password

```json
{
  "token": "reset-token-123",
  "password": "new-password-123"
}
```

### Response

```json
{
  "message": "Password reset successfully."
}
```

---

# 4. Tenant Contracts

## 4.1 Current Tenant

### Request

GET /api/v1/tenants/current

```json
{}
```

### Response

```json
{
  "tenantId": "8f2b1b2a-1fb5-4e1f-9c1f-7f1e5f4d2c01",
  "tenantName": "Mock tenant",
  "tenantCode": "MOCK",
  "status": "Active",
  "region": "local",
  "modules": ["documents", "upload", "processing", "review"]
}
```

## 4.2 Tenant Detail

### Request

GET /api/v1/tenants/{tenantId}

Example: GET /api/v1/tenants/demo

```json
{}
```

### Response

```json
{
  "tenantId": "8f2b1b2a-1fb5-4e1f-9c1f-7f1e5f4d2c01",
  "tenantName": "Mock tenant",
  "tenantCode": "MOCK",
  "status": "Active",
  "region": "local",
  "createdAt": "2026-10-14T08:00:00Z"
}
```

## 4.3 Tenant Dashboard

### Request

GET /api/v1/tenants/dashboard

```json
{}
```

### Response

```json
{
  "tenantId": "demo",
  "documentCount": 1248,
  "activeUsers": 12,
  "pendingReviews": 7,
  "lastUpdated": "2026-10-14T08:15:00Z"
}
```

---

# 5. Document Contracts

## 5.1 Repository List

### Request

GET /api/v1/documents

```json
{}
```

### Response

```json
{
  "items": [
    {
      "documentId": "INV001",
      "fileName": "invoice-1001.pdf",
      "fileSignature": "demo|invoice-1001.pdf|45821|application/pdf|1728892800000",
      "status": "Completed",
      "confidence": 96,
      "source": "web",
      "receivedAt": "2026-10-14T08:10:00Z",
      "uploadedBy": "John",
      "tenantId": "demo"
    },
    {
      "documentId": "REC002",
      "fileName": "receipt-225.pdf",
      "fileSignature": "demo|receipt-225.pdf|22111|application/pdf|1728892900000",
      "status": "Queued",
      "confidence": 87,
      "source": "drag-and-drop",
      "receivedAt": "2026-10-14T08:11:00Z",
      "uploadedBy": "John",
      "tenantId": "demo"
    }
  ]
}
```

## 5.2 Upload Document

### Request

POST /api/v1/documents/upload

Content-Type: multipart/form-data

Form fields:

- Document
- file (optional compatibility alias)
- fileName
- fileType
- fileSize
- TenantId
- UserId
- SourceSystem
- SourceDocumentType
- sourceChannel
- notes
- documentTypeHint

### Response

```json
{
  "uploadId": "upl_1728893000000_invoice_1001_pdf",
  "documentId": "INV001",
  "status": "completed",
  "message": "Document uploaded successfully.",
  "document": {
    "documentId": "INV001",
    "fileName": "invoice-1001.pdf",
    "fileSignature": "demo|invoice-1001.pdf|45821|application/pdf|1728893000000",
    "status": "Queued",
    "confidence": 91,
    "source": "web",
    "receivedAt": "2026-10-14T08:20:00Z",
    "uploadedBy": "John",
    "tenantId": "demo"
  }
}
```

### Server Binding Note

The sample server should treat Document as the required multipart file field.

The sample server should bind TenantId and UserId from multipart form fields and treat them as required inputs for the upload command.

If backward compatibility is needed, the server may also accept file as an alias.

## 5.3 Document Detail

### Request

GET /api/v1/documents/{documentId}

Example: GET /api/v1/documents/INV001

```json
{}
```

### Response

```json
{
  "documentId": "INV001",
  "fileName": "invoice-1001.pdf",
  "fileSignature": "demo|invoice-1001.pdf|45821|application/pdf|1728892800000",
  "status": "Completed",
  "confidence": 96,
  "source": "web",
  "receivedAt": "2026-10-14T08:10:00Z",
  "uploadedBy": "John",
  "tenantId": "demo"
}
```

## 5.4 Repository View

### Request

GET /api/v1/documents/repository

```json
{}
```

### Response

```json
{
  "items": [
    {
      "documentId": "INV001",
      "fileName": "invoice-1001.pdf",
      "status": "Completed",
      "confidence": 96
    }
  ],
  "totalCount": 1,
  "lastUpdated": "2026-10-14T08:20:00Z"
}
```

## 5.5 Recent Documents

### Request

GET /api/v1/documents/recent

```json
{}
```

### Response

```json
{
  "items": [
    {
      "documentId": "INV001",
      "fileName": "invoice-1001.pdf",
      "status": "Completed",
      "confidence": 96
    }
  ]
}
```

---

# 6. Processing Contracts

## 6.1 OCR View

### Request

GET /api/v1/processing/ocr

```json
{}
```

### Response

```json
{
  "documentId": "INV001",
  "status": "Completed",
  "confidence": 95,
  "rawText": "Northwind Traders\nInvoice INV-1001\nTotal USD 4500.00"
}
```

## 6.2 Extraction View

### Request

GET /api/v1/processing/extraction

```json
{}
```

### Response

```json
{
  "documentId": "INV001",
  "vendorName": "Northwind",
  "invoiceNumber": "INV-1001",
  "invoiceDate": "2026-10-11",
  "currency": "USD",
  "tax": 450,
  "totalAmount": 4500,
  "confidence": 96
}
```

## 6.3 Processing Stages

### Request

GET /api/v1/processing/stages

```json
{}
```

### Response

```json
{
  "items": [
    "Uploaded",
    "Queued",
    "OCR Processing",
    "Extraction Processing",
    "Completed"
  ]
}
```

---

# 7. Review Contracts

## 7.1 Review Queue

### Request

GET /api/v1/review/queue

```json
{}
```

### Response

```json
{
  "items": [
    {
      "documentId": "INV001",
      "fileName": "invoice-1001.pdf",
      "status": "Queued",
      "confidence": 87,
      "reviewState": "Pending"
    }
  ]
}
```

## 7.2 Review Workbench

### Request

GET /api/v1/review/workbench

```json
{}
```

### Response

```json
{
  "documentId": "INV001",
  "reviewState": "Pending",
  "assignee": "John",
  "comments": []
}
```

## 7.3 Review Approvals

### Request

POST /api/v1/review/approvals

```json
{
  "documentId": "INV001",
  "decision": "approve",
  "comments": "Looks correct."
}
```

### Response

```json
{
  "success": true,
  "documentId": "INV001",
  "reviewState": "Approved",
  "message": "Review completed successfully."
}
```

---

# 8. Analytics and Admin Contracts

## 8.1 Analytics Summary

### Request

GET /api/v1/analytics/summary

```json
{}
```

### Response

```json
{
  "documentsToday": 1248,
  "straightThroughRate": 0.71,
  "waitingForReview": 7,
  "averageTimeToCompleteSeconds": 160
}
```

## 8.2 Analytics Trends

### Request

GET /api/v1/analytics/trends

```json
{}
```

### Response

```json
{
  "labels": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  "values": [820, 910, 880, 1040, 990, 1120, 1248]
}
```

## 8.3 Admin Summary

### Request

GET /api/v1/admin/summary

```json
{}
```

### Response

```json
{
  "activeTenants": 42,
  "activeUsers": 128,
  "systemStatus": "Healthy",
  "lastChecked": "2026-10-14T08:30:00Z"
}
```

## 8.4 Admin Health

### Request

GET /api/v1/admin/health

```json
{}
```

### Response

```json
{
  "status": "Healthy",
  "services": [
    { "name": "auth", "status": "Healthy" },
    { "name": "documents", "status": "Healthy" },
    { "name": "processing", "status": "Healthy" }
  ]
}
```

---

# 9. Common Error Contract

### Response

```json
{
  "error": "Validation failed",
  "message": "Unsupported file type.",
  "code": "VALIDATION_ERROR",
  "retryable": false
}
```

### Example unauthorized response

```json
{
  "error": "Unauthorized",
  "message": "Please sign in again.",
  "code": "AUTH_UNAUTHORIZED",
  "retryable": false
}
```

---

# 10. Implementation Notes for Sample Server

- Login may accept the mock credentials john@bold-idp.local / demo1234.
- Upload should preserve the file metadata and return a unique uploadId.
- Duplicate upload detection may be simulated by fileSignature or file name plus tenantId.
- Repository endpoints should return the same document shape used by the client mock store.
- Processing, review, analytics, and admin endpoints may return static mock JSON until the real backend exists.

---

# 11. Related Specifications

- openspec/architecture/Api-Integration-Map.md
- openspec/workpackages/phase1/WP-102-Upload-Module.md
- openspec/catalogs/Phase-1-Module-Catalog.md
