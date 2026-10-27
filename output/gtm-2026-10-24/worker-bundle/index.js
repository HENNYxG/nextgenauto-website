var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// server/emailTemplates.mjs
var defaultSettings = {
  companyName: "Next Gen Car Rental Aruba",
  email: "office@carsnextgen.com",
  phone: "+297 561 4064",
  whatsapp: "+297 561 4064",
  address: "Hooiberg 26C, Santa Cruz, Aruba"
};
var yellow = "#ffd21f";
var ink = "#15181d";
var text = "#343a46";
var muted = "#667085";
var line = "#d9dee7";
var lineSoft = "#edf0f4";
function colorLock(color) {
  return `color:${color} !important;-webkit-text-fill-color:${color} !important;`;
}
__name(colorLock, "colorLock");
function escapeHtml(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
__name(escapeHtml, "escapeHtml");
function normalizeSubject(value) {
  return String(value ?? "").replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
}
__name(normalizeSubject, "normalizeSubject");
function compact(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}
__name(compact, "compact");
function cleanText(value, { max = 180 } = {}) {
  const textValue = compact(String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, " "));
  if (!max || textValue.length <= max) return textValue;
  return `${textValue.slice(0, Math.max(0, max - 3)).trimEnd()}...`;
}
__name(cleanText, "cleanText");
function textLine(value) {
  return cleanText(value, { max: 1e3 });
}
__name(textLine, "textLine");
function formatCurrency(value) {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return "-";
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2
  })}`;
}
__name(formatCurrency, "formatCurrency");
function formatDate(value) {
  if (!value) return "-";
  const date = /* @__PURE__ */ new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}
__name(formatDate, "formatDate");
function formatRequestDate(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}
__name(formatRequestDate, "formatRequestDate");
function formatTime(value) {
  if (!value) return "-";
  const [hour, minute] = String(value).split(":").map(Number);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return "-";
  const suffix = hour < 12 ? "AM" : "PM";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${suffix}`;
}
__name(formatTime, "formatTime");
function reservationNumber(booking) {
  return String(booking.id || "").toUpperCase();
}
__name(reservationNumber, "reservationNumber");
function bookingSettings(settings = {}) {
  return { ...defaultSettings, ...settings };
}
__name(bookingSettings, "bookingSettings");
function isSpanish(booking) {
  return String(booking?.preferredLanguage || "").toLowerCase() === "spanish";
}
__name(isSpanish, "isSpanish");
function isDutch(booking) {
  return String(booking?.preferredLanguage || "").toLowerCase() === "dutch";
}
__name(isDutch, "isDutch");
function firstName(booking) {
  return compact(booking.customerFirstName || booking.customerName?.split(" ")[0] || "");
}
__name(firstName, "firstName");
function lastName(booking) {
  if (booking.customerLastName) return compact(booking.customerLastName);
  const parts = compact(booking.customerName).split(" ").filter(Boolean);
  return parts.length > 1 ? parts.slice(1).join(" ") : "";
}
__name(lastName, "lastName");
function selectedAddons(booking) {
  return Array.isArray(booking.addonDetails) ? booking.addonDetails : [];
}
__name(selectedAddons, "selectedAddons");
function sumSelectedAddons(booking) {
  if (Number.isFinite(Number(booking.addonTotalPrice))) return Number(booking.addonTotalPrice);
  return selectedAddons(booking).reduce((sum, addon) => sum + Number(addon.total || 0), 0);
}
__name(sumSelectedAddons, "sumSelectedAddons");
function rentalDays(booking) {
  if (Number.isFinite(Number(booking.days)) && Number(booking.days) > 0) return Number(booking.days);
  const start = Date.parse(`${booking.pickupDate || ""}T00:00:00.000Z`);
  const end = Date.parse(`${booking.returnDate || ""}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 1;
  return Math.max(1, Math.round((end - start) / 864e5));
}
__name(rentalDays, "rentalDays");
function rentalDaysLabel(booking) {
  const days = rentalDays(booking);
  return `${days} ${days === 1 ? "day" : "days"}`;
}
__name(rentalDaysLabel, "rentalDaysLabel");
function taxPercentLabel() {
  return "7%";
}
__name(taxPercentLabel, "taxPercentLabel");
function vehicleName(booking) {
  return cleanText(booking.vehicleName || booking.carName || booking.vehicleCategory || "Selected vehicle", { max: 120 });
}
__name(vehicleName, "vehicleName");
function requestDate(booking) {
  return formatRequestDate(booking.createdAt || booking.updatedAt);
}
__name(requestDate, "requestDate");
function flightNumberValue(booking) {
  return cleanText(booking.flightNumber, { max: 40 }) || "Not provided";
}
__name(flightNumberValue, "flightNumberValue");
function airlineValue(booking) {
  return cleanText(booking.airline, { max: 80 }) || "Not provided";
}
__name(airlineValue, "airlineValue");
function flightArrivalDateValue(booking) {
  return booking.flightArrivalDate ? formatDate(booking.flightArrivalDate) : "Not provided";
}
__name(flightArrivalDateValue, "flightArrivalDateValue");
function flightArrivalTimeValue(booking) {
  return booking.flightArrivalTime ? formatTime(booking.flightArrivalTime) : "Not provided";
}
__name(flightArrivalTimeValue, "flightArrivalTimeValue");
function customerInfoRows(booking) {
  const rows = [
    ["First name", firstName(booking) || "Not provided"],
    ["Last name", lastName(booking) || "Not provided"],
    ["Email", cleanText(booking.customerEmail, { max: 254 }) || "Not provided"],
    ["Phone", cleanText(booking.customerPhone || booking.customerWhatsapp, { max: 80 }) || "Not provided"],
    ["Driver age", cleanText(booking.driverAge, { max: 20 }) || "Not provided"],
    ["Flight number", flightNumberValue(booking)],
    ["Airline", airlineValue(booking)],
    ["Arrival date", flightArrivalDateValue(booking)],
    ["Arrival time", flightArrivalTimeValue(booking)]
  ];
  if (booking.passengerCount !== void 0) rows.push(["Passengers", cleanText(booking.passengerCount, { max: 20 })]);
  if (booking.luggageCount !== void 0) rows.push(["Luggage", cleanText(booking.luggageCount, { max: 20 })]);
  if (booking.paymentMethod) rows.push(["Payment method", cleanText(booking.paymentMethod, { max: 30 })]);
  if (booking.preferredLanguage) rows.push(["Preferred language", cleanText(booking.preferredLanguage, { max: 30 })]);
  if (booking.pickupAccommodationName) rows.push(["Pickup Hotel/Airbnb name", cleanText(booking.pickupAccommodationName, { max: 180 })]);
  if (booking.pickupAccommodationAddress) rows.push(["Pickup Hotel/Airbnb address", cleanText(booking.pickupAccommodationAddress, { max: 240 })]);
  if (booking.returnAccommodationName) rows.push(["Return Hotel/Airbnb name", cleanText(booking.returnAccommodationName, { max: 180 })]);
  if (booking.returnAccommodationAddress) rows.push(["Return Hotel/Airbnb address", cleanText(booking.returnAccommodationAddress, { max: 240 })]);
  if (booking.notes) rows.push(["Additional information", cleanText(booking.notes, { max: 1e3 })]);
  return rows;
}
__name(customerInfoRows, "customerInfoRows");
function vehicleUnitPrice(booking, vehicleTotal, days) {
  const explicit = Number(booking.vehiclePricePerDay || booking.carPricePerDay || booking.pricePerDay);
  if (Number.isFinite(explicit) && explicit > 0) return explicit;
  if (days > 0 && Number.isFinite(vehicleTotal)) return vehicleTotal / days;
  return null;
}
__name(vehicleUnitPrice, "vehicleUnitPrice");
function addonName(addon) {
  return cleanText(addon.label || addon.name || addon.id || "Add-on", { max: 120 });
}
__name(addonName, "addonName");
function addonPricingLabel(addon, days) {
  const name = addonName(addon);
  const total = Number(addon.total);
  const unit = Number(addon.pricePerDay || addon.price || addon.unitPrice);
  const quantity = Math.max(1, Number(addon.quantity || 1));
  const dayCount = Math.max(1, days);
  const isDaily = Number.isFinite(unit) && unit > 0 && Number.isFinite(total) && Math.abs(unit * dayCount * quantity - total) < 0.01;
  const quantityText = quantity > 1 ? ` x ${quantity}` : "";
  if (isDaily) return `Add-on: ${name} (${formatCurrency(unit)} x ${dayCount} ${dayCount === 1 ? "day" : "days"}${quantityText})`;
  if (Number.isFinite(unit) && unit > 0 && quantity > 1) return `Add-on: ${name} (${formatCurrency(unit)} x ${quantity})`;
  return `Add-on: ${name}`;
}
__name(addonPricingLabel, "addonPricingLabel");
function priceRows(booking) {
  if (Array.isArray(booking.pricingLineItems) && booking.pricingLineItems.length > 0) {
    const creditCardFeeLine = booking.pricingLineItems.find((item) => item.type === "credit_card_fee");
    const days2 = rentalDays(booking);
    return [
      ["Rental days", `${days2} ${days2 === 1 ? "day" : "days"}`],
      ...booking.pricingLineItems.filter((item) => item.type !== "credit_card_fee").map((item) => [cleanText(item.label, { max: 180 }), item.type === "free_hours" ? "FREE" : formatCurrency(item.total)]),
      ["Subtotal", formatCurrency(booking.subtotalPrice)],
      ...Number(booking.estimatedTax) > 0 ? [[`Estimated taxes (${taxPercentLabel()})`, formatCurrency(booking.estimatedTax)]] : [],
      ...creditCardFeeLine || Number(booking.creditCardFee) > 0 ? [["Credit card processing fee (3.5%)", formatCurrency(creditCardFeeLine?.total ?? booking.creditCardFee)]] : []
    ];
  }
  const days = rentalDays(booking);
  const addonTotal = sumSelectedAddons(booking);
  const fallbackVehicleTotal = Number(booking.subtotalPrice || 0) - addonTotal;
  const vehicleTotal = Number.isFinite(Number(booking.carTotal)) ? Number(booking.carTotal) : fallbackVehicleTotal;
  const unitPrice = vehicleUnitPrice(booking, vehicleTotal, days);
  const rows = [
    ["Rental days", rentalDaysLabel(booking)],
    [`Vehicle rental${unitPrice ? ` (${formatCurrency(unitPrice)} x ${days} ${days === 1 ? "day" : "days"})` : ""}`, formatCurrency(vehicleTotal)]
  ];
  const addons = selectedAddons(booking);
  if (addons.length === 0) rows.push(["Add-ons", "$0"]);
  else rows.push(...addons.map((addon) => [addonPricingLabel(addon, days), formatCurrency(addon.total)]));
  rows.push(["Subtotal", formatCurrency(booking.subtotalPrice)]);
  if (Number(booking.estimatedTax) > 0) {
    rows.push([`Estimated taxes (${taxPercentLabel()})`, formatCurrency(booking.estimatedTax)]);
  }
  if (Number(booking.creditCardFee) > 0) {
    rows.push(["Credit card processing fee (3.5%)", formatCurrency(booking.creditCardFee)]);
  }
  return rows;
}
__name(priceRows, "priceRows");
function estimatedTotal(booking) {
  return formatCurrency(booking.totalPrice);
}
__name(estimatedTotal, "estimatedTotal");
function tripText(booking, type) {
  if (type === "pickup") return `${formatDate(booking.pickupDate)} at ${formatTime(booking.pickupTime)}`;
  return `${formatDate(booking.returnDate)} at ${formatTime(booking.returnTime)}`;
}
__name(tripText, "tripText");
function tripLocation(booking, type) {
  if (type === "pickup") return cleanText(booking.pickupLocation, { max: 180 }) || "Not provided";
  return cleanText(booking.returnLocation || booking.pickupLocation, { max: 180 }) || "Not provided";
}
__name(tripLocation, "tripLocation");
function metaSection(booking) {
  return `
    <table role="presentation" class="surface-card" width="100%" cellspacing="0" cellpadding="0" bgcolor="#fbfcfe" style="margin:0 0 18px;border:1px solid ${line};border-radius:14px;border-collapse:separate;overflow:hidden;background:#fbfcfe;">
      <tr>
        <td width="50%" valign="top" style="padding:14px;border-left:0;">
          <div class="muted-label" style="margin:0 0 5px;color:${muted} !important;font-size:11px;font-weight:900;letter-spacing:.04em;line-height:1.3;text-transform:uppercase;">Reservation</div>
          <div class="dark-text" style="color:${ink} !important;font-size:13px;font-weight:900;line-height:1.35;word-break:break-word;">${escapeHtml(`#${reservationNumber(booking)}`)}</div>
        </td>
        <td width="50%" valign="top" style="padding:14px;border-left:1px solid ${lineSoft};">
          <div class="muted-label" style="margin:0 0 5px;color:${muted} !important;font-size:11px;font-weight:900;letter-spacing:.04em;line-height:1.3;text-transform:uppercase;">Request date</div>
          <div class="dark-text" style="color:${ink} !important;font-size:13px;font-weight:900;line-height:1.35;word-break:break-word;">${escapeHtml(requestDate(booking))}</div>
        </td>
      </tr>
      <tr>
        <td colspan="2" valign="top" style="padding:14px;border-top:1px solid ${lineSoft};">
          <div class="muted-label" style="margin:0 0 5px;color:${muted} !important;font-size:11px;font-weight:900;letter-spacing:.04em;line-height:1.3;text-transform:uppercase;">Vehicle type</div>
          <div class="dark-text" style="color:${ink} !important;font-size:13px;font-weight:900;line-height:1.35;word-break:break-word;">${escapeHtml(vehicleName(booking))}</div>
        </td>
      </tr>
    </table>`;
}
__name(metaSection, "metaSection");
function detailBlock(label, dateValue, locationLabel, locationValue, index) {
  return `
    <tr>
      <td valign="top" style="border-top:${index === 0 ? "0" : `1px solid ${lineSoft}`};padding:16px;color:${ink} !important;">
        <div class="dark-text" style="margin:0 0 8px;color:${ink} !important;font-size:15px;font-weight:900;line-height:1.35;">${escapeHtml(label)}</div>
        <div class="dark-text" style="font-size:18px;font-weight:900;line-height:1.3;color:${ink} !important;">${escapeHtml(dateValue)}</div>
        <div class="soft-panel" style="margin-top:10px;border:1px solid ${lineSoft};border-radius:10px;background:#f8fafc;padding:10px 11px;color:${text} !important;font-size:14px;font-weight:800;line-height:1.45;overflow-wrap:anywhere;word-break:break-word;">
          <span class="muted-label" style="display:block;margin-bottom:3px;color:${muted} !important;font-size:11px;font-weight:900;letter-spacing:.04em;text-transform:uppercase;">${escapeHtml(locationLabel)}</span>
          <span class="dark-text" style="color:${text} !important;font-weight:850;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(locationValue)}</span>
        </div>
      </td>
    </tr>`;
}
__name(detailBlock, "detailBlock");
function sectionShell(title, bodyHtml) {
  return `
    <table role="presentation" class="surface-card" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="margin-top:16px;border:1px solid ${line};border-radius:14px;border-collapse:separate;overflow:hidden;background:#ffffff;">
      <tr>
        <td class="section-head" bgcolor="#f8fafc" style="border-bottom:1px solid ${lineSoft};background:#f8fafc;padding:12px 15px;color:${ink} !important;font-size:14px;font-weight:900;line-height:1.35;">
          ${escapeHtml(title)}
        </td>
      </tr>
      <tr>
        <td>${bodyHtml}</td>
      </tr>
    </table>`;
}
__name(sectionShell, "sectionShell");
function tripSection(booking) {
  const legs = [
    ["Pickup", tripText(booking, "pickup"), "Pickup location", tripLocation(booking, "pickup")],
    ["Return", tripText(booking, "return"), "Return location", tripLocation(booking, "return")]
  ];
  const body = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
      ${legs.map(([label, dateValue, locationLabel, locationValue], index) => detailBlock(label, dateValue, locationLabel, locationValue, index)).join("")}
    </table>`;
  return sectionShell("Pickup and return", body);
}
__name(tripSection, "tripSection");
function infoRowsSection(title, rows) {
  const body = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;table-layout:fixed;">
      ${rows.map(([label, value], index) => `
        <tr>
          <td valign="top" width="34%" class="dark-text" style="border-top:${index === 0 ? "0" : `1px solid ${lineSoft}`};padding:12px 15px;color:${ink} !important;font-size:14px;font-weight:850;line-height:1.45;">${escapeHtml(label)}</td>
          <td valign="top" class="body-text" style="border-top:${index === 0 ? "0" : `1px solid ${lineSoft}`};padding:12px 15px;color:${text} !important;font-size:14px;line-height:1.45;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(value || "-")}</td>
        </tr>
      `).join("")}
    </table>`;
  return sectionShell(title, body);
}
__name(infoRowsSection, "infoRowsSection");
function pricingSection(booking) {
  const rows = priceRows(booking);
  return `
    <table role="presentation" class="surface-card" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="margin-top:16px;border:1px solid ${line};border-radius:14px;border-collapse:separate;overflow:hidden;background:#ffffff;">
      <tr>
        <td class="section-head" bgcolor="#f8fafc" style="border-bottom:1px solid ${lineSoft};background:#f8fafc;padding:12px 15px;color:${ink} !important;font-size:14px;font-weight:900;line-height:1.35;">Pricing breakdown</td>
      </tr>
      ${rows.map(([label, value]) => `
        <tr>
          <td style="border-top:1px solid ${lineSoft};padding:11px 15px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;table-layout:fixed;">
              <tr>
                <td class="muted-label" style="color:${muted} !important;font-size:14px;line-height:1.35;padding-right:14px;word-break:break-word;">${escapeHtml(label)}</td>
                <td class="dark-text price-value" width="118" align="right" style="width:118px;color:${ink} !important;font-size:14px;font-weight:850;line-height:1.35;white-space:nowrap;padding-right:8px;">${escapeHtml(value)}</td>
              </tr>
            </table>
          </td>
        </tr>
      `).join("")}
      <tr>
        <td class="total-row" style="border-top:3px solid ${yellow};background:#fffdf2;padding:16px 15px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
            <tr>
              <td class="muted-label" style="color:${muted} !important;font-size:13px;font-weight:900;letter-spacing:.04em;text-transform:uppercase;">Estimated total</td>
              <td class="dark-text" align="right" style="color:${ink} !important;font-size:24px;font-weight:900;line-height:1.2;padding-right:8px;">${escapeHtml(estimatedTotal(booking))}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>`;
}
__name(pricingSection, "pricingSection");
function detailsSections(booking) {
  return `${metaSection(booking)}${tripSection(booking)}${infoRowsSection("Customer information", customerInfoRows(booking))}${pricingSection(booking)}`;
}
__name(detailsSections, "detailsSections");
function statusCard({ tone = "plain", marker = "", title, bodyHtml, importantHtml = "" }) {
  const styles = {
    received: {
      border: "#e5c13e",
      background: "#fff0a8",
      backgroundImage: "radial-gradient(circle at 12% 14%, #ffe45c 0%, #fff0a8 34%, #fff3bd 66%, #ffef9d 100%)",
      color: ink
    },
    plain: {
      border: line,
      background: "#ffffff",
      backgroundImage: "none",
      color: ink
    },
    green: {
      border: "#abefc6",
      background: "#f6fef9",
      backgroundImage: "linear-gradient(180deg, #ffffff 0%, #f6fef9 100%)",
      color: "#0f7a45",
      markBg: "#ecfdf3"
    },
    red: {
      border: "#fecdca",
      background: "#fff8f7",
      backgroundImage: "linear-gradient(180deg, #ffffff 0%, #fff8f7 100%)",
      color: "#b42318",
      markBg: "#fff1f0"
    }
  };
  const style = styles[tone] || styles.plain;
  const hasMarker = marker !== "";
  const markerCell = hasMarker ? `<td valign="top" width="56" style="padding-right:16px;">
        <div class="status-mark" style="width:56px;height:56px;border-radius:56px;background:${style.markBg || "#fff8d5"};${colorLock(style.color)};font-size:22px;font-weight:900;line-height:56px;text-align:center;">${marker}</div>
      </td>` : "";
  const important = importantHtml ? `<tr><td colspan="${hasMarker ? "2" : "1"}" style="padding-top:16px;">${importantHtml}</td></tr>` : "";
  return `
    <table role="presentation" class="status-card ${tone === "received" ? "yellow-card" : ""}" width="100%" cellspacing="0" cellpadding="0" bgcolor="${style.background}" style="margin:0 0 22px;border:1px solid ${style.border};border-radius:16px;border-collapse:separate;background:${style.background};background-image:${style.backgroundImage};box-shadow:0 10px 24px rgba(16,24,40,.045);">
      <tr>
        <td class="${tone === "received" ? "yellow-card" : ""}" bgcolor="${style.background}" style="padding:18px;${colorLock(ink)}">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
            <tr>
              ${markerCell}
              <td valign="top">
                <h2 class="dark-text status-title" style="margin:0;${colorLock(ink)};font-size:24px;font-weight:900;line-height:1.25;overflow-wrap:anywhere;word-break:break-word;">${escapeHtml(title)}</h2>
                <div class="body-text" style="margin:8px 0 0;${colorLock(tone === "received" ? "#263242" : text)};font-size:14px;line-height:1.55;overflow-wrap:anywhere;word-break:break-word;">${bodyHtml}</div>
              </td>
            </tr>
            ${important}
          </table>
        </td>
      </tr>
    </table>`;
}
__name(statusCard, "statusCard");
function importantBox({ tone = "green", text: value }) {
  const styles = {
    green: ["#ecfdf3", "#0f7a45", "#abefc6"],
    red: ["#fff1f0", "#b42318", "#fecdca"]
  };
  const [background, color, border] = styles[tone] || styles.green;
  return `<div style="border:1px solid ${border};border-radius:10px;background:${background};padding:11px 12px;${colorLock(color)};font-size:13px;font-weight:850;line-height:1.45;">${escapeHtml(value)}</div>`;
}
__name(importantBox, "importantBox");
function emailLayout({ preheader, title, introHtml, statusHtml, booking, settings, finePrint, footerNote }) {
  const site = bookingSettings(settings);
  const safeTitle = escapeHtml(title);
  const footerContact = site.whatsapp || site.phone || site.email;
  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>${safeTitle}</title>
    <style>
      :root { color-scheme: light; supported-color-schemes: light; }
      body, .page-bg { background-color:#eef1f5 !important; }
      .email-card, .surface-card { background-color:#ffffff !important; }
      .section-head, .soft-panel { background-color:#f8fafc !important; }
      .yellow-card { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
      .yellow-card * { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
      .dark-text, .dark-text * { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
      .body-text, .body-text * { color:#343a46 !important; -webkit-text-fill-color:#343a46 !important; }
      .muted-label, .muted-label * { color:#667085 !important; -webkit-text-fill-color:#667085 !important; }
      .total-row { background-color:#fffdf2 !important; }
      a { color:#15181d !important; }
      [data-ogsc] .yellow-card, [data-ogsb] .yellow-card { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
      [data-ogsc] .dark-text, [data-ogsb] .dark-text { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
      [data-ogsc] .body-text, [data-ogsb] .body-text { color:#343a46 !important; -webkit-text-fill-color:#343a46 !important; }
      @media screen and (max-width: 600px) {
        body { width: 100% !important; min-width: 0 !important; }
        table { max-width: 100% !important; }
        .container { width: 100% !important; max-width: 100% !important; min-width: 0 !important; }
        .email-card { width: 100% !important; max-width: 100% !important; }
        .gutter { width: 18px !important; }
        .price-value { width: 96px !important; }
        .h1 { font-size: 28px !important; line-height: 1.15 !important; overflow-wrap: anywhere !important; word-break: break-word !important; }
        .status-title { font-size: 22px !important; line-height: 1.22 !important; }
        .dark-text, .body-text, .muted-label { overflow-wrap: anywhere !important; word-break: break-word !important; }
      }
      @media (prefers-color-scheme: dark) {
        body, .page-bg { background-color:#eef1f5 !important; }
        .email-card, .surface-card { background-color:#ffffff !important; }
        .section-head, .soft-panel { background-color:#f8fafc !important; }
        .yellow-card, .yellow-card * { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
        .dark-text, .dark-text * { color:#15181d !important; -webkit-text-fill-color:#15181d !important; }
        .body-text, .body-text * { color:#343a46 !important; -webkit-text-fill-color:#343a46 !important; }
        .muted-label, .muted-label * { color:#667085 !important; -webkit-text-fill-color:#667085 !important; }
      }
    </style>
  </head>
  <body bgcolor="#eef1f5" style="margin:0;background:#eef1f5;color:${ink};font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;text-size-adjust:100%;">
    <div style="display:none!important;visibility:hidden;mso-hide:all;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;color:transparent;">${escapeHtml(preheader)}&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</div>
    <table role="presentation" class="page-bg" width="100%" cellspacing="0" cellpadding="0" bgcolor="#eef1f5" style="background:#eef1f5;border-collapse:collapse;">
      <tr>
        <td align="center" style="padding:24px 10px;">
          <!--[if mso]><table role="presentation" width="640" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
          <table role="presentation" class="container email-card" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="width:100%;max-width:640px;table-layout:fixed;background:#ffffff;border:1px solid ${line};border-collapse:separate;border-radius:8px;overflow:hidden;">
            <tr>
              <td style="height:6px;background:${yellow};font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td bgcolor="#ffffff" style="border-bottom:1px solid ${lineSoft};background:#ffffff;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;table-layout:fixed;">
                  <tr>
                    <td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td>
                    <td style="padding:12px 0 22px;">
                      <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 14px;border-collapse:collapse;">
                        <tr>
                          <td width="82" valign="middle" style="width:82px;padding:0 12px 0 0;">
                            <img src="https://carsnextgen.com/assets/next-gen-logo-mark.png" width="82" alt="" style="display:block;width:82px;height:auto;border:0;outline:none;text-decoration:none;">
                          </td>
                          <td width="190" valign="middle" style="width:190px;padding:0;">
                            <img src="https://carsnextgen.com/assets/next-gen-logo-wordmark.png" width="190" alt="${escapeHtml(site.companyName)}" style="display:block;width:190px;height:auto;border:0;outline:none;text-decoration:none;">
                          </td>
                        </tr>
                      </table>
                      <h1 class="h1 dark-text" style="margin:8px 0 0;${colorLock(ink)};font-size:30px;font-weight:900;line-height:1.15;overflow-wrap:anywhere;word-break:break-word;">${safeTitle}</h1>
                      <p class="body-text" style="margin:16px 0 0;${colorLock(muted)};font-size:15px;line-height:1.55;overflow-wrap:anywhere;word-break:break-word;">${introHtml}</p>
                    </td>
                    <td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td bgcolor="#ffffff" style="background:#ffffff;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;table-layout:fixed;">
                  <tr>
                    <td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td>
                    <td style="padding:28px 0 34px;">
                      ${statusHtml}
                      ${detailsSections(booking)}
                      <p class="muted-label" style="margin:26px 0 0;border-top:1px solid ${lineSoft};padding-top:16px;color:${muted} !important;font-size:11px;line-height:1.6;">${escapeHtml(finePrint)}</p>
                      <p class="muted-label" style="margin:18px 0 0;color:${muted} !important;font-size:12px;line-height:1.6;">
                        <strong class="dark-text" style="color:${ink} !important;">${escapeHtml(site.companyName)}</strong><br>
                        ${escapeHtml(site.address)}<br>
                        ${escapeHtml(footerContact)}<br>
                        ${escapeHtml(site.email)}
                      </p>
                      ${footerNote ? `<p class="muted-label" style="margin:10px 0 0;color:${muted} !important;font-size:11px;line-height:1.55;">${escapeHtml(footerNote)}</p>` : ""}
                      <p class="muted-label" style="margin:10px 0 0;border-top:1px solid ${lineSoft};padding-top:12px;color:${muted} !important;font-size:11px;line-height:1.55;">
                        You are receiving this email because a booking request was submitted with this address.<br>
                        <a class="dark-text" href="mailto:${escapeHtml(site.email)}?subject=Unsubscribe" style="display:inline-block;margin-top:8px;color:${ink} !important;font-weight:850;text-decoration:underline;">Unsubscribe</a>
                      </p>
                    </td>
                    <td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
          <!--[if mso]></td></tr></table><![endif]-->
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
__name(emailLayout, "emailLayout");
function textBlock({ title, intro, statusLines = [], booking, settings, finePrint, footerNote }) {
  const site = bookingSettings(settings);
  const lines = [
    title,
    "",
    intro,
    "",
    ...statusLines,
    "",
    `Reservation: #${reservationNumber(booking)}`,
    `Request date: ${requestDate(booking)}`,
    `Vehicle type: ${vehicleName(booking)}`,
    "",
    "Pickup and return:",
    `Pickup: ${tripText(booking, "pickup")}`,
    `Pickup location: ${tripLocation(booking, "pickup")}`,
    `Return: ${tripText(booking, "return")}`,
    `Return location: ${tripLocation(booking, "return")}`,
    "",
    "Customer information:",
    ...customerInfoRows(booking).map(([label, value]) => `${label}: ${value || "-"}`),
    "",
    "Pricing:",
    ...priceRows(booking).map(([label, value]) => `${label}: ${value}`),
    `Estimated total: ${estimatedTotal(booking)}`,
    "",
    finePrint,
    footerNote || "",
    "",
    site.companyName,
    site.address,
    site.whatsapp || site.phone || site.email,
    site.email
  ];
  return `${lines.map((line2) => line2 === "" ? "" : textLine(line2)).join("\n")}
`;
}
__name(textBlock, "textBlock");
function translateSpanish(value) {
  const replacements = [
    ["Pickup Hotel/Airbnb address", "Direcci\xF3n de hotel/Airbnb de recogida"],
    ["Return Hotel/Airbnb address", "Direcci\xF3n de hotel/Airbnb de devoluci\xF3n"],
    ["Pickup Hotel/Airbnb name", "Nombre de hotel/Airbnb de recogida"],
    ["Return Hotel/Airbnb name", "Nombre de hotel/Airbnb de devoluci\xF3n"],
    ["You are receiving this email because a booking request was submitted with this address.", "Recibe este correo porque se envi\xF3 una solicitud de reserva con esta direcci\xF3n."],
    ["Submitting a request does not guarantee vehicle availability.", "Enviar una solicitud no garantiza la disponibilidad del veh\xEDculo."],
    ["Your reservation is final only after you receive a booking confirmation email.", "Su reserva ser\xE1 definitiva \xFAnicamente despu\xE9s de completar los pr\xF3ximos pasos y recibir la confirmaci\xF3n final."],
    ["Pickup and return", "Recogida y devoluci\xF3n"],
    ["Customer information", "Informaci\xF3n del cliente"],
    ["Pricing breakdown", "Desglose de precios"],
    ["Preferred language", "Idioma preferido"],
    ["Payment method", "M\xE9todo de pago"],
    ["Credit card processing fee", "Cargo por procesamiento de tarjeta de cr\xE9dito"],
    ["Estimated taxes", "Impuestos estimados"],
    ["Estimated total", "Total estimado"],
    ["Minimum charge adjustment (to $", "Ajuste por cargo m\xEDnimo (hasta $"],
    ["Vehicle rental", "Alquiler del veh\xEDculo"],
    ["Vehicle type", "Tipo de veh\xEDculo"],
    ["Request date", "Fecha de solicitud"],
    ["Pickup location", "Lugar de recogida"],
    ["Return location", "Lugar de devoluci\xF3n"],
    ["Flight number", "N\xFAmero de vuelo"],
    ["Arrival date", "Fecha de llegada"],
    ["Arrival time", "Hora de llegada"],
    ["Driver age", "Edad del conductor"],
    ["First name", "Nombre"],
    ["Last name", "Apellido"],
    ["Rental days", "D\xEDas de alquiler"],
    ["Add-ons", "Extras"],
    ["Add-on:", "Extra:"],
    ["Passengers", "Pasajeros"],
    ["Luggage", "Equipaje"],
    ["Reservation", "Reserva"],
    ["Pickup:", "Recogida:"],
    ["Return:", "Devoluci\xF3n:"],
    ["Pickup", "Recogida"],
    ["Return", "Devoluci\xF3n"],
    ["Customer information:", "Informaci\xF3n del cliente:"],
    ["Pricing:", "Precios:"],
    ["Phone", "Tel\xE9fono"],
    ["Airline", "Aerol\xEDnea"],
    ["Notes", "Notas"],
    ["Not provided", "No proporcionado"],
    ["Subtotal", "Subtotal"],
    ["Unsubscribe", "Cancelar suscripci\xF3n"],
    [" day", " d\xEDa"],
    [" days", " d\xEDas"],
    [" hours", " horas"],
    [" hour", " hora"]
  ];
  return replacements.reduce((textValue, [english, spanish]) => textValue.replaceAll(english, spanish), value);
}
__name(translateSpanish, "translateSpanish");
function translateDutch(value) {
  const replacements = [
    ["Pickup Hotel/Airbnb address", "Adres hotel/Airbnb voor ophalen"],
    ["Return Hotel/Airbnb address", "Adres hotel/Airbnb voor inleveren"],
    ["Pickup Hotel/Airbnb name", "Naam hotel/Airbnb voor ophalen"],
    ["Return Hotel/Airbnb name", "Naam hotel/Airbnb voor inleveren"],
    ["You are receiving this email because a booking request was submitted with this address.", "U ontvangt deze e-mail omdat met dit adres een boekingsaanvraag is ingediend."],
    ["Submitting a request does not guarantee vehicle availability.", "Het indienen van een aanvraag garandeert niet dat het voertuig beschikbaar is."],
    ["Your reservation is final only after you receive a booking confirmation email.", "Uw reservering is pas definitief nadat u een boekingsbevestiging per e-mail heeft ontvangen."],
    ["Your reservation is not confirmed until the required follow-up email is completed.", "Uw reservering is pas bevestigd nadat de vereiste vervolgmail is ingevuld."],
    ["Pickup and return", "Ophalen en inleveren"],
    ["Customer information", "Klantgegevens"],
    ["Pricing breakdown", "Prijsoverzicht"],
    ["Preferred language", "Voorkeurstaal"],
    ["Payment method", "Betaalmethode"],
    ["Credit card processing fee", "Creditcardverwerkingskosten"],
    ["Estimated taxes", "Geschatte belastingen"],
    ["Estimated total", "Geschat totaal"],
    ["Minimum charge adjustment (to $", "Aanpassing minimumtarief (tot $"],
    ["Vehicle rental", "Autohuur"],
    ["Vehicle type", "Voertuigtype"],
    ["Request date", "Aanvraagdatum"],
    ["Pickup location", "Ophaallocatie"],
    ["Return location", "Inleverlocatie"],
    ["Flight number", "Vluchtnummer"],
    ["Arrival date", "Aankomstdatum"],
    ["Arrival time", "Aankomsttijd"],
    ["Driver age", "Leeftijd bestuurder"],
    ["First name", "Voornaam"],
    ["Last name", "Achternaam"],
    ["Rental days", "Huurdagen"],
    ["Add-ons", "Extra\u2019s"],
    ["Add-on:", "Extra:"],
    ["Passengers", "Passagiers"],
    ["Luggage", "Bagage"],
    ["Reservation", "Reservering"],
    ["Pickup:", "Ophalen:"],
    ["Return:", "Inleveren:"],
    ["Pickup", "Ophalen"],
    ["Return", "Inleveren"],
    ["Customer information:", "Klantgegevens:"],
    ["Pricing:", "Prijzen:"],
    ["Phone", "Telefoon"],
    ["Airline", "Luchtvaartmaatschappij"],
    ["Notes", "Opmerkingen"],
    ["Not provided", "Niet opgegeven"],
    ["Subtotal", "Subtotaal"],
    ["Unsubscribe", "Afmelden"],
    ["Booking request received", "Boekingsaanvraag ontvangen"],
    ["Your booking request has been received and is pending confirmation.", "Uw boekingsaanvraag is ontvangen en wacht op bevestiging."],
    ["Thanks for choosing", "Bedankt dat u kiest voor"],
    ["We will review your request and reply within 24 hours.", "We beoordelen uw aanvraag en reageren binnen 24 uur."],
    ["we received your booking request.", "we hebben uw boekingsaanvraag ontvangen."],
    ["This is not your booking confirmation.", "Dit is niet uw boekingsbevestiging."],
    ["Our team is reviewing vehicle availability, dates, and pickup details.", "Ons team controleert de beschikbaarheid van het voertuig, de datums en de ophaalgegevens."],
    ["We will reply within 24 hours.", "We reageren binnen 24 uur."],
    ["Booking request accepted", "Boekingsaanvraag geaccepteerd"],
    ["Your booking request was accepted; follow-up is still required.", "Uw boekingsaanvraag is geaccepteerd; er zijn nog vervolgstappen nodig."],
    ["Your booking request has been accepted.", "Uw boekingsaanvraag is geaccepteerd."],
    ["Complete the next steps before your reservation is confirmed.", "Voltooi de volgende stappen voordat uw reservering wordt bevestigd."],
    ["Your booking request was accepted.", "Uw boekingsaanvraag is geaccepteerd."],
    ["your vehicle, dates, and pickup request has been accepted.", "uw aanvraag voor het voertuig, de datums en het ophalen is geaccepteerd."],
    ["Next steps to confirm your reservation:", "Volgende stappen om uw reservering te bevestigen:"],
    ["you will receive a follow-up email requesting more information.", "u ontvangt een vervolgmail waarin om aanvullende informatie wordt gevraagd."],
    ["Your booking will not be confirmed until this email is completed.", "Uw boeking wordt pas bevestigd nadat u deze e-mail heeft ingevuld."],
    ["If you do not receive it within 24 hours, send us a message on WhatsApp.", "Stuur ons een WhatsApp-bericht als u deze e-mail niet binnen 24 uur ontvangt."],
    ["Your request was accepted for the details above.", "Uw aanvraag is voor de bovenstaande gegevens geaccepteerd."],
    ["Booking request update", "Update over uw boekingsaanvraag"],
    ["We could not accept your booking request at this time.", "We kunnen uw boekingsaanvraag momenteel niet accepteren."],
    ["We could not accept this request for the selected vehicle, dates, or booking details.", "We kunnen deze aanvraag voor het geselecteerde voertuig, de datums of de boekingsgegevens niet accepteren."],
    ["We could not confirm this request.", "We konden deze aanvraag niet bevestigen."],
    ["we are sorry we could not accept this request.", "het spijt ons dat we deze aanvraag niet konden accepteren."],
    ["Reason:", "Reden:"],
    ["This update applies only to the request shown.", "Deze update geldt alleen voor de getoonde aanvraag."],
    ["Contact us if you would like help choosing another option.", "Neem contact met ons op als u hulp wilt bij het kiezen van een andere optie."],
    ["Contact us if you would like help choosing another vehicle or other dates.", "Neem contact met ons op als u hulp wilt bij het kiezen van een ander voertuig of andere datums."],
    ["Hi ", "Hallo "],
    ["Hi,", "Hallo,"],
    [" day", " dag"],
    [" days", " dagen"],
    [" hours", " uur"],
    [" hour", " uur"]
  ];
  return replacements.reduce((textValue, [english, dutch]) => textValue.replaceAll(english, dutch), value);
}
__name(translateDutch, "translateDutch");
function createEmail({ subject, preheader, title, intro, introHtml, statusHtml, statusLines, booking, settings, finePrint, footerNote }) {
  const result = {
    subject: normalizeSubject(subject),
    html: emailLayout({ preheader, title, introHtml, statusHtml, booking, settings, finePrint, footerNote }),
    text: textBlock({ title, intro, statusLines, booking, settings, finePrint, footerNote })
  };
  if (isSpanish(booking)) {
    return {
      subject: translateSpanish(result.subject),
      html: translateSpanish(result.html),
      text: translateSpanish(result.text)
    };
  }
  if (isDutch(booking)) {
    return {
      subject: translateDutch(result.subject),
      html: translateDutch(result.html),
      text: translateDutch(result.text)
    };
  }
  return result;
}
__name(createEmail, "createEmail");
function translatePickupInstructions(value, language) {
  const translations = language === "es" ? [
    ["Airport pickup instructions", "Instrucciones de recogida en el aeropuerto"],
    ["Important pickup information", "Informaci\xF3n importante de recogida"],
    ["Please read these instructions carefully before your upcoming car rental pickup.", "Lea atentamente estas instrucciones antes de recoger su veh\xEDculo de alquiler."],
    ["Important \u2014 please read", "Importante \u2014 por favor lea"],
    ["Know where to meet our team", "Sepa d\xF3nde encontrarse con nuestro equipo"],
    ["thank you for choosing", "gracias por elegir"],
    ["We look forward to welcoming you to Aruba.", "Esperamos darle la bienvenida a Aruba."],
    ["We do not have an office inside the airport. Please follow the meeting instructions below.", "No tenemos una oficina dentro del aeropuerto. Siga las instrucciones para encontrarnos que aparecen a continuaci\xF3n."],
    ["We do not have an office inside the airport.", "No tenemos una oficina dentro del aeropuerto."],
    ["Meeting point: Hyatt Place Airport Hotel \u2014 Aeromall entrance", "Punto de encuentro: Hyatt Place Airport Hotel \u2014 entrada de Aeromall"],
    ["Where to meet us", "D\xF3nde encontrarnos"],
    ["After exiting the airport, turn right and walk toward the", "Despu\xE9s de salir del aeropuerto, gire a la derecha y camine hacia el"],
    ["At the hotel, look for the", "En el hotel, busque la"],
    ["A member of our team will be waiting there to greet you.", "Un miembro de nuestro equipo le estar\xE1 esperando all\xED."],
    ["Our team member will accompany you to our office, just a few minutes away, to finalize your rental.", "Nuestro equipo le acompa\xF1ar\xE1 a nuestra oficina, ubicada a pocos minutos, para finalizar el alquiler."],
    ["View detailed airport pickup instructions and the walkthrough video on our website.", "Vea las instrucciones detalladas de recogida y el video explicativo en nuestro sitio web."],
    ["Your pickup details", "Detalles de su recogida"],
    ["Date and time", "Fecha y hora"],
    ["Pickup location", "Lugar de recogida"],
    ["Need help finding us?", "\xBFNecesita ayuda para encontrarnos?"],
    ["Contact us on WhatsApp at", "Cont\xE1ctenos por WhatsApp al"],
    ["and our team will help you.", "y nuestro equipo le ayudar\xE1."],
    ["Message us on WhatsApp", "Escr\xEDbanos por WhatsApp"],
    ["Kind regards", "Saludos cordiales"],
    ["You are receiving this email because it contains information about your upcoming car rental.", "Recibe este correo porque contiene informaci\xF3n sobre su pr\xF3ximo alquiler de veh\xEDculo."],
    ["Dear ", "Estimado/a "],
    ["WHERE TO MEET US", "D\xD3NDE ENCONTRARNOS"],
    ["Detailed instructions:", "Instrucciones detalladas:"],
    ["YOUR PICKUP DETAILS", "DETALLES DE SU RECOGIDA"],
    ["Need help?", "\xBFNecesita ayuda?"],
    ["Reservation", "Reserva"]
  ] : language === "nl" ? [
    ["Airport pickup instructions", "Ophaalinstructies luchthaven"],
    ["Important pickup information", "Belangrijke ophaalinformatie"],
    ["Please read these instructions carefully before your upcoming car rental pickup.", "Lees deze instructies zorgvuldig door voordat u uw huurauto ophaalt."],
    ["Important \u2014 please read", "Belangrijk \u2014 lees dit goed"],
    ["Know where to meet our team", "Weet waar u ons team ontmoet"],
    ["thank you for choosing", "bedankt dat u hebt gekozen voor"],
    ["We look forward to welcoming you to Aruba.", "Wij kijken ernaar uit u op Aruba te verwelkomen."],
    ["We do not have an office inside the airport. Please follow the meeting instructions below.", "Wij hebben geen kantoor in de luchthaven. Volg de onderstaande instructies om ons te ontmoeten."],
    ["We do not have an office inside the airport.", "Wij hebben geen kantoor in de luchthaven."],
    ["Meeting point: Hyatt Place Airport Hotel \u2014 Aeromall entrance", "Ontmoetingspunt: Hyatt Place Airport Hotel \u2014 ingang Aeromall"],
    ["Where to meet us", "Waar u ons vindt"],
    ["After exiting the airport, turn right and walk toward the", "Sla na het verlaten van de luchthaven rechtsaf en loop naar het"],
    ["At the hotel, look for the", "Zoek bij het hotel naar de"],
    ["A member of our team will be waiting there to greet you.", "Een lid van ons team wacht daar om u te verwelkomen."],
    ["Our team member will accompany you to our office, just a few minutes away, to finalize your rental.", "Ons teamlid begeleidt u naar ons kantoor, op slechts enkele minuten afstand, om de huur af te ronden."],
    ["View detailed airport pickup instructions and the walkthrough video on our website.", "Bekijk de gedetailleerde ophaalinstructies en de uitlegvideo op onze website."],
    ["Your pickup details", "Uw ophaalgegevens"],
    ["Date and time", "Datum en tijd"],
    ["Pickup location", "Ophaallocatie"],
    ["Need help finding us?", "Hulp nodig om ons te vinden?"],
    ["Contact us on WhatsApp at", "Neem contact met ons op via WhatsApp op"],
    ["and our team will help you.", "en ons team helpt u verder."],
    ["Message us on WhatsApp", "Stuur ons een WhatsApp-bericht"],
    ["Kind regards", "Met vriendelijke groet"],
    ["You are receiving this email because it contains information about your upcoming car rental.", "U ontvangt deze e-mail omdat deze informatie bevat over uw aankomende autohuur."],
    ["Dear ", "Beste "],
    ["WHERE TO MEET US", "WAAR U ONS VINDT"],
    ["Detailed instructions:", "Gedetailleerde instructies:"],
    ["YOUR PICKUP DETAILS", "UW OPHAALGEGEVENS"],
    ["Need help?", "Hulp nodig?"],
    ["Reservation", "Reservering"]
  ] : [];
  return translations.reduce((translated, [english, localized]) => translated.replaceAll(english, localized), value);
}
__name(translatePickupInstructions, "translatePickupInstructions");
function renderPickupInstructionsEmail(booking, settings) {
  const site = bookingSettings(settings);
  const name = firstName(booking) || "Guest";
  const reservation = reservationNumber(booking);
  const pickupDateTime = `${formatDate(booking.pickupDate)} at ${formatTime(booking.pickupTime)}`;
  const pickupLocation = cleanText(booking.pickupLocation, { max: 180 }) || "Aruba Airport (AUA) (Shuttle)";
  const whatsappDigits = String(site.whatsapp || site.phone || "").replace(/\D/g, "");
  const instructionsUrl = "https://carsnextgen.com/faqs#pickup-instructions";
  const contactEmail = "reservations@carsnextgen.com";
  const subject = normalizeSubject(`Airport pickup instructions #${reservation} | ${site.companyName}`);
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <meta name="color-scheme" content="light">
    <title>${escapeHtml(subject)}</title>
    <style>
      body,.page-bg{background-color:#eef1f5!important}.email-card,.surface-card{background-color:#fff!important}.section-head,.soft-panel{background-color:#f8fafc!important}.dark-text,.dark-text *{color:#15181d!important;-webkit-text-fill-color:#15181d!important}.body-text,.body-text *{color:#343a46!important;-webkit-text-fill-color:#343a46!important}.muted-label,.muted-label *{color:#667085!important;-webkit-text-fill-color:#667085!important}.whatsapp-button,.whatsapp-button *{color:#fff!important;-webkit-text-fill-color:#fff!important}
      @media screen and (max-width:600px){body{width:100%!important;min-width:0!important}.container,.email-card{width:100%!important;max-width:100%!important;min-width:0!important}.gutter{width:18px!important}.h1{font-size:27px!important;line-height:1.16!important}.stack-cell{display:block!important;width:100%!important;border-left:0!important;box-sizing:border-box!important}.stack-divider{border-top:1px solid #edf0f4!important}.button-cell,.whatsapp-button{width:100%!important;box-sizing:border-box!important;text-align:center!important}}
    </style>
  </head>
  <body bgcolor="#eef1f5" style="margin:0;background:#eef1f5;color:#15181d;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%;text-size-adjust:100%;">
    <div style="display:none!important;visibility:hidden;mso-hide:all;font-size:1px;line-height:1px;max-height:0;opacity:0;overflow:hidden;color:transparent;">Please review where to meet our team for your Aruba car rental pickup.</div>
    <table role="presentation" class="page-bg" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#eef1f5" style="width:100%;background:#eef1f5;border-collapse:collapse;"><tr><td align="center" style="padding:24px 10px;">
      <table role="presentation" class="container email-card" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:640px;table-layout:fixed;background:#fff;border:1px solid #d9dee7;border-collapse:separate;border-radius:8px;overflow:hidden;">
        <tr><td bgcolor="#ffd21f" style="height:6px;background:#ffd21f;font-size:0;line-height:0;">&nbsp;</td></tr>
        <tr><td bgcolor="#ffffff" style="background:#fff;border-bottom:1px solid #edf0f4;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:collapse;table-layout:fixed;"><tr>
          <td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td><td style="padding:12px 0 22px;">
            <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 14px;border-collapse:collapse;"><tr><td width="82" valign="middle" style="width:82px;padding:0 12px 0 0;"><img src="https://carsnextgen.com/assets/next-gen-logo-mark.png" width="82" alt="" style="display:block;width:82px;height:auto;border:0;"></td><td width="190" valign="middle"><img src="https://carsnextgen.com/assets/next-gen-logo-wordmark.png" width="190" alt="Next Gen Car Rental Aruba" style="display:block;width:190px;height:auto;border:0;"></td></tr></table>
            <h1 class="h1 dark-text" style="margin:8px 0 0;color:#15181d;font-size:30px;font-weight:900;line-height:1.15;">Important pickup information</h1>
            <p class="body-text" style="margin:16px 0 0;color:#667085;font-size:15px;line-height:1.55;">Please read these instructions carefully before your upcoming car rental pickup.</p>
          </td><td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td>
        </tr></table></td></tr>
        <tr><td bgcolor="#ffffff" style="background:#fff;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:collapse;table-layout:fixed;"><tr>
          <td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td><td style="padding:28px 0 34px;">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#fffdf2" style="width:100%;margin:0 0 22px;border:1px solid #f2cf3f;border-radius:16px;border-collapse:separate;background:#fffdf2;"><tr><td style="padding:18px;">
              <div style="margin:0 0 10px;color:#7a5a00;font-size:11px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;">Important \u2014 please read</div>
              <h2 class="dark-text" style="margin:0;color:#15181d;font-size:24px;font-weight:900;line-height:1.25;">Know where to meet our team</h2>
              <p class="body-text" style="margin:9px 0 0;color:#343a46;font-size:14px;line-height:1.55;">Dear <strong>${escapeHtml(name)}</strong>, thank you for choosing <strong>${escapeHtml(site.companyName)}</strong>. We look forward to welcoming you to Aruba.</p>
              <div style="margin-top:14px;border:1px solid #f2cf3f;border-radius:10px;background:#fff7cc;padding:11px 12px;color:#5d4800;font-size:13px;font-weight:800;line-height:1.45;">We do not have an office inside the airport. Please follow the meeting instructions below.</div>
            </td></tr></table>
            <table role="presentation" class="surface-card" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;margin:0 0 18px;border:1px solid #d9dee7;border-radius:14px;border-collapse:separate;overflow:hidden;background:#fff;">
              <tr><td style="padding:0;"><img src="https://pub-f1eacbf9fd9148b4bcafc176ec378e57.r2.dev/Pickup%20Location.jpeg" width="554" alt="Meeting point at Hyatt Place Airport Hotel, by the Aeromall entrance" style="display:block;width:100%;max-width:554px;height:auto;border:0;"></td></tr>
              <tr><td class="soft-panel" bgcolor="#f8fafc" style="border-top:1px solid #edf0f4;background:#f8fafc;padding:12px 15px;color:#343a46;font-size:13px;font-weight:800;line-height:1.45;">Meeting point: Hyatt Place Airport Hotel \u2014 Aeromall entrance</td></tr>
            </table>
            <table role="presentation" class="surface-card" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;margin-top:16px;border:1px solid #d9dee7;border-radius:14px;border-collapse:separate;overflow:hidden;background:#fff;">
              <tr><td class="section-head" bgcolor="#f8fafc" style="border-bottom:1px solid #edf0f4;background:#f8fafc;padding:12px 15px;color:#15181d;font-size:14px;font-weight:900;">Where to meet us</td></tr>
              <tr><td style="padding:16px;color:#343a46;font-size:14px;line-height:1.6;"><p style="margin:0 0 12px;">After exiting the airport, turn right and walk toward the <strong>Hyatt Place Airport Hotel</strong>.</p><p style="margin:0 0 12px;">At the hotel, look for the <strong>Aeromall entrance</strong>. A member of our team will be waiting there to greet you.</p><p style="margin:0 0 12px;">Our team member will accompany you to our office, just a few minutes away, to finalize your rental.</p><p style="margin:0;"><a href="${instructionsUrl}" style="color:#15181d;font-weight:900;text-decoration:underline;">View detailed airport pickup instructions and the walkthrough video on our website.</a></p></td></tr>
            </table>
            <table role="presentation" class="surface-card" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="width:100%;margin-top:16px;border:1px solid #d9dee7;border-radius:14px;border-collapse:separate;overflow:hidden;background:#fff;">
              <tr><td class="section-head" bgcolor="#f8fafc" colspan="2" style="border-bottom:1px solid #edf0f4;background:#f8fafc;padding:12px 15px;color:#15181d;font-size:14px;font-weight:900;">Your pickup details</td></tr>
              <tr><td class="stack-cell" width="50%" valign="top" style="width:50%;padding:14px;"><div class="muted-label" style="margin:0 0 5px;color:#667085;font-size:11px;font-weight:900;text-transform:uppercase;">Date and time</div><div class="dark-text" style="color:#15181d;font-size:14px;font-weight:900;line-height:1.4;">${escapeHtml(pickupDateTime)}</div></td><td class="stack-cell stack-divider" width="50%" valign="top" style="width:50%;padding:14px;border-left:1px solid #edf0f4;"><div class="muted-label" style="margin:0 0 5px;color:#667085;font-size:11px;font-weight:900;text-transform:uppercase;">Reservation</div><div class="dark-text" style="color:#15181d;font-size:14px;font-weight:900;line-height:1.4;">${escapeHtml(reservation)}</div></td></tr>
              <tr><td colspan="2" valign="top" style="padding:14px;border-top:1px solid #edf0f4;"><div class="muted-label" style="margin:0 0 5px;color:#667085;font-size:11px;font-weight:900;text-transform:uppercase;">Pickup location</div><div class="dark-text" style="color:#15181d;font-size:14px;font-weight:900;line-height:1.4;">${escapeHtml(pickupLocation)}</div></td></tr>
            </table>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f6fef9" style="width:100%;margin-top:18px;border:1px solid #abefc6;border-radius:14px;border-collapse:separate;background:#f6fef9;"><tr><td style="padding:17px;"><div class="dark-text" style="color:#15181d;font-size:16px;font-weight:900;">Need help finding us?</div><p class="body-text" style="margin:7px 0 14px;color:#343a46;font-size:14px;line-height:1.55;">Contact us on WhatsApp at <strong>${escapeHtml(site.whatsapp)}</strong> and our team will help you.</p><table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td class="button-cell" bgcolor="#16894f" style="border-radius:24px;background:#16894f;"><a class="whatsapp-button" href="https://wa.me/${whatsappDigits}" target="_blank" style="display:inline-block;border-radius:24px;background:#16894f;color:#fff;font-size:15px;font-weight:900;text-decoration:none;padding:13px 21px;">Message us on WhatsApp</a></td></tr></table></td></tr></table>
            <p class="body-text" style="margin:24px 0 0;color:#343a46;font-size:14px;line-height:1.6;">Kind regards,<br><strong>Next Gen Rent A Car &amp; Leasing</strong></p>
            <p class="muted-label" style="margin:26px 0 0;border-top:1px solid #edf0f4;padding-top:16px;color:#667085;font-size:12px;line-height:1.6;"><strong>${escapeHtml(site.companyName)}</strong><br>${escapeHtml(site.address)}<br>${escapeHtml(site.phone)}<br><a href="mailto:${contactEmail}" style="color:#667085;text-decoration:none;">${contactEmail}</a></p>
            <p class="muted-label" style="margin:10px 0 0;border-top:1px solid #edf0f4;padding-top:12px;color:#667085;font-size:11px;line-height:1.55;">You are receiving this email because it contains information about your upcoming car rental.</p>
          </td><td class="gutter" width="42" style="width:42px;font-size:0;line-height:0;">&nbsp;</td>
        </tr></table></td></tr>
      </table>
    </td></tr></table>
  </body>
</html>`;
  const text2 = `Important pickup information

Dear ${name}, thank you for choosing ${site.companyName}. We look forward to welcoming you to Aruba.

We do not have an office inside the airport.

WHERE TO MEET US
After exiting the airport, turn right and walk toward the Hyatt Place Airport Hotel. At the hotel, look for the Aeromall entrance. A member of our team will be waiting there to greet you and accompany you to our nearby office.

Detailed instructions: ${instructionsUrl}

YOUR PICKUP DETAILS
Date and time: ${pickupDateTime}
Reservation: ${reservation}
Pickup location: ${pickupLocation}

Need help? Message us on WhatsApp at ${site.whatsapp}: https://wa.me/${whatsappDigits}

Kind regards,
Next Gen Rent A Car & Leasing
${site.address}
${site.phone}
${contactEmail}`;
  const language = isSpanish(booking) ? "es" : isDutch(booking) ? "nl" : "en";
  if (language === "en") return { subject, html, text: text2 };
  return {
    subject: translatePickupInstructions(subject, language),
    html: translatePickupInstructions(html, language),
    text: translatePickupInstructions(text2, language)
  };
}
__name(renderPickupInstructionsEmail, "renderPickupInstructionsEmail");
function renderBookingReceivedCustomerEmail(booking, settings) {
  const site = bookingSettings(settings);
  const name = firstName(booking);
  if (isSpanish(booking)) {
    const headline2 = name ? `Hola ${name}, recibimos su solicitud de reserva.` : "Hola, recibimos su solicitud de reserva.";
    return createEmail({
      subject: `Solicitud de reserva recibida #${reservationNumber(booking)} | ${site.companyName}`,
      preheader: "Recibimos su solicitud de reserva y est\xE1 pendiente de revisi\xF3n.",
      title: "Solicitud de reserva recibida",
      intro: `Gracias por elegir ${site.companyName}. Revisaremos su solicitud y responderemos dentro de 24 horas.`,
      introHtml: `Gracias por elegir ${escapeHtml(site.companyName)}. <strong style="${colorLock(ink)};font-weight:900;">Revisaremos su solicitud y responderemos dentro de 24 horas.</strong>`,
      statusHtml: statusCard({
        tone: "received",
        title: headline2,
        bodyHtml: `<strong style="${colorLock(ink)};font-weight:900;">Esta no es la confirmaci\xF3n de su reserva.</strong> Nuestro equipo est\xE1 revisando la disponibilidad, las fechas y los detalles de recogida. <span style="display:inline-block;border-radius:5px;background:#ffe173;padding:0 5px 1px;${colorLock(ink)};font-weight:900;line-height:1.25;white-space:nowrap;">Responderemos dentro de 24 horas.</span>`
      }),
      statusLines: [
        headline2,
        "Esta no es la confirmaci\xF3n de su reserva. Nuestro equipo est\xE1 revisando la disponibilidad, las fechas y los detalles de recogida.",
        "Responderemos dentro de 24 horas."
      ],
      booking,
      settings,
      finePrint: "Enviar una solicitud no garantiza la disponibilidad del veh\xEDculo. Su reserva ser\xE1 definitiva \xFAnicamente despu\xE9s de completar los pr\xF3ximos pasos y recibir la confirmaci\xF3n final."
    });
  }
  const headline = name ? `Hi ${name}, we received your booking request.` : "Hi, we received your booking request.";
  const intro = `Thanks for choosing ${site.companyName}. We will review your request and reply within 24 hours.`;
  const bodyHtml = `<strong style="${colorLock(ink)};font-weight:900;">This is not your booking confirmation.</strong> Our team is reviewing vehicle availability, dates, and pickup details. <span style="display:inline-block;border-radius:5px;background:#ffe173;padding:0 5px 1px;${colorLock(ink)};font-weight:900;line-height:1.25;white-space:nowrap;">We will reply within 24 hours.</span>`;
  return createEmail({
    subject: `Booking request received #${reservationNumber(booking)} | ${site.companyName}`,
    preheader: "Your booking request has been received and is pending confirmation.",
    title: "Booking request received",
    intro,
    introHtml: `Thanks for choosing ${escapeHtml(site.companyName)}. <strong style="${colorLock(ink)};font-weight:900;">We will review your request and reply within 24 hours.</strong>`,
    statusHtml: statusCard({ tone: "received", title: headline, bodyHtml }),
    statusLines: [
      headline,
      "This is not your booking confirmation. Our team is reviewing vehicle availability, dates, and pickup details.",
      "We will reply within 24 hours."
    ],
    booking,
    settings,
    finePrint: "Submitting a request does not guarantee vehicle availability. Your reservation is final only after you receive a booking confirmation email."
  });
}
__name(renderBookingReceivedCustomerEmail, "renderBookingReceivedCustomerEmail");
function renderBookingReceivedTeamEmail(booking, settings) {
  const site = bookingSettings(settings);
  const customer = cleanText(booking.customerName || "Customer", { max: 120 });
  const intro = "A customer submitted a booking request. Review the reservation details before confirming.";
  const bodyHtml = `<p style="margin:0;${colorLock(text)};font-size:14px;line-height:1.55;">Review the reservation details below and confirm availability before sending the customer a final confirmation.</p>`;
  return createEmail({
    subject: `${site.companyName} new booking request #${reservationNumber(booking)} | ${customer}`,
    preheader: "A new booking request is ready for review.",
    title: "New booking request",
    intro,
    introHtml: escapeHtml(intro),
    statusHtml: statusCard({
      title: `New booking request from ${customer}.`,
      bodyHtml
    }),
    statusLines: [
      `New booking request from ${customer}.`,
      "Review the reservation details below and confirm availability before sending the customer a final confirmation."
    ],
    booking,
    settings,
    finePrint: `Internal notification for ${site.companyName}. Confirm availability before sending the customer a final confirmation.`
  });
}
__name(renderBookingReceivedTeamEmail, "renderBookingReceivedTeamEmail");
function renderBookingConfirmedEmail(booking, settings) {
  const site = bookingSettings(settings);
  const name = firstName(booking);
  if (isSpanish(booking)) {
    const customerLine2 = name ? `Hola ${name}, su solicitud de veh\xEDculo, fechas y recogida fue aceptada.` : "Su solicitud de veh\xEDculo, fechas y recogida fue aceptada.";
    const nextSteps = "Pr\xF3ximos pasos para confirmar su reserva: recibir\xE1 otro correo solicitando informaci\xF3n adicional. Su reserva no estar\xE1 confirmada hasta que complete ese correo. Si no lo recibe dentro de 24 horas, env\xEDenos un mensaje por WhatsApp.";
    return createEmail({
      subject: `Solicitud de reserva aceptada #${reservationNumber(booking)} | ${site.companyName}`,
      preheader: "Su solicitud de reserva fue aceptada; todav\xEDa debe completar los pr\xF3ximos pasos.",
      title: "Solicitud de reserva aceptada",
      intro: "Aceptamos su solicitud de reserva. Complete los pr\xF3ximos pasos antes de que la reserva quede confirmada.",
      introHtml: "Aceptamos su solicitud de reserva. Complete los pr\xF3ximos pasos antes de que la reserva quede confirmada.",
      statusHtml: statusCard({
        tone: "green",
        marker: "&#10003;",
        title: "Su solicitud de reserva fue aceptada.",
        bodyHtml: `<p style="margin:0;${colorLock(text)};font-size:14px;line-height:1.55;">${escapeHtml(customerLine2)}</p>`,
        importantHtml: importantBox({ tone: "green", text: nextSteps })
      }),
      statusLines: ["Su solicitud de reserva fue aceptada.", customerLine2, nextSteps],
      booking,
      settings,
      finePrint: "La solicitud fue aceptada con los detalles indicados. La reserva no estar\xE1 confirmada hasta que complete el correo de seguimiento."
    });
  }
  const customerLine = name ? `Hi ${name}, your vehicle, dates, and pickup request has been accepted.` : "Your vehicle, dates, and pickup request has been accepted.";
  const intro = "Your booking request has been accepted. Complete the next steps before your reservation is confirmed.";
  const bringText = "Next steps to confirm your reservation: you will receive a follow-up email requesting more information. Your booking will not be confirmed until this email is completed. If you do not receive it within 24 hours, send us a message on WhatsApp.";
  const bodyHtml = `<p style="margin:0;${colorLock(text)};font-size:14px;line-height:1.55;">${escapeHtml(customerLine)}</p>`;
  return createEmail({
    subject: `Booking request accepted #${reservationNumber(booking)} | ${site.companyName}`,
    preheader: "Your booking request was accepted; follow-up is still required.",
    title: "Booking request accepted",
    intro,
    introHtml: escapeHtml(intro),
    statusHtml: statusCard({
      tone: "green",
      marker: "&#10003;",
      title: "Your booking request was accepted.",
      bodyHtml,
      importantHtml: importantBox({ tone: "green", text: bringText })
    }),
    statusLines: [
      "Your booking request was accepted.",
      customerLine,
      bringText
    ],
    booking,
    settings,
    finePrint: "Your request was accepted for the details above. Your reservation is not confirmed until the required follow-up email is completed."
  });
}
__name(renderBookingConfirmedEmail, "renderBookingConfirmedEmail");
function renderBookingRejectedEmail(booking, settings) {
  const site = bookingSettings(settings);
  const name = firstName(booking);
  const reason = booking.rejectionReason || "We were unable to accept this request for the selected vehicle, dates, or booking details.";
  if (isSpanish(booking)) {
    const spanishReason = booking.rejectionReason || "No pudimos aceptar esta solicitud para el veh\xEDculo, las fechas o los detalles seleccionados.";
    const body2 = name ? `Hola ${name}, lamentamos no haber podido aceptar esta solicitud.` : "Hola, lamentamos no haber podido aceptar esta solicitud.";
    return createEmail({
      subject: `Actualizaci\xF3n de la solicitud de reserva #${reservationNumber(booking)} | ${site.companyName}`,
      preheader: "No pudimos aceptar su solicitud de reserva en este momento.",
      title: "Actualizaci\xF3n de la solicitud de reserva",
      intro: "No pudimos aceptar esta solicitud para el veh\xEDculo, las fechas o los detalles seleccionados.",
      introHtml: "No pudimos aceptar esta solicitud para el veh\xEDculo, las fechas o los detalles seleccionados.",
      statusHtml: statusCard({
        tone: "red",
        marker: "!",
        title: "No pudimos confirmar esta solicitud.",
        bodyHtml: `<p style="margin:0;${colorLock(text)};font-size:14px;line-height:1.55;">${escapeHtml(body2)}</p>`,
        importantHtml: importantBox({ tone: "red", text: `Motivo: ${spanishReason}` })
      }),
      statusLines: ["No pudimos confirmar esta solicitud.", body2, `Motivo: ${spanishReason}`],
      booking,
      settings,
      finePrint: "Esta actualizaci\xF3n se aplica \xFAnicamente a la solicitud indicada. Cont\xE1ctenos si desea ayuda para elegir otra opci\xF3n.",
      footerNote: "Cont\xE1ctenos si desea ayuda para elegir otro veh\xEDculo u otras fechas."
    });
  }
  const intro = "We could not accept this request for the selected vehicle, dates, or booking details.";
  const body = name ? `Hi ${name}, we are sorry we could not accept this request.` : "Hi, we are sorry we could not accept this request.";
  return createEmail({
    subject: `Booking request update #${reservationNumber(booking)} | ${site.companyName}`,
    preheader: "We could not accept your booking request at this time.",
    title: "Booking request update",
    intro,
    introHtml: escapeHtml(intro),
    statusHtml: statusCard({
      tone: "red",
      marker: "!",
      title: "We could not confirm this request.",
      bodyHtml: `<p style="margin:0;${colorLock(text)};font-size:14px;line-height:1.55;">${escapeHtml(body)}</p>`,
      importantHtml: importantBox({ tone: "red", text: `Reason: ${reason}` })
    }),
    statusLines: [
      "We could not confirm this request.",
      body,
      `Reason: ${reason}`
    ],
    booking,
    settings,
    finePrint: "This update only applies to the request listed above. Contact us if you would like help choosing another option.",
    footerNote: "Please contact us if you would like help choosing another vehicle or date."
  });
}
__name(renderBookingRejectedEmail, "renderBookingRejectedEmail");

