import { Feather } from "@expo/vector-icons";
import { useState } from "react";
import {
	ScrollView,
	Switch,
	Text,
	TextInput,
	TouchableOpacity,
	View,
} from "react-native";

import { Container } from "@/components/container";
import { useBudget } from "@/lib/budget-context";
import { useI18n } from "@/lib/i18n/i18n-provider";
import { useColorScheme } from "@/lib/theme-provider";

type BudgetType = "daily" | "monthly" | "yearly";

export default function BudgetsScreen() {
	const { colorScheme } = useColorScheme();
	const isDark = colorScheme === "dark";
	const { t } = useI18n();

	// Shared budget state from context
	const {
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
	} = useBudget();

	// Editing state
	const [editingBudget, setEditingBudget] = useState<BudgetType | null>(null);
	const [editValue, setEditValue] = useState("");

	const startEditing = (type: BudgetType) => {
		const values: Record<BudgetType, number> = {
			daily: dailyBudget,
			monthly: monthlyBudget,
			yearly: yearlyBudget,
		};
		setEditValue(values[type].toString());
		setEditingBudget(type);
	};

	const saveEdit = () => {
		const numValue = Number.parseFloat(editValue);
		if (numValue > 0 && !Number.isNaN(numValue)) {
			if (editingBudget === "daily") {
				setDailyBudget(numValue);
			} else if (editingBudget === "monthly") {
				setMonthlyBudget(numValue);
			} else if (editingBudget === "yearly") {
				setYearlyBudget(numValue);
			}
		}
		setEditingBudget(null);
		setEditValue("");
	};

	const cancelEdit = () => {
		setEditingBudget(null);
		setEditValue("");
	};

	const getPercentage = (spent: number, budget: number) =>
		Math.min(Math.round((spent / budget) * 100), 100);

	const getProgressColor = (percentage: number) => {
		if (percentage >= 90) return "bg-red-500";
		if (percentage >= 70) return "bg-orange-500";
		return "bg-emerald-500";
	};

	const renderBudgetCard = (
		type: BudgetType,
		label: string,
		budget: number,
		spent: number,
	) => {
		const percentage = getPercentage(spent, budget);
		const remaining = Math.max(budget - spent, 0);

		return (
			<View
				className={`mb-4 rounded-2xl border p-6 ${isDark ? "border-gray-800 bg-gray-900" : "border-gray-100 bg-white"}`}
			>
				<View className="mb-2 flex-row items-center justify-between">
					<Text
						className={`font-medium text-sm uppercase ${isDark ? "text-gray-400" : "text-gray-500"}`}
					>
						{label}
					</Text>
					{editingBudget !== type && (
						<TouchableOpacity
							onPress={() => startEditing(type)}
							className={`rounded-full p-2 ${isDark ? "bg-gray-800" : "bg-gray-100"}`}
						>
							<Feather
								name="edit-2"
								size={16}
								color={isDark ? "#9CA3AF" : "#6B7280"}
							/>
						</TouchableOpacity>
					)}
				</View>

				{editingBudget === type ? (
					<View className="mb-2">
						<View
							className={`flex-row items-center rounded-xl border-2 ${isDark ? "border-emerald-500/50 bg-gray-800" : "border-emerald-500/50 bg-gray-50"}`}
						>
							<Text
								className={`pl-4 font-bold text-2xl ${isDark ? "text-white" : "text-gray-900"}`}
							>
								₹
							</Text>
							<TextInput
								value={editValue}
								onChangeText={setEditValue}
								keyboardType="decimal-pad"
								autoFocus
								className={`flex-1 px-2 py-3 font-bold text-2xl ${isDark ? "text-white" : "text-gray-900"}`}
								placeholderTextColor={isDark ? "#6B7280" : "#9CA3AF"}
							/>
							<TouchableOpacity
								onPress={saveEdit}
								className="mr-2 rounded-full bg-emerald-500 p-2"
							>
								<Feather name="check" size={18} color="#FFFFFF" />
							</TouchableOpacity>
							<TouchableOpacity
								onPress={cancelEdit}
								className={`mr-3 rounded-full p-2 ${isDark ? "bg-gray-700" : "bg-gray-200"}`}
							>
								<Feather
									name="x"
									size={18}
									color={isDark ? "#9CA3AF" : "#6B7280"}
								/>
							</TouchableOpacity>
						</View>
					</View>
				) : (
					<Text
						className={`font-bold text-3xl ${isDark ? "text-white" : "text-gray-900"}`}
					>
						₹
						{budget.toLocaleString("en-IN", {
							minimumFractionDigits: 2,
							maximumFractionDigits: 2,
						})}
					</Text>
				)}

				<View className="mt-4 h-2 rounded-full bg-gray-200 dark:bg-gray-700">
					<View
						className={`h-2 rounded-full ${getProgressColor(percentage)}`}
						style={{ width: `${percentage}%` }}
					/>
				</View>
				<Text
					className={`mt-2 text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}
				>
					₹{spent.toLocaleString("en-IN")} spent • ₹
					{remaining.toLocaleString("en-IN")} {t("budget.remaining")}
				</Text>
			</View>
		);
	};

	return (
		<Container>
			<ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
				<View className="p-6">
					<Text
						className={`mb-6 font-bold text-3xl ${isDark ? "text-white" : "text-gray-900"}`}
					>
						{t("budget.budgets")}
					</Text>

					{/* Daily Budget Card */}
					{renderBudgetCard(
						"daily",
						t("budget.dailyBudget"),
						dailyBudget,
						dailySpent,
					)}

					{/* Monthly Budget Card */}
					{renderBudgetCard(
						"monthly",
						t("budget.monthlyBudget"),
						monthlyBudget,
						monthlySpent,
					)}

					{/* Yearly Budget Card */}
					{renderBudgetCard(
						"yearly",
						t("budget.yearlyBudget"),
						yearlyBudget,
						yearlySpent,
					)}

					{/* Strict Mode Toggle */}
					<View
						className={`mt-6 rounded-2xl border p-6 ${isDark ? "border-gray-800 bg-gray-900" : "border-gray-100 bg-white"}`}
					>
						<View className="flex-row items-center justify-between">
							<View className="mr-4 flex-1">
								<Text
									className={`font-semibold ${isDark ? "text-white" : "text-gray-900"}`}
								>
									{t("budget.strictMode")}
								</Text>
								<Text
									className={`mt-1 text-sm ${isDark ? "text-gray-400" : "text-gray-500"}`}
								>
									{t("budget.strictModeDesc")}
								</Text>
							</View>
							<Switch
								value={strictMode}
								onValueChange={setStrictMode}
								trackColor={{
									false: isDark ? "#374151" : "#D1D5DB",
									true: "#10B981",
								}}
								thumbColor={strictMode ? "#FFFFFF" : "#F3F4F6"}
							/>
						</View>
					</View>
				</View>
			</ScrollView>
		</Container>
	);
}
