import { cn } from '@/lib/utils';
import type { ProductVariant } from '@shared/schema';
import { hapticFeedback } from '@/lib/telegram';
import { ColorPicker } from '@/components/color-picker';
import { useAdminAuth } from '@/lib/admin-auth';

function getColorHex(colorName: string | undefined): string {
  if (!colorName) return '#9ca3af';
  const name = colorName.toLowerCase().trim();
  
  const colorMap: Record<string, string> = {
    'black': '#1a1a1a',
    'черный': '#1a1a1a',
    'чёрный': '#1a1a1a',
    'white': '#ffffff',
    'белый': '#ffffff',
    'red': '#dc2626',
    'красный': '#dc2626',
    'blue': '#2563eb',
    'синий': '#2563eb',
    'navy': '#1e3a5f',
    'green': '#16a34a',
    'зеленый': '#16a34a',
    'зелёный': '#16a34a',
    'olive': '#6b7c3f',
    'олива': '#6b7c3f',
    'оливковый': '#6b7c3f',
    'khaki': '#c3b091',
    'хаки': '#c3b091',
    'tan': '#d2b48c',
    'coyote': '#8b7355',
    'койот': '#8b7355',
    'brown': '#8b4513',
    'коричневый': '#8b4513',
    'grey': '#6b7280',
    'gray': '#6b7280',
    'серый': '#6b7280',
    'orange': '#ea580c',
    'оранжевый': '#ea580c',
    'yellow': '#eab308',
    'желтый': '#eab308',
    'жёлтый': '#eab308',
    'pink': '#ec4899',
    'розовый': '#ec4899',
    'purple': '#9333ea',
    'фиолетовый': '#9333ea',
    'multicam': 'linear-gradient(45deg, #5c4033, #8b7355, #6b7c3f)',
    'мультикам': 'linear-gradient(45deg, #5c4033, #8b7355, #6b7c3f)',
    'ranger green': '#4a5d4a',
    'adaptive green': '#5a6b4a',
    'shadow grey': '#4a4a4a',
    'shadow gray': '#4a4a4a',
    'stone': '#8a8a7a',
    'stonewash': '#7a8a9a',
    'flecktarn': 'linear-gradient(45deg, #3d4a3d, #5a6b4a, #4a5d4a)',
    'flectarn': 'linear-gradient(45deg, #3d4a3d, #5a6b4a, #4a5d4a)',
    'cce': 'linear-gradient(45deg, #4a5a4a, #6b7b5a, #5a6b4a)',
    'woodland': 'linear-gradient(45deg, #3d4a3d, #5a6b4a, #4a3d3d)',
    'atacs': 'linear-gradient(45deg, #8b7355, #a08060, #6b5545)',
    'pencott': 'linear-gradient(45deg, #6b8e23, #8b9b63, #5a7a23)',
    'tiger stripe': 'linear-gradient(45deg, #556b2f, #4a5a2a, #3d4a25)',
    'vegetato': '#6b7b3d',
    'rhodesian': '#7c6955',
    'tropic': '#3d5c3d',
    'arid': '#c3b091',
    'desert': '#d2b48c',
    'sand': '#e6d5a8',
    'taiga': '#4a5d4a',
    'alpine': '#6b7b8b',
    'urban': '#5a5a5a',
    'night': '#2a2a3a',
    'lava': '#8b0000',
    'crimson': '#dc143c',
    'earth': '#8b6914',
    'clay': '#b8733d',
    'standard': '#9ca3af',
    'стандартный': '#9ca3af',
    'default': '#9ca3af',
  };
  
  for (const [key, value] of Object.entries(colorMap)) {
    if (name.includes(key)) return value;
  }
  return '#9ca3af';
}

interface VariantSelectorProps {
  variants: ProductVariant[];
  selectedVariant: ProductVariant | null;
  onSelect: (variant: ProductVariant) => void;
  onColorChange?: (variantIndex: number, newColor: string) => void;
}

export function VariantSelector({ variants, selectedVariant, onSelect, onColorChange }: VariantSelectorProps) {
  const { isAdmin } = useAdminAuth();
  
  if (variants.length <= 1 && !isAdmin) return null;

  const handleSelect = (variant: ProductVariant) => {
    hapticFeedback('selection');
    onSelect(variant);
  };

  return (
    <div className="space-y-2" data-testid="variant-selector">
      <span className="text-sm font-medium text-muted-foreground" data-testid="variant-selector-label">
        Варианты:
      </span>
      <div className="flex flex-wrap gap-1.5" data-testid="variant-selector-options">
        {variants.map((variant, index) => {
          const colorValue = getColorHex(variant.color);
          return (
            <div key={variant.id} className="flex items-center gap-1">
              <button
                className={`inline-flex items-center px-2 py-1 text-xs rounded border transition-colors ${
                  selectedVariant?.id === variant.id 
                    ? 'bg-primary text-primary-foreground border-primary' 
                    : 'bg-background border-border hover:bg-muted'
                }`}
                onClick={() => handleSelect(variant)}
                data-testid={`button-variant-${variant.id}`}
              >
                {isAdmin && onColorChange ? (
                  <div onClick={(e) => e.stopPropagation()}>
                    <ColorPicker
                      currentColor={variant.color}
                      currentHex={colorValue}
                      size="sm"
                      onSave={(newColor) => onColorChange(index, newColor)}
                    />
                  </div>
                ) : (
                  <span
                    className="w-3 h-3 rounded-full mr-1.5 border border-gray-400 flex-shrink-0"
                    style={{ background: colorValue }}
                  />
                )}
                <span className="ml-1">{variant.color || 'Стандартный'}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