// src/lib/bookingDates.js
function parseIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ""))) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}
__name(parseIsoDate, "parseIsoDate");
function toIsoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
__name(toIsoDate, "toIsoDate");
var arubaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Aruba",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});
function addIsoDays(value, days) {
  const date = parseIsoDate(value);
  if (!date) return "";
  date.setDate(date.getDate() + Number(days || 0));
  return toIsoDate(date);
}
__name(addIsoDays, "addIsoDays");
function pickupInstructionsSendAt(pickupDate) {
  const reminderDate = addIsoDays(pickupDate, -2);
  if (!reminderDate) return "";
  return (/* @__PURE__ */ new Date(`${reminderDate}T08:00:00-04:00`)).toISOString();
}
__name(pickupInstructionsSendAt, "pickupInstructionsSendAt");
function hasMinimumPickupLeadTime(pickupDate, pickupTime, now = /* @__PURE__ */ new Date()) {
  const halfHourMs = 30 * 60 * 1e3;
  const earliestTimestamp = Math.ceil(new Date(now).getTime() / halfHourMs) * halfHourMs;
  const pickupTimestamp = Date.parse(`${pickupDate}T${pickupTime}:00-04:00`);
  return Number.isFinite(pickupTimestamp) && pickupTimestamp >= earliestTimestamp;
}
__name(hasMinimumPickupLeadTime, "hasMinimumPickupLeadTime");
var flightArrivalTimeOptions = Array.from({ length: 61 }, (_, index) => {
  const minutes = 7 * 60 + index * 15;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const hour12 = hour % 12 || 12;
  const suffix = hour < 12 ? "AM" : "PM";
  return {
    value: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`,
    label: `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`
  };
});

// src/lib/rentalPricing.js
var DAY_MS = 24 * 60 * 60 * 1e3;
var CREDIT_CARD_FEE_RATE = 0.035;
function parseDate(value) {
  const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(date.getTime()) ? null : date;
}
__name(parseDate, "parseDate");
function dateString(date) {
  return date.toISOString().slice(0, 10);
}
__name(dateString, "dateString");
function addDays(value, amount) {
  const date = parseDate(value);
  if (!date) return "";
  date.setUTCDate(date.getUTCDate() + amount);
  return dateString(date);
}
__name(addDays, "addDays");
function money(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
__name(money, "money");
function timeMinutes(value) {
  const match = String(value || "").match(/^(\d{2}):(\d{2})$/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}
__name(timeMinutes, "timeMinutes");
function validateRentalDates(pickupDate, returnDate) {
  const pickup = parseDate(pickupDate);
  const dropoff = parseDate(returnDate);
  const rentalDays3 = pickup && dropoff ? Math.round((dropoff.getTime() - pickup.getTime()) / DAY_MS) : 0;
  return {
    valid: rentalDays3 >= 1,
    rentalDays: Math.max(0, rentalDays3),
    minimumRentalDays: 1
  };
}
__name(validateRentalDates, "validateRentalDates");
function afterHoursSelectionCount({ afterHoursPickup, afterHoursDropoff } = {}) {
  return Number(afterHoursPickup === true) + Number(afterHoursDropoff === true);
}
__name(afterHoursSelectionCount, "afterHoursSelectionCount");
function dailyRateForDate(car = {}, date) {
  const defaultRate = Math.max(0, Number(car.pricePerDay) || 0);
  const matchingRange = (Array.isArray(car.dynamicPricing) ? car.dynamicPricing : []).find((range) => range?.startDate && range?.endDate && date >= range.startDate && date <= range.endDate && Number(range.pricePerDay) > 0);
  return money(matchingRange ? matchingRange.pricePerDay : defaultRate);
}
__name(dailyRateForDate, "dailyRateForDate");
function groupDailyRates(dailyRates) {
  return dailyRates.reduce((groups, entry) => {
    const previous = groups.at(-1);
    if (previous && previous.rate === entry.rate) {
      previous.quantity += 1;
      previous.endDate = entry.date;
      previous.total = money(previous.quantity * previous.rate);
      return groups;
    }
    groups.push({
      startDate: entry.date,
      endDate: entry.date,
      rate: entry.rate,
      quantity: 1,
      total: entry.rate
    });
    return groups;
  }, []);
}
__name(groupDailyRates, "groupDailyRates");
function calculateRentalQuote({
  car = {},
  pickupDate,
  pickupTime = "08:00",
  returnDate,
  returnTime = pickupTime,
  returnLocation = "",
  driverAge,
  paymentMethod = "Cash",
  addonDetails = [],
  taxRate = 0.07,
  chargeTaxForCashPayments = true,
  minimumRentalCharge = 185
} = {}) {
  const dateValidation = validateRentalDates(pickupDate, returnDate);
  const actualRentalDays = dateValidation.rentalDays;
  const dailyRates = Array.from({ length: actualRentalDays }, (_, index) => {
    const date = addDays(pickupDate, index);
    return { date, rate: dailyRateForDate(car, date) };
  });
  const dailyRateGroups = groupDailyRates(dailyRates);
  const vehicleDaysTotal = money(dailyRates.reduce((total2, item) => total2 + item.rate, 0));
  const normalizedMinimumRentalCharge = Math.max(0, Number(minimumRentalCharge) || 0);
  const minimumChargeAdjustment = money(Math.max(0, normalizedMinimumRentalCharge - vehicleDaysTotal));
  const minimumChargeApplied = minimumChargeAdjustment > 0;
  const vehicleRentalTotal = money(vehicleDaysTotal + minimumChargeAdjustment);
  const laterMinutes = Math.max(0, timeMinutes(returnTime) - timeMinutes(pickupTime));
  const extraHours = laterMinutes > 0 ? Math.ceil(laterMinutes / 60) : 0;
  const gracePeriodHours = Math.max(0, Number(car.gracePeriodHours ?? 2) || 0);
  const freeGraceHours = Math.min(extraHours, gracePeriodHours);
  const billableExtraHours = Math.max(0, extraHours - freeGraceHours);
  const hourlyRate = Math.max(0, Number(car.hourlyRate ?? 10) || 0);
  const uncappedHourlyTotal = money(billableExtraHours * hourlyRate);
  const hourlyDailyMaximum = dailyRateForDate(car, returnDate);
  const hourlyTotal = money(Math.min(uncappedHourlyTotal, hourlyDailyMaximum));
  const hourlyDailyMaximumApplied = billableExtraHours > 0 && uncappedHourlyTotal >= hourlyDailyMaximum;
  const under25FeeEnabled = car.under25FeeEnabled !== false;
  const under25FeePerDay = Math.max(0, Number(car.under25FeePerDay ?? 18) || 0);
  const under25FeeTotal = under25FeeEnabled && Number(driverAge) >= 21 && Number(driverAge) < 25 ? money(under25FeePerDay * actualRentalDays) : 0;
  const hotelPickupFee = /hotel\/airbnb pick-?up/i.test(String(returnLocation || "")) ? 15 : 0;
  const normalizedAddons = (Array.isArray(addonDetails) ? addonDetails : []).map((addon) => ({ ...addon, total: money(addon?.total) })).filter((addon) => addon.total >= 0);
  const addonTotal = money(normalizedAddons.reduce((total2, addon) => total2 + addon.total, 0));
  const lineItems = [
    ...dailyRateGroups.map((group) => ({
      type: "vehicle_days",
      label: `Vehicle rental (${group.quantity} day${group.quantity === 1 ? "" : "s"} \xD7 $${group.rate})`,
      quantity: group.quantity,
      unitPrice: group.rate,
      total: group.total,
      startDate: group.startDate,
      endDate: group.endDate
    }))
  ];
  if (minimumChargeApplied) {
    lineItems.push({
      type: "minimum_charge",
      label: `Minimum charge adjustment (to $${normalizedMinimumRentalCharge})`,
      quantity: 1,
      unitPrice: minimumChargeAdjustment,
      total: minimumChargeAdjustment
    });
  }
  if (freeGraceHours > 0) {
    lineItems.push({
      type: "free_hours",
      label: `${freeGraceHours} hour${freeGraceHours === 1 ? "" : "s"} \u2192 FREE`,
      quantity: freeGraceHours,
      unitPrice: 0,
      total: 0
    });
  }
  if (billableExtraHours > 0) {
    lineItems.push({
      type: "paid_hours",
      label: `${billableExtraHours} hour${billableExtraHours === 1 ? "" : "s"} \xD7 $${hourlyRate}${hourlyDailyMaximumApplied ? " (Daily maximum)" : ""}`,
      quantity: billableExtraHours,
      unitPrice: hourlyRate,
      total: hourlyTotal
    });
  }
  if (hotelPickupFee > 0) {
    lineItems.push({ type: "hotel_pickup", label: "Hotel/AirBnb Pick Up", quantity: 1, unitPrice: 15, total: hotelPickupFee });
  }
  if (under25FeeTotal > 0) {
    lineItems.push({
      type: "under_25",
      label: `Under 25 fee (${actualRentalDays} day${actualRentalDays === 1 ? "" : "s"} \xD7 $${under25FeePerDay})`,
      quantity: actualRentalDays,
      unitPrice: under25FeePerDay,
      total: under25FeeTotal
    });
  }
  lineItems.push(...normalizedAddons.map((addon) => ({
    type: "addon",
    label: addon.label || addon.name || "Add-on",
    quantity: Math.max(1, Number(addon.quantity) || 1),
    unitPrice: Number(addon.pricePerDay ?? addon.price ?? 0) || 0,
    total: addon.total,
    id: addon.id
  })));
  const subtotal = money(vehicleRentalTotal + hourlyTotal + hotelPickupFee + under25FeeTotal + addonTotal);
  const normalizedPaymentMethod = String(paymentMethod || "").toLowerCase();
  const taxApplies = normalizedPaymentMethod !== "cash" || chargeTaxForCashPayments !== false;
  const estimatedTax = taxApplies ? money(subtotal * taxRate) : 0;
  const creditCardFee = normalizedPaymentMethod === "credit" ? money((subtotal + estimatedTax) * CREDIT_CARD_FEE_RATE) : 0;
  if (creditCardFee > 0) {
    lineItems.push({
      type: "credit_card_fee",
      label: "Credit card processing fee (3.5%)",
      quantity: 1,
      unitPrice: CREDIT_CARD_FEE_RATE,
      total: creditCardFee
    });
  }
  const total = money(subtotal + estimatedTax + creditCardFee);
  return {
    valid: dateValidation.valid,
    minimumRentalDays: dateValidation.minimumRentalDays,
    actualRentalDays,
    minimumRentalCharge: normalizedMinimumRentalCharge,
    minimumChargeAdjustment,
    minimumChargeApplied,
    dailyRates,
    vehicleDaysTotal,
    vehicleRentalTotal,
    extraHours,
    gracePeriodHours,
    freeGraceHours,
    billableExtraHours,
    hourlyRate,
    hourlyTotal,
    hourlyDailyMaximumApplied,
    hotelPickupFee,
    under25FeePerDay,
    under25FeeTotal,
    addonTotal,
    creditCardFee,
    lineItems,
    subtotal,
    estimatedTax,
    total
  };
}
__name(calculateRentalQuote, "calculateRentalQuote");

// server/bookingService.mjs
var allowedStatuses = /* @__PURE__ */ new Set(["pending", "confirmed", "active", "completed", "cancelled", "rejected"]);
function normalizeId(id) {
  return String(id || "").trim();
}
__name(normalizeId, "normalizeId");
function required(value) {
  return value !== void 0 && value !== null && String(value).trim() !== "";
}
__name(required, "required");
var isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;
var autoCompletableStatuses = /* @__PURE__ */ new Set(["confirmed", "active"]);
var airportPickupLocation = "Aruba Airport (AUA) (Shuttle)";
var resendScheduleWindowMs = 30 * 24 * 60 * 60 * 1e3;
var arubaDateFormatter2 = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Aruba",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});
function arubaToday(date) {
  return arubaDateFormatter2.format(date);
}
__name(arubaToday, "arubaToday");
function applyBookingPatch(bookingService, id, payload = {}) {
  switch (payload?.action) {
    case "internal_note":
      return bookingService.updateBookingInternalNote(id, payload);
    case "booking_details":
      return bookingService.updateBookingDetails(id, payload);
    case "rc_state":
      return bookingService.updateBookingRcState(id, payload);
    case "pickup_instructions_schedule":
      return bookingService.schedulePickupInstructions(id, payload);
    case "pickup_instructions_cancel":
      return bookingService.cancelPickupInstructions(id, payload);
    default:
      return bookingService.updateBookingStatus(id, payload);
  }
}
__name(applyBookingPatch, "applyBookingPatch");
async function trackLifecycle(analytics, method, booking, context) {
  if (!analytics?.[method]) return;
  try {
    await analytics[method](booking, context);
  } catch (error) {
    console.warn(`Booking analytics failed: ${error.message}`);
  }
}
__name(trackLifecycle, "trackLifecycle");
function cleanTrackingValue(value, max = 200) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
}
__name(cleanTrackingValue, "cleanTrackingValue");
function normalizeMetaTracking(value) {
  if (!value || typeof value !== "object" || value.consent !== true) return null;
  const eventId = cleanTrackingValue(value.eventId, 120);
  if (!eventId || !/^[A-Za-z0-9._:-]+$/.test(eventId)) return null;
  let eventSourceUrl = "https://carsnextgen.com/booking";
  try {
    const parsed = new URL(value.eventSourceUrl);
    if (parsed.protocol === "https:" && ["carsnextgen.com", "www.carsnextgen.com"].includes(parsed.hostname)) {
      eventSourceUrl = `${parsed.origin}${parsed.pathname}`.slice(0, 500);
    }
  } catch {
  }
  const fbp = cleanTrackingValue(value.fbp);
  const fbc = cleanTrackingValue(value.fbc);
  return {
    consent: true,
    eventId,
    eventSourceUrl,
    ...fbp.startsWith("fb.") ? { fbp } : {},
    ...fbc.startsWith("fb.") ? { fbc } : {},
    clientIp: cleanTrackingValue(value.clientIp, 80),
    clientUserAgent: cleanTrackingValue(value.clientUserAgent, 500)
  };
}
__name(normalizeMetaTracking, "normalizeMetaTracking");
function createBookingService({ store, emailer, analytics, settings = {}, getSiteData, now = /* @__PURE__ */ __name(() => /* @__PURE__ */ new Date(), "now"), uuid = /* @__PURE__ */ __name(() => crypto.randomUUID(), "uuid") }) {
  async function currentContactSettings() {
    if (!getSiteData) return settings;
    try {
      const siteData = await getSiteData();
      const phone = siteData?.settings?.phone || settings.phone;
      return {
        ...settings,
        ...siteData?.settings || {},
        phone,
        whatsapp: phone
      };
    } catch {
      return settings;
    }
  }
  __name(currentContactSettings, "currentContactSettings");
  async function createBookingRequest(payload) {
    const input = payload?.booking || payload;
    const metaTracking = normalizeMetaTracking(payload?.tracking);
    if (!input || typeof input !== "object") throw Object.assign(new Error("Booking payload is required."), { statusCode: 400 });
    const missing = ["carId", "pickupDate", "pickupTime", "returnDate", "customerName", "customerEmail", "passengerCount", "luggageCount", "paymentMethod", "preferredLanguage"].filter((key) => !required(input[key]));
    if (missing.length > 0) throw Object.assign(new Error(`Missing required booking fields: ${missing.join(", ")}`), { statusCode: 400 });
    const dateValidation = validateRentalDates(input.pickupDate, input.returnDate);
    if (!dateValidation.valid) throw Object.assign(new Error("Rental duration must be at least 1 day."), { statusCode: 400 });
    if (!hasMinimumPickupLeadTime(input.pickupDate, input.pickupTime, now())) {
      throw Object.assign(new Error("Pickup time must be at or after the current time rounded up to the next half-hour."), { statusCode: 400 });
    }
    if (!Number.isInteger(Number(input.passengerCount)) || Number(input.passengerCount) < 1) {
      throw Object.assign(new Error("Passenger count must be at least 1."), { statusCode: 400 });
    }
    if (!Number.isInteger(Number(input.luggageCount)) || Number(input.luggageCount) < 0) {
      throw Object.assign(new Error("Luggage count must be 0 or more."), { statusCode: 400 });
    }
    if (!["Cash", "Credit"].includes(input.paymentMethod)) {
      throw Object.assign(new Error("Payment method must be Cash or Credit."), { statusCode: 400 });
    }
    if (!["English", "Spanish", "Dutch"].includes(input.preferredLanguage)) {
      throw Object.assign(new Error("Preferred language must be English, Spanish, or Dutch."), { statusCode: 400 });
    }
    if (String(input.notes || "").length > 1e3) {
      throw Object.assign(new Error("Additional information must be 1000 characters or fewer."), { statusCode: 400 });
    }
    if (/hotel\/airbnb/i.test(String(input.pickupLocation || ""))) {
      const missingAccommodationFields = [
        ["pickupAccommodationName", input.pickupAccommodationName],
        ["pickupAccommodationAddress", input.pickupAccommodationAddress]
      ].filter(([, value]) => !required(value)).map(([key]) => key);
      if (missingAccommodationFields.length > 0) {
        throw Object.assign(new Error(`Missing required booking fields: ${missingAccommodationFields.join(", ")}`), { statusCode: 400 });
      }
    }
    emailer.assertReady?.();
    const id = normalizeId(input.id) || uuid().replaceAll("-", "").slice(0, 12);
    const createdAt = input.createdAt || now().toISOString();
    let authoritativePricing = {};
    if (getSiteData) {
      const siteData = await getSiteData();
      const car = siteData?.cars?.find((item) => item.id === input.carId);
      if (!car || car.status !== "active") throw Object.assign(new Error("Selected vehicle is not available."), { statusCode: 400 });
      if (car.soldOut) throw Object.assign(new Error("Selected vehicle is sold out. Please contact us to reserve."), { statusCode: 409 });
      const afterHoursQuantity = afterHoursSelectionCount(input);
      const submittedAddonIds = Array.isArray(input.addons) ? input.addons : [];
      const authoritativeAddonIds = [
        ...afterHoursQuantity > 0 ? ["after-hours"] : [],
        ...submittedAddonIds.filter((addonId) => addonId !== "after-hours")
      ].filter((addonId, index, items) => items.indexOf(addonId) === index);
      const addonDetails = authoritativeAddonIds.map((addonId) => {
        const addon = siteData?.addons?.find((item) => item.id === addonId);
        if (!addon) return null;
        const quantity = addon.id === "after-hours" ? afterHoursQuantity : Math.max(1, Number(input.addonQuantities?.[addonId]) || 1);
        const unitPrice = Number(addon.pricePerDay || 0);
        const total = addon.id === "after-hours" ? unitPrice * quantity : unitPrice * dateValidation.rentalDays * quantity;
        return {
          id: addon.id,
          name: addon.name,
          label: addon.id === "after-hours" ? `${addon.name} (${quantity} \xD7 $${unitPrice})` : `${addon.name}${quantity > 1 ? ` x${quantity}` : ""} (${dateValidation.rentalDays} day${dateValidation.rentalDays === 1 ? "" : "s"})`,
          quantity,
          pricePerDay: unitPrice,
          total
        };
      }).filter(Boolean);
      const quote = calculateRentalQuote({
        car,
        pickupDate: input.pickupDate,
        pickupTime: input.pickupTime,
        returnDate: input.returnDate,
        returnTime: input.returnTime,
        returnLocation: input.returnLocation,
        driverAge: input.driverAge,
        paymentMethod: input.paymentMethod,
        addonDetails,
        chargeTaxForCashPayments: siteData?.settings?.chargeTaxForCashPayments !== false,
        minimumRentalCharge: siteData?.settings?.minimumRentalCharge ?? 185
      });
      authoritativePricing = {
        vehiclePricePerDay: Number(car.pricePerDay),
        days: quote.actualRentalDays,
        actualRentalDays: quote.actualRentalDays,
        vehicleDaysTotal: quote.vehicleDaysTotal,
        minimumRentalCharge: quote.minimumRentalCharge,
        minimumChargeAdjustment: quote.minimumChargeAdjustment,
        minimumChargeApplied: quote.minimumChargeApplied,
        dailyRates: quote.dailyRates,
        carTotal: quote.vehicleRentalTotal,
        hourlyRate: quote.hourlyRate,
        gracePeriodHours: quote.gracePeriodHours,
        freeGraceHours: quote.freeGraceHours,
        billableExtraHours: quote.billableExtraHours,
        hourlyTotal: quote.hourlyTotal,
        hourlyDailyMaximumApplied: quote.hourlyDailyMaximumApplied,
        hotelPickupFee: quote.hotelPickupFee,
        under25FeePerDay: quote.under25FeePerDay,
        under25FeeTotal: quote.under25FeeTotal,
        addons: authoritativeAddonIds,
        addonQuantities: Object.fromEntries(addonDetails.map((addon) => [addon.id, addon.quantity])),
        addonDetails,
        addonTotalPrice: quote.addonTotal,
        creditCardFee: quote.creditCardFee,
        pricingLineItems: quote.lineItems,
        subtotalPrice: quote.subtotal,
        estimatedTax: quote.estimatedTax,
        totalPrice: quote.total
      };
    }
    const booking = {
      ...input,
      ...authoritativePricing,
      notes: String(input.notes || "").trim() || void 0,
      id,
      status: "pending",
      createdAt,
      updatedAt: createdAt,
      source: input.source || "website",
      ...metaTracking ? {
        metaMarketingConsent: true,
        metaLeadEventId: metaTracking.eventId
      } : {},
      events: [
        ...Array.isArray(input.events) ? input.events : [],
        { type: "request_received", at: createdAt }
      ]
    };
    await store.create(booking);
    const contactSettings = await currentContactSettings();
    const customerEmail = renderBookingReceivedCustomerEmail(booking, contactSettings);
    const teamEmail = renderBookingReceivedTeamEmail(booking, contactSettings);
    const emailResults = await emailer.sendBookingReceived({ booking, customerEmail, teamEmail, settings: contactSettings });
    const emailState = {
      receivedCustomer: emailResults?.customer || null,
      receivedTeam: emailResults?.team || null
    };
    const saved = await store.update(id, {
      emailState,
      events: [...booking.events, { type: "request_received_emails_queued", at: now().toISOString() }]
    });
    await trackLifecycle(analytics, "trackBookingRequestCreated", saved, metaTracking);
    return saved;
  }
  __name(createBookingRequest, "createBookingRequest");
  async function autoCompleteFinishedBookings(bookings) {
    const today = arubaToday(now());
    const due = bookings.filter((booking) => autoCompletableStatuses.has(booking?.status) && isoDatePattern.test(String(booking?.returnDate || "")) && booking.returnDate < today);
    if (!due.length) return bookings;
    const completed = /* @__PURE__ */ new Map();
    for (const booking of due) {
      const at = now().toISOString();
      const updated = await store.update(booking.id, {
        status: "completed",
        completedAt: at,
        completedBy: "system",
        updatedAt: at,
        events: [
          ...Array.isArray(booking.events) ? booking.events : [],
          { type: "status_completed", at, by: "system" }
        ]
      });
      if (!updated) continue;
      completed.set(booking.id, updated);
      await trackLifecycle(analytics, "trackBookingCompleted", updated);
    }
    return bookings.map((booking) => completed.get(booking.id) || booking);
  }
  __name(autoCompleteFinishedBookings, "autoCompleteFinishedBookings");
  async function listBookings() {
    return autoCompleteFinishedBookings(await store.list());
  }
  __name(listBookings, "listBookings");
  async function updateBookingRcState(id, payload = {}) {
    const current = await store.get(id);
    if (!current) throw Object.assign(new Error("Booking not found."), { statusCode: 404 });
    const addedToRc = payload.addedToRc !== false;
    const at = now().toISOString();
    const actor = payload.actor || "admin";
    return store.update(id, {
      addedToRc,
      addedToRcAt: addedToRc ? at : null,
      addedToRcBy: addedToRc ? actor : null,
      updatedAt: at,
      events: [
        ...Array.isArray(current.events) ? current.events : [],
        { type: addedToRc ? "added_to_rc" : "removed_from_rc", at, by: actor }
      ]
    });
  }
  __name(updateBookingRcState, "updateBookingRcState");
  async function updateBookingStatus(id, payload = {}) {
    const nextStatus = payload.status;
    if (!allowedStatuses.has(nextStatus)) throw Object.assign(new Error("Invalid booking status."), { statusCode: 400 });
    const current = await store.get(id);
    if (!current) throw Object.assign(new Error("Booking not found."), { statusCode: 404 });
    if (nextStatus === "rejected" && !required(payload.rejectionReason)) {
      throw Object.assign(new Error("A rejection reason is required."), { statusCode: 400 });
    }
    if (nextStatus === "confirmed" || nextStatus === "rejected") emailer.assertReady?.();
    const at = now().toISOString();
    const patch = {
      status: nextStatus,
      updatedAt: at,
      events: [
        ...Array.isArray(current.events) ? current.events : [],
        { type: `status_${nextStatus}`, at, by: payload.actor || "admin" }
      ]
    };
    if (nextStatus === "confirmed") {
      patch.acceptedAt = at;
      patch.acceptedBy = payload.actor || "admin";
      if (payload.internalNote) patch.acceptanceNote = payload.internalNote;
    }
    if (nextStatus === "rejected") {
      patch.rejectedAt = at;
      patch.rejectedBy = payload.actor || "admin";
      patch.rejectionCategory = payload.rejectionCategory || "Other";
      patch.rejectionReason = payload.rejectionReason;
      if (payload.internalNote) patch.internalNote = payload.internalNote;
    }
    if (nextStatus === "cancelled") {
      patch.cancelledReason = payload.cancelledReason || payload.rejectionReason || "";
    }
    if (nextStatus === "completed") {
      patch.completedAt = at;
      patch.completedBy = payload.actor || "admin";
    }
    const pickupInstructionsState = current.emailState?.pickupInstructions;
    if (nextStatus === "cancelled" && ["queued", "scheduled"].includes(pickupInstructionsState?.status)) {
      if (pickupInstructionsState.status === "scheduled" && pickupInstructionsState.resendEmailId) {
        emailer.assertReady?.();
        await emailer.cancelScheduledEmail(pickupInstructionsState.resendEmailId);
      }
      patch.emailState = {
        ...current.emailState || {},
        pickupInstructions: {
          ...pickupInstructionsState,
          status: "cancelled",
          cancelledAt: at,
          cancelledBy: payload.actor || "admin"
        }
      };
      patch.events.push({ type: "pickup_instructions_cancelled", at, by: payload.actor || "admin" });
    }
    if (nextStatus === "confirmed") {
      const decisionBooking = { ...current, ...patch };
      const contactSettings = await currentContactSettings();
      const confirmationEmail = renderBookingConfirmedEmail(decisionBooking, contactSettings);
      const result = await emailer.sendBookingConfirmed({ booking: decisionBooking, confirmationEmail, settings: contactSettings });
      const updated2 = await store.update(id, {
        ...patch,
        emailState: { ...current.emailState || {}, confirmation: result || null },
        confirmationEmailSentAt: now().toISOString()
      });
      await trackLifecycle(analytics, "trackBookingRequestAccepted", updated2);
      return updated2;
    }
    if (nextStatus === "rejected") {
      const decisionBooking = { ...current, ...patch };
      const contactSettings = await currentContactSettings();
      const rejectionEmail = renderBookingRejectedEmail(decisionBooking, contactSettings);
      const result = await emailer.sendBookingRejected({ booking: decisionBooking, rejectionEmail, settings: contactSettings });
      const updated2 = await store.update(id, {
        ...patch,
        emailState: { ...current.emailState || {}, rejection: result || null },
        rejectionEmailSentAt: now().toISOString()
      });
      await trackLifecycle(analytics, "trackBookingRequestRejected", updated2);
      return updated2;
    }
    const updated = await store.update(id, patch);
    if (nextStatus === "active") await trackLifecycle(analytics, "trackBookingPickedUp", updated);
    if (nextStatus === "completed") await trackLifecycle(analytics, "trackBookingCompleted", updated);
    if (nextStatus === "cancelled") await trackLifecycle(analytics, "trackBookingCancelled", updated);
    return updated;
  }
  __name(updateBookingStatus, "updateBookingStatus");
  async function updateBookingInternalNote(id, payload = {}) {
    const current = await store.get(id);
    if (!current) throw Object.assign(new Error("Booking not found."), { statusCode: 404 });
    const at = now().toISOString();
    const note = String(payload.internalNote || "").trim();
    const patch = {
      internalNote: note,
      updatedAt: at,
      events: [
        ...Array.isArray(current.events) ? current.events : [],
        { type: "internal_note_updated", at, by: payload.actor || "admin" }
      ]
    };
    return store.update(id, patch);
  }
  __name(updateBookingInternalNote, "updateBookingInternalNote");
  async function updateBookingDetails(id, payload = {}) {
    const current = await store.get(id);
    if (!current) throw Object.assign(new Error("Booking not found."), { statusCode: 404 });
    const preferredLanguage = payload.preferredLanguage;
    if (!["English", "Spanish", "Dutch"].includes(preferredLanguage)) {
      throw Object.assign(new Error("Preferred language must be English, Spanish, or Dutch."), { statusCode: 400 });
    }
    const at = now().toISOString();
    const patch = {
      preferredLanguage,
      updatedAt: at,
      events: [
        ...Array.isArray(current.events) ? current.events : [],
        { type: "booking_details_updated", at, by: payload.actor || "admin" }
      ]
    };
    const pickupInstructionsState = current.emailState?.pickupInstructions;
    if (pickupInstructionsState?.status === "scheduled" && pickupInstructionsState.resendEmailId) {
      emailer.assertReady?.();
      await emailer.cancelScheduledEmail(pickupInstructionsState.resendEmailId);
      const revision = Number(pickupInstructionsState.revision || 0) + 1;
      const updatedBooking = { ...current, preferredLanguage };
      const scheduledAt = new Date(pickupInstructionsState.scheduledFor).getTime() > now().getTime() ? pickupInstructionsState.scheduledFor : void 0;
      const contactSettings = await currentContactSettings();
      const result = await emailer.schedulePickupInstructions({
        booking: updatedBooking,
        pickupEmail: renderPickupInstructionsEmail(updatedBooking, contactSettings),
        scheduledAt,
        revision
      });
      patch.emailState = {
        ...current.emailState || {},
        pickupInstructions: {
          ...pickupInstructionsState,
          status: scheduledAt ? "scheduled" : "sent",
          revision,
          ...result?.id ? { resendEmailId: result.id } : {},
          ...!scheduledAt ? { sentAt: at } : {}
        }
      };
      patch.events.push({ type: `pickup_instructions_${scheduledAt ? "scheduled" : "sent"}`, at, by: payload.actor || "admin" });
    }
    return store.update(id, patch);
  }
  __name(updateBookingDetails, "updateBookingDetails");
  async function schedulePickupInstructions(id, payload = {}) {
    const current = await store.get(id);
    if (!current) throw Object.assign(new Error("Booking not found."), { statusCode: 404 });
    if (current.status !== "confirmed") {
      throw Object.assign(new Error("Pickup instructions can only be scheduled for a confirmed reservation."), { statusCode: 400 });
    }
    if (current.pickupLocation !== airportPickupLocation) {
      throw Object.assign(new Error("Pickup instructions can only be scheduled for an Aruba Airport pickup."), { statusCode: 400 });
    }
    emailer.assertReady?.();
    const previousPickupInstructions = current.emailState?.pickupInstructions;
    if (previousPickupInstructions?.status === "scheduled" && previousPickupInstructions.resendEmailId) {
      await emailer.cancelScheduledEmail(previousPickupInstructions.resendEmailId);
    }
    const scheduledFor = pickupInstructionsSendAt(current.pickupDate);
    if (!scheduledFor) throw Object.assign(new Error("A valid pickup date is required."), { statusCode: 400 });
    const requestedAt = now().toISOString();
    const revision = Number(previousPickupInstructions?.revision || 0) + 1;
    const millisecondsUntilSend = new Date(scheduledFor).getTime() - now().getTime();
    let result = null;
    let status = "queued";
    if (millisecondsUntilSend <= resendScheduleWindowMs) {
      const pickupEmail = renderPickupInstructionsEmail(current, await currentContactSettings());
      const scheduledAt = millisecondsUntilSend > 0 ? scheduledFor : void 0;
      result = await emailer.schedulePickupInstructions({
        booking: current,
        pickupEmail,
        scheduledAt,
        revision
      });
      status = scheduledAt ? "scheduled" : "sent";
    }
    const pickupInstructions = {
      status,
      scheduledFor,
      requestedAt,
      requestedBy: payload.actor || "admin",
      revision,
      ...result?.id ? { resendEmailId: result.id } : {},
      ...status === "sent" ? { sentAt: requestedAt } : {}
    };
    return store.update(id, {
      emailState: { ...current.emailState || {}, pickupInstructions },
      updatedAt: requestedAt,
      events: [
        ...Array.isArray(current.events) ? current.events : [],
        { type: `pickup_instructions_${status}`, at: requestedAt, by: payload.actor || "admin" }
      ]
    });
  }
  __name(schedulePickupInstructions, "schedulePickupInstructions");
  async function processPickupInstructionsQueue() {
    const currentTime = now();
    const bookings = await store.list();
    const queued = bookings.filter((booking) => {
      const state = booking.emailState?.pickupInstructions;
      if (booking.status !== "confirmed" || booking.pickupLocation !== airportPickupLocation || state?.status !== "queued") return false;
      const scheduledFor = pickupInstructionsSendAt(booking.pickupDate);
      if (!scheduledFor) return false;
      return new Date(scheduledFor).getTime() - currentTime.getTime() <= resendScheduleWindowMs;
    });
    if (queued.length) emailer.assertReady?.();
    const contactSettings = queued.length ? await currentContactSettings() : settings;
    const processed = [];
    for (const booking of queued) {
      const state = booking.emailState.pickupInstructions;
      const scheduledFor = pickupInstructionsSendAt(booking.pickupDate);
      const scheduledAt = new Date(scheduledFor).getTime() > currentTime.getTime() ? scheduledFor : void 0;
      const at = currentTime.toISOString();
      try {
        const pickupEmail = renderPickupInstructionsEmail(booking, contactSettings);
        const result = await emailer.schedulePickupInstructions({
          booking,
          pickupEmail,
          scheduledAt,
          revision: state.revision || 1
        });
        const status = scheduledAt ? "scheduled" : "sent";
        const pickupInstructions = {
          ...state,
          status,
          scheduledFor,
          ...result?.id ? { resendEmailId: result.id } : {},
          ...status === "sent" ? { sentAt: at } : {}
        };
        const updated = await store.update(booking.id, {
          emailState: { ...booking.emailState || {}, pickupInstructions },
          updatedAt: at,
          events: [
            ...Array.isArray(booking.events) ? booking.events : [],
            { type: `pickup_instructions_${status}`, at, by: "system" }
          ]
        });
        if (updated) processed.push(updated);
      } catch (error) {
        const message = String(error?.message || "Unable to schedule pickup instructions email.").slice(0, 240);
        await store.update(booking.id, {
          emailState: {
            ...booking.emailState || {},
            pickupInstructions: { ...state, status: "queued", scheduledFor, lastAttemptAt: at, lastError: message }
          },
          updatedAt: at,
          events: [
            ...Array.isArray(booking.events) ? booking.events : [],
            { type: "pickup_instructions_retry_failed", at, by: "system" }
          ]
        });
      }
    }
    return processed;
  }
  __name(processPickupInstructionsQueue, "processPickupInstructionsQueue");
  async function cancelPickupInstructions(id, payload = {}) {
    const current = await store.get(id);
    if (!current) throw Object.assign(new Error("Booking not found."), { statusCode: 404 });
    const state = current.emailState?.pickupInstructions;
    if (!["queued", "scheduled"].includes(state?.status)) {
      throw Object.assign(new Error("There is no unsent pickup instructions email to cancel."), { statusCode: 400 });
    }
    if (state.status === "scheduled" && state.resendEmailId) {
      emailer.assertReady?.();
      await emailer.cancelScheduledEmail(state.resendEmailId);
    }
    const at = now().toISOString();
    const pickupInstructions = {
      ...state,
      status: "cancelled",
      cancelledAt: at,
      cancelledBy: payload.actor || "admin"
    };
    return store.update(id, {
      emailState: { ...current.emailState || {}, pickupInstructions },
      updatedAt: at,
      events: [
        ...Array.isArray(current.events) ? current.events : [],
        { type: "pickup_instructions_cancelled", at, by: payload.actor || "admin" }
      ]
    });
  }
  __name(cancelPickupInstructions, "cancelPickupInstructions");
  async function deleteBooking(id) {
    const current = await store.get(id);
    if (!current) throw Object.assign(new Error("Booking not found."), { statusCode: 404 });
    const pickupInstructionsState = current.emailState?.pickupInstructions;
    if (pickupInstructionsState?.status === "scheduled" && pickupInstructionsState.resendEmailId) {
      emailer.assertReady?.();
      await emailer.cancelScheduledEmail(pickupInstructionsState.resendEmailId);
    }
    const deleted = await store.delete(id);
    if (!deleted) throw Object.assign(new Error("Booking not found."), { statusCode: 404 });
    return deleted;
  }
  __name(deleteBooking, "deleteBooking");
  return { createBookingRequest, listBookings, updateBookingStatus, updateBookingInternalNote, updateBookingDetails, updateBookingRcState, schedulePickupInstructions, cancelPickupInstructions, processPickupInstructionsQueue, deleteBooking };
}
__name(createBookingService, "createBookingService");

// server/bookingRows.mjs
function clone(value) {
  return structuredClone(value);
}
__name(clone, "clone");
function parseRawPayload(value) {
  if (!value) return {};
  if (typeof value === "object") return value;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}
__name(parseRawPayload, "parseRawPayload");
function bookingToRow(booking) {
  return {
    id: booking.id,
    reservation_number: booking.id,
    car_id: booking.carId,
    pickup_date: booking.pickupDate,
    pickup_time: booking.pickupTime || null,
    return_date: booking.returnDate,
    return_time: booking.returnTime || null,
    pickup_location: booking.pickupLocation,
    return_location: booking.returnLocation || null,
    customer_first_name: booking.customerFirstName || null,
    customer_last_name: booking.customerLastName || null,
    customer_name: booking.customerName,
    customer_email: booking.customerEmail,
    customer_whatsapp: booking.customerWhatsapp || null,
    customer_phone: booking.customerPhone || null,
    driver_age: booking.driverAge ? Number(booking.driverAge) : null,
    subtotal_price: booking.subtotalPrice ?? null,
    estimated_tax: booking.estimatedTax ?? null,
    total_price: booking.totalPrice ?? null,
    status: booking.status,
    rejection_reason: booking.rejectionReason || null,
    rejection_category: booking.rejectionCategory || null,
    email_state: booking.emailState || null,
    raw_payload: clone(booking),
    created_at: booking.createdAt,
    updated_at: booking.updatedAt || booking.createdAt
  };
}
__name(bookingToRow, "bookingToRow");
function rowToBooking(row) {
  const raw = parseRawPayload(row.raw_payload);
  const emailState = parseRawPayload(row.email_state);
  return {
    ...raw,
    id: row.id,
    status: row.status || raw.status,
    carId: row.car_id || raw.carId,
    pickupDate: row.pickup_date || raw.pickupDate,
    pickupTime: row.pickup_time || raw.pickupTime,
    returnDate: row.return_date || raw.returnDate,
    returnTime: row.return_time || raw.returnTime,
    pickupLocation: row.pickup_location || raw.pickupLocation,
    returnLocation: row.return_location || raw.returnLocation,
    customerFirstName: row.customer_first_name || raw.customerFirstName,
    customerLastName: row.customer_last_name || raw.customerLastName,
    customerName: row.customer_name || raw.customerName,
    customerEmail: row.customer_email || raw.customerEmail,
    customerWhatsapp: row.customer_whatsapp || raw.customerWhatsapp,
    customerPhone: row.customer_phone || raw.customerPhone,
    driverAge: row.driver_age ?? raw.driverAge,
    subtotalPrice: row.subtotal_price ?? raw.subtotalPrice,
    estimatedTax: row.estimated_tax ?? raw.estimatedTax,
    totalPrice: row.total_price ?? raw.totalPrice,
    rejectionReason: row.rejection_reason || raw.rejectionReason,
    rejectionCategory: row.rejection_category || raw.rejectionCategory,
    emailState: Object.keys(emailState).length > 0 ? emailState : raw.emailState,
    createdAt: row.created_at || raw.createdAt,
    updatedAt: row.updated_at || raw.updatedAt
  };
}
__name(rowToBooking, "rowToBooking");

// server/d1BookingStore.mjs
function clone2(value) {
  return structuredClone(value);
}
__name(clone2, "clone");
function serializeRow(row) {
  return {
    ...row,
    raw_payload: JSON.stringify(row.raw_payload || {})
  };
}
__name(serializeRow, "serializeRow");
function bindRow(row) {
  return [
    row.id,
    row.reservation_number,
    row.car_id,
    row.pickup_date,
    row.pickup_time,
    row.return_date,
    row.return_time,
    row.pickup_location,
    row.return_location,
    row.customer_first_name,
    row.customer_last_name,
    row.customer_name,
    row.customer_email,
    row.customer_whatsapp,
    row.customer_phone,
    row.driver_age,
    row.subtotal_price,
    row.estimated_tax,
    row.total_price,
    row.status,
    row.rejection_reason,
    row.rejection_category,
    JSON.stringify(row.email_state || {}),
    row.raw_payload,
    row.created_at,
    row.updated_at
  ];
}
__name(bindRow, "bindRow");
var insertSql = `
  INSERT INTO bookings (
    id, reservation_number, car_id, pickup_date, pickup_time, return_date, return_time,
    pickup_location, return_location, customer_first_name, customer_last_name, customer_name,
    customer_email, customer_whatsapp, customer_phone, driver_age, subtotal_price, estimated_tax,
    total_price, status, rejection_reason, rejection_category, email_state, raw_payload, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;
var updateSql = `
  UPDATE bookings SET
    reservation_number = ?, car_id = ?, pickup_date = ?, pickup_time = ?, return_date = ?,
    return_time = ?, pickup_location = ?, return_location = ?, customer_first_name = ?,
    customer_last_name = ?, customer_name = ?, customer_email = ?, customer_whatsapp = ?,
    customer_phone = ?, driver_age = ?, subtotal_price = ?, estimated_tax = ?, total_price = ?,
    status = ?, rejection_reason = ?, rejection_category = ?, email_state = ?, raw_payload = ?, updated_at = ?
  WHERE id = ?
`;
function createD1BookingStore(db) {
  if (!db) {
    throw Object.assign(new Error("D1 binding DB is not configured."), { statusCode: 503 });
  }
  return {
    async list() {
      const { results = [] } = await db.prepare("SELECT * FROM bookings ORDER BY created_at DESC").all();
      return results.map(rowToBooking);
    },
    async get(id) {
      const row = await db.prepare("SELECT * FROM bookings WHERE id = ? LIMIT 1").bind(id).first();
      return row ? rowToBooking(row) : null;
    },
    async create(booking) {
      const row = serializeRow(bookingToRow(booking));
      try {
        await db.prepare(insertSql).bind(...bindRow(row)).run();
      } catch (error) {
        if (String(error?.message || "").includes("UNIQUE")) {
          throw Object.assign(new Error("A booking with this id already exists."), { statusCode: 409 });
        }
        throw error;
      }
      return rowToBooking(row);
    },
    async update(id, patch) {
      const current = await this.get(id);
      if (!current) return null;
      const next = { ...current, ...clone2(patch) };
      const row = serializeRow(bookingToRow(next));
      await db.prepare(updateSql).bind(
        row.reservation_number,
        row.car_id,
        row.pickup_date,
        row.pickup_time,
        row.return_date,
        row.return_time,
        row.pickup_location,
        row.return_location,
        row.customer_first_name,
        row.customer_last_name,
        row.customer_name,
        row.customer_email,
        row.customer_whatsapp,
        row.customer_phone,
        row.driver_age,
        row.subtotal_price,
        row.estimated_tax,
        row.total_price,
        row.status,
        row.rejection_reason,
        row.rejection_category,
        JSON.stringify(row.email_state || {}),
        row.raw_payload,
        row.updated_at,
        id
      ).run();
      return rowToBooking(row);
    },
    async delete(id) {
      const current = await this.get(id);
      if (!current) return null;
      await db.prepare("DELETE FROM bookings WHERE id = ?").bind(id).run();
      return current;
    }
  };
}
__name(createD1BookingStore, "createD1BookingStore");

// server/emailer.mjs
var emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
var transientStatusCodes = /* @__PURE__ */ new Set([408, 409, 425, 429, 500, 502, 503, 504]);
function compact2(value) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}
__name(compact2, "compact");
function escapeHtml2(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}
__name(escapeHtml2, "escapeHtml");
function extractEmail(value) {
  const text2 = compact2(value);
  const match = text2.match(/<([^<>]+)>$/);
  return match ? match[1].trim() : text2;
}
__name(extractEmail, "extractEmail");
function isValidEmail(value) {
  return emailPattern.test(extractEmail(value));
}
__name(isValidEmail, "isValidEmail");
function recipients(value, { allowDisplayName = false } = {}) {
  const items = Array.isArray(value) ? value : String(value || "").split(",").map((item) => item.trim()).filter(Boolean);
  const seen = /* @__PURE__ */ new Set();
  return items.flatMap((item) => {
    const address = allowDisplayName ? extractEmail(item) : item;
    const key = address.toLowerCase();
    if (!isValidEmail(address) || seen.has(key)) return [];
    seen.add(key);
    return [item];
  });
}
__name(recipients, "recipients");
function invalidRecipients(value, { allowDisplayName = false } = {}) {
  const items = Array.isArray(value) ? value : String(value || "").split(",").map((item) => item.trim()).filter(Boolean);
  return items.filter((item) => !isValidEmail(allowDisplayName ? extractEmail(item) : item));
}
__name(invalidRecipients, "invalidRecipients");
function envSettings(env = process.env) {
  return {
    companyName: env.COMPANY_NAME || "Next Gen Car Rental Aruba",
    email: env.COMPANY_EMAIL || "office@carsnextgen.com",
    phone: env.COMPANY_PHONE || "+297 561 4064",
    whatsapp: env.COMPANY_WHATSAPP || env.COMPANY_PHONE || "+297 561 4064",
    address: env.COMPANY_ADDRESS || "Hooiberg 26C, Santa Cruz, Aruba"
  };
}
__name(envSettings, "envSettings");
function createSettingsFromEnv(env = process.env) {
  return envSettings(env);
}
__name(createSettingsFromEnv, "createSettingsFromEnv");
function createEmailer(env = process.env) {
  const environment = String(env.ENVIRONMENT || env.NODE_ENV || env.CF_ENV || "").toLowerCase();
  const production = environment === "production" || environment === "prod";
  const explicitDryRun = env.RESEND_DRY_RUN === "true" || env.EMAIL_DELIVERY_MODE === "log";
  const dryRun = !production && (explicitDryRun || !env.RESEND_API_KEY);
  const defaultSenderEmail = "reservations@carsnextgen.com";
  const defaultTeamEmail = "reservations@carsnextgen.com";
  const defaultContactEmail = "reservations@carsnextgen.com";
  const from = env.RESEND_FROM || `Next Gen Car Rental Aruba <${defaultSenderEmail}>`;
  const replyTo = env.RESEND_REPLY_TO || defaultSenderEmail;
  const teamTo = recipients(env.BOOKING_TEAM_EMAIL || defaultTeamEmail);
  const contactTo = recipients(env.CONTACT_TEAM_EMAIL || defaultContactEmail);
  const emailOverrideAllowed = !production || env.ALLOW_EMAIL_TO_OVERRIDE === "true" || env.EMAIL_DELIVERY_MODE === "override";
  const hasOverrideTo = emailOverrideAllowed && compact2(env.EMAIL_TO_OVERRIDE) !== "";
  const overrideTo = recipients(env.EMAIL_TO_OVERRIDE);
  const timeoutMs = Number(env.EMAIL_TIMEOUT_MS || 8e3);
  function configurationError(message) {
    return Object.assign(new Error(message), { statusCode: 503, configurationError: true });
  }
  __name(configurationError, "configurationError");
  function assertReady() {
    if (dryRun) return;
    if (explicitDryRun && production) throw configurationError("Email dry-run is disabled in production.");
    if (!env.RESEND_API_KEY) throw configurationError("RESEND_API_KEY is not configured.");
    if (!isValidEmail(from)) throw configurationError("RESEND_FROM must use a verified email address.");
    if (!isValidEmail(replyTo)) throw configurationError("RESEND_REPLY_TO must be a valid email address.");
    if (teamTo.length === 0) throw configurationError("BOOKING_TEAM_EMAIL must include at least one valid recipient.");
    if (contactTo.length === 0) throw configurationError("CONTACT_TEAM_EMAIL must include at least one valid recipient.");
  }
  __name(assertReady, "assertReady");
  async function wait(ms) {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }
  __name(wait, "wait");
  async function fetchWithTimeout(url, options) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 8e3);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      clearTimeout(timeout);
    }
  }
  __name(fetchWithTimeout, "fetchWithTimeout");
  async function sendEmail({ to, subject, html, text: text2, tags = [], idempotencyKey, scheduledAt }) {
    assertReady();
    const finalTo = hasOverrideTo ? overrideTo : recipients(to);
    const invalidTo = hasOverrideTo ? invalidRecipients(env.EMAIL_TO_OVERRIDE) : invalidRecipients(to);
    if (invalidTo.length > 0 || finalTo.length === 0) {
      throw Object.assign(new Error("Email recipient list is empty or invalid."), { statusCode: 400, details: { invalidRecipients: invalidTo } });
    }
    const payload = {
      from,
      to: finalTo,
      subject,
      html,
      text: text2,
      reply_to: replyTo,
      tags
    };
    if (scheduledAt) payload.scheduled_at = scheduledAt;
    if (dryRun) {
      console.log("[email dry-run]", JSON.stringify({ to: finalTo, subject }, null, 2));
      return { skipped: true, reason: env.RESEND_API_KEY ? "dry-run" : "missing RESEND_API_KEY", to: finalTo, subject };
    }
    const headers = {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    };
    if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const response = await fetchWithTimeout("https://api.resend.com/emails", {
          method: "POST",
          headers,
          body: JSON.stringify(payload)
        });
        const body = await response.json().catch(() => ({}));
        if (response.ok) return body;
        const error = Object.assign(new Error(body?.message || "Resend email failed."), { statusCode: response.status, details: body });
        if (!transientStatusCodes.has(response.status) || attempt === 2) throw error;
        lastError = error;
      } catch (error) {
        lastError = error;
        if (error?.statusCode && !transientStatusCodes.has(error.statusCode)) throw error;
        if (attempt === 2) throw Object.assign(new Error(error?.name === "AbortError" ? "Resend email timed out." : error?.message || "Resend email failed."), {
          statusCode: error?.statusCode || 502,
          details: error?.details || null
        });
      }
      await wait(300 * (attempt + 1));
    }
    throw lastError || Object.assign(new Error("Resend email failed."), { statusCode: 502 });
  }
  __name(sendEmail, "sendEmail");
  async function settle(label, task) {
    const result = await task;
    if (result.status === "fulfilled") return result.value;
    return {
      failed: true,
      message: result.reason?.message || `${label} email failed.`,
      statusCode: result.reason?.statusCode || 500,
      details: result.reason?.details || null
    };
  }
  __name(settle, "settle");
  return {
    assertReady,
    async sendBookingReceived({ booking, customerEmail, teamEmail }) {
      assertReady();
      const [customerResult, teamResult] = await Promise.allSettled([
        sendEmail({
          to: booking.customerEmail,
          subject: customerEmail.subject,
          html: customerEmail.html,
          text: customerEmail.text,
          tags: [{ name: "category", value: "booking_received_customer" }],
          idempotencyKey: `booking-received-customer/${booking.id}`
        }),
        sendEmail({
          to: teamTo,
          subject: teamEmail.subject,
          html: teamEmail.html,
          text: teamEmail.text,
          tags: [{ name: "category", value: "booking_received_team" }],
          idempotencyKey: `booking-received-team/${booking.id}`
        })
      ]);
      const customer = await settle("Customer booking received", customerResult);
      const team = await settle("Team booking received", teamResult);
      return { customer, team };
    },
    async sendBookingConfirmed({ booking, confirmationEmail }) {
      return sendEmail({
        to: booking.customerEmail,
        subject: confirmationEmail.subject,
        html: confirmationEmail.html,
        text: confirmationEmail.text,
        tags: [{ name: "category", value: "booking_confirmed" }],
        idempotencyKey: `booking-confirmed/${booking.id}`
      });
    },
    async sendBookingRejected({ booking, rejectionEmail }) {
      return sendEmail({
        to: booking.customerEmail,
        subject: rejectionEmail.subject,
        html: rejectionEmail.html,
        text: rejectionEmail.text,
        tags: [{ name: "category", value: "booking_rejected" }],
        idempotencyKey: `booking-rejected/${booking.id}`
      });
    },
    async schedulePickupInstructions({ booking, pickupEmail, scheduledAt, revision = 1 }) {
      return sendEmail({
        to: booking.customerEmail,
        subject: pickupEmail.subject,
        html: pickupEmail.html,
        text: pickupEmail.text,
        tags: [{ name: "category", value: "airport_pickup_instructions" }],
        idempotencyKey: `booking-pickup-instructions/${booking.id}/${revision}`,
        scheduledAt
      });
    },
    async cancelScheduledEmail(emailId) {
      assertReady();
      const id = compact2(emailId);
      if (!id) throw Object.assign(new Error("A scheduled email ID is required."), { statusCode: 400 });
      if (dryRun) return { skipped: true, reason: "dry-run", id };
      const response = await fetchWithTimeout(`https://api.resend.com/emails/${encodeURIComponent(id)}/cancel`, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` }
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw Object.assign(new Error(body?.message || "Unable to cancel scheduled email."), {
        statusCode: response.status,
        details: body
      });
      return body;
    },
    async sendContactMessage(message) {
      const name = compact2(`${message.firstName} ${message.lastName}`);
      const subject = `Website contact from ${name}`;
      const html = `
        <div style="max-width:640px;margin:0 auto;border:1px solid #d9dee7;border-top:6px solid #ffd21f;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#15181d;">
          <div style="padding:24px 32px 18px;border-bottom:1px solid #edf0f4;">
            <table role="presentation" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
              <tr>
                <td width="82" valign="middle" style="width:82px;padding:0 12px 0 0;">
                  <img src="https://carsnextgen.com/assets/next-gen-logo-mark.png" width="82" alt="" style="display:block;width:82px;height:auto;border:0;outline:none;text-decoration:none;">
                </td>
                <td width="190" valign="middle" style="width:190px;padding:0;">
                  <img src="https://carsnextgen.com/assets/next-gen-logo-wordmark.png" width="190" alt="Next Gen Car Rental Aruba" style="display:block;width:190px;height:auto;border:0;outline:none;text-decoration:none;">
                </td>
              </tr>
            </table>
          </div>
          <div style="padding:26px 32px 32px;">
            <h1 style="margin:0 0 20px;font-size:30px;line-height:1.15;">New website contact</h1>
            <p><strong>Name:</strong> ${escapeHtml2(name)}</p>
            <p><strong>Email:</strong> ${escapeHtml2(message.email)}</p>
            <p><strong>${escapeHtml2(message.contactMethod)}:</strong> ${escapeHtml2(message.phone)}</p>
            <p><strong>Message:</strong><br>${escapeHtml2(message.message)}</p>
          </div>
        </div>
      `;
      const text2 = `New website contact

Name: ${name}
Email: ${message.email}
${message.contactMethod}: ${message.phone}

Message:
${message.message}
`;
      return sendEmail({
        to: contactTo,
        subject,
        html,
        text: text2,
        tags: [{ name: "category", value: "website_contact" }]
      });
    }
  };
}
__name(createEmailer, "createEmailer");

// server/metaConversions.mjs
var defaultGraphApiVersion = "v25.0";
function clean(value, max = 120) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
__name(clean, "clean");
function compact3(value) {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== void 0 && item !== null && item !== ""));
}
__name(compact3, "compact");
function numberValue(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : void 0;
}
__name(numberValue, "numberValue");
function normalizeEmail(value) {
  return clean(value, 254).toLowerCase();
}
__name(normalizeEmail, "normalizeEmail");
function normalizePhone(value) {
  return String(value ?? "").replace(/\D/g, "").slice(0, 20);
}
__name(normalizePhone, "normalizePhone");
async function sha256(value) {
  if (!value) return "";
  const bytes = new TextEncoder().encode(value);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
__name(sha256, "sha256");
async function userData(booking = {}, tracking = {}) {
  const email = normalizeEmail(booking.customerEmail);
  const phone = normalizePhone(booking.customerWhatsapp || booking.customerPhone);
  return compact3({
    em: email ? [await sha256(email)] : void 0,
    ph: phone ? [await sha256(phone)] : void 0,
    client_ip_address: clean(tracking.clientIp, 80) || void 0,
    client_user_agent: clean(tracking.clientUserAgent, 500) || void 0,
    fbp: clean(tracking.fbp, 200) || void 0,
    fbc: clean(tracking.fbc, 200) || void 0
  });
}
__name(userData, "userData");
function customData(booking = {}, extra = {}) {
  const contentId = clean(booking.carId, 80);
  return compact3({
    currency: "USD",
    value: numberValue(booking.totalPrice),
    content_ids: contentId ? [contentId] : void 0,
    content_name: clean(booking.vehicleName || booking.carName, 100) || void 0,
    content_category: clean(booking.vehicleCategory, 80) || void 0,
    content_type: contentId ? "product" : void 0,
    booking_status: clean(booking.status, 40) || void 0,
    preferred_language: clean(booking.preferredLanguage, 20) || void 0,
    ...extra
  });
}
__name(customData, "customData");
function eventTime(booking = {}) {
  const timestamp = Date.parse(booking.updatedAt || booking.createdAt || "");
  return Math.floor((Number.isFinite(timestamp) ? timestamp : Date.now()) / 1e3);
}
__name(eventTime, "eventTime");
function createMetaConversions(env = {}, fetchImpl = globalThis.fetch) {
  const datasetId = clean(env.META_DATASET_ID || env.META_PIXEL_ID, 40);
  const accessToken = clean(env.META_CONVERSIONS_API_ACCESS_TOKEN, 500);
  const graphApiVersion = /^v\d+\.\d+$/.test(String(env.META_GRAPH_API_VERSION || "")) ? String(env.META_GRAPH_API_VERSION) : defaultGraphApiVersion;
  const testEventCode = clean(env.META_TEST_EVENT_CODE, 80);
  const enabled = Boolean(datasetId && accessToken && fetchImpl);
  async function send(eventName, booking, tracking = {}, { eventId, extra = {} } = {}) {
    if (!enabled) return { skipped: true, reason: "not_configured" };
    if (tracking.consent !== true) return { skipped: true, reason: "marketing_consent_required" };
    const event = compact3({
      event_name: eventName,
      event_time: eventTime(booking),
      event_id: clean(eventId, 120) || void 0,
      event_source_url: clean(tracking.eventSourceUrl, 500) || "https://carsnextgen.com/booking",
      action_source: "website",
      user_data: await userData(booking, tracking),
      custom_data: customData(booking, extra)
    });
    const body = {
      data: [event],
      ...testEventCode ? { test_event_code: testEventCode } : {}
    };
    const endpoint = `https://graph.facebook.com/${graphApiVersion}/${encodeURIComponent(datasetId)}/events?access_token=${encodeURIComponent(accessToken)}`;
    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    if (!response.ok) throw new Error(`Meta Conversions API failed with ${response.status}`);
    return { sent: true, status: response.status };
  }
  __name(send, "send");
  return {
    enabled,
    trackBookingRequestCreated: /* @__PURE__ */ __name((booking, tracking = {}) => send("Lead", booking, tracking, {
      eventId: tracking.eventId || booking.metaLeadEventId,
      extra: { lead_type: "booking_request" }
    }), "trackBookingRequestCreated"),
    trackBookingRequestAccepted: /* @__PURE__ */ __name((booking) => send("QualifiedLead", booking, {
      consent: booking.metaMarketingConsent === true,
      eventSourceUrl: "https://carsnextgen.com/booking"
    }, {
      eventId: booking.metaLeadEventId ? `${booking.metaLeadEventId}-qualified` : `booking-${clean(booking.id, 60)}-qualified`,
      extra: { lead_type: "booking_request", lead_status: "qualified" }
    }), "trackBookingRequestAccepted")
  };
}
__name(createMetaConversions, "createMetaConversions");

// server/analytics.mjs
var collectEndpoint = "https://www.google-analytics.com/mp/collect";
function clean2(value, { max = 100 } = {}) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
__name(clean2, "clean");
function numberValue2(value) {
  const next = Number(value);
  return Number.isFinite(next) ? next : void 0;
}
__name(numberValue2, "numberValue");
function rentalDays2(booking = {}) {
  const explicit = numberValue2(booking.days);
  if (explicit && explicit > 0) return explicit;
  const start = Date.parse(`${booking.pickupDate || ""}T00:00:00.000Z`);
  const end = Date.parse(`${booking.returnDate || ""}T00:00:00.000Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return void 0;
  return Math.ceil((end - start) / 864e5);
}
__name(rentalDays2, "rentalDays");
function addonCount(booking = {}) {
  if (Array.isArray(booking.addons)) return booking.addons.length;
  if (Array.isArray(booking.addonDetails)) return booking.addonDetails.length;
  return 0;
}
__name(addonCount, "addonCount");
function locationType(value) {
  const text2 = clean2(value).toLowerCase();
  if (!text2) return void 0;
  if (text2.includes("airport")) return "airport";
  if (text2.includes("hotel") || text2.includes("airbnb")) return "hotel_airbnb";
  if (text2.includes("office")) return "office";
  return "other";
}
__name(locationType, "locationType");
function bookingParams(booking = {}, extra = {}) {
  const firstTouch = booking.attribution?.first_touch || {};
  const lastTouch = booking.attribution?.last_touch || {};
  return {
    booking_id: clean2(booking.id, { max: 40 }) || void 0,
    booking_status: clean2(booking.status, { max: 40 }) || void 0,
    vehicle_id: clean2(booking.carId, { max: 40 }) || void 0,
    vehicle_name: clean2(booking.vehicleName || booking.carName, { max: 100 }) || void 0,
    vehicle_category: clean2(booking.vehicleCategory, { max: 80 }) || void 0,
    pickup_date: clean2(booking.pickupDate, { max: 20 }) || void 0,
    return_date: clean2(booking.returnDate, { max: 20 }) || void 0,
    duration_days: rentalDays2(booking),
    pickup_location_type: locationType(booking.pickupLocation),
    return_location_type: locationType(booking.returnLocation),
    addon_count: addonCount(booking),
    value: numberValue2(booking.totalPrice),
    currency: "USD",
    booking_origin: clean2(booking.source || "website", { max: 80 }) || void 0,
    preferred_language: clean2(booking.preferredLanguage, { max: 40 }) || void 0,
    traffic_source: clean2(lastTouch.source, { max: 80 }) || void 0,
    traffic_medium: clean2(lastTouch.medium, { max: 80 }) || void 0,
    traffic_campaign: clean2(lastTouch.campaign, { max: 100 }) || void 0,
    traffic_campaign_id: clean2(lastTouch.utm_id, { max: 100 }) || void 0,
    traffic_term: clean2(lastTouch.term, { max: 100 }) || void 0,
    traffic_content: clean2(lastTouch.content, { max: 100 }) || void 0,
    traffic_source_platform: clean2(lastTouch.utm_source_platform, { max: 100 }) || void 0,
    traffic_creative_format: clean2(lastTouch.utm_creative_format, { max: 100 }) || void 0,
    traffic_marketing_tactic: clean2(lastTouch.utm_marketing_tactic, { max: 100 }) || void 0,
    click_id_type: clean2(lastTouch.click_id_type, { max: 40 }) || void 0,
    initial_traffic_source: clean2(firstTouch.source, { max: 80 }) || void 0,
    initial_traffic_medium: clean2(firstTouch.medium, { max: 80 }) || void 0,
    initial_traffic_campaign: clean2(firstTouch.campaign, { max: 100 }) || void 0,
    initial_traffic_campaign_id: clean2(firstTouch.utm_id, { max: 100 }) || void 0,
    initial_traffic_source_platform: clean2(firstTouch.utm_source_platform, { max: 100 }) || void 0,
    initial_landing_page: clean2(firstTouch.landing_page, { max: 120 }) || void 0,
    initial_referrer_host: clean2(firstTouch.referrer_host, { max: 100 }) || void 0,
    last_landing_page: clean2(lastTouch.landing_page, { max: 120 }) || void 0,
    last_referrer_host: clean2(lastTouch.referrer_host, { max: 100 }) || void 0,
    ...extra
  };
}
__name(bookingParams, "bookingParams");
function compactParams(params) {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== void 0 && value !== null && value !== ""));
}
__name(compactParams, "compactParams");
function createServerAnalytics(env = {}, fetchImpl = globalThis.fetch) {
  const measurementId = clean2(env.GA_MEASUREMENT_ID || env.VITE_GA_MEASUREMENT_ID);
  const apiSecret = clean2(env.GA_API_SECRET);
  const debugMode = env.GA_DEBUG_MODE === "true";
  const gaEnabled = Boolean(measurementId && apiSecret && fetchImpl);
  const meta = createMetaConversions(env, fetchImpl);
  const enabled = gaEnabled || meta.enabled;
  async function sendGa(name, booking, extra = {}) {
    if (!gaEnabled) return { skipped: true, reason: "not_configured" };
    const bookingCreatedAt = Date.parse(booking?.createdAt || "");
    if (Number.isFinite(bookingCreatedAt) && Date.now() - bookingCreatedAt > 24 * 60 * 60 * 1e3) {
      return { skipped: true, reason: "session_attribution_expired" };
    }
    const clientId = clean2(booking?.analyticsClientId || booking?.clientId || booking?.attribution?.client_id, { max: 120 });
    const sessionId = Number(booking?.analyticsSessionId || booking?.attribution?.session_id);
    if (!clientId || !Number.isSafeInteger(sessionId) || sessionId <= 0) {
      return { skipped: true, reason: "missing_client_session" };
    }
    const params = compactParams({
      ...bookingParams(booking, extra),
      session_id: sessionId,
      engagement_time_msec: 1,
      ...debugMode ? { debug_mode: true } : {}
    });
    const response = await fetchImpl(`${collectEndpoint}?measurement_id=${encodeURIComponent(measurementId)}&api_secret=${encodeURIComponent(apiSecret)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: clientId,
        non_personalized_ads: (booking?.analyticsConsent || booking?.attribution?.consent)?.ad_personalization !== "granted",
        events: [{ name, params }]
      })
    });
    if (!response.ok) throw new Error(`GA4 Measurement Protocol failed with ${response.status}`);
    return { sent: true, status: response.status };
  }
  __name(sendGa, "sendGa");
  async function fanOut(...operations) {
    const results = await Promise.allSettled(operations);
    const failed = results.find((result) => result.status === "rejected");
    if (failed) throw failed.reason;
    return results.map((result) => result.value).find((result) => result?.sent) || results[0]?.value || { skipped: true, reason: "not_configured" };
  }
  __name(fanOut, "fanOut");
  return {
    enabled,
    trackBookingRequestCreated: /* @__PURE__ */ __name((booking, tracking) => fanOut(
      sendGa("booking_request_created", booking),
      meta.trackBookingRequestCreated(booking, tracking)
    ), "trackBookingRequestCreated"),
    trackBookingRequestAccepted: /* @__PURE__ */ __name(async (booking) => {
      return fanOut(
        (async () => {
          await sendGa("booking_request_accepted", booking);
          return sendGa("qualify_lead", booking, { lead_type: "booking_request" });
        })(),
        meta.trackBookingRequestAccepted(booking)
      );
    }, "trackBookingRequestAccepted"),
    trackBookingRequestRejected: /* @__PURE__ */ __name((booking) => sendGa("booking_request_rejected", booking, {
      rejection_category: clean2(booking?.rejectionCategory, { max: 80 }) || void 0
    }), "trackBookingRequestRejected"),
    trackBookingPickedUp: /* @__PURE__ */ __name((booking) => sendGa("booking_picked_up", booking), "trackBookingPickedUp"),
    trackBookingCompleted: /* @__PURE__ */ __name((booking) => sendGa("booking_completed", booking), "trackBookingCompleted"),
    trackBookingCancelled: /* @__PURE__ */ __name((booking) => sendGa("booking_cancelled", booking), "trackBookingCancelled")
  };
}
__name(createServerAnalytics, "createServerAnalytics");

