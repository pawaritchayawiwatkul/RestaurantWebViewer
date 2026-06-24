import { Copy, ExternalLink, Map, Phone, Star } from "lucide-react";
import { useState } from "react";
import type { Restaurant } from "../types/restaurant";
import { formatPriceInfo } from "../lib/currency";
import { formatDateTime } from "../lib/dates";
import { toReadableLabel } from "../lib/text";
import { getGoogleMapsUrl, isSafeHttpUrl } from "../lib/urls";

export function RestaurantDetails({
  restaurant,
  photoUrl,
}: {
  restaurant: Restaurant;
  photoUrl?: string;
}) {
  const [copied, setCopied] = useState(false);
  const price = formatPriceInfo(restaurant);
  const phoneNumbers = [
    restaurant.nationalPhoneNumber,
    restaurant.internationalPhoneNumber !== restaurant.nationalPhoneNumber
      ? restaurant.internationalPhoneNumber
      : "",
  ].filter(Boolean);
  const types = [restaurant.primaryType, ...restaurant.types.filter((type) => type !== restaurant.primaryType)]
    .filter(Boolean)
    .slice(0, 4);

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(restaurant.formattedAddress);
    } catch {
      const textArea = document.createElement("textarea");
      textArea.value = restaurant.formattedAddress;
      document.body.append(textArea);
      textArea.select();
      document.execCommand("copy");
      textArea.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  return (
    <article className="space-y-3 text-sm text-ink">
      {photoUrl ? (
        <img
          src={photoUrl}
          alt={restaurant.name}
          className="aspect-[16/9] w-full rounded-lg object-cover"
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      ) : null}
      <div>
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-base font-semibold leading-snug">{restaurant.name}</h2>
          {restaurant.hasGeneratedPlaceId ? (
            <span className="shrink-0 rounded-full bg-amber-100 px-2 py-1 text-xs text-amber-800">
              Generated ID
            </span>
          ) : null}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
          {restaurant.rating !== null ? (
            <span className="inline-flex items-center gap-1">
              {restaurant.rating.toFixed(1)} <Star aria-hidden="true" size={13} fill="currentColor" />
            </span>
          ) : null}
          {restaurant.userRatingsTotal !== null ? (
            <span>{restaurant.userRatingsTotal.toLocaleString()} ratings</span>
          ) : null}
        </div>
      </div>

      {restaurant.formattedAddress ? (
        <div className="rounded-md bg-slate-50 p-2">
          <p>{restaurant.formattedAddress}</p>
          <button className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-brand" type="button" onClick={copyAddress}>
            <Copy aria-hidden="true" size={13} />
            {copied ? "Copied" : "Copy address"}
          </button>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {restaurant.businessStatus ? <StatusBadge status={restaurant.businessStatus} /> : null}
        {types.map((type) => (
          <span key={type} className="rounded-full bg-slate-100 px-2 py-1 text-xs text-muted">
            {toReadableLabel(type)}
          </span>
        ))}
        {restaurant.types.length > 4 ? (
          <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-muted">
            +{restaurant.types.length - 4} more
          </span>
        ) : null}
      </div>

      {price ? <p className="font-medium">{price}</p> : null}
      {restaurant.sourcePlatform ? <p className="text-xs text-muted">Source: {restaurant.sourcePlatform}</p> : null}
      {restaurant.uploadedDate ? <p className="text-xs text-muted">Imported: {restaurant.uploadedDate}</p> : null}
      {restaurant.notes ? <p className="rounded-md bg-slate-50 p-2 text-xs text-muted">{restaurant.notes}</p> : null}

      {phoneNumbers.length ? (
        <div className="space-y-1">
          {phoneNumbers.map((phone) => (
            <a key={phone} className="flex items-center gap-2 text-brand" href={`tel:${phone.replace(/\s+/g, "")}`}>
              <Phone aria-hidden="true" size={14} />
              {phone}
            </a>
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {isSafeHttpUrl(restaurant.websiteUri) ? (
          <a className="inline-flex items-center gap-1 rounded-md bg-ink px-3 py-2 text-xs font-medium text-white" href={restaurant.websiteUri} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden="true" size={14} />
            Website
          </a>
        ) : null}
        <a className="inline-flex items-center gap-1 rounded-md border border-line px-3 py-2 text-xs font-medium text-ink" href={getGoogleMapsUrl(restaurant)} target="_blank" rel="noopener noreferrer">
          <Map aria-hidden="true" size={14} />
          Open in Google Maps
        </a>
      </div>

      {restaurant.lastSeenAtUtc ? (
        <p className="text-xs text-muted">Last seen {formatDateTime(restaurant.lastSeenAtUtc) || "Unknown date"}</p>
      ) : null}
    </article>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const label =
    status === "OPERATIONAL"
      ? "Open / Operational"
      : status === "CLOSED_TEMPORARILY"
        ? "Temporarily closed"
        : status === "CLOSED_PERMANENTLY"
          ? "Permanently closed"
          : "Unknown status";
  const tone =
    status === "OPERATIONAL"
      ? "bg-emerald-100 text-emerald-800"
      : status === "CLOSED_PERMANENTLY"
        ? "bg-rose-100 text-rose-800"
        : "bg-amber-100 text-amber-800";
  return <span className={`rounded-full px-2 py-1 text-xs ${tone}`}>{label}</span>;
}
