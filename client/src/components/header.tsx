import { Link, useLocation } from 'wouter';
import { ShoppingCart, Store, LayoutDashboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useCart } from '@/lib/cart';

export function Header() {
  const [location] = useLocation();
  const { getItemCount } = useCart();
  const itemCount = getItemCount();
  const isCartPage = location === '/cart';
  const isDashboardPage = location === '/dashboard';

  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-sm border-b border-border">
      <div className="flex items-center justify-between gap-4 px-4 h-14">
        <Link href="/" data-testid="link-home">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-md bg-primary flex items-center justify-center" data-testid="icon-store">
              <Store className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-semibold text-lg" data-testid="text-store-name">
              TacStore
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-1">
          <Link href="/dashboard" data-testid="link-dashboard">
            <Button 
              variant={isDashboardPage ? "secondary" : "ghost"} 
              size="icon"
              className={isDashboardPage ? "bg-secondary" : ""}
            >
              <LayoutDashboard className="w-5 h-5" />
            </Button>
          </Link>

          {!isCartPage && (
            <Link href="/cart" data-testid="link-cart">
              <Button
                variant="ghost"
                size="icon"
                className="relative"
                data-testid="button-cart"
              >
                <ShoppingCart className="w-5 h-5" />
                {itemCount > 0 && (
                  <Badge
                    className="absolute -top-1 -right-1 h-5 min-w-[20px] px-1 text-xs flex items-center justify-center"
                    data-testid="badge-cart-count"
                  >
                    {itemCount > 99 ? '99+' : itemCount}
                  </Badge>
                )}
              </Button>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
