import { useCallback, useEffect, useState } from 'react';

export const DEFAULT_AVATAR = '/default-avatar.png?v=2';
export const DEFAULT_COVER = '/default-cover.jpg';

const MEDIA_EVENT = 'msm:profile-media';

function storageKey(user) {
  const id = user?.id || user?.username || 'default';
  return `msm_profile_media:${id}`;
}

function readStored(user) {
  try {
    const raw = localStorage.getItem(storageKey(user));
    if (!raw) return { avatar: '', cover: '' };
    const parsed = JSON.parse(raw);
    return {
      avatar: typeof parsed?.avatar === 'string' ? parsed.avatar : '',
      cover: typeof parsed?.cover === 'string' ? parsed.cover : '',
    };
  } catch {
    return { avatar: '', cover: '' };
  }
}

function writeStored(user, next) {
  const key = storageKey(user);
  if (!next.avatar && !next.cover) {
    localStorage.removeItem(key);
  } else {
    localStorage.setItem(key, JSON.stringify(next));
  }
  window.dispatchEvent(new Event(MEDIA_EVENT));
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
  const [stored, setStored] = useState(() => readStored(user));

  useEffect(() => {
    const sync = () => setStored(readStored(user));
    sync();
    window.addEventListener(MEDIA_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(MEDIA_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, [user]);

  const setAvatarDataUrl = useCallback(
    (dataUrl) => {
      const next = { ...readStored(user), avatar: dataUrl };
      writeStored(user, next);
      setStored(next);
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
    (dataUrl) => {
      const next = { ...readStored(user), cover: dataUrl };
      writeStored(user, next);
      setStored(next);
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

  const resetAvatar = useCallback(() => {
    const next = { ...readStored(user), avatar: '' };
    writeStored(user, next);
    setStored(next);
  }, [user]);

  const resetCover = useCallback(() => {
    const next = { ...readStored(user), cover: '' };
    writeStored(user, next);
    setStored(next);
  }, [user]);

  return {
    avatar: stored.avatar || user?.avatarUrl || DEFAULT_AVATAR,
    cover: stored.cover || user?.coverUrl || DEFAULT_COVER,
    hasCustomAvatar: Boolean(stored.avatar),
    hasCustomCover: Boolean(stored.cover),
    setAvatarDataUrl,
    setAvatarFile,
    setCoverDataUrl,
    setCoverFile,
    resetAvatar,
    resetCover,
  };
}
