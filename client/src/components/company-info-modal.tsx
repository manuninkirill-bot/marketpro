import { useState, useEffect } from 'react';
import { X, Edit2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useAdminAuth } from '@/lib/admin-auth';

interface CompanyInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CompanyInfoModal({ isOpen, onClose }: CompanyInfoModalProps) {
  const { isAdmin } = useAdminAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState('');

  const { data: companyInfo } = useQuery<{ info: string }>({
    queryKey: ['/api/company-info'],
    enabled: isOpen,
  });

  const saveMutation = useMutation({
    mutationFn: async (info: string) => {
      return apiRequest('POST', '/api/admin/company-info', { info });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/company-info'] });
      setIsEditing(false);
    }
  });

  useEffect(() => {
    if (companyInfo?.info) {
      setEditText(companyInfo.info);
    }
  }, [companyInfo]);

  useEffect(() => {
    if (!isOpen) {
      setIsEditing(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    saveMutation.mutate(editText);
  };

  const defaultInfo = `ПРО ЭКИП — магазин тактического снаряжения.

Мы специализируемся на продаже качественного снаряжения от ведущих мировых брендов: Helikon-Tex, Eberlestock и других.

Доставка по всей России через СДЭК.

Контакты:
Telegram: @jorriko`;

  const displayInfo = companyInfo?.info || defaultInfo;

  return (
    <div 
      className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
      data-testid="company-info-modal-overlay"
    >
      <div 
        className="bg-background rounded-lg w-full max-w-md max-h-[80vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
        data-testid="company-info-modal"
      >
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-semibold">О компании</h2>
          <div className="flex items-center gap-2">
            {isAdmin && !isEditing && (
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => setIsEditing(true)}
                data-testid="button-edit-info"
              >
                <Edit2 className="w-4 h-4" />
              </Button>
            )}
            <Button 
              variant="ghost" 
              size="icon"
              onClick={onClose}
              data-testid="button-close-info"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="p-4 overflow-y-auto flex-1">
          {isEditing ? (
            <div className="space-y-4">
              <Textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                className="min-h-[200px]"
                placeholder="Введите информацию о компании..."
                data-testid="textarea-company-info"
              />
              <div className="flex gap-2 justify-end">
                <Button 
                  variant="outline" 
                  onClick={() => setIsEditing(false)}
                  data-testid="button-cancel-edit"
                >
                  Отмена
                </Button>
                <Button 
                  onClick={handleSave}
                  disabled={saveMutation.isPending}
                  data-testid="button-save-info"
                >
                  <Save className="w-4 h-4 mr-2" />
                  {saveMutation.isPending ? 'Сохранение...' : 'Сохранить'}
                </Button>
              </div>
            </div>
          ) : (
            <p className="whitespace-pre-wrap text-sm" data-testid="text-company-info">
              {displayInfo}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
