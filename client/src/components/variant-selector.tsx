import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ProductVariant } from '@shared/schema';
import { hapticFeedback } from '@/lib/telegram';

const colorMap: Record<string, string> = {
  'Black': '#1a1a1a',
  'Multicam Black': '#2d2d2d',
  'Lava Red Black': '#8b0000',
  'Shadow Grey': '#6b6b6b',
  'Shadow Grey/Black': '#4a4a4a',
  'Coyote': '#b8860b',
  'Multicam': '#8b7355',
  'Multicam Tropic': '#3d5c3d',
  'PenCott Wildwood': '#6b8e23',
  'Rhodesian Camo': '#7c6955',
  'Tiger Stripe': '#556b2f',
  'Black/Olive': '#3d4d3d',
  'Adaptive Green': '#4a5d4a',
  'Coyote/Adaptive Green': '#8b7b55',
  'Black/Shadow Grey': '#3a3a3a',
  'PL Woodland': '#4a5d4a',
  'Olive Green': '#556b2f',
  'Earth Brown/Clay': '#8b6914',
  'Vegetato': '#6b7b3d',
};

function getColorHex(colorName: string | undefined): string | null {
  if (!colorName) return null;
  return colorMap[colorName] || null;
}

interface VariantSelectorProps {
  variants: ProductVariant[];
  selectedVariant: ProductVariant | null;
  onSelect: (variant: ProductVariant) => void;
}

export function VariantSelector({ variants, selectedVariant, onSelect }: VariantSelectorProps) {
  if (variants.length <= 1) return null;

  const handleSelect = (variant: ProductVariant) => {
    hapticFeedback('selection');
    onSelect(variant);
  };

  return (
    <div className="space-y-2" data-testid="variant-selector">
      <span className="text-sm font-medium text-muted-foreground" data-testid="variant-selector-label">
        Варианты:
      </span>
      <div className="flex flex-wrap gap-1" data-testid="variant-selector-options">
        {variants.map((variant) => {
          const colorHex = getColorHex(variant.color);
          return (
            <button
              key={variant.id}
              className={`inline-flex items-center px-2 py-1 text-xs rounded border transition-colors ${
                selectedVariant?.id === variant.id 
                  ? 'bg-primary text-primary-foreground border-primary' 
                  : 'bg-background border-border hover:bg-muted'
              }`}
              onClick={() => handleSelect(variant)}
              data-testid={`button-variant-${variant.id}`}
            >
              {colorHex && (
                <span
                  className="w-2.5 h-2.5 rounded-full mr-1.5 border border-border flex-shrink-0"
                  style={{ backgroundColor: colorHex }}
                />
              )}
              {variant.color || variant.sku}
            </button>
          );
        })}
      </div>
    </div>
  );
}
