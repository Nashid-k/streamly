import React from 'react';
import { USER_PROFILES } from '../data/content';
import { useFocusable } from '../focus/FocusManager';
import type { UserProfile } from '../types/tvos';

interface ProfileSwitcherProps {
  activeProfile: UserProfile;
  onSelectProfile: (profile: UserProfile) => void;
  onDismiss: () => void;
}

/**
 * tvOS 26/27 Wake Profile Cards Overlay
 */
export const ProfileSwitcher: React.FC<ProfileSwitcherProps> = ({
  activeProfile,
  onSelectProfile,
  onDismiss,
}) => {
  return (
    <div
      role="dialog"
      aria-label="Who is watching?"
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 70,
        background: 'rgba(6, 8, 12, 0.72)',
        backdropFilter: 'blur(42px)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--tvos-safe-vertical) var(--tvos-safe-horizontal)',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onDismiss();
      }}
    >
      <h2
        style={{
          fontFamily: 'var(--tvos-font-display)',
          fontSize: '52px',
          fontWeight: 700,
          letterSpacing: '-0.02em',
          marginBottom: '54px',
        }}
      >
        Who’s Watching?
      </h2>

      <div style={{ display: 'flex', gap: '48px' }}>
        {USER_PROFILES.map((p) => (
          <ProfileCard
            key={p.id}
            profile={p}
            selected={p.id === activeProfile.id}
            onActivate={() => {
              onSelectProfile(p);
              onDismiss();
            }}
          />
        ))}
      </div>
    </div>
  );
};

const ProfileCard: React.FC<{
  profile: UserProfile;
  selected: boolean;
  onActivate: () => void;
}> = ({ profile, selected, onActivate }) => {
  const { focusProps } = useFocusable<HTMLButtonElement>({
    id: `wake-profile-${profile.id}`,
    scope: 'profile-switcher',
    selected,
    onActivate,
  });

  return (
    <button
      {...focusProps}
      type="button"
      className="tv-focusable liquid-glass-surface"
      style={{
        width: '260px',
        height: '310px',
        borderRadius: '34px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '22px',
        color: '#ffffff',
        cursor: 'pointer',
      }}
    >
      <div
        style={{
          width: '124px',
          height: '124px',
          borderRadius: '50%',
          background: profile.accent,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '44px',
          fontWeight: 700,
          boxShadow: '0 14px 32px rgba(0,0,0,0.45)',
          border: '2px solid rgba(255,255,255,0.45)',
        }}
      >
        {profile.initials}
      </div>
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '26px', fontWeight: 600 }}>{profile.name}</div>
        <div style={{ fontSize: '16px', color: 'var(--tvos-text-secondary)', marginTop: '4px' }}>
          {profile.role}
        </div>
      </div>
    </button>
  );
};
