const fs = require('fs')
function edit(file, transform) {
 const src = fs.readFileSync(file,'utf8').replaceAll('\r\n','\n')
 fs.writeFileSync(file,transform(src))
}
edit('frontend/src/pages/Login.jsx', s=>s.replace(/            \/\/ Live backend[^]*?method: 'POST'/,"            const res = await fetch(endpoint, {\n                method: 'POST'").replace(/login\(email, password\);.*/, 'login();'))
edit('frontend/src/context/ShopContext.jsx',s=>s.replace('useContext, useState','useContext, useEffect, useState').replace(/    const login =[^]*?    const addToCart/, `    const [checking, setChecking] = useState(true);
    const login = () => setIsAuthenticated(true);
    const reset = () => {
        setIsAuthenticated(false);
        setCart([]);
        setWishlist([]);
        setSearchQuery('');
    };

    useEffect(() => {
        let active = true;
        const check = async () => {
            try {
                const response = await fetch('/api/session');
                if (!active) return;
                if (response.ok && (await response.json()).success && active) login();
                else if (response.status === 401) reset();
            } catch {
                // Keep the current view during a temporary network outage.
            } finally {
                if (active) setChecking(false);
            }
        };
        check();
        window.addEventListener('focus', check);
        return () => {
            active = false;
            window.removeEventListener('focus', check);
        };
    }, []);

    const logout = async () => {
        try {
            const response = await fetch('/api/logout', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}'
            });
            if (!response.ok) throw new Error();
            reset();
        } catch {
            window.alert('Logout failed. Please reconnect and try again.');
        }
    };

    if (checking) return <p role="status">Opening Beautify…</p>;

    const addToCart`))
edit('frontend/vite.config.js',s=>s.replace('plugins:','server: { proxy: { "/api": "http://127.0.0.1:5000" } },\n  plugins:'))
edit('frontend/.env.production',()=> '# API requests use the current origin.\n')
