# Cloudflare shared-content setup

The Git-connected Cloudflare project is deploying as a **Worker**. This repository now compiles its Pages Functions into a Worker before deployment and serves the site's static files from that Worker. D1 stores team/project text, and the private R2 bucket stores uploaded images.

## 1. Keep using the existing Git-connected Worker

Do not create another application. Keep the existing Git repository connection and deploy command (`npx wrangler deploy`). The root `wrangler.jsonc` configures the Worker and runs the Pages Functions compiler automatically during deployment.

The Worker name in `wrangler.jsonc` is `limattechsolutions`. It must match the Worker name shown in Cloudflare. If Cloudflare shows a different name, update the `name` in `wrangler.jsonc` to match before deploying.

Commit and push these changes to the production branch. Wait for the Worker deployment to complete.

## 2. Create the D1 schema

In Cloudflare, open **Storage & databases → D1 → `limattech-content` → Console**. Run the SQL in [`migrations/0001_init.sql`](./migrations/0001_init.sql) once. This creates the tables used by the API and login rate limiter.

The Worker is configured to bind to `limattech-content` using the database ID provided for this site. Do not change it to the other website's database.

## 3. Set admin secrets on the Worker

Open **Workers & Pages → `limattechsolutions` → Settings → Variables and Secrets**. Add these as **secrets**, not plain text variables:

- `ADMIN_EMAIL`: the email address you will use to sign in.
- `ADMIN_PASSWORD`: choose a unique password with at least 16 characters.
- `SESSION_SECRET`: generate a random value of at least 32 characters on your Windows computer. In PowerShell:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[System.Convert]::ToBase64String($bytes)
$rng.Dispose()
```
//easter egg
Paste the printed value directly into Cloudflare's `SESSION_SECRET` secret field. It is an internal signing key, not your login password; generate and save it once. Do not put these values in source code, GitHub, or this document. Do not send them in chat.

Save the secrets, then trigger a new deployment by pushing a commit (or use the Worker project's redeploy option).

### If you forget your password

The admin page's **Forgot password?** instructions explain the manual recovery process. In Cloudflare, change `ADMIN_PASSWORD` and replace `SESSION_SECRET` with a newly generated value, then redeploy. Changing `SESSION_SECRET` invalidates existing admin sessions. This project does not send password-reset emails.

## 4. Import this browser's existing content

Open `/admin.html` on the deployed site and sign in with `ADMIN_PASSWORD`. If this browser has the old localStorage content, the page offers a one-time import. Confirm the counts, then click **Import once**. The browser data remains as a backup.

The import refuses to overwrite content already present in D1. It cannot retrieve entries stored in another browser or device.

## 5. Verify

1. Add a test team member and project in Admin.
2. Open the public Team and Collections pages in a private/incognito window. The new entries should appear there too.
3. Confirm signing out prevents admin write requests.

Run the local checks with `npm test` and `npm run build:worker-functions`. The production Worker uses the `DB` and `MEDIA` bindings declared in `wrangler.jsonc`.
