import React, { useState } from 'react';
import type { CornDiagnosticDiagramId } from '../../data/dokterJagungKnowledge';

interface FormattedRichTextProps {
  text: string;
}

/**
 * Safely renders prose that may contain simple <em>...</em> botanical emphasis tags
 * using native React nodes (never raw HTML injection).
 */
export const FormattedRichText: React.FC<FormattedRichTextProps> = ({ text }) => {
  const parts = text.split(/(<em>.*?<\/em>)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('<em>') && part.endsWith('</em>')) {
          return (
            <em key={idx} className="italic">
              {part.slice(4, -5)}
            </em>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
};

export const CornDiagram: React.FC<{
  diagramId: CornDiagnosticDiagramId;
  className?: string;
}> = ({ diagramId, className = 'w-full h-44 rounded-xl' }) => {
  const palette: Record<
    CornDiagnosticDiagramId,
    { bg: string; title: string; subtitle: string; accent: string }
  > = {
    hara_n: {
      bg: '#F4F7EE',
      title: 'Pola Kuning Huruf "V" (N)',
      subtitle: 'Daun tua bawah · Ujung ke tulang tengah',
      accent: '#EAB308',
    },
    hara_p: {
      bg: '#F9F4FC',
      title: 'Daun Ungu Kemerahan (P)',
      subtitle: 'Bibit muda V2–V6 · Pertumbuhan kerdil',
      accent: '#9333EA',
    },
    hara_k: {
      bg: '#FDF8EC',
      title: 'Gosong Tepi Daun Tua (K)',
      subtitle: 'Pinggir daun mengering · Tengah tetap hijau',
      accent: '#B45309',
    },
    hara_mg: {
      bg: '#EEF7F1',
      title: 'Garis Kuning Antar Tulang (Mg)',
      subtitle: 'Daun tua bawah · Tulang daun tetap hijau',
      accent: '#D97706',
    },
    hara_s: {
      bg: '#FEFCE8',
      title: 'Kuning Pucat Daun Muda (S)',
      subtitle: 'Pucuk atas kuning merata (bukan daun tua)',
      accent: '#CA8A04',
    },
    hara_zn: {
      bg: '#F0F9FF',
      title: 'Pita Putih Pangkal Daun (Zn)',
      subtitle: 'White bud daun muda · Tanpa spora jamur',
      accent: '#0284C7',
    },
    hara_b: {
      bg: '#FFF7ED',
      title: 'Pucuk Kaku & Tongkol Ompong (B)',
      subtitle: 'Daun muda keriting · Baris biji terputus',
      accent: '#EA580C',
    },
    opt_faw: {
      bg: '#FEF2F2',
      title: 'Ulat Grayak Jagung (FAW)',
      subtitle: 'Lubang corong pucuk + serbuk basah + huruf Y',
      accent: '#9B2226',
    },
    opt_bulai: {
      bg: '#FFF1F2',
      title: 'Penyakit Bulai (Downy Mildew)',
      subtitle: 'Garis putih-kuning penuh + tepung spora pagi',
      accent: '#BE123C',
    },
    opt_penggerek_batang: {
      bg: '#FFF7ED',
      title: 'Penggerek Batang (Ostrinia)',
      subtitle: 'Lubang gerekan ruas batang & serbuk kering',
      accent: '#C2410C',
    },
    opt_penggerek_tongkol: {
      bg: '#FEF6EB',
      title: 'Penggerek Tongkol (Helicoverpa)',
      subtitle: 'Rambut tongkol putus & ulat di ujung klobot',
      accent: '#B45309',
    },
    opt_hawar: {
      bg: '#FEFCE8',
      title: 'Hawar Daun Turcicum',
      subtitle: 'Bercak besar memanjang mirip cerutu (2,5–15 cm)',
      accent: '#A16207',
    },
    opt_karat: {
      bg: '#FFF7ED',
      title: 'Penyakit Karat Daun (Puccinia)',
      subtitle: 'Pustul serbuk oranye-karat menempel di jari',
      accent: '#C2410C',
    },
    opt_bercak: {
      bg: '#FEF9EE',
      title: 'Bercak Daun Bipolaris Maydis',
      subtitle: 'Bercak lonjong kecil (0,5–2 cm) sejajar urat daun',
      accent: '#92400E',
    },
    opt_busuk_batang_tongkol: {
      bg: '#FEF2F2',
      title: 'Busuk Batang & Busuk Tongkol',
      subtitle: 'Empulur batang busuk lunak / jamur Fusarium tongkol',
      accent: '#991B1B',
    },
    opt_lalat_bibit: {
      bg: '#F0FDF4',
      title: 'Lalat Bibit Jagung (Atherigona)',
      subtitle: 'Mati pucuk bibit muda 5–15 HST (dead heart)',
      accent: '#15803D',
    },
    opt_kutu_wereng: {
      bg: '#F4F7ED',
      title: 'Kutu Daun & Wereng Jagung',
      subtitle: 'Koloni kutu di pucuk/malai + embun jelaga hitam',
      accent: '#3F6212',
    },
    opt_tikus: {
      bg: '#FFFBEB',
      title: 'Serangan Tikus Kebun',
      subtitle: 'Klobot sobek kasar & bekas gigitan 45° di tepi blok',
      accent: '#92400E',
    },
    validasi_jagung: {
      bg: '#EEF4EA',
      title: 'Validasi 5 Langkah Lapangan Jagung',
      subtitle: 'Pucuk · Daun Tua · Balik Daun · Batang · Hamparan W',
      accent: '#1C5D24',
    },
  };

  const info = palette[diagramId];

  return (
    <div
      className={`${className} border border-[#E5E2D9] dark:border-[#27332A] overflow-hidden flex flex-col justify-between p-3`}
      style={{ backgroundColor: info.bg }}
    >
      <svg
        viewBox="0 0 280 96"
        className="w-full flex-1 min-h-[96px] select-none"
        role="img"
        aria-label={info.title}
      >
        {diagramId.startsWith('hara_') && (
          <g>
            <path
              d="M22,68 Q115,12 256,42 Q140,80 22,68 Z"
              fill={diagramId === 'hara_s' ? '#FDE047' : '#2E7D32'}
              stroke="#1C5D24"
              strokeWidth={1.8}
            />
            <path d="M24,67 Q130,36 254,42" fill="none" stroke="#ECFDF5" strokeWidth={2.2} />
            {diagramId === 'hara_n' && (
              <path
                d="M150,48 L254,42 L156,64 Q190,50 150,48 Z"
                fill="#FACC15"
                opacity={0.92}
              />
            )}
            {diagramId === 'hara_p' && (
              <path
                d="M36,63 Q115,24 210,36 Q130,44 36,63 Z"
                fill="#9333EA"
                opacity={0.68}
              />
            )}
            {diagramId === 'hara_k' && (
              <>
                <path d="M52,50 Q130,17 254,42" fill="none" stroke="#FACC15" strokeWidth={8} strokeLinecap="round" opacity={0.85} />
                <path d="M62,69 Q152,75 254,42" fill="none" stroke="#FACC15" strokeWidth={8} strokeLinecap="round" opacity={0.85} />
                <path d="M58,47 Q132,14 256,42" fill="none" stroke="#92400E" strokeWidth={4.5} strokeLinecap="round" />
                <path d="M70,71 Q154,77 256,42" fill="none" stroke="#92400E" strokeWidth={4.5} strokeLinecap="round" />
              </>
            )}
            {diagramId === 'hara_mg' && (
              <>
                <line x1="56" y1="50" x2="215" y2="38" stroke="#FDE047" strokeWidth={2.8} strokeDasharray="8 3" />
                <line x1="62" y1="57" x2="220" y2="45" stroke="#FACC15" strokeWidth={2.8} strokeDasharray="8 3" />
                <line x1="68" y1="64" x2="208" y2="53" stroke="#FDE047" strokeWidth={2.8} strokeDasharray="8 3" />
              </>
            )}
            {diagramId === 'hara_s' && (
              <path d="M34,62 Q120,24 238,42" fill="none" stroke="#FEF9C3" strokeWidth={8} opacity={0.45} />
            )}
            {diagramId === 'hara_zn' && (
              <path
                d="M34,62 Q82,36 128,36 Q116,58 46,66 Z"
                fill="#FEF9C3"
                opacity={0.95}
              />
            )}
            {diagramId === 'hara_b' && (
              <g transform="translate(175, 16)">
                <rect x="0" y="10" width="70" height="32" rx="14" fill="#FDE047" stroke="#92400E" strokeWidth={1.5} />
                <circle cx="16" cy="22" r="4" fill="#B45309" />
                <circle cx="30" cy="22" r="4" fill="#FFF7ED" stroke="#D6D2C5" />
                <circle cx="44" cy="22" r="4" fill="#FFF7ED" stroke="#D6D2C5" />
                <circle cx="58" cy="22" r="4" fill="#B45309" />
              </g>
            )}
          </g>
        )}

        {diagramId === 'opt_faw' && (
          <g>
            <path d="M45,84 L85,20 L125,52 L160,18 L205,78 Z" fill="#2E7D32" stroke="#1C5D24" strokeWidth={1.8} />
            <circle cx="115" cy="48" r="8" fill="#FEF2F2" stroke="#9B2226" strokeWidth={1.5} />
            <circle cx="145" cy="40" r="7" fill="#FEF2F2" stroke="#9B2226" strokeWidth={1.5} />
            <circle cx="132" cy="56" r="4" fill="#78350F" />
            <circle cx="122" cy="64" r="3.5" fill="#78350F" />
            <path d="M180,68 Q210,55 245,66" fill="none" stroke="#78350F" strokeWidth={9} strokeLinecap="round" />
            <circle cx="176" cy="68" r="6" fill="#451A03" />
          </g>
        )}

        {diagramId === 'opt_bulai' && (
          <g>
            <path d="M24,68 Q120,16 254,42 Q145,78 24,68 Z" fill="#15803D" stroke="#14532D" strokeWidth={1.8} />
            <line x1="36" y1="60" x2="242" y2="41" stroke="#FEF9C3" strokeWidth={5} />
            <line x1="48" y1="66" x2="232" y2="48" stroke="#FFFFFF" strokeWidth={3.5} strokeDasharray="4 2" />
            <circle cx="215" cy="24" r="14" fill="#FFFFFF" stroke="#BE123C" strokeWidth={1.5} />
            <text x="215" y="28" textAnchor="middle" fontSize="9" fontWeight="700" fill="#BE123C">
              Spora
            </text>
          </g>
        )}

        {diagramId === 'opt_penggerek_batang' && (
          <g>
            <rect x="112" y="10" width="44" height="78" rx="6" fill="#65A30D" stroke="#1C5D24" strokeWidth={1.8} />
            <line x1="112" y1="36" x2="156" y2="36" stroke="#1C5D24" strokeWidth={2.2} />
            <line x1="112" y1="64" x2="156" y2="64" stroke="#1C5D24" strokeWidth={2.2} />
            {/* Tunneling hole + frass */}
            <circle cx="134" cy="49" r="7" fill="#7C2D12" />
            <circle cx="143" cy="57" r="2.2" fill="#92400E" />
            <circle cx="139" cy="60" r="2" fill="#78350F" />
            <circle cx="146" cy="61" r="1.8" fill="#92400E" />
          </g>
        )}

        {diagramId === 'opt_penggerek_tongkol' && (
          <g>
            {/* Outer husk */}
            <path d="M52,62 Q125,22 212,38 Q155,78 52,62 Z" fill="#4D7C0F" stroke="#1C5D24" strokeWidth={1.8} />
            {/* Exposed ear tip with kernels */}
            <path d="M148,38 Q195,30 226,44 Q190,62 146,56 Z" fill="#FACC15" stroke="#92400E" strokeWidth={1.6} />
            {/* Chewed tip kernels & larva */}
            <circle cx="210" cy="43" r="6" fill="#7C2D12" />
            <path d="M214,34 Q226,24 238,29" fill="none" stroke="#92400E" strokeWidth={4.5} strokeLinecap="round" />
            {/* Cut silks */}
            <path d="M226,44 L248,40 M225,49 L246,52" stroke="#78350F" strokeWidth={1.6} strokeDasharray="3 3" />
          </g>
        )}

        {diagramId === 'opt_hawar' && (
          <g>
            <path d="M24,68 Q120,16 254,42 Q145,78 24,68 Z" fill="#2E7D32" stroke="#1C5D24" strokeWidth={1.8} />
            <ellipse cx="145" cy="45" rx="44" ry="9" fill="#D6D3D1" stroke="#78716C" strokeWidth={1.4} />
            <ellipse cx="145" cy="45" rx="30" ry="4" fill="#A8A29E" />
          </g>
        )}

        {diagramId === 'opt_karat' && (
          <g>
            <path d="M24,68 Q120,16 254,42 Q145,78 24,68 Z" fill="#2E7D32" stroke="#1C5D24" strokeWidth={1.8} />
            {/* Orange rust pustules scattered across leaf */}
            {[
              [82, 52], [96, 46], [108, 53], [122, 42], [134, 49], [146, 39],
              [158, 46], [172, 43], [186, 48], [198, 41], [115, 58], [148, 54],
            ].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r={2.8} fill="#EA580C" stroke="#7C2D12" strokeWidth={0.8} />
            ))}
          </g>
        )}

        {diagramId === 'opt_bercak' && (
          <g>
            <path d="M24,68 Q120,16 254,42 Q145,78 24,68 Z" fill="#2E7D32" stroke="#1C5D24" strokeWidth={1.8} />
            {/* Rectangular/oval Bipolaris spots */}
            <rect x="78" y="47" width="16" height="6" rx="2" fill="#B45309" stroke="#78350F" strokeWidth={1} />
            <rect x="108" y="40" width="18" height="6" rx="2" fill="#B45309" stroke="#78350F" strokeWidth={1} />
            <rect x="138" y="48" width="14" height="5" rx="2" fill="#B45309" stroke="#78350F" strokeWidth={1} />
            <rect x="165" y="38" width="20" height="6" rx="2" fill="#B45309" stroke="#78350F" strokeWidth={1} />
            <rect x="192" y="46" width="15" height="5" rx="2" fill="#B45309" stroke="#78350F" strokeWidth={1} />
          </g>
        )}

        {diagramId === 'opt_busuk_batang_tongkol' && (
          <g>
            <rect x="65" y="14" width="26" height="72" rx="4" fill="#A16207" stroke="#78350F" strokeWidth={1.8} />
            <rect x="69" y="48" width="18" height="36" fill="#7F1D1D" opacity={0.8} />
            <path d="M92,48 Q155,22 215,38 Q165,68 92,58 Z" fill="#FDE047" stroke="#854D0E" strokeWidth={1.8} />
            {/* Pink/white Fusarium mold at tip */}
            <ellipse cx="195" cy="42" rx="18" ry="8" fill="#FDA4AF" stroke="#BE123C" strokeWidth={1.2} />
          </g>
        )}

        {diagramId === 'opt_lalat_bibit' && (
          <g>
            {/* Healthy outer seedling leaves + wilted central whorl dead heart */}
            <path d="M138,84 L138,44" stroke="#4D7C0F" strokeWidth={6} strokeLinecap="round" />
            <path d="M138,62 Q104,42 74,50" fill="none" stroke="#2E7D32" strokeWidth={5} strokeLinecap="round" />
            <path d="M138,60 Q174,40 206,48" fill="none" stroke="#2E7D32" strokeWidth={5} strokeLinecap="round" />
            {/* Dead wilted central shoot */}
            <path d="M138,48 Q144,24 162,28" fill="none" stroke="#B45309" strokeWidth={4} strokeLinecap="round" strokeDasharray="3 2" />
            <circle cx="163" cy="28" r="4" fill="#92400E" />
          </g>
        )}

        {diagramId === 'opt_kutu_wereng' && (
          <g>
            <path d="M40,74 Q140,22 246,42 Q140,80 40,74 Z" fill="#3F6212" stroke="#1C5D24" strokeWidth={1.8} />
            {/* Sooty mold patch */}
            <ellipse cx="148" cy="48" rx="34" ry="10" fill="#1C1917" opacity={0.5} />
            {/* Clustered aphid dots */}
            {[128, 134, 140, 146, 152, 158, 136, 144, 150, 162].map((cx, i) => (
              <circle key={i} cx={cx} cy={45 + (i % 3) * 4} r={2.2} fill="#84CC16" />
            ))}
          </g>
        )}

        {(diagramId === 'opt_tikus' || diagramId === 'validasi_jagung') && (
          <g>
            <path d="M26,68 Q120,16 254,42 Q145,78 26,68 Z" fill="#2E7D32" stroke="#1C5D24" strokeWidth={1.8} />
            <ellipse cx="145" cy="46" rx="34" ry="8" fill={info.accent} opacity={0.85} />
            <circle cx="95" cy="54" r="5" fill={info.accent} />
            <circle cx="195" cy="44" r="4" fill={info.accent} />
          </g>
        )}
      </svg>
      <div className="pt-1 border-t border-[#E5E2D9] dark:border-[#27332A]">
        <div className="text-xs font-extrabold text-[#141815] dark:text-[#F1F5F1] leading-tight">{info.title}</div>
        <div className="text-[11px] text-[#57534E] dark:text-[#A4B2A6] leading-tight mt-0.5">{info.subtitle}</div>
      </div>
    </div>
  );
};

interface DiagnosticImageProps {
  src?: string;
  diagramId?: CornDiagnosticDiagramId;
  alt: string;
  className?: string;
}

export const DiagnosticImage: React.FC<DiagnosticImageProps> = ({
  src,
  diagramId,
  alt,
  className = 'w-full h-44 object-cover rounded-xl',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    if (diagramId) {
      return <CornDiagram diagramId={diagramId} className={className} />;
    }
    return (
      <div
        role="img"
        aria-label={alt}
        className={`${className} bg-[#F4F3EE] dark:bg-[#1C251E] border border-[#E5E2D9] dark:border-[#27332A] flex items-center justify-center p-4 text-center text-xs font-semibold text-[#1C5D24] dark:text-[#6EE07E]`}
      >
        {alt}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
