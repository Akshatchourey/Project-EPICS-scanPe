import type React from "react";
import { createContext, useCallback, useContext, useState } from "react";

interface BudgetContextType {
	// Budget limits
	dailyBudget: number;
	monthlyBudget: number;
	yearlyBudget: number;

	// Spent amounts
	dailySpent: number;
	monthlySpent: number;
	yearlySpent: number;

	// Strict mode
	strictMode: boolean;

	// Setters
	setDailyBudget: (value: number) => void;
	setMonthlyBudget: (value: number) => void;
	setYearlyBudget: (value: number) => void;
	setStrictMode: (value: boolean) => void;

	// Transaction tracking
	addTransaction: (amount: number) => void;
}

const BudgetContext = createContext<BudgetContextType | null>(null);

export function BudgetProvider({ children }: { children: React.ReactNode }) {
	// Budget limits (editable)
	const [dailyBudget, setDailyBudget] = useState(100);
	const [monthlyBudget, setMonthlyBudget] = useState(2000);
	const [yearlyBudget, setYearlyBudget] = useState(24000);

	// Spent amounts (starts at 0, incremented by transactions)
	const [dailySpent, setDailySpent] = useState(0);
	const [monthlySpent, setMonthlySpent] = useState(0);
	const [yearlySpent, setYearlySpent] = useState(0);

	// Strict mode
	const [strictMode, setStrictMode] = useState(false);

	// Add a completed transaction amount to all spent counters
	const addTransaction = useCallback((amount: number) => {
		setDailySpent((prev) => prev + amount);
		setMonthlySpent((prev) => prev + amount);
		setYearlySpent((prev) => prev + amount);
	}, []);

	return (
		<BudgetContext.Provider
			value={{
				dailyBudget,
				monthlyBudget,
				yearlyBudget,
				dailySpent,
				monthlySpent,
				yearlySpent,
				strictMode,
				setDailyBudget,
				setMonthlyBudget,
				setYearlyBudget,
				setStrictMode,
				addTransaction,
			}}
		>
			{children}
		</BudgetContext.Provider>
	);
}

export function useBudget() {
	const context = useContext(BudgetContext);
	if (!context) {
		throw new Error("useBudget must be used within a BudgetProvider");
	}
	return context;
}
