import { useCallback, useEffect, useState } from 'react';
import { useSystemAsset } from '@/lib/assets';
import { auth } from '@/lib/backend';

export const DEFAULT_AVATAR = '/default-avatar.png';
export const DEFAULT_COVER = '/default-cover.jpg';

const MEDIA_EVENT = 'msm:profile-media';

// In-memory overrides per user id so avatar/cover updates propagate immediately across
// Layout, ProfileDrawer, and subviews without storing large base64 blobs in localStorage.
const memoryOverrides = new Map();

function getKey(user) {
  return String(user?.id || user?.username || 'default');
}

function readOverride(user) {
  return memoryOverrides.get(getKey(user)) || { avatar: undefined, cover: undefined };
}

function writeOverride(user, patch) {
  const key = getKey(user);
  const next = { ...readOverride(user), ...patch };
  memoryOverrides.set(key, next);
  window.dispatchEvent(new Event(MEDIA_EVENT));
  return next;
}

async function dataUrlToBlob(dataUrl) {
  const res = await fetch(dataUrl);
  return res.blob();
}

function resizeImageFile(file, { maxWidth, maxHeight, square = false, quality = 0.85 }) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) {
      reject(new Error('Please select a valid image file.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to load image.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result);
          return;
        }

        if (square) {
          const size = Math.min(img.width, img.height);
          const sx = (img.width - size) / 2;
          const sy = (img.height - size) / 2;
          const target = Math.min(maxWidth, size);
          canvas.width = target;
          canvas.height = target;
          ctx.drawImage(img, sx, sy, size, size, 0, 0, target, target);
        } else {
          const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }

        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export function useProfileMedia(user) {
  const defaultAvatar = useSystemAsset('DEFAULT_AVATAR', DEFAULT_AVATAR);
  const defaultCover = useSystemAsset('DEFAULT_COVER', DEFAULT_COVER);
  const [override, setOverride] = useState(() => readOverride(user));

  useEffect(() => {
    const sync = () => setOverride(readOverride(user));
    sync();
    window.addEventListener(MEDIA_EVENT, sync);
    return () => window.removeEventListener(MEDIA_EVENT, sync);
  }, [user]);

  const setAvatarDataUrl = useCallback(
    async (dataUrl) => {
      writeOverride(user, { avatar: dataUrl });
      try {
        const blob = await dataUrlToBlob(dataUrl);
        const res = await auth.uploadAvatar(blob, 'avatar.jpg');
        if (res?.avatar_url) {
          writeOverride(user, { avatar: res.avatar_url });
          return res.avatar_url;
        }
      } catch {
        /* keep local preview if upload fails */
      }
      return dataUrl;
    },
    [user],
  );

  const setAvatarFile = useCallback(
    async (file) => {
      const dataUrl = await resizeImageFile(file, { maxWidth: 320, maxHeight: 320, square: true, quality: 0.86 });
      return setAvatarDataUrl(dataUrl);
    },
    [setAvatarDataUrl],
  );

  const setCoverDataUrl = useCallback(
    async (dataUrl) => {
      writeOverride(user, { cover: dataUrl });
      try {
        const blob = await dataUrlToBlob(dataUrl);
        const res = await auth.uploadCover(blob, 'cover.jpg');
        if (res?.cover_url) {
          writeOverride(user, { cover: res.cover_url });
          return res.cover_url;
        }
      } catch {
        /* keep local preview if upload fails */
      }
      return dataUrl;
    },
    [user],
  );

  const setCoverFile = useCallback(
    async (file) => {
      const dataUrl = await resizeImageFile(file, { maxWidth: 1280, maxHeight: 720, square: false, quality: 0.82 });
      return setCoverDataUrl(dataUrl);
    },
    [setCoverDataUrl],
  );

  const resetAvatar = useCallback(async () => {
    writeOverride(user, { avatar: null });
    try {
      await auth.deleteAvatar();
    } catch {
      /* ignore */
    }
  }, [user]);

  const resetCover = useCallback(async () => {
    writeOverride(user, { cover: null });
    try {
      await auth.deleteCover();
    } catch {
      /* ignore */
    }
  }, [user]);

  const effectiveAvatar = override.avatar !== undefined ? override.avatar : user?.avatarUrl || null;
  const effectiveCover = override.cover !== undefined ? override.cover : user?.coverUrl || null;

  return {
    avatar: effectiveAvatar || defaultAvatar,
    cover: effectiveCover || defaultCover,
    hasCustomAvatar: Boolean(effectiveAvatar),
    hasCustomCover: Boolean(effectiveCover),
    setAvatarDataUrl,
    setAvatarFile,
    setCoverDataUrl,
    setCoverFile,
    resetAvatar,
    resetCover,
  };
}
