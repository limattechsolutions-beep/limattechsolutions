# Cloudflare shared-content setup

The website uses Pages Functions for shared Team and Collections content. D1 stores text and ordering; the private R2 bucket stores uploaded images.

## 1. Deploy as a Pages project

This repository must deploy as **Cloudflare Pages**, not as a Worker. In particular, do not use `npx wrangler deploy`: that deploy command targets Workers and will fail when it finds both the Pages `functions/` directory and the site's static files at the repository root.

If the build log says `Executing user deploy command: npx wrangler deploy`, the repository is connected to a Workers build. Create or use a **Pages** project connected to this GitHub repository instead. In that Pages project's build settings, select no framework, leave the build command empty, and set the output directory to `.`. Pages will detect and deploy the root `functions/` directory together with the static site.

Commit and push the code to the production branch. Wait for the Pages deployment to finish before adding bindings.

## 2. Create the D1 schema

In Cloudflare, open **Storage & databases → D1 → `limattech-content` → Console**. Run the SQL in [`migrations/0001_init.sql`](./migrations/0001_init.sql) once. This creates the tables used by the API and login rate limiter.

Do not run this migration against the other website's database.

## 3. Add production bindings

Open **Workers & Pages → your Pages project → Settings → Bindings** and add these production bindings:

| Binding type | Variable name | Resource |
| --- | --- | --- |
| D1 database | `DB` | `limattech-content` |
| R2 bucket | `MEDIA` | `limattech-media` |

Keep the bucket private. The Pages Function serves only the image objects referenced by the public content API.

Save the bindings and redeploy the Pages project.

## 4. Set admin secrets

In the Pages project settings, add these **Production Secrets** under **Variables and Secrets**:

- `ADMIN_PASSWORD`: choose a unique, random password with at least 16 characters.
- `SESSION_SECRET`: generate a random value of at least 32 characters on your Windows computer. In PowerShell:

```powershell
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
[System.Convert]::ToBase64String($bytes)
$rng.Dispose()
```

Paste the printed value directly into Cloudflare's `SESSION_SECRET` secret field. Do not put either value in source code, GitHub, or this document. Do not send either value in chat.

Save the secrets and redeploy once more.

## 5. Import this browser's existing content

Open `/admin.html` on the deployed `pages.dev` address and sign in with `ADMIN_PASSWORD`. The page offers a one-time import if it finds the old localStorage content in this same browser. Confirm the counts, then click **Import once**. The old browser data is retained as a backup.

The import is one-time and refuses to overwrite content already present in D1. It cannot retrieve entries stored in another browser or device.

## 6. Verify

1. Add a test team member and project in Admin.
2. Open the public Team and Collections pages in a private/incognito window. The new entries should appear there too.
3. Confirm signing out prevents admin write requests.

The included tests run with `npm test`. Cloudflare D1 and R2 bindings must be configured in the Pages project for deployed API requests to work.
