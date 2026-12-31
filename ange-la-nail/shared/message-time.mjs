// Message times are assigned by the server. Never substitute a browser time or the last edit.
const messageFormats = new Map();
export function messageMoment(stamp, zone) {
  if (!Number.isFinite(stamp) || !Number.isFinite(new Date(stamp).getTime())) return null;
  if (!messageFormats.has(zone)) {
    messageFormats.set(
      zone,
      new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
        timeZone: zone,
      }),
    );
  }
  const parts = Object.fromEntries(
    messageFormats
      .get(zone)
      .formatToParts(stamp)
      .map(({ type, value }) => [type, value]),
  );
  const date = `${parts.month} ${parts.day}, ${parts.year}`;
  const clock = `${parts.hour}:${parts.minute}`;
  return {
    iso: new Date(stamp).toISOString(),
    date,
    time: `${clock} ${parts.dayPeriod}`,
    precise: `${clock}:${parts.second} ${parts.dayPeriod}`,
  };
}

export const lastClientMessage = (request) =>
  request.messages?.findLast((entry) => entry.role === 'client' && entry.action === 'message');

export const lastEnquiryReply = (enquiry) =>
  enquiry.tracking?.events?.findLast((event) => event.kind === 'received');
