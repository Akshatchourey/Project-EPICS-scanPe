export interface Transaction {
	id: string;
	userId: string;
	amount: number;
	merchant: string;
	category: string | null;
	description: string | null;
	upiId: string | null;
	status: TransactionStatus;
	createdAt: string;
}

export type TransactionStatus = "pending" | "completed" | "failed";

export interface CreateTransactionInput {
	amount: number;
	merchant: string;
	category?: string;
	upiId?: string;
	description?: string;
	status?: TransactionStatus;
}

export interface TransactionListResponse {
	transactions: Transaction[];
	total: number;
	limit: number;
	offset: number;
}

export interface TransactionSummary {
	daily: { spent: number; count: number };
	monthly: { spent: number; count: number };
	yearly: { spent: number; count: number };
}

/** Parsed UPI QR data */
export interface UpiQrData {
	pa: string; // Payee UPI address (VPA)
	pn: string; // Payee name
	am?: string; // Amount
	cu?: string; // Currency (INR)
	tn?: string; // Transaction note
	tr?: string; // Transaction reference
	mc?: string; // Merchant code
	rawUrl: string; // Original UPI URL
}
