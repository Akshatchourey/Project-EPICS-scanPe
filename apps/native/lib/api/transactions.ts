import { env } from "@scanPe/env/native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
	CreateTransactionInput,
	TransactionListResponse,
	TransactionSummary,
} from "../../types/transaction";
import { authClient } from "../auth-client";

const API_URL = env.EXPO_PUBLIC_SERVER_URL;

// Helper to get auth token
async function getAuthToken(): Promise<string | null> {
	const session = await authClient.getSession();
	if (session?.data?.session?.token) {
		return session.data.session.token;
	}
	return null;
}

// Fetch transactions
async function fetchTransactions(
	limit = 50,
	offset = 0,
): Promise<TransactionListResponse> {
	const token = await getAuthToken();
	if (!token) {
		throw new Error("Not authenticated");
	}

	const response = await fetch(
		`${API_URL}/transactions?limit=${limit}&offset=${offset}`,
		{
			method: "GET",
			headers: {
				"Content-Type": "application/json",
				Authorization: `Bearer ${token}`,
			},
		},
	);

	if (!response.ok) {
		if (response.status === 401) {
			throw new Error("Unauthorized. Please sign in again.");
		}
		const error = await response
			.json()
			.catch(() => ({ error: "Unknown error" }));
		throw new Error(error.error || "Failed to fetch transactions");
	}

	return response.json();
}

// Create a transaction
async function createTransaction(
	input: CreateTransactionInput,
): Promise<{ id: string }> {
	const token = await getAuthToken();
	if (!token) {
		throw new Error("Not authenticated");
	}

	const response = await fetch(`${API_URL}/transactions`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${token}`,
		},
		body: JSON.stringify(input),
	});

	if (!response.ok) {
		if (response.status === 401) {
			throw new Error("Unauthorized. Please sign in again.");
		}
		const error = await response
			.json()
			.catch(() => ({ error: "Unknown error" }));
		throw new Error(error.error || "Failed to create transaction");
	}

	return response.json();
}

// Fetch spending summary
async function fetchTransactionSummary(): Promise<TransactionSummary> {
	const token = await getAuthToken();
	if (!token) {
		throw new Error("Not authenticated");
	}

	const response = await fetch(`${API_URL}/transactions/summary`, {
		method: "GET",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${token}`,
		},
	});

	if (!response.ok) {
		if (response.status === 401) {
			throw new Error("Unauthorized. Please sign in again.");
		}
		const error = await response
			.json()
			.catch(() => ({ error: "Unknown error" }));
		throw new Error(error.error || "Failed to fetch summary");
	}

	return response.json();
}

// React Query hook to fetch transactions
export function useTransactions(limit = 50, offset = 0) {
	return useQuery({
		queryKey: ["transactions", limit, offset],
		queryFn: () => fetchTransactions(limit, offset),
		retry: (failureCount, error) => {
			if (error instanceof Error && error.message.includes("Unauthorized")) {
				return false;
			}
			return failureCount < 3;
		},
	});
}

// React Query hook to create a transaction
export function useCreateTransaction() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: createTransaction,
		onSuccess: () => {
			// Invalidate both transactions and summary to refresh all screens
			queryClient.invalidateQueries({ queryKey: ["transactions"] });
			queryClient.invalidateQueries({ queryKey: ["transactionSummary"] });
		},
	});
}

// React Query hook to fetch spending summary
export function useTransactionSummary() {
	return useQuery({
		queryKey: ["transactionSummary"],
		queryFn: fetchTransactionSummary,
		// Refetch every 30 seconds for near-realtime updates
		refetchInterval: 30000,
		retry: (failureCount, error) => {
			if (error instanceof Error && error.message.includes("Unauthorized")) {
				return false;
			}
			return failureCount < 3;
		},
	});
}
