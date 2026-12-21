import React from 'react';

export const BRAND_FULL_LOGO_SRC = '/assets/aistudio/IMG_4598_2057a217.jpeg';
export const BRAND_EMBLEM_SRC = '/brand-emblem.png';

interface BrandEmblemProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  framed?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandEmblemProps['size']>, string> = {
  xs: 'w-6 h-6',
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-12 h-12',
  xl: 'w-16 h-16',
};

const FRAME_PADDING: Record<NonNullable<BrandEmblemProps['size']>, string> = {
  xs: 'p-0.5 rounded-lg',
  sm: 'p-1 rounded-xl',
  md: 'p-1 rounded-xl',
  lg: 'p-1.5 rounded-2xl',
  xl: 'p-2 rounded-2xl',
};

export const BrandEmblem: React.FC<BrandEmblemProps> = ({
  size = 'md',
  framed = true,
  className = '',
}) => {
  if (!framed) {
    return (
      <img
        src={BRAND_EMBLEM_SRC}
        alt="Logo Jagung Pintar"
        className={`${SIZE_CLASSES[size]} object-contain shrink-0 select-none ${className}`}
        draggable={false}
      />
    );
  }

  return (
    <span
      className={`${SIZE_CLASSES[size]} ${FRAME_PADDING[size]} bg-white dark:bg-[#F4F3EE] border border-tp-border shadow-xs flex items-center justify-center shrink-0 overflow-hidden select-none ${className}`}
    >
      <img
        src={BRAND_EMBLEM_SRC}
        alt="Logo Jagung Pintar"
        className="w-full h-full object-contain"
        draggable={false}
      />
    </span>
  );
};

interface BrandFullLockupProps {
  className?: string;
}

export const BrandFullLockup: React.FC<BrandFullLockupProps> = ({ className = '' }) => {
  return (
    <div className={`flex flex-col items-center justify-center select-none ${className}`}>
      <div className="rounded-3xl transition-colors dark:bg-[#F3ECE1] dark:p-2.5 dark:shadow-lg dark:ring-1 dark:ring-white/15">
        <img
          src={BRAND_FULL_LOGO_SRC}
          alt="Jagung Pintar — Budidaya Jagung Presisi"
          className="w-28 h-28 sm:w-32 sm:h-32 object-contain mix-blend-multiply brightness-[1.06] contrast-[1.06]"
          draggable={false}
        />
      </div>
    </div>
  );
};
