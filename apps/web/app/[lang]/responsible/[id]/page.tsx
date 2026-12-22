import type { Metadata } from 'next';
import Link from 'next/link';
import { Channels, FreshnessLine, PostBlock } from '@/components/listing';
import { getDuty } from '@/lib/api';
import { webAddress } from '@/lib/format';
import { langOf, pageMeta } from '@/lib/page';
import { local, nameOf, text, titleOf } from '@/lib/text';

type Props = { params: Promise<{ lang: string; id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = await langOf(params);
  const duty = await getDuty((await params).id, lang);
  const t = text(lang);
  const place = nameOf(lang, duty.jurisdiction);
  return pageMeta(
    lang,
    `/responsible/${duty.id}`,
    `${local(lang, duty.title, duty.titleHi)}, ${place}`,
    `${t.responsible} ${nameOf(lang, duty.category)}, ${place}: ${titleOf(lang, duty.department)}`,
  );
}

export default async function DutyPage({ params }: Props) {
  const lang = await langOf(params);
  const t = text(lang);
  const duty = await getDuty((await params).id, lang);
  const office = titleOf(lang, duty.department);
  const complaintUrl = webAddress(duty.complaintUrl);
  const procedure =
    duty.procedure && local(lang, duty.procedure, duty.procedureHi);
  return (
    <article>
      <h1>{local(lang, duty.title, duty.titleHi)}</h1>
      <p className="muted">
        {nameOf(lang, duty.category)} · {t.covers}:{' '}
        {nameOf(lang, duty.jurisdiction)}
      </p>
      <section>
        <h2>{t.office}</h2>
        <p>
          <Link href={`/${lang}/listing/${duty.department.id}`}>{office}</Link>
        </p>
        {duty.designation && (
          <p>
            {t.post}:{' '}
            <Link href={`/${lang}/listing/${duty.designation.id}`}>
              {local(lang, duty.designation.title, duty.designation.titleHi)}
            </Link>
            {duty.designation.currentOfficer && (
              <span className="muted">
                {' '}
                · {t.officer}: {duty.designation.currentOfficer}
              </span>
            )}
          </p>
        )}
        {duty.publicChannels.length ? (
          <Channels lang={lang} items={duty.publicChannels} name={office} />
        ) : (
          <p>{t.noContact}</p>
        )}
      </section>
      {(procedure || complaintUrl) && (
        <section>
          <h2>{t.howToComplain}</h2>
          {procedure && <p className="lines">{procedure}</p>}
          {complaintUrl && (
            <a
              className="button quiet"
              href={complaintUrl}
              rel="noopener nofollow"
            >
              {t.complain}
            </a>
          )}
        </section>
      )}
      {duty.escalation.length > 0 && (
        <section>
          <h2>{t.escalation}</h2>
          <ol className="steps">
            {duty.escalation.map((step) => (
              <li key={step.level}>
                <p className="muted">
                  {step.afterDays ? t.afterDays(step.afterDays) : t.start}
                </p>
                <PostBlock lang={lang} post={step.designation} />
                {step.note && <p>{step.note}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}
      <FreshnessLine lang={lang} value={duty.freshness} />
    </article>
  );
}
