# Cloudflare Workers Builds

- Connect only the Habit Tracker repository, use `habits-push-pilot` as the test Worker’s production branch, and disable preview builds and preview URLs.
- Build with `cd pilot && npm ci && npm test && npm run build`.
- Generate `wrangler.jsonc` from the example with the isolated D1 database ID and keep `run_worker_first` enabled. Keep the PIN and VAPID values out of the repository and build logs; add them as Worker runtime secrets.
- Deploy only the separate `manthos-habits-push-pilot` Worker. Validate the PIN gate, assets and cron trigger before sharing.
- Do not merge this branch or enable push in the GitHub Pages app during the private trial.