// server/siteDataDefaults.mjs
var defaultCars = [
  {
    id: "c1",
    name: "Compact",
    category: "Compact",
    image: "/assets/fleet-compact.webp",
    transmission: "Automatic",
    seats: 5,
    doors: 5,
    airCon: true,
    similarModels: "Kia Picanto, Nissan March or similar",
    pricePerDay: 39,
    description: "Fuel-efficient and easy to park. A practical island car for couples, solo travelers, and quick Aruba errands.",
    status: "active",
    featured: true,
    createdAt: "2026-06-28T18:26:13.692Z"
  },
  {
    id: "c2",
    name: "Mid-Size",
    category: "Mid-Size",
    image: "/assets/fleet-mid-size.webp",
    transmission: "Automatic",
    seats: 5,
    doors: 5,
    airCon: true,
    similarModels: "Hyundai Accent, Kia Rio or similar",
    pricePerDay: 55,
    description: "A comfortable step up with efficient driving, easy handling, and room for beach bags or day-trip gear.",
    status: "active",
    featured: true,
    createdAt: "2026-06-28T18:26:13.695Z"
  },
  {
    id: "c3",
    name: "Full-Size",
    category: "Full-Size",
    image: "/assets/fleet-full-size.webp",
    transmission: "Automatic",
    seats: 5,
    doors: 5,
    airCon: true,
    similarModels: "Hyundai Sonata, Hyundai Elantra or similar",
    pricePerDay: 69,
    description: "More cabin space for longer drives, shopping stops, and comfortable island cruising with family or friends.",
    status: "active",
    featured: true,
    createdAt: "2026-06-28T18:26:13.698Z"
  },
  {
    id: "c4",
    name: "SUV",
    category: "SUV",
    image: "/assets/fleet-suv.webp",
    transmission: "Automatic",
    seats: 5,
    doors: 5,
    airCon: true,
    similarModels: "Mazda CX-5, Kia Sportage or similar",
    pricePerDay: 79,
    description: "Higher seating, flexible luggage room, and confident comfort for exploring more of the island.",
    status: "active",
    featured: true,
    createdAt: "2026-06-28T18:26:13.700Z"
  },
  {
    id: "c5",
    name: "Mini-Van",
    category: "Mini-Van",
    image: "/assets/fleet-mini-van.webp",
    transmission: "Automatic",
    seats: 9,
    doors: 5,
    airCon: true,
    similarModels: "Kia Carnival or similar",
    pricePerDay: 119,
    description: "Roomy group transport with easy access, generous seating, and space for luggage or family beach gear.",
    status: "active",
    featured: true,
    createdAt: "2026-06-28T18:26:13.702Z"
  },
  {
    id: "c6",
    name: "Sprinter Van",
    category: "Sprinter Van",
    image: "/assets/fleet-sprinter-van.webp",
    transmission: "Automatic",
    seats: 12,
    doors: 5,
    airCon: true,
    similarModels: "Hyundai H-1 or similar",
    pricePerDay: 149,
    description: "A 12-seat option for larger groups, wedding parties, and families traveling together around Aruba.",
    status: "active",
    featured: true,
    createdAt: "2026-06-28T18:26:13.704Z"
  }
].map((car) => ({
  ...car,
  hourlyRate: 10,
  gracePeriodHours: 2,
  under25FeeEnabled: true,
  under25FeePerDay: 18,
  soldOut: false,
  dynamicPricing: []
}));
var defaultAddons = [
  {
    id: "after-hours",
    name: "After Hours Pickup/Dropoff",
    description: "Unlock pickup or return times outside the standard 8:00 AM to 5:00 PM window.",
    pricePerDay: 25,
    icon: "Clock"
  },
  { id: "child-seat", name: "Child Seat", description: "Forward-facing child seat for young passengers.", pricePerDay: 5, icon: "Baby" },
  { id: "additional-driver", name: "Additional Driver", description: "Add a second authorized driver at no charge.", pricePerDay: 0, icon: "Users" },
  { id: "beach-cooler", name: "Beach Cooler", description: "Insulated cooler for beach days.", pricePerDay: 5, icon: "Snowflake" },
  { id: "beach-chairs", name: "Beach Chairs", description: "Add beach chairs to your rental.", pricePerDay: 5, icon: "Armchair", quantity: true },
  { id: "beach-package", name: "Beach Package", description: "2x Beach Chairs & a cooler, delivered with your rental!", pricePerDay: 10, icon: "Package" }
];
var defaultSettings2 = {
  companyName: "Next Gen Auto",
  email: "office@carsnextgen.com",
  phone: "+297 561 4064",
  whatsapp: "+297 561 4064",
  address: "Hooiberg 26C, Santa Cruz, Aruba",
  mapsUrl: "https://www.google.com/maps/place/Next+Gen+Car+Rental+Aruba/@12.5213419,-69.9998143,1155m/data=!3m2!1e3!4b1!4m6!3m5!1s0x8e85399119ca114f:0x7e62ccbf3ff011c2!8m2!3d12.5213419!4d-69.9998143!16s%2Fg%2F11xdl_h9nb?entry=tts",
  hours: "Mon-Sun \xB7 7:00 AM - 9:00 PM \xB7 After hours pickup/drop-off available",
  minimumRentalCharge: 185,
  chargeTaxForCashPayments: true,
  policies: "Minimum age: 21 years. Valid driver's license held for at least 2 years required. Credit card in driver's name for security deposit. Fuel policy: full-to-full. Free cancellation up to 48 hours before pickup. Late returns charged at hourly rate. Off-road driving is not permitted. All vehicles include Basic Third-Party Liability; optional coverage upgrades are available at pickup."
};
var defaultRejectionTemplates = {
  English: {
    "Vehicle unavailable": "Unfortunately, the selected vehicle is not available for your requested dates. Please contact us and we will be happy to help you choose another option.",
    "Dates unavailable": "Unfortunately, we cannot accommodate the requested pickup and return dates. Please contact us so we can help find alternative dates.",
    "Driver requirement": "We are unable to accept this request because the driver requirements for this rental have not been met. Please contact us if you would like to discuss another option.",
    "Duplicate request": "This request appears to duplicate another reservation request we already received. We have closed this duplicate and will continue with the original request.",
    Other: "Unfortunately, we are unable to accept this booking request. Please contact us and we will be happy to help with another option."
  },
  Spanish: {
    "Vehicle unavailable": "Lamentablemente, el veh\xEDculo seleccionado no est\xE1 disponible para las fechas solicitadas. Cont\xE1ctenos y con gusto le ayudaremos a elegir otra opci\xF3n.",
    "Dates unavailable": "Lamentablemente, no podemos aceptar las fechas de recogida y devoluci\xF3n solicitadas. Cont\xE1ctenos para ayudarle a encontrar fechas alternativas.",
    "Driver requirement": "No podemos aceptar esta solicitud porque no se cumplen los requisitos del conductor para este alquiler. Cont\xE1ctenos si desea analizar otra opci\xF3n.",
    "Duplicate request": "Esta solicitud parece duplicar otra solicitud de reserva que ya recibimos. Cerramos este duplicado y continuaremos con la solicitud original.",
    Other: "Lamentablemente, no podemos aceptar esta solicitud de reserva. Cont\xE1ctenos y con gusto le ayudaremos con otra opci\xF3n."
  },
  Dutch: {
    "Vehicle unavailable": "Helaas is het geselecteerde voertuig niet beschikbaar voor de gewenste datums. Neem contact met ons op; we helpen u graag een andere optie te kiezen.",
    "Dates unavailable": "Helaas kunnen we de gewenste ophaal- en inleverdatums niet aanbieden. Neem contact met ons op, zodat we alternatieve datums kunnen zoeken.",
    "Driver requirement": "We kunnen deze aanvraag niet accepteren omdat niet aan de vereisten voor de bestuurder is voldaan. Neem contact met ons op als u een andere optie wilt bespreken.",
    "Duplicate request": "Deze aanvraag lijkt een dubbele versie van een boekingsaanvraag die we al hebben ontvangen. We sluiten deze dubbele aanvraag en gaan verder met de oorspronkelijke aanvraag.",
    Other: "Helaas kunnen we deze boekingsaanvraag niet accepteren. Neem contact met ons op; we helpen u graag met een andere optie."
  }
};
var defaultSiteData = {
  cars: defaultCars,
  addons: defaultAddons,
  blocks: [],
  settings: defaultSettings2,
  templates: defaultRejectionTemplates
};
function cloneSiteData(value = defaultSiteData) {
  return structuredClone(value);
}
__name(cloneSiteData, "cloneSiteData");

