import { useEffect, useState } from 'react';

/**
 * تسجيل Service Worker مع تحديث آمن: لا يُستبدل الإصدار أثناء الاستخدام،
 * بل تظهر دعوة هادئة لإعادة التحميل. البيانات في IndexedDB لا تتأثر بالتحديث.
 */
export function UpdatePrompt() {
  const [update, setUpdate] = useState<null | (() => void)>(null);
  useEffect(() => {
    if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
    let cancelled = false;
    import('virtual:pwa-register').then(({ registerSW }) => {
      if (cancelled) return;
      const updateSW = registerSW({
        onNeedRefresh: () => setUpdate(() => () => updateSW(true)),
        onRegisteredSW: (_url, reg) => reg && setInterval(() => reg.update().catch(() => {}), 6 * 3600_000),
      });
    });
    return () => void (cancelled = true);
  }, []);
  if (!update) return null;
  return (
    <div className="anim-rise fixed inset-x-4 z-[70] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-white p-3 ps-4 shadow-[var(--shadow-float)] hairline" style={{ top: 'calc(var(--safe-top) + 10px)' }}>
      <span className="flex-1 text-[14px]">إصدار أحدث من حديقتي جاهز. بياناتك محفوظة.</span>
      <button className="press rounded-xl bg-ink px-3 py-2 text-[13px] text-white" onClick={update}>تحديث</button>
    </div>
  );
}
