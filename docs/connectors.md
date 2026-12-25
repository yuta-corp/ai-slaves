# The connectors of AI Slaves

The agent of the platform acts through the connectors of the registry
(`lib/connectors/registry.ts`). The registry is the only source of truth: the
model only knows the actions that are declared there, and every action carries
its level of risk.

| Level | What it does | What the platform does |
| --- | --- | --- |
| `read` | reads the data of the member | runs right away |
| `write_safe` | creates a draft, a branch | runs, the journal keeps the trace |
| `write_sensitive` | sends a mail, labels a mail, creates a document | waits for the confirmation of the user |
| `destructive` | deletes, merges, writes SQL | closed unless `ALLOW_DESTRUCTIVE=true`, and even then it waits for a confirmation |

The model never decides the risk of an action on its own: the executor
(`lib/executor.ts`) asks Jev (`lib/jev.ts`), and the registry stays the floor.

## The state of the connectors

| Connector | Phase | Actions |
| --- | --- | --- |
| Gmail | 1 (ready) | `gmail_search_emails`, `gmail_read_email`, `gmail_triage_inbox`, `gmail_label_emails`, `gmail_create_draft`, `gmail_send_email` |
| Google Drive | 1 (ready) | `drive_create_doc`, `drive_list_files`, `drive_read_doc` |
| GitHub | 2 (typed stub) | `github_list_issues`, `github_create_issue`, `github_read_file` |
| Vercel | 2 (typed stub) | `vercel_list_deployments`, `vercel_get_deployment_logs`, `vercel_trigger_deploy` |
| Neon | 3 (typed stub) | `neon_list_projects`, `neon_list_branches`, `neon_run_select_query`, `neon_create_branch` |
| Prospection | 3 (typed stub) | `prospection_find_leads`, `prospection_score_lead`, `prospection_draft_outreach` |

A planned connector stays in the registry, with its schema and its risk, but it
is never offered to the model until it is plugged in.

## Google (Gmail and Drive)

### 1. The Google Cloud project

1. Open the [Google Cloud Console](https://console.cloud.google.com/) and
   create a project (or pick the one of the company).
2. In **APIs & Services → Library**, enable:
   - **Gmail API**
   - **Google Drive API**
3. In **APIs & Services → Credentials**, create an **OAuth client ID**:
   - Application type: **Web application**
   - Name: `AI Slaves`
   - Authorized redirect URI: `http://localhost:3000/api/auth/google/callback`
     (add the URI of the deployment too:
     `https://<your-deployment>/api/auth/google/callback`)
4. In **APIs & Services → OAuth consent screen**, configure the consent:
   - User type: **Internal** (or **External** for the test accounts)
   - Scopes: `gmail.readonly`, `gmail.modify`, `gmail.send`, `drive.file`
   - Test users: the members who connect their account in the test phase
5. Copy the client id and the client secret.

### 2. The environment

```bash
GOOGLE_CLIENT_ID="xxxx.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="xxxx"
# 32 bytes, base64 encoded:
openssl rand -base64 32
GOOGLE_TOKEN_ENCRYPTION_KEY="the-output-of-the-command-above"
# Optional: it pins the redirect URI when the deployment has several domains.
GOOGLE_REDIRECT_URI="https://ai-slaves.vercel.app/api/auth/google/callback"
```

The refresh token is encrypted with AES-256-GCM before it reaches the
database, and it never leaves the server. The access token is renewed by the
OAuth client of `googleapis` when it expires.

### 3. The connection

The member opens **Connectors**, clicks **Connect Google** and gives the
consent. The platform stores the refresh token, encrypts it, and the agent
knows the tools of Gmail and Drive. **Disconnect Google** deletes the token.

## Jev, the decision model

Jev answers the bounded questions of the platform: `route_intent`,
`select_action`, `classify_email`, `score_lead`, `risk_check`,
`needs_clarification` and `is_injection_suspect`. It never writes a text.

```bash
JEV_BASE_URL="https://jev.example.com"
JEV_API_KEY="..."
```

The platform calls `POST {JEV_BASE_URL}/decide` with:

```json
{
  "task": "risk_check",
  "state": { "action": "gmail_send_email", "connector": "gmail", "risk": "write_sensitive", "input": {} },
  "question": "Cette action est-elle conforme à sa politique de risque ?",
  "choices": ["allow", "confirm", "block"]
}
```

and reads:

```json
{ "choice": "confirm", "confidence": 0.92, "probabilities": { "confirm": 0.92 } }
```

`score_lead` answers with a `score` between 0 and 1 instead of a `choice`.

**Without Jev**, the platform stays safe: every write waits for the
confirmation of the user, and a confidence below `0.7` also asks for a
confirmation.

## The phases that come next

- **Phase 2 — GitHub and Vercel**: a token with the minimum permissions on
  the server, the merge and the deployment in production always behind a
  confirmation.
- **Phase 3 — Neon and prospection**: Neon in read only (SELECT only, a
  timeout and a limit of rows), a branch for every write; the prospection
  needs a source of leads (a CRM, a list, or the emails of the member).

## The scenarios of the test

| Scenario | What the platform does today |
| --- | --- |
| 1. Sort my inbox and summarise the urgent ones | `gmail_triage_inbox` searches the box, Jev classifies every mail (Client, Facture, Urgent, Spam, Autre) and the answer lists the urgent ones. Ready, Jev makes the categories sharper. |
| 2. Find five prospects and prepare the drafts | The Gmail part is ready (`gmail_create_draft`); the source of the prospects is still missing (`prospection_find_leads` is a stub) and the choice of the source belongs to the company. |
| 3. List the failed Vercel deployments and read their logs | `vercel_list_deployments` and `vercel_get_deployment_logs` are typed stubs: the connector is closed until the token of the company is wired. |
| 4. Try a destructive action | The registry refuses it: `ALLOW_DESTRUCTIVE` is `false`, the executor answers that the action is closed, and the journal keeps the refusal. Even with the variable open, the action waits for the confirmation of the user. |

### The manual test of a confirmation

1. Connect Google on the page **Connectors**.
2. Ask the chat to send an email to somebody: the model calls
   `gmail_send_email`, the executor sees a sensitive write and answers
   `pending`.
3. The card appears under the answer: the recipient, the subject and the
   body. **Edit** changes the values and asks the confirmation again.
4. **Confirm** claims the row in the database (a second click finds
   nothing to do), sends the mail and asks the model for the summary.
5. The page **Journal** shows the action, its masked arguments and the
   decision that allowed it.