// server/siteDataCore.mjs
var siteDataKeys = ["cars", "addons", "blocks", "settings", "templates"];
function nowIso() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
__name(nowIso, "nowIso");
function normalizeSiteData(input = {}) {
  const data = cloneSiteData(defaultSiteData);
  if (Array.isArray(input.cars)) {
    data.cars = input.cars.map((car) => ({
      hourlyRate: 10,
      gracePeriodHours: 2,
      under25FeeEnabled: true,
      under25FeePerDay: 18,
      soldOut: false,
      ...car,
      dynamicPricing: Array.isArray(car?.dynamicPricing) ? car.dynamicPricing : []
    }));
  }
  if (Array.isArray(input.addons)) {
    data.addons = input.addons.map((addon) => addon?.id === "after-hours" && addon.description === "Unlock pickup or return times outside the standard 8:00 AM to 6:00 PM window." ? { ...addon, description: "Unlock pickup or return times outside the standard 8:00 AM to 5:00 PM window." } : addon);
  }
  if (Array.isArray(input.blocks)) data.blocks = input.blocks;
  if (input.settings && typeof input.settings === "object") {
    data.settings = { ...data.settings, ...input.settings };
    const minimumRentalCharge = Number(data.settings.minimumRentalCharge);
    data.settings.minimumRentalCharge = Number.isFinite(minimumRentalCharge) ? Math.round(Math.max(0, minimumRentalCharge) * 100) / 100 : defaultSiteData.settings.minimumRentalCharge;
  }
  if (input.templates && typeof input.templates === "object") {
    data.templates = {
      English: { ...data.templates.English, ...input.templates.English || {} },
      Spanish: { ...data.templates.Spanish, ...input.templates.Spanish || {} },
      Dutch: { ...data.templates.Dutch, ...input.templates.Dutch || {} }
    };
  }
  return data;
}
__name(normalizeSiteData, "normalizeSiteData");
function publicSiteData(data) {
  return {
    cars: data.cars.filter((car) => car.status === "active"),
    addons: data.addons,
    blocks: data.blocks.map(({ id, carId, startDate, endDate }) => ({ id, carId, startDate, endDate })),
    settings: data.settings
  };
}
__name(publicSiteData, "publicSiteData");
function sanitizeSiteData(data, { admin = false } = {}) {
  const normalized = normalizeSiteData(data);
  return admin ? normalized : publicSiteData(normalized);
}
__name(sanitizeSiteData, "sanitizeSiteData");
function createD1SiteDataStore(db) {
  if (!db) {
    throw Object.assign(new Error("D1 binding DB is not configured."), { statusCode: 503 });
  }
  return {
    async getAll() {
      const { results = [] } = await db.prepare("SELECT key, value FROM site_data").all();
      const data = cloneSiteData(defaultSiteData);
      for (const row of results) {
        if (!siteDataKeys.includes(row.key)) continue;
        try {
          data[row.key] = JSON.parse(row.value);
        } catch {
          data[row.key] = defaultSiteData[row.key];
        }
      }
      return normalizeSiteData(data);
    },
    async update(patch = {}) {
      const current = await this.getAll();
      const next = normalizeSiteData({ ...current, ...patch });
      const updatedAt = nowIso();
      const statements = siteDataKeys.map((key) => db.prepare("INSERT INTO site_data (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(key, JSON.stringify(next[key]), updatedAt));
      await db.batch(statements);
      return next;
    }
  };
}
__name(createD1SiteDataStore, "createD1SiteDataStore");

// server/adminAuth.mjs
var encoder = new TextEncoder();
var adminCookieName = "nga_admin";
var sessionMaxAgeSeconds = 60 * 60 * 12;
var passwordHashKey = "admin_password_hash";
var passwordHashIterations = 21e4;
var passwordHashAlgorithm = "PBKDF2-SHA256";
function base64UrlEncodeBytes(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const base64 = typeof btoa === "function" ? btoa(binary) : Buffer.from(bytes).toString("base64");
  return base64.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}
__name(base64UrlEncodeBytes, "base64UrlEncodeBytes");
function base64UrlEncodeText(value) {
  return base64UrlEncodeBytes(encoder.encode(value));
}
__name(base64UrlEncodeText, "base64UrlEncodeText");
function base64UrlDecodeText(value) {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  if (typeof atob === "function") {
    const binary = atob(padded);
    return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
  }
  return Buffer.from(padded, "base64").toString("utf8");
}
__name(base64UrlDecodeText, "base64UrlDecodeText");
function timingSafeEqual(a, b) {
  const left = encoder.encode(String(a || ""));
  const right = encoder.encode(String(b || ""));
  let diff = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    diff |= (left[index] || 0) ^ (right[index] || 0);
  }
  return diff === 0;
}
__name(timingSafeEqual, "timingSafeEqual");
function base64UrlDecodeBytes(value) {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  if (typeof atob === "function") {
    const binary = atob(padded);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  }
  return new Uint8Array(Buffer.from(padded, "base64"));
}
__name(base64UrlDecodeBytes, "base64UrlDecodeBytes");
function parseCookies(header = "") {
  return Object.fromEntries(
    header.split(";").map((part) => part.trim()).filter(Boolean).map((part) => {
      const index = part.indexOf("=");
      if (index === -1) return [part, ""];
      return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
    })
  );
}
__name(parseCookies, "parseCookies");
async function sign(payload, secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return base64UrlEncodeBytes(new Uint8Array(signature));
}
__name(sign, "sign");
function getSessionSecret(env) {
  return env.ADMIN_SESSION_SECRET || env.ADMIN_API_TOKEN || "";
}
__name(getSessionSecret, "getSessionSecret");
function assertAdminBaseConfigured(env) {
  if (!env.ADMIN_EMAIL || !getSessionSecret(env)) {
    throw Object.assign(new Error("Admin authentication is not configured."), { statusCode: 503 });
  }
}
__name(assertAdminBaseConfigured, "assertAdminBaseConfigured");
function createD1AdminAuthStore(db) {
  if (!db) {
    throw Object.assign(new Error("D1 binding DB is not configured."), { statusCode: 503 });
  }
  async function ensureTable() {
    await db.prepare("CREATE TABLE IF NOT EXISTS admin_auth (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)").run();
  }
  __name(ensureTable, "ensureTable");
  return {
    async getPasswordHash() {
      await ensureTable();
      const row = await db.prepare("SELECT value FROM admin_auth WHERE key = ? LIMIT 1").bind(passwordHashKey).first();
      return row?.value || null;
    },
    async setPasswordHash(hash) {
      await ensureTable();
      const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
      await db.prepare("INSERT INTO admin_auth (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at").bind(passwordHashKey, hash, updatedAt).run();
    }
  };
}
__name(createD1AdminAuthStore, "createD1AdminAuthStore");
function randomBytes(length) {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return bytes;
}
__name(randomBytes, "randomBytes");
async function derivePasswordHash(password, salt, iterations = passwordHashIterations) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256
  );
  return new Uint8Array(bits);
}
__name(derivePasswordHash, "derivePasswordHash");
async function hashAdminPassword(password) {
  const salt = randomBytes(16);
  const hash = await derivePasswordHash(password, salt);
  return [
    passwordHashAlgorithm,
    String(passwordHashIterations),
    base64UrlEncodeBytes(salt),
    base64UrlEncodeBytes(hash)
  ].join("$");
}
__name(hashAdminPassword, "hashAdminPassword");
async function verifyPasswordHash(password, encodedHash) {
  const [algorithm, iterationsText, saltText, hashText] = String(encodedHash || "").split("$");
  const iterations = Number(iterationsText);
  if (algorithm !== passwordHashAlgorithm || !Number.isInteger(iterations) || iterations < 1e5 || !saltText || !hashText) return false;
  const expected = base64UrlDecodeBytes(hashText);
  const actual = await derivePasswordHash(password, base64UrlDecodeBytes(saltText), iterations);
  return timingSafeEqual(base64UrlEncodeBytes(actual), base64UrlEncodeBytes(expected));
}
__name(verifyPasswordHash, "verifyPasswordHash");
async function verifyConfiguredPassword(password, env, authStore) {
  const storedHash = authStore ? await authStore.getPasswordHash() : null;
  if (storedHash) return verifyPasswordHash(password, storedHash);
  if (!env.ADMIN_PASSWORD) return false;
  return timingSafeEqual(password, env.ADMIN_PASSWORD);
}
__name(verifyConfiguredPassword, "verifyConfiguredPassword");
async function createAdminToken(email, env, now = Date.now()) {
  const secret = getSessionSecret(env);
  if (!secret) throw Object.assign(new Error("Admin session secret is not configured."), { statusCode: 503 });
  const payload = base64UrlEncodeText(JSON.stringify({
    email,
    exp: now + sessionMaxAgeSeconds * 1e3
  }));
  return `${payload}.${await sign(payload, secret)}`;
}
__name(createAdminToken, "createAdminToken");
async function verifyAdminToken(token, env, now = Date.now()) {
  const secret = getSessionSecret(env);
  if (!token || !secret || !token.includes(".")) return null;
  const [payload, signature] = token.split(".", 2);
  if (!timingSafeEqual(signature, await sign(payload, secret))) return null;
  try {
    const session = JSON.parse(base64UrlDecodeText(payload));
    if (!session?.email || !session?.exp || session.exp < now) return null;
    return { email: session.email };
  } catch {
    return null;
  }
}
__name(verifyAdminToken, "verifyAdminToken");
async function authenticateAdminCredentials(credentials, env, authStore) {
  assertAdminBaseConfigured(env);
  const email = String(credentials?.email || "").trim().toLowerCase();
  const expectedEmail = String(env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = String(credentials?.password || "");
  if (!timingSafeEqual(email, expectedEmail) || !await verifyConfiguredPassword(password, env, authStore)) {
    throw Object.assign(new Error("Invalid credentials."), { statusCode: 401 });
  }
  return { email: env.ADMIN_EMAIL };
}
__name(authenticateAdminCredentials, "authenticateAdminCredentials");
async function changeAdminPassword({ currentPassword, newPassword } = {}, env, authStore) {
  assertAdminBaseConfigured(env);
  if (!authStore) throw Object.assign(new Error("Admin password storage is not configured."), { statusCode: 503 });
  const current = String(currentPassword || "");
  const next = String(newPassword || "");
  if (!current || !next) throw Object.assign(new Error("Current password and new password are required."), { statusCode: 400 });
  if (next.length < 12) throw Object.assign(new Error("New password must be at least 12 characters."), { statusCode: 400 });
  if (current === next) throw Object.assign(new Error("New password must be different from the current password."), { statusCode: 400 });
  if (!await verifyConfiguredPassword(current, env, authStore)) {
    throw Object.assign(new Error("Current password is incorrect."), { statusCode: 401 });
  }
  await authStore.setPasswordHash(await hashAdminPassword(next));
  return { email: env.ADMIN_EMAIL };
}
__name(changeAdminPassword, "changeAdminPassword");
async function getAdminSession(request, env) {
  const authorization = request.headers.get("authorization") || "";
  const bearer = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (env.ADMIN_API_TOKEN && bearer && timingSafeEqual(bearer, env.ADMIN_API_TOKEN)) {
    return { email: env.ADMIN_EMAIL || "api-token" };
  }
  const cookies = parseCookies(request.headers.get("cookie") || "");
  return verifyAdminToken(cookies[adminCookieName], env);
}
__name(getAdminSession, "getAdminSession");
async function requireAdminSession(request, env) {
  const session = await getAdminSession(request, env);
  if (!session) throw Object.assign(new Error("Admin login required."), { statusCode: 401 });
  return session;
}
__name(requireAdminSession, "requireAdminSession");
function createAdminCookie(token, request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${adminCookieName}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${sessionMaxAgeSeconds}${secure}`;
}
__name(createAdminCookie, "createAdminCookie");
function clearAdminCookie(request) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${adminCookieName}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`;
}
__name(clearAdminCookie, "clearAdminCookie");

// server/publicBookings.mjs
var availabilityBlockingStatuses = /* @__PURE__ */ new Set(["pending", "confirmed", "active"]);
function isAvailabilityBlockingBooking(booking) {
  return availabilityBlockingStatuses.has(booking?.status);
}
__name(isAvailabilityBlockingBooking, "isAvailabilityBlockingBooking");
function toAvailabilityBooking(booking) {
  return {
    carId: booking.carId,
    pickupDate: booking.pickupDate,
    pickupTime: booking.pickupTime || null,
    returnDate: booking.returnDate,
    returnTime: booking.returnTime || null,
    status: booking.status
  };
}
__name(toAvailabilityBooking, "toAvailabilityBooking");
function toAvailabilityBookings(bookings = []) {
  return bookings.filter(isAvailabilityBlockingBooking).map(toAvailabilityBooking);
}
__name(toAvailabilityBookings, "toAvailabilityBookings");

// server/messagesService.mjs
var defaultSecretHeader = "X-NextGen-Admin-Secret";
function envValue(env, key) {
  return env?.[key] || "";
}
__name(envValue, "envValue");
function rowsFromBody(body, preferredKeys = []) {
  if (Array.isArray(body)) return body;
  if (!body || typeof body !== "object") return [];
  for (const key of preferredKeys) {
    if (Array.isArray(body[key])) return body[key];
  }
  if (Array.isArray(body.data)) return body.data;
  if (Array.isArray(body.rows)) return body.rows;
  if (Array.isArray(body.items)) return body.items;
  if (Array.isArray(body.result)) return body.result;
  return [];
}
__name(rowsFromBody, "rowsFromBody");
function clean3(value) {
  if (value === null || value === void 0) return "";
  const text2 = String(value).trim();
  return ["none", "null", "undefined", "n/a", "na"].includes(text2.toLowerCase()) ? "" : text2;
}
__name(clean3, "clean");
function firstValue(row, keys) {
  for (const key of keys) {
    if (row?.[key] !== void 0 && row?.[key] !== null && row?.[key] !== "") return row[key];
  }
  return "";
}
__name(firstValue, "firstValue");
function normalizeLanguage(value) {
  const language = clean3(value).trim();
  return language ? language : "English";
}
__name(normalizeLanguage, "normalizeLanguage");
function normalizeDateTime(value) {
  const text2 = clean3(value);
  if (!text2) return "";
  const match = text2.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{1,2}):(\d{2})(?::(\d{2})(\.\d+)?)?(Z)?$/);
  if (!match) return text2;
  const [, year, month, day, hour, minute, second = "00", fraction = "", zone = ""] = match;
  return `${year}-${month}-${day}T${hour.padStart(2, "0")}:${minute}:${second}${fraction}${zone}`;
}
__name(normalizeDateTime, "normalizeDateTime");
function normalizeMessage(row, source) {
  const preferredLanguage = firstValue(row, ["preferredLanguage", "preferred_language", "Preferred Language"]);
  return {
    id: clean3(firstValue(row, ["id", "rowId", "rowID", "_id"])),
    source,
    deliverySchedule: normalizeDateTime(firstValue(row, ["deliverySchedule", "delivery_schedule", "Delivery Schedule"])),
    appointmentDateTime: normalizeDateTime(firstValue(row, ["appointmentDateTime", "appointment_date_time", "Appointment Date Time"])),
    message: clean3(firstValue(row, ["message", "Message", "body", "text"])),
    messageKey: clean3(firstValue(row, ["messageKey", "message_key", "Message Key"])),
    clientName: clean3(firstValue(row, ["clientName", "client_name", "Client Name"])),
    clientPhoneNumber: clean3(firstValue(row, ["clientPhoneNumber", "client_phone_number", "Client Phone Number"])),
    rID: clean3(firstValue(row, ["rID", "rid", "RID", "rId"])),
    locationID: clean3(firstValue(row, ["locationID", "locationId", "location_id", "Location ID"])),
    status: clean3(firstValue(row, ["status", "Status"])),
    lastUpdate: normalizeDateTime(firstValue(row, ["lastUpdate", "last_update", "Last Update"])),
    messageID: clean3(firstValue(row, ["messageID", "messageId", "message_id", "Message ID"])),
    sentAt: normalizeDateTime(firstValue(row, ["sentAt", "sent_at", "Sent At"])),
    preferredLanguage: normalizeLanguage(preferredLanguage),
    createdAt: normalizeDateTime(firstValue(row, ["createdAt", "created_at", "Created At"])),
    updatedAt: normalizeDateTime(firstValue(row, ["updatedAt", "updated_at", "Updated At"]))
  };
}
__name(normalizeMessage, "normalizeMessage");
async function fetchJson(url, env) {
  const headers = { Accept: "application/json" };
  const secret = envValue(env, "N8N_MESSAGES_WEBHOOK_SECRET");
  if (secret) headers[envValue(env, "N8N_MESSAGES_SECRET_HEADER") || defaultSecretHeader] = secret;
  const response = await fetch(url, { headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw Object.assign(new Error(body?.error || `n8n messages request failed with ${response.status}.`), { statusCode: 502 });
  }
  return body;
}
__name(fetchJson, "fetchJson");
async function fetchAdminMessagesFromN8n(env) {
  const combinedUrl = envValue(env, "N8N_MESSAGES_WEBHOOK_URL");
  const queueUrl = envValue(env, "N8N_MESSAGE_QUEUE_WEBHOOK_URL");
  const archiveUrl = envValue(env, "N8N_MESSAGE_ARCHIVE_WEBHOOK_URL");
  if (!combinedUrl && (!queueUrl || !archiveUrl)) {
    throw Object.assign(new Error("n8n messages webhook is not configured."), { statusCode: 503 });
  }
  if (combinedUrl) {
    const body = await fetchJson(combinedUrl, env);
    const queue = rowsFromBody(body, ["queue", "queued", "scheduled", "upcoming", "messageQueue"]);
    const archive = rowsFromBody(body, ["archive", "sent", "history", "messageArchive"]);
    return {
      upcoming: queue.map((row) => normalizeMessage(row, "queue")),
      sent: archive.map((row) => normalizeMessage(row, "archive")),
      fetchedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
  }
  const [queueBody, archiveBody] = await Promise.all([fetchJson(queueUrl, env), fetchJson(archiveUrl, env)]);
  return {
    upcoming: rowsFromBody(queueBody).map((row) => normalizeMessage(row, "queue")),
    sent: rowsFromBody(archiveBody).map((row) => normalizeMessage(row, "archive")),
    fetchedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
__name(fetchAdminMessagesFromN8n, "fetchAdminMessagesFromN8n");

// server/contactService.mjs
function compact4(value, max = 1e3) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
__name(compact4, "compact");
function validEmail(value) {
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value);
}
__name(validEmail, "validEmail");
async function submitContactMessage(payload, emailer) {
  const message = {
    firstName: compact4(payload?.firstName, 80),
    lastName: compact4(payload?.lastName, 80),
    email: compact4(payload?.email, 254),
    phone: compact4(payload?.phone, 80),
    contactMethod: compact4(payload?.contactMethod, 30),
    message: compact4(payload?.message, 2e3)
  };
  const missing = ["firstName", "lastName", "email", "phone", "contactMethod", "message"].filter((key) => !message[key]);
  if (missing.length > 0) throw Object.assign(new Error(`Missing required contact fields: ${missing.join(", ")}`), { statusCode: 400 });
  if (!validEmail(message.email)) throw Object.assign(new Error("Enter a valid email address."), { statusCode: 400 });
  if (!["WhatsApp", "Phone"].includes(message.contactMethod)) {
    throw Object.assign(new Error("Contact method must be WhatsApp or Phone."), { statusCode: 400 });
  }
  emailer.assertReady?.();
  await emailer.sendContactMessage(message);
  return { ok: true };
}
__name(submitContactMessage, "submitContactMessage");

// worker/index.mjs
function configuredOrigins(env) {
  return String(env.ALLOWED_ORIGINS || "").split(",").map((origin) => origin.trim()).filter(Boolean);
}
__name(configuredOrigins, "configuredOrigins");
function corsHeaders(request, env = {}) {
  const origin = request.headers.get("origin");
  const allowed = configuredOrigins(env);
  const requestHost = new URL(request.url).origin;
  const originAllowed = origin && (origin === requestHost || allowed.includes(origin));
  return {
    ...originAllowed ? {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Credentials": "true"
    } : {},
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Vary": "Origin"
  };
}
__name(corsHeaders, "corsHeaders");
function json(request, env, body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
      ...corsHeaders(request, env),
      ...extraHeaders
    }
  });
}
__name(json, "json");
function service(env, options = {}) {
  return createBookingService({
    store: createD1BookingStore(env.DB),
    emailer: createEmailer(env),
    analytics: createServerAnalytics(env),
    settings: createSettingsFromEnv(env),
    getSiteData: /* @__PURE__ */ __name(() => siteDataStore(env).getAll(), "getSiteData"),
    ...options
  });
}
__name(service, "service");
function siteDataStore(env) {
  return createD1SiteDataStore(env.DB);
}
__name(siteDataStore, "siteDataStore");
function adminAuthStore(env) {
  return createD1AdminAuthStore(env.DB);
}
__name(adminAuthStore, "adminAuthStore");
async function readJson(request) {
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) return {};
  return request.json();
}
__name(readJson, "readJson");
var allowedCarImageTypes = /* @__PURE__ */ new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["image/avif", "avif"]
]);
var maxCarImageBytes = 5 * 1024 * 1024;
async function uploadCarImage(request, env) {
  if (!env.CAR_IMAGES) throw Object.assign(new Error("Car image storage is not configured."), { statusCode: 503 });
  const contentType = String(request.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
  const extension = allowedCarImageTypes.get(contentType);
  if (!extension) throw Object.assign(new Error("Upload a JPG, PNG, WebP, or AVIF image."), { statusCode: 415 });
  const bytes = await request.arrayBuffer();
  if (!bytes.byteLength) throw Object.assign(new Error("The uploaded image is empty."), { statusCode: 400 });
  if (bytes.byteLength > maxCarImageBytes) throw Object.assign(new Error("Images must be 5 MB or smaller."), { statusCode: 413 });
  const month = (/* @__PURE__ */ new Date()).toISOString().slice(0, 7);
  const key = `cars/${month}/${crypto.randomUUID()}.${extension}`;
  await env.CAR_IMAGES.put(key, bytes, {
    httpMetadata: { contentType },
    customMetadata: { uploadedBy: "admin-dashboard" }
  });
  return `/car-images/${key}`;
}
__name(uploadCarImage, "uploadCarImage");
async function serveCarImage(request, env, pathname) {
  if (!env.CAR_IMAGES || request.method !== "GET" && request.method !== "HEAD") return null;
  const key = decodeURIComponent(pathname.slice("/car-images/".length));
  if (!key.startsWith("cars/") || key.includes("..")) return null;
  const object = await env.CAR_IMAGES.get(key);
  if (!object) return null;
  const headers = new Headers({
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff"
  });
  if (typeof object.writeHttpMetadata === "function") object.writeHttpMetadata(headers);
  else if (object.httpMetadata?.contentType) headers.set("Content-Type", object.httpMetadata.contentType);
  if (object.httpEtag) headers.set("ETag", object.httpEtag);
  return new Response(request.method === "HEAD" ? null : object.body, { headers });
}
__name(serveCarImage, "serveCarImage");
async function handleApi(request, env) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request, env) });
  const url = new URL(request.url);
  const adminRequest = isAdminHost(url.hostname, env);
  const bookingMatch = url.pathname.match(/^\/api\/bookings\/([^/]+)$/);
  const requireAdminHost = /* @__PURE__ */ __name(() => {
    if (!adminRequest) throw Object.assign(new Error("Not found"), { statusCode: 404 });
  }, "requireAdminHost");
  try {
    if (url.pathname === "/api/locale" && request.method === "GET") {
      const country = visitorCountry(request);
      return json(request, env, {
        country,
        suggestedLanguage: suggestedLanguage(request, country)
      });
    }
    if (url.pathname === "/api/admin/login" && request.method === "POST") {
      requireAdminHost();
      const session = await authenticateAdminCredentials(await readJson(request), env, adminAuthStore(env));
      const token = await createAdminToken(session.email, env);
      return json(request, env, { session }, 200, { "Set-Cookie": createAdminCookie(token, request) });
    }
    if (url.pathname === "/api/admin/password" && request.method === "POST") {
      requireAdminHost();
      await requireAdminSession(request, env);
      await changeAdminPassword(await readJson(request), env, adminAuthStore(env));
      return json(request, env, { ok: true });
    }
    if (url.pathname === "/api/admin/logout" && request.method === "POST") {
      requireAdminHost();
      return json(request, env, { ok: true }, 200, { "Set-Cookie": clearAdminCookie(request) });
    }
    if (url.pathname === "/api/admin/session" && request.method === "GET") {
      requireAdminHost();
      const session = await getAdminSession(request, env);
      return session ? json(request, env, { session }) : json(request, env, { session: null }, 401);
    }
    if (url.pathname === "/api/admin/messages" && request.method === "GET") {
      requireAdminHost();
      await requireAdminSession(request, env);
      return json(request, env, { messages: await fetchAdminMessagesFromN8n(env) });
    }
    if (url.pathname === "/api/admin/car-images" && request.method === "POST") {
      requireAdminHost();
      await requireAdminSession(request, env);
      return json(request, env, { url: await uploadCarImage(request, env) }, 201);
    }
    if (url.pathname === "/api/contact" && request.method === "POST") {
      await submitContactMessage(await readJson(request), createEmailer(env));
      return json(request, env, { ok: true }, 202);
    }
    if (url.pathname === "/api/site-data") {
      if (request.method === "GET") {
        const session = await getAdminSession(request, env);
        const data = await siteDataStore(env).getAll();
        return json(request, env, { siteData: sanitizeSiteData(data, { admin: Boolean(session) }) });
      }
      if (request.method === "PATCH") {
        requireAdminHost();
        await requireAdminSession(request, env);
        const patch = await readJson(request);
        const data = await siteDataStore(env).update(patch?.siteData || patch);
        return json(request, env, { siteData: sanitizeSiteData(data, { admin: true }) });
      }
    }
    if (url.pathname === "/api/bookings") {
      if (request.method === "GET") {
        const bookings = await service(env).listBookings();
        const session = await getAdminSession(request, env);
        return json(request, env, { bookings: session ? bookings : toAvailabilityBookings(bookings) });
      }
      if (request.method === "POST") {
        const payload = await readJson(request);
        if (payload?.tracking && typeof payload.tracking === "object") {
          payload.tracking = {
            ...payload.tracking,
            clientIp: request.headers.get("CF-Connecting-IP") || "",
            clientUserAgent: request.headers.get("User-Agent") || ""
          };
        }
        return json(request, env, { booking: await service(env).createBookingRequest(payload) }, 201);
      }
    }
    if (bookingMatch) {
      const id = decodeURIComponent(bookingMatch[1]);
      if (request.method === "PATCH") {
        requireAdminHost();
        await requireAdminSession(request, env);
        const payload = await readJson(request);
        const booking = await applyBookingPatch(service(env), id, payload);
        return json(request, env, { booking });
      }
      if (request.method === "DELETE") {
        requireAdminHost();
        await requireAdminSession(request, env);
        return json(request, env, { booking: await service(env).deleteBooking(id) });
      }
    }
    return json(request, env, { error: "Not found" }, 404);
  } catch (error) {
    const status = error.statusCode || 500;
    if (status >= 500) {
      console.error(JSON.stringify({
        level: "error",
        message: error.message,
        status,
        path: url.pathname
      }));
    }
    const message = status >= 500 ? "Unexpected server error." : error.message || "Request failed.";
    return json(request, env, { error: message }, status);
  }
}
__name(handleApi, "handleApi");
var canonicalHost = "carsnextgen.com";
var wwwHost = "www.carsnextgen.com";
var adminHost = "admin.carsnextgen.com";
var carSlugById = {
  c1: "compact-car-rental-aruba",
  c2: "mid-size-car-rental-aruba",
  c3: "full-size-car-rental-aruba",
  c4: "suv-rental-aruba",
  c5: "mini-van-rental-aruba",
  c6: "sprinter-van-rental-aruba"
};
var basePublicPaths = [
  "/",
  "/cars",
  "/booking",
  "/booking/confirmed",
  "/about",
  "/contact",
  "/faqs",
  "/rental-terms",
  "/privacy-policy",
  ...Object.values(carSlugById).map((slug) => `/cars/${slug}`)
];
var publicPaths = /* @__PURE__ */ new Set([
  ...basePublicPaths,
  ...basePublicPaths.map((path) => path === "/" ? "/es" : `/es${path}`),
  ...basePublicPaths.map((path) => path === "/" ? "/nl" : `/nl${path}`)
]);
var noindexPaths = ["/admin", "/booking/confirmed", "/es/booking/confirmed", "/nl/booking/confirmed"];
var publicStaticSeoFiles = /* @__PURE__ */ new Set([
  "/robots.txt",
  "/sitemap.xml",
  "/sitemap-en.xml",
  "/sitemap-es.xml",
  "/sitemap-nl.xml",
  "/llms.txt"
]);
var staticAssetPrefixes = ["/assets/"];
var staticAssetExtensions = /* @__PURE__ */ new Set([
  ".css",
  ".js",
  ".mjs",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".avif",
  ".svg",
  ".ico",
  ".txt",
  ".xml",
  ".json",
  ".webmanifest",
  ".woff",
  ".woff2"
]);
function hostConfig(env = {}) {
  return {
    canonical: env.PUBLIC_HOST || canonicalHost,
    www: env.WWW_HOST || wwwHost,
    admin: env.ADMIN_HOST || adminHost
  };
}
__name(hostConfig, "hostConfig");
function isPublicHost(hostname, env = {}) {
  const hosts = hostConfig(env);
  return hostname === hosts.canonical || hostname === hosts.www;
}
__name(isPublicHost, "isPublicHost");
function isAdminHost(hostname, env = {}) {
  return hostname === hostConfig(env).admin;
}
__name(isAdminHost, "isAdminHost");
function isDocumentRequest(request) {
  if (request.method !== "GET" && request.method !== "HEAD") return false;
  const accept = request.headers.get("accept") || "";
  return accept === "" || accept.includes("text/html") || accept.includes("*/*");
}
__name(isDocumentRequest, "isDocumentRequest");
function normalizedPath(pathname) {
  if (pathname === "/") return "/";
  return pathname.replace(/\/+$/, "");
}
__name(normalizedPath, "normalizedPath");
function isStaticAssetPath(pathname) {
  if (publicStaticSeoFiles.has(pathname)) return true;
  if (staticAssetPrefixes.some((prefix) => pathname.startsWith(prefix))) return true;
  const lastSegment = pathname.split("/").pop() || "";
  const dotIndex = lastSegment.lastIndexOf(".");
  if (dotIndex === -1) return false;
  return staticAssetExtensions.has(lastSegment.slice(dotIndex).toLowerCase());
}
__name(isStaticAssetPath, "isStaticAssetPath");
function shouldNoindex(pathname, hostname, env = {}) {
  if (isAdminHost(hostname, env)) return true;
  const path = normalizedPath(pathname);
  return noindexPaths.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}
