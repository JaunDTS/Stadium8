# Story 2: Upload a transactions file and see the outcome

| Field | Value |
|---|---|
| Epic | file-upload-and-file-log (File upload and file log) |
| Slug | story-2-upload-file |
| Requirement IDs | R1, R2, R3, R10, R11, R12, R16, BR1, BR3, BR5, BR8, BR9, NFR-F1, NFR-F4, NFR-F5 (brief-local numbering) |
| Roles | File Importer (Approver checked for absence) |
| Route | /files |
| Target file | web/src/app/(authenticated)/files/page.tsx |
| Page action | modify_existing |
| Infrastructure only | false |

## Plain summary

File Importers choose a transactions file and upload it, then see the back-end's own message about how it went, including when the file is a duplicate. After a successful upload a short confirmation appears and the new file shows at the top of the file log. Approvers never see the upload card.

## Summary (technical)

Adds the File Importer-only upload card: 'Choose file' ghost button over a hidden .csv/.txt input, the chosen name or 'No file chosen', and a primary 'Upload' button that is disabled with no file and shows 'Uploading…' while in flight. It POSTs the raw file as application/octet-stream to /v1/files/upload with FileName plus the single active file setting's FileSettingId / FileSettingName as query values (looked up from GET /v1/file-settings — see design choices), which means extending the shared API client to send a binary body. The DefaultResponse outcome (200 or 500) goes into a dismissible inline alert in a live region ('Dismiss upload message'). Success also raises a shared toast (status live region, 'Dismiss message', auto-clears after 6 s). On success it re-fetches the log, selects the new file (Id) and returns to page 1. It builds the shared inline-alert component and restyles the template toast to the design (NFR-F5). The empty-log 'Choose a file to upload' button opens the same picker. No client-side duplicate checks.

## Resolved design choices

- **Upload alert wording:** a short client heading — "Upload failed" on failure, "{file name} was uploaded" on success — with the back-end's own `Messages` listed under it. Don't use the prototype's longer simulated titles.
- **"MessageType: {type}" line:** hidden; never shown to users.
- **File setting:** look up the single active setting from `GET /v1/file-settings` (Id, Name, IsActive) and send its Id and Name. If there is no active setting, or more than one, report a clear error in the upload alert instead of guessing. No setting ID is configured in the app.

## Acceptance criteria

- **AC-1** (vitest): Choosing a file, with 'Choose file' or the empty log's 'Choose a file to upload', shows its name in place of 'No file chosen'. 'Upload' stays disabled until a file is chosen, shows 'Uploading…' and is disabled while the upload runs, and no file-setting choice is ever offered.
- **AC-2** (vitest): A successful upload shows the outcome, with the back-end's messages, in the upload alert under the card, plus a confirmation message that has a 'Dismiss message' button.
- **AC-3** (vitest): A failed upload, such as a duplicate file, shows the back-end's own message in the upload alert and no confirmation message. If the back-end can't be reached, that is reported too.
- **AC-4** (playwright): After a successful upload the new file appears in the file log as the selected row, and the log is back on page 1.
- **AC-5** (playwright): The confirmation message clears by itself about 6 seconds after it appears.
- **AC-6** (vitest): An Approver sees no upload card, no 'Choose file' and no 'Choose a file to upload' button anywhere on File log.

## Manual test checklist

- As a File Importer, check 'Upload' is greyed out until you choose a file, then click 'Choose file' and pick a .csv file: its name replaces 'No file chosen'
- Click Upload: the button reads 'Uploading…' while it runs, then a message under the card tells you how the upload went
- After a successful upload, a confirmation pops up bottom-right and disappears after a few seconds, and the new file is highlighted at the top of the file log
- Upload the same file a second time: you see the back-end's duplicate-file message under the upload card
- With no files yet, click 'Choose a file to upload': the file picker opens
- Sign in as an Approver and open File log: there's no upload card or upload button

## Reuse notes

- `uploadFile` in web/src/lib/api/endpoints.ts already sends the raw file as application/octet-stream through `apiClient`, and `getFileSettings`-style access to /v1/file-settings exists there too; use them rather than extending the client or adding functions. The client's error path already reads DefaultResponse.Messages — reuse it for the failure message.
- The toast system is already built to the design by the sign-in epic (`useToast` from web/src/contexts/ToastContext.tsx: bottom-right, 'Dismiss message', 6 s auto-dismiss). Use it as-is; don't restyle or build a second one.
- The inline error alert is `Alert variant="destructive"` in web/src/components/ui/alert.tsx; add success / warning / info variants there for the upload alert rather than a separate component.
- A 401 from the upload or settings call means the session ended: send the user to sign-in through `signOut`'s sign-in redirect (see the architecture registry's cross-epic debt).
