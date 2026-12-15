import React from 'react';

export type SymbolName =
  | 'play'
  | 'pause'
  | 'info'
  | 'search'
  | 'person'
  | 'airplay'
  | 'speaker'
  | 'home'
  | 'video'
  | 'wifi'
  | 'moon'
  | 'power'
  | 'accessibility'
  | 'chevronLeft'
  | 'chevronRight'
  | 'chevronDown'
  | 'checkmark'
  | 'shuffle'
  | 'remote'
  | 'captions'
  | 'waveform'
  | 'mic'
  | 'gear'
  | 'history'
  | 'speakerMuted';

interface SystemSymbolProps {
  name: SymbolName;
  size?: number;
  color?: string;
  className?: string;
}

export const SystemSymbol: React.FC<SystemSymbolProps> = ({
  name,
  size = 20,
  color = 'currentColor',
  className,
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    className,
    'aria-hidden': true as const,
  };

  switch (name) {
    case 'play':
      return (
        <svg {...common}>
          <path d="M6.5 4.8c0-.9 1-1.5 1.8-1l11.2 7.2c.7.4.7 1.5 0 2L8.3 20.2c-.8.5-1.8-.1-1.8-1V4.8z" fill={color} />
        </svg>
      );
    case 'pause':
      return (
        <svg {...common}>
          <rect x="6" y="4.5" width="4.2" height="15" rx="1.4" fill={color} />
          <rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4" fill={color} />
        </svg>
      );
    case 'info':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9.25" stroke={color} strokeWidth="1.8" />
          <circle cx="12" cy="8" r="1.15" fill={color} />
          <path d="M12 11.2v5.3" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'search':
      return (
        <svg {...common}>
          <circle cx="10.8" cy="10.8" r="6.8" stroke={color} strokeWidth="2" />
          <path d="M16 16l4.5 4.5" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'person':
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="3.8" stroke={color} strokeWidth="1.8" />
          <path d="M5 19.5c.8-3.4 3.6-5.3 7-5.3s6.2 1.9 7 5.3" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'airplay':
      return (
        <svg {...common}>
          <path d="M5 16.5H4a2 2 0 01-2-2v-8a2 2 0 012-2h16a2 2 0 012 2v8a2 2 0 01-2 2h-1" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 14.5l5 5.5H7l5-5.5z" fill={color} />
        </svg>
      );
    case 'speaker':
      return (
        <svg {...common}>
          <path d="M11 5.5L6.5 9.2H3.5v5.6h3l4.5 3.7V5.5z" fill={color} />
          <path d="M15.2 8.8a4.6 4.6 0 010 6.4M18 6.4a8 8 0 010 11.2" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'home':
      return (
        <svg {...common}>
          <path d="M3.5 10.5L12 3.5l8.5 7v9.2a1.3 1.3 0 01-1.3 1.3H4.8a1.3 1.3 0 01-1.3-1.3v-9.2z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'video':
      return (
        <svg {...common}>
          <rect x="2.5" y="6" width="13.5" height="12" rx="2.6" stroke={color} strokeWidth="1.8" />
          <path d="M16 10.2l5.2-3v9.6l-5.2-3v-3.6z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'wifi':
      return (
        <svg {...common}>
          <path d="M3 8.8a13.2 13.2 0 0118 0M6.4 12.6a8.4 8.4 0 0111.2 0M9.8 16.4a3.8 3.8 0 014.4 0" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="12" cy="19.4" r="1.2" fill={color} />
        </svg>
      );
    case 'moon':
      return (
        <svg {...common}>
          <path d="M19.5 14.5A7.8 7.8 0 019.5 4.5a7.8 7.8 0 1010 10z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      );
    case 'power':
      return (
        <svg {...common}>
          <path d="M12 3.5v7M7.2 6.2a7.5 7.5 0 109.6 0" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'accessibility':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9.25" stroke={color} strokeWidth="1.8" />
          <circle cx="12" cy="7.5" r="1.2" fill={color} />
          <path d="M7.5 10.6h9M12 10.6v4.2l-2.2 3.7M12 14.8l2.2 3.7" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'chevronLeft':
      return (
        <svg {...common}>
          <path d="M14.5 5.5L8 12l6.5 6.5" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'chevronRight':
      return (
        <svg {...common}>
          <path d="M9.5 5.5L16 12l-6.5 6.5" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'chevronDown':
      return (
        <svg {...common}>
          <path d="M6 9l6 6 6-6" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'checkmark':
      return (
        <svg {...common}>
          <path d="M5 12.5l4.8 4.8L19 7.5" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'shuffle':
      return (
        <svg {...common}>
          <path d="M3.5 7h4l8.5 10h4.5M20.5 7H16l-2.4 2.8M3.5 17h4l2.4-2.8" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M18.2 4.8L20.8 7l-2.6 2.2M18.2 14.8l2.6 2.2-2.6 2.2" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'remote':
      return (
        <svg {...common}>
          <rect x="7.5" y="2.5" width="9" height="19" rx="3" stroke={color} strokeWidth="1.8" />
          <circle cx="12" cy="8" r="2.2" stroke={color} strokeWidth="1.5" />
          <circle cx="10.2" cy="13.5" r="0.9" fill={color} />
          <circle cx="13.8" cy="13.5" r="0.9" fill={color} />
        </svg>
      );
    case 'captions':
      return (
        <svg {...common}>
          <rect x="2.5" y="4.5" width="19" height="15" rx="2.8" stroke={color} strokeWidth="1.8" />
          <path d="M9.8 10.2a2.2 2.2 0 100 3.6M16.2 10.2a2.2 2.2 0 100 3.6" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'waveform':
      return (
        <svg {...common}>
          <path d="M4 10v4M8 7v10M12 4.5v15M16 7.5v9M20 10v4" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'mic':
      return (
        <svg {...common}>
          <rect x="9" y="3.5" width="6" height="10" rx="3" stroke={color} strokeWidth="1.8" />
          <path d="M6 10.5a6 6 0 0012 0M12 16.5v4" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'history':
      return (
        <svg {...common}>
          <path d="M3.5 12a8.5 8.5 0 108.5-8.5 8.6 8.6 0 00-6.4 2.9L3.5 9" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M3.5 4.5V9h4.5M12 7.5v5l3.2 1.9" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'gear':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3.2" stroke={color} strokeWidth="1.8" />
          <path d="M12 3.5v2M12 18.5v2M4.6 7.8l1.7 1M17.7 15.2l1.7 1M3.5 12h2M18.5 12h2M4.6 16.2l1.7-1M17.7 8.8l1.7-1" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'speakerMuted':
      return (
        <svg {...common}>
          <path d="M11 5.5L6.5 9.2H3.5v5.6h3l4.5 3.7V5.5z" fill={color} />
          <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" stroke={color} strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
  }
};
