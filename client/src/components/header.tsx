import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { ShoppingCart, LayoutDashboard, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useCart } from '@/lib/cart';
import { useQuery } from '@tanstack/react-query';
import { CompanyInfoModal } from './company-info-modal';
import defaultLogoImg from '@assets/logo.png';

export function Header() {
  const [location] = useLocation();
  const { getItemCount } = useCart();
  const itemCount = getItemCount();
  const isCartPage = location === '/cart';
  const isAdminPage = location === '/admin' || location === '/admin-login';
  const [showInfoModal, setShowInfoModal] = useState(false);

  const { data: logoData } = useQuery<{ url: string | null }>({
    queryKey: ['/api/logo'],
  });

  const logoSrc = logoData?.url || defaultLogoImg;

  return (
    <>
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-sm border-b border-border">
        <div className="flex items-center justify-between gap-4 px-4 h-20">
          <Link href="/" data-testid="link-home">
            <div className="flex items-center gap-2">
              <img 
                src={logoSrc} 
                alt="ПРО ЭКИП EDC" 
                className="h-[68px] w-auto object-contain"
                data-testid="img-logo"
              />
            </div>
          </Link>

          <div className="flex items-center gap-1">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => setShowInfoModal(true)}
              data-testid="button-info"
            >
              <Info className="w-5 h-5" />
            </Button>

            <Link href="/admin-login" data-testid="link-admin">
              <Button 
                variant={isAdminPage ? "secondary" : "ghost"} 
                size="icon"
                className={isAdminPage ? "bg-secondary" : ""}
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

      <CompanyInfoModal 
        isOpen={showInfoModal} 
        onClose={() => setShowInfoModal(false)} 
      />
    </>
  );
}
