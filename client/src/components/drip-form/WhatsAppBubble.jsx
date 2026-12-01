/**
 * WhatsApp-style outbound template bubble.
 */
export default function WhatsAppBubble({ message }) {
  const {
    templateName,
    sendTime,
    status,
    found,
    header,
    bodyText,
    footerText,
    buttons,
    cards,
    cardEnabled,
  } = message

  return (
    <article className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 px-1">
        <p className="truncate text-xs font-semibold text-foreground-secondary">
          {templateName}
        </p>
        {sendTime ? (
          <span className="rounded-full bg-white/55 px-2 py-0.5 text-[10px] font-medium text-foreground-muted">
            {sendTime}
          </span>
        ) : null}
        {status ? (
          <span
            className={[
              'rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase',
              status === 'APPROVED'
                ? 'bg-success-muted text-success-600'
                : status === 'PENDING'
                  ? 'bg-alert-muted text-alert-700'
                  : 'bg-secondary-muted text-secondary-700',
            ].join(' ')}
          >
            {status}
          </span>
        ) : null}
        {!found ? (
          <span className="rounded-full bg-danger-muted px-2 py-0.5 text-[10px] font-semibold text-danger-700">
            Not found on DoubleTick
          </span>
        ) : null}
      </div>

      <div
        className="
          relative max-w-[22rem] overflow-hidden rounded-2xl rounded-tl-md
          bg-[#ffffff] shadow-[0_1px_0.5px_rgba(0,0,0,0.13)]
        "
      >
        {/* Header media / text */}
        {header?.type === 'image' && header.url ? (
          <img
            src={header.url}
            alt=""
            className="aspect-[16/10] w-full object-cover"
            onError={(e) => {
              e.currentTarget.src =
                'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=800&q=80'
            }}
          />
        ) : null}
        {header?.type === 'video' && header.url ? (
          <video
            src={header.url}
            controls
            className="aspect-video w-full bg-black object-contain"
          />
        ) : null}
        {header?.type === 'text' && header.text ? (
          <p className="border-b border-black/5 px-3 pt-3 text-sm font-semibold text-[#111b21]">
            {header.text}
          </p>
        ) : null}

        {/* Message body (above carousel for WhatsApp-style layout) */}
        <div className="px-3 pt-2 pb-1.5">
          <p className="whitespace-pre-wrap text-[0.925rem] leading-snug text-[#111b21]">
            {bodyText}
          </p>
          {footerText ? (
            <p className="mt-1.5 text-xs text-[#667781]">{footerText}</p>
          ) : null}
          {!cardEnabled ? (
            <p className="mt-1 text-right text-[10px] text-[#667781]">
              Preview
            </p>
          ) : null}
        </div>

        {/* Carousel cards */}
        {cardEnabled && cards?.length > 0 ? (
          <div className="flex gap-2 overflow-x-auto border-t border-black/5 p-2 pb-3">
            {cards.map((card, i) => (
              <div
                key={i}
                className="w-44 shrink-0 overflow-hidden rounded-xl border border-black/5 bg-[#f0f2f5]"
              >
                {card.url ? (
                  card.mediaType === 'video' ? (
                    <video
                      src={card.url}
                      className="aspect-[4/3] w-full object-cover"
                      muted
                      playsInline
                    />
                  ) : (
                    <img
                      src={card.url}
                      alt=""
                      className="aspect-[4/3] w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.src =
                          'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=640&q=80'
                      }}
                    />
                  )
                ) : (
                  <div className="flex aspect-[4/3] items-center justify-center text-[10px] text-foreground-muted">
                    No media
                  </div>
                )}
                <div className="space-y-1 p-2">
                  {card.body ? (
                    <p className="line-clamp-3 whitespace-pre-wrap text-[11px] leading-snug text-[#111b21]">
                      {card.body}
                    </p>
                  ) : null}
                </div>
                {card.buttons?.length > 0 ? (
                  <div className="border-t border-black/5">
                    {card.buttons.map((btn, bi) => (
                      <div
                        key={bi}
                        className="flex items-center justify-center border-b border-black/5 px-2 py-2 last:border-b-0"
                      >
                        <span className="text-xs font-medium text-[#00a884]">
                          {btn.type === 'url' ? '↗ ' : ''}
                          {btn.text}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}

        {cardEnabled ? (
          <p className="px-3 pb-1.5 text-right text-[10px] text-[#667781]">
            Preview
          </p>
        ) : null}

        {!cardEnabled && buttons?.length > 0 ? (
          <div className="border-t border-black/5">
            {buttons.map((btn, i) => (
              <div
                key={i}
                className="flex items-center justify-center gap-1.5 border-b border-black/5 px-3 py-2.5 last:border-b-0"
              >
                <span className="text-sm font-medium text-[#00a884]">
                  {btn.type === 'url' ? '↗ ' : ''}
                  {btn.text}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </article>
  )
}
