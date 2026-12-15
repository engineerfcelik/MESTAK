import { Bildirim } from './Bildirim';
import { Dugme } from './Dugme';

type Props = {
  baslik?: string;
  ayrinti?: string;
  onYenidenDene: () => void;
};

/** Liste yüklenemediğinde gösterilir; ham hata metni taşımaz. */
export function ListeHatasi({
  baslik = 'Liste yüklenemedi',
  ayrinti = 'Bağlantınızı kontrol edip yeniden deneyin.',
  onYenidenDene,
}: Props) {
  return (
    <div className="space-y-4">
      <Bildirim tur="uyari" rol="alert" baslik={baslik}>
        {ayrinti}
      </Bildirim>
      <Dugme tur="ikincil" onClick={onYenidenDene}>
        Yeniden dene
      </Dugme>
    </div>
  );
}
