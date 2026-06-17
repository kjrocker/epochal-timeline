# Deploying the SPA

Ships the locally-built `dist/` to the kyounen-prod web root
(`/var/www/kyounen-frontend`), where Caddy already serves it. Independent of the
Phoenix backend — this never touches `kyounen.service` or reloads Caddy.

## One-time setup

```bash
ansible-galaxy collection install -r requirements.yml   # installs ansible.posix
```

Connection is driven entirely by the `Host kyounen-prod` entry in your
`~/.ssh/config` (host, Port 2222, deploy user, IdentityFile) — nothing is
duplicated here. The backend repo's `playbook.yml` owns all the server/SSH
provisioning.

## Deploy

```bash
pnpm build                 # → ../dist
ansible-playbook deploy.yml
```

`deploy.yml` asserts the build exists before syncing (so a missing/empty build
can never `--delete`-wipe the live site), then mirrors `dist/` up with
`rsync -az --delete` semantics. Re-running on an unchanged build is a no-op.

Useful flags:

```bash
ansible-playbook deploy.yml --check --diff   # dry run: show what would change
ansible-playbook deploy.yml --tags build     # run `pnpm build` first, then deploy
```

## Shared config

The only value shared with the backend repo is `frontend_root` in
`inventory.yml` — it **must** match `frontend_root` in the kyounen repo's
`deploy/inventory.yml`. Everything else (the domain, the API base URL) is the
SPA's own concern.