__name(shouldNoindex, "shouldNoindex");
function publicDocumentAssetPath(pathname) {
  const path = normalizedPath(pathname);
  if (!publicPaths.has(path)) return null;
  if (path === "/" || path === "/booking/confirmed") return "/index.html";
  if (path === "/es/booking/confirmed") return "/es/index.html";
  if (path === "/nl/booking/confirmed") return "/nl/index.html";
  return `${path}/index.html`;
}
__name(publicDocumentAssetPath, "publicDocumentAssetPath");
function visitorCountry(request) {
  const country = request.cf?.country || request.headers.get("CF-IPCountry") || "";
  return /^[A-Za-z]{2}$/.test(country) ? country.toUpperCase() : "";
}
__name(visitorCountry, "visitorCountry");
var spanishCountryCodes = /* @__PURE__ */ new Set([
  "AR",
  "BO",
  "CL",
  "CO",
  "CR",
  "CU",
  "DO",
  "EC",
  "ES",
  "GQ",
  "GT",
  "HN",
  "MX",
  "NI",
  "PA",
  "PE",
  "PR",
  "PY",
  "SV",
  "UY",
  "VE"
]);
var dutchCountryCodes = /* @__PURE__ */ new Set(["BQ", "NL", "SR"]);
function suggestedLanguage(request, country = visitorCountry(request)) {
  const acceptLanguage = request.headers.get("accept-language") || "";
  if (spanishCountryCodes.has(country) || /(?:^|,)\s*es(?:-|;|,|$)/i.test(acceptLanguage)) return "es";
  if (dutchCountryCodes.has(country) || /(?:^|,)\s*nl(?:-|;|,|$)/i.test(acceptLanguage)) return "nl";
  return "en";
}
__name(suggestedLanguage, "suggestedLanguage");
function canonicalRedirectUrl(request, env = {}) {
  const url = new URL(request.url);
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const hosts = hostConfig(env);
  let changed = false;
  if (isAdminHost(url.hostname, env)) {
    if (url.pathname === "/" || url.pathname === "/index.html") {
      url.pathname = "/admin";
      changed = true;
    }
    const path2 = normalizedPath(url.pathname);
    if (url.pathname !== path2 && url.pathname !== "/") {
      url.pathname = path2;
      changed = true;
    }
    return changed ? url.toString() : null;
  }
  if (url.protocol !== "https:") {
    url.protocol = "https:";
    changed = true;
  }
  if (url.hostname === hosts.www) {
    url.hostname = hosts.canonical;
    changed = true;
  } else if (!isPublicHost(url.hostname, env) && !url.pathname.startsWith("/admin")) {
    url.hostname = hosts.canonical;
    changed = true;
  }
  if (url.pathname === "/index.html") {
    url.pathname = "/";
    changed = true;
  }
  const path = normalizedPath(url.pathname);
  if (url.pathname !== path && url.pathname !== "/") {
    url.pathname = path;
    changed = true;
  }
  const legacyCarMatch = path.match(/^(\/(?:es|nl))?\/cars\/(c[1-6])$/);
  if (legacyCarMatch) {
    url.pathname = `${legacyCarMatch[1] || ""}/cars/${carSlugById[legacyCarMatch[2]]}`;
    changed = true;
  }
  return changed ? url.toString() : null;
}
__name(canonicalRedirectUrl, "canonicalRedirectUrl");
function adminRobotsResponse() {
  return new Response("User-agent: *\nDisallow: /\n", {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Robots-Tag": "noindex, nofollow"
    }
  });
}
__name(adminRobotsResponse, "adminRobotsResponse");
function staticHeaders(pathname) {
  const headers = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin"
  };
  if (publicStaticSeoFiles.has(pathname)) {
    headers["Cache-Control"] = "public, max-age=3600";
  }
  return headers;
}
__name(staticHeaders, "staticHeaders");
function withHeaders(response, headers, status = response.status) {
  const nextHeaders = new Headers(response.headers);
  Object.entries(headers).forEach(([key, value]) => nextHeaders.set(key, value));
  return new Response(response.body, {
    status,
    statusText: response.statusText,
    headers: nextHeaders
  });
}
__name(withHeaders, "withHeaders");
async function withNoindexHeaders(response, headers, status = response.status, excludeTracking = false) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) return withHeaders(response, headers, status);
  const nextHeaders = new Headers(response.headers);
  Object.entries(headers).forEach(([key, value]) => nextHeaders.set(key, value));
  nextHeaders.delete("content-length");
  const noindexMeta = '<meta name="robots" content="noindex, nofollow" />';
  let html = await response.text();
  if (excludeTracking) {
    html = html.replace(/<script\b[^>]*data-nga-gtm="true"[^>]*>[\s\S]*?<\/script>/gi, "").replace(/<noscript\b[^>]*data-nga-gtm="true"[^>]*>[\s\S]*?<\/noscript>/gi, "");
  }
  const body = /<meta\s+name=["']robots["'][^>]*>/i.test(html) ? html.replace(/<meta\s+name=["']robots["'][^>]*>/i, noindexMeta) : html.replace(/<head([^>]*)>/i, `<head$1>
    ${noindexMeta}`);
  return new Response(body, {
    status,
    statusText: response.statusText,
    headers: nextHeaders
  });
}
__name(withNoindexHeaders, "withNoindexHeaders");
async function withRuntimeMeta(response, request, env, headers = {}) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html") || request.method === "HEAD") {
    return withHeaders(response, headers);
  }
  const country = visitorCountry(request);
  const nextHeaders = new Headers(response.headers);
  Object.entries(headers).forEach(([key, value]) => nextHeaders.set(key, value));
  nextHeaders.delete("content-length");
  const vary = new Set(String(nextHeaders.get("Vary") || "").split(",").map((value) => value.trim()).filter(Boolean));
  vary.add("CF-IPCountry");
  nextHeaders.set("Vary", [...vary].join(", "));
  const countryMeta = `<meta name="nga-country" content="${country}" />`;
  const pixelId = /^\d{5,40}$/.test(String(env.META_DATASET_ID || env.META_PIXEL_ID || "")) ? String(env.META_DATASET_ID || env.META_PIXEL_ID) : "";
  const pixelMeta = pixelId ? `
    <meta name="nga-meta-pixel-id" content="${pixelId}" />` : "";
  const html = await response.text();
  const runtimePhone = await runtimePublicPhone(env);
  const runtimePhoneDigits = runtimePhone.replace(/\D/g, "");
  const runtimeHtml = html.replaceAll("+297 561 4064", runtimePhone).replaceAll("2975614064", runtimePhoneDigits);
  let body = /<meta\s+name=["']nga-country["'][^>]*>/i.test(html) ? runtimeHtml.replace(/<meta\s+name=["']nga-country["'][^>]*>/i, countryMeta) : runtimeHtml.replace(/<head([^>]*)>/i, `<head$1>
    ${countryMeta}`);
  if (pixelMeta) {
    body = /<meta\s+name=["']nga-meta-pixel-id["'][^>]*>/i.test(body) ? body.replace(/<meta\s+name=["']nga-meta-pixel-id["'][^>]*>/i, pixelMeta.trim()) : body.replace(/<head([^>]*)>/i, `<head$1>${pixelMeta}`);
  }
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: nextHeaders
  });
}
__name(withRuntimeMeta, "withRuntimeMeta");
function validPublicPhone(value) {
  const phone = String(value || "").replace(/[\u0000-\u001f\u007f]/g, "").trim();
  const digits = phone.replace(/\D/g, "");
  return /^[+0-9][0-9+ ().-]{5,39}$/.test(phone) && digits.length >= 7 && digits.length <= 15 ? phone : "";
}
__name(validPublicPhone, "validPublicPhone");
async function runtimePublicPhone(env) {
  const fallback = "+297 561 4064";
  if (!env.DB) return fallback;
  try {
    const siteData = await siteDataStore(env).getAll();
    return validPublicPhone(siteData?.settings?.phone) || fallback;
  } catch (error) {
    console.warn("Runtime site phone unavailable:", error?.message || error);
    return fallback;
  }
}
__name(runtimePublicPhone, "runtimePublicPhone");
async function withRuntimePhoneText(response, env, headers = {}) {
  const nextHeaders = new Headers(response.headers);
  Object.entries(headers).forEach(([key, value]) => nextHeaders.set(key, value));
  nextHeaders.delete("content-length");
  const runtimePhone = await runtimePublicPhone(env);
  const body = (await response.text()).replaceAll("+297 561 4064", runtimePhone).replaceAll("2975614064", runtimePhone.replace(/\D/g, ""));
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers: nextHeaders
  });
}
__name(withRuntimePhoneText, "withRuntimePhoneText");
async function serve404(request, env) {
  const notFoundUrl = new URL("/404.html", request.url);
  const response = await env.ASSETS.fetch(new Request(notFoundUrl, request));
  return withNoindexHeaders(response, {
    "X-Robots-Tag": "noindex, nofollow",
    "Cache-Control": "public, max-age=300"
  }, 404);
}
__name(serve404, "serve404");
var index_default = {
  async fetch(request, env) {
    const url = new URL(request.url);
    const redirectUrl = canonicalRedirectUrl(request, env);
    if (redirectUrl) return Response.redirect(redirectUrl, 301);
    if (url.pathname.startsWith("/api/")) return handleApi(request, env);
    if (url.pathname.startsWith("/car-images/")) {
      const image = await serveCarImage(request, env, url.pathname);
      if (image) return image;
      return new Response("Not found", {
        status: 404,
        headers: { "Cache-Control": "public, max-age=60", "X-Robots-Tag": "noindex" }
      });
    }
    const path = normalizedPath(url.pathname);
    const adminRequest = isAdminHost(url.hostname, env);
    if (adminRequest && path === "/robots.txt") {
      return adminRobotsResponse();
    }
    if (adminRequest && publicStaticSeoFiles.has(path)) {
      return serve404(request, env);
    }
    if (!adminRequest && path.startsWith("/admin")) {
      return serve404(request, env);
    }
    if (isDocumentRequest(request) && adminRequest && !path.startsWith("/admin") && !isStaticAssetPath(url.pathname)) {
      return serve404(request, env);
    }
    if (isDocumentRequest(request) && !adminRequest && !publicPaths.has(path) && !isStaticAssetPath(url.pathname)) {
      return serve404(request, env);
    }
    const publicDocumentAsset = !adminRequest && isDocumentRequest(request) ? publicDocumentAssetPath(path) : null;
    const assetRequest = publicDocumentAsset ? new Request(`https://assets.local${publicDocumentAsset}`, request) : request;
    const response = await env.ASSETS.fetch(assetRequest);
    const headers = staticHeaders(path);
    if (isStaticAssetPath(url.pathname) && (response.ok || response.status === 404) && (response.headers.get("content-type") || "").includes("text/html")) {
      return new Response(request.method === "HEAD" ? null : "Not found", {
        status: 404,
        headers: {
          ...headers,
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "public, max-age=60",
          "X-Robots-Tag": "noindex, nofollow"
        }
      });
    }
    if (shouldNoindex(path, url.hostname, env)) {
      headers["X-Robots-Tag"] = "noindex, nofollow";
      if (request.method !== "HEAD") {
        const documentResponse = publicDocumentAsset ? await withRuntimeMeta(response, request, env, headers) : response;
        return withNoindexHeaders(documentResponse, headers, response.status, adminRequest);
      }
    }
    if (publicDocumentAsset) return withRuntimeMeta(response, request, env, headers);
    if (!adminRequest && path === "/llms.txt" && request.method !== "HEAD") return withRuntimePhoneText(response, env, headers);
    return withHeaders(response, headers);
  },
  async scheduled(controller, env) {
    const scheduledTime = Number(controller?.scheduledTime);
    const runAt = Number.isFinite(scheduledTime) ? new Date(scheduledTime) : /* @__PURE__ */ new Date();
    await service(env, { now: /* @__PURE__ */ __name(() => runAt, "now") }).processPickupInstructionsQueue();
  }
};
export {
  index_default as default
};
//# sourceMappingURL=index.js.map
