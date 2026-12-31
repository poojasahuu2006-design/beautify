# Beautify

React storefront with an Express API and MongoDB sessions. Express serves the Vite build and API on one origin. Use the Render web service URL for the storefront.

## Before deployment

1. Revoke the database password previously committed to Git. Review Atlas access logs and create a new credential limited to the application database. Update any local backend/.env that uses the old password. Never commit credentials.
2. Run npm audit --prefix frontend before public release and review any new findings.
3. Deploy render.yaml as a Render Blueprint from the repository root. Supply MONGO_URI with the database name included. Allow the service outbound IPs in Atlas. Render generates SESSION_SECRET. For manual configuration use a random secret of at least 32 characters and set NODE_ENV=production.
4. For an existing service clear its backend root directory and use the build and start commands from render.yaml. Keep SESSION_SECRET stable across restarts. An independent Netlify build needs a same-origin /api proxy. Point visitors to the combined service instead.
5. Verify HTTPS /health, /login, signup, login, refresh on /cart and logout. Confirm /api/session returns 401 after logout and /api/users returns 404. Retire any old API exposing user data after cutover.

## Local development

Use Node 24 and a running development MongoDB. Set MONGO_URI and SESSION_SECRET in backend/.env. Use port 5000 and leave NODE_ENV unset for local HTTP.

    npm ci --prefix backend
    npm ci --prefix frontend
    npm start --prefix backend

In another terminal run npm run dev --prefix frontend. Vite forwards /api to localhost port 5000.

## Verification

    npm run build --prefix frontend
    npm test --prefix backend

Tests require mongod on PATH and create an isolated temporary database. They ignore backend/.env. Production cookies require HTTPS. Sessions last one day. Cart and wishlist remain in browser memory and clear on logout or reload.

## Author

[Pooja Sahu](https://github.com/poojasahuu2006-design)
