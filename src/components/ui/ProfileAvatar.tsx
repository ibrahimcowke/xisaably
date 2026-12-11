import { useEffect, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { BrandLogo } from './BrandLogo';

interface ProfileAvatarProps {
  firebaseUser?: FirebaseUser | null;
  name?: string;
  className?: string;
  fallbackMode?: 'initial' | 'logo';
  initialClassName?: string;
}

export function resolveGooglePhotoUrl(firebaseUser?: FirebaseUser | null): string {
  if (!firebaseUser) return '';
  return (
    firebaseUser.photoURL ||
    firebaseUser.providerData?.find((p) => Boolean(p?.photoURL))?.photoURL ||
    ''
  );
}

export function ProfileAvatar({
  firebaseUser,
  name = 'User',
  className = 'w-9 h-9 rounded-full',
  fallbackMode = 'initial',
  initialClassName = 'text-xs font-bold text-[var(--primary)]',
}: ProfileAvatarProps) {
  const photoUrl = resolveGooglePhotoUrl(firebaseUser);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  if (photoUrl && !imgFailed) {
    return (
      <img
        src={photoUrl}
        alt={name}
        referrerPolicy="no-referrer"
        crossOrigin="anonymous"
        onError={() => setImgFailed(true)}
        className={`${className} object-cover`}
      />
    );
  }

  if (fallbackMode === 'logo') {
    return (
      <div
        className={`${className} bg-[var(--surface)] flex items-center justify-center overflow-hidden`}
      >
        <BrandLogo className="w-full h-full" />
      </div>
    );
  }

  return (
    <div
      className={`${className} bg-[var(--primary-soft)] flex items-center justify-center overflow-hidden`}
    >
      <span className={initialClassName}>{(name || 'U').slice(0, 1).toUpperCase()}</span>
    </div>
  );
}
