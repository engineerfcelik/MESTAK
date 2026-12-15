import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Madde } from '../lib/nedenler';
import { Dugme, Rozet } from '../ui';

type Props = {
  madde: Madde;
  ilk: boolean;
  son: boolean;
  seciliMi: boolean;
  /** false: salt okunur; sürükleme ve düğmeler gösterilmez/devre dışıdır. */
  duzenlenebilir: boolean;
  mesgul: boolean;
  onSec: () => void;
  onYukari: () => void;
  onAsagi: () => void;
  onAktifDegistir: () => void;
  onSil: () => void;
};

const kucuk = 'min-h-9! px-3!';

export function NedenSatiri({ madde, ilk, son, seciliMi, duzenlenebilir, mesgul, onSec, onYukari, onAsagi, onAktifDegistir, onSil }: Props) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({
    id: madde.id,
    disabled: !duzenlenebilir || mesgul,
  });
  const kilitli = !duzenlenebilir || mesgul;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-madde-id={madde.id}
      className={`flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-kenar bg-kart px-4 py-3 first:border-t-0 ${
        seciliMi ? 'bg-bilgi-zemin shadow-[inset_4px_0_0_var(--color-vurgu)]' : ''
      } ${isDragging ? 'relative z-10 shadow-lg' : ''}`}
    >
      {duzenlenebilir && (
        <button
          type="button"
          ref={setActivatorNodeRef}
          disabled={mesgul}
          aria-label={`Sırala: ${madde.metin}`}
          title="Sürükleyin; klavyede boşluk ile kaldırıp ok tuşlarıyla taşıyın"
          className="flex min-h-9 min-w-9 cursor-grab items-center justify-center rounded-lg border border-kenar bg-kart text-metin-2 hover:bg-zemin active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-60"
          {...attributes}
          {...listeners}
        >
          <span aria-hidden="true">⠿</span>
        </button>
      )}
      <span className="w-7 text-right text-sm tabular-nums text-metin-2" aria-label={`Sıra ${madde.sira}`}>
        {madde.sira}
      </span>
      <button
        type="button"
        onClick={onSec}
        aria-pressed={seciliMi}
        className={`min-w-0 flex-1 basis-60 cursor-pointer text-left text-sm ${madde.aktif ? 'text-metin' : 'text-metin-2'}`}
      >
        <span className={madde.aktif ? '' : 'line-through'}>{madde.metin}</span>
        {!madde.aktif && (
          <span className="ml-2 align-middle">
            <Rozet tur="pasif">Gizli</Rozet>
          </span>
        )}
      </button>
      <div className="flex flex-wrap items-center gap-2">
        <Dugme tur="ikincil" className={kucuk} disabled={kilitli || ilk} onClick={onYukari} aria-label={`Yukarı taşı: ${madde.metin}`}>
          Yukarı
        </Dugme>
        <Dugme tur="ikincil" className={kucuk} disabled={kilitli || son} onClick={onAsagi} aria-label={`Aşağı taşı: ${madde.metin}`}>
          Aşağı
        </Dugme>
        <Dugme tur="ikincil" className={kucuk} disabled={kilitli} onClick={onAktifDegistir} aria-label={`${madde.aktif ? 'Gizle' : 'Göster'}: ${madde.metin}`}>
          {madde.aktif ? 'Gizle' : 'Göster'}
        </Dugme>
        <Dugme tur="tehlike" className={kucuk} disabled={kilitli} onClick={onSil} aria-label={`Sil: ${madde.metin}`}>
          Sil
        </Dugme>
      </div>
    </li>
  );
}
