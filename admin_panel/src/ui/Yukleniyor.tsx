/** Tam sayfa bekleme göstergesi. */
export function Yukleniyor({ metin = 'Oturum kontrol ediliyor…' }: { metin?: string }) {
  return (
    <div role="status" className="flex min-h-screen items-center justify-center bg-zemin">
      <div className="flex items-center gap-3 text-sm text-metin-2">
        <span
          aria-hidden="true"
          className="size-5 rounded-full border-2 border-kenar border-t-ana motion-safe:animate-spin"
        />
        {metin}
      </div>
    </div>
  );
}
