import { createContext, useContext, useEffect, useState } from 'react';

const ShopContext = createContext();

export const useShop = () => useContext(ShopContext);

export const ShopProvider = ({ children }) => {
    const [isAuthenticated, setIsAuthenticated] = useState(false);
    const [cart, setCart] = useState([]);
    const [wishlist, setWishlist] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');

    const [checking, setChecking] = useState(true);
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

    const addToCart = (product) => {
        setCart((prev) => {
            const existing = prev.find((item) => item.id === product.id);
            if (existing) {
                return prev.map((item) =>
                    item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
                );
            }
            return [...prev, { ...product, quantity: 1 }];
        });
    };

    const removeFromCart = (productId) => {
        setCart((prev) => prev.filter((item) => item.id !== productId));
    };

    const clearCart = () => {
        setCart([]);
    };

    const toggleWishlist = (product) => {
        setWishlist((prev) => {
            const exists = prev.find((item) => item.id === product.id);
            if (exists) {
                return prev.filter((item) => item.id !== product.id);
            }
            return [...prev, product];
        });
    };

    const isInWishlist = (productId) => {
        return wishlist.some((item) => item.id === productId);
    };

    return (
        <ShopContext.Provider
            value={{
                isAuthenticated,
                login,
                logout,
                cart,
                addToCart,
                removeFromCart,
                clearCart,
                wishlist,
                toggleWishlist,
                isInWishlist,
                searchQuery,
                setSearchQuery
            }}
        >
            {children}
        </ShopContext.Provider>
    );
};
