import type { UpiQrData } from "../types/transaction";

/**
 * Parse a UPI deep-link URL into structured data.
 * Example URL: upi://pay?pa=name@bank&pn=Merchant&am=100&cu=INR&tn=Payment
 */
export function parseUpiUrl(url: string): UpiQrData | null {
	try {
		if (!url.startsWith("upi://")) return null;

		// Replace "upi://" with "https://" so the URL constructor can parse params
		const fakeUrl = url.replace("upi://", "https://upi.local/");
		const parsed = new URL(fakeUrl);

		const pa = parsed.searchParams.get("pa") || "";
		const pn = parsed.searchParams.get("pn") || "";

		if (!pa) return null; // payee address is mandatory

		return {
			pa,
			pn: pn || pa.split("@")[0] || "Unknown",
			am: parsed.searchParams.get("am") || undefined,
			cu: parsed.searchParams.get("cu") || "INR",
			tn: parsed.searchParams.get("tn") || undefined,
			tr: parsed.searchParams.get("tr") || undefined,
			mc: parsed.searchParams.get("mc") || undefined,
			rawUrl: url,
		};
	} catch {
		return null;
	}
}

/**
 * Build a UPI intent URL with all params (allows overriding the amount).
 */
export function buildUpiUrl(data: UpiQrData, overrideAmount?: string): string {
	const params = new URLSearchParams();
	params.set("pa", data.pa);
	params.set("pn", data.pn);
	if (overrideAmount ?? data.am) {
		params.set("am", overrideAmount ?? data.am!);
	}
	params.set("cu", data.cu || "INR");
	if (data.tn) params.set("tn", data.tn);
	if (data.tr) params.set("tr", data.tr);
	if (data.mc) params.set("mc", data.mc);

	return `upi://pay?${params.toString()}`;
}

/** UPI app info for the app picker */
export interface UpiApp {
	name: string;
	icon: string; // Feather icon name
	color: string;
	packageScheme: string; // Android package identifier for intent
}

/** List of popular UPI apps in India */
export const UPI_APPS: UpiApp[] = [
	{
		name: "Google Pay",
		icon: "dollar-sign",
		color: "#4285F4",
		packageScheme: "tez://upi/pay",
	},
	{
		name: "PhonePe",
		icon: "smartphone",
		color: "#5F259F",
		packageScheme: "phonepe://pay",
	},
	{
		name: "Paytm",
		icon: "credit-card",
		color: "#00BAF2",
		packageScheme: "paytmmp://upi/pay",
	},
	{
		name: "BHIM",
		icon: "shield",
		color: "#00B9F1",
		packageScheme: "upi://pay",
	},
	{
		name: "Any UPI App",
		icon: "external-link",
		color: "#10B981",
		packageScheme: "upi://pay",
	},
];

/**
 * Build an app-specific UPI intent URL.
 * Falls back to the generic upi:// scheme if the app doesn't have a custom one.
 */
export function buildAppSpecificUpiUrl(
	data: UpiQrData,
	app: UpiApp,
	overrideAmount?: string,
): string {
	const params = new URLSearchParams();
	params.set("pa", data.pa);
	params.set("pn", data.pn);
	if (overrideAmount ?? data.am) {
		params.set("am", overrideAmount ?? data.am!);
	}
	params.set("cu", data.cu || "INR");
	if (data.tn) params.set("tn", data.tn);
	if (data.tr) params.set("tr", data.tr);
	if (data.mc) params.set("mc", data.mc);

	// Extract the scheme prefix from the packageScheme (e.g. "tez://upi/pay" → "tez://upi/pay?")
	const scheme = app.packageScheme;
	return `${scheme}?${params.toString()}`;
}
