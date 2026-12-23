import Link from 'next/link';
import { getPlace } from '@/lib/page';
import { type Lang, nameOf, text } from '@/lib/text';

/** Says which place the page is about, and leads to another. */
export async function PlaceBar({ lang, back }: { lang: Lang; back: string }) {
  const t = text(lang);
  const place = await getPlace();
  return (
    <p className="place-bar">
      <span>
        {t.place}: <strong>{place ? nameOf(lang, place) : t.allPlaces}</strong>
      </span>
      <Link
        href={`/${lang}/place?back=${encodeURIComponent(`/${lang}${back}`)}`}
        rel="nofollow"
      >
        {place ? t.changePlace : t.choosePlace}
      </Link>
    </p>
  );
}
